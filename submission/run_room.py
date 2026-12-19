"""Run one job through the Band room and wait for the checker's verdict.

Usage: python run_room.py [--kiro-planner | --kiro] [--job "TEXT"]

--job sets the task the driver posts, for example
--job "build a token-bucket rate limiter". Without it, the job is the
tutorial's "add a retry limit of three to the upload step".

Starts the three seats and a driver in one process. The driver posts one job
into the room with its own key, mentioning the planner. The job passes
planner -> builder -> checker through @mentions, and the checker's verdict
mentions the driver. Exit code 0 means a Pass reached the driver. Exit code 1
means the checker answered Fail, no verdict arrived in time (120 seconds, or
900 when Kiro answers a seat), or the run could not start.

By default every seat uses its fixed rule from seats.py. With --kiro-planner,
Kiro answers the planner seat and the others keep their rules. With --kiro,
Kiro answers all three seats (see kiro_seat.py), and a fifth agent, Tester
Agent, runs the tests in each build between the builder and the checker (see
tester.py). The checker can send a build back to the builder twice before it
gives its verdict. --kiro needs a "tester" entry in agent_config.yaml.

IMPORTANT: For hackathon submission runs, always pass --kiro so all three
coding seats are model-powered rather than fixed smoke-test rules.

Each job carries a short run tag, and the driver accepts only a verdict that
quotes it, so a verdict left over from an earlier run cannot end this one.
"""
import argparse
import asyncio
import json
import logging
import sys
import uuid
from pathlib import Path

import yaml
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, MessagesState, StateGraph

from band import Agent, AgentTools
from band.adapters import LangGraphAdapter
from band.runtime.formatters import strip_leading_mentions

from seats import RULES, make_adapter

CONFIG_PATH = Path(__file__).resolve().with_name("agent_config.yaml")
DEFAULT_TASK = "add a retry limit of three to the upload step"
MAX_TASK_CHARS = 500
PASS_TIMEOUT_S = 120
KIRO_PASS_TIMEOUT_S = 900
STOP_TIMEOUT_S = 10
VERDICTS = ("Pass", "Fail")
KIRO_FLAGS = {"--kiro-planner": frozenset({"planner"}), "--kiro": frozenset(RULES)}


class HidePresenceEvents(logging.Filter):
    """Drop the websocket's log line about participant_presence_changed.

    The SDK logs that event because this project registers no handler for it.
    """

    def filter(self, record: logging.LogRecord) -> bool:
        return "participant_presence_changed" not in record.getMessage()


logging.getLogger("band.client.streaming.client").addFilter(HidePresenceEvents())


def current_inputs(graph_input: str) -> list[tuple[str, str]]:
    """Return (sender display name, content) for each message in the adapter's input."""
    messages = []
    for line in graph_input.splitlines():
        if not line.startswith("{"):
            continue
        try:
            record = json.loads(line)
        except json.JSONDecodeError:
            continue
        messages.append((record.get("sender_name", ""), record.get("content", "")))
    return messages


def make_driver_adapter(run_tag: str, verdict: asyncio.Future[str]) -> LangGraphAdapter:
    """The driver never replies. It resolves `verdict` when this run's Pass or Fail arrives."""

    def graph_factory(band_tools):
        async def listen(state: MessagesState):
            if state["messages"] and not verdict.done():
                for sender, content in current_inputs(str(state["messages"][-1].content)):
                    text = strip_leading_mentions(content).strip()
                    if sender == "Checker Agent" and text.startswith(VERDICTS) and run_tag in text:
                        verdict.set_result(text)
                        break
            return {"messages": []}

        driver_graph = StateGraph(MessagesState)
        driver_graph.add_node("listen", listen)
        driver_graph.add_edge(START, "listen")
        driver_graph.add_edge("listen", END)
        return driver_graph.compile(checkpointer=InMemorySaver())

    return LangGraphAdapter(graph_factory=graph_factory)


def read_room_id() -> str:
    config = yaml.safe_load(CONFIG_PATH.read_text(encoding="utf-8")) or {}
    room_id = str((config.get("room") or {}).get("room_id") or "").strip()
    if not room_id or room_id.startswith("<"):
        raise SystemExit(f"error: set room.room_id in {CONFIG_PATH} to the ID in the room's address.")
    return room_id


def seat_adapter(seat: str, kiro_seats: frozenset[str]):
    if seat in kiro_seats:
        # Imported here so the rules-only run does not need the acp extra or kiro-cli.
        from kiro_seat import make_kiro_adapter

        return make_kiro_adapter(seat)
    return make_adapter(RULES[seat])


def job_text(task: str, run_tag: str) -> str:
    """The driver's message: the task, then this run's tag."""
    return f"Job: {task} (run {run_tag})."


def parse_args(argv: list[str]) -> tuple[frozenset[str], str]:
    """Return (seats Kiro answers, task) from the command line."""
    parser = argparse.ArgumentParser(prog="run_room.py", description="Run one job through the Band room.")
    seats = parser.add_mutually_exclusive_group()
    seats.add_argument("--kiro-planner", action="store_true", help="Kiro answers the planner seat")
    seats.add_argument("--kiro", action="store_true", help="Kiro answers all three seats, with Tester Agent")
    parser.add_argument("--job", default=DEFAULT_TASK, help="the task the driver posts")
    args = parser.parse_args(argv)
    task = " ".join(args.job.split()).rstrip(".")
    if task.lower().startswith("job:"):
        task = task[4:].strip()
    if not task:
        parser.error("--job needs a task, for example --job \"build a token-bucket rate limiter\"")
    if len(task) > MAX_TASK_CHARS:
        parser.error(f"--job is {len(task)} characters; keep it under {MAX_TASK_CHARS}")
    kiro_seats = KIRO_FLAGS["--kiro"] if args.kiro else KIRO_FLAGS["--kiro-planner"] if args.kiro_planner else frozenset()
    return kiro_seats, task


async def run(room_id: str, kiro_seats: frozenset[str] = frozenset(), task: str = DEFAULT_TASK) -> int:
    run_tag = uuid.uuid4().hex[:6]
    job = job_text(task, run_tag)
    pass_timeout_s = KIRO_PASS_TIMEOUT_S if kiro_seats else PASS_TIMEOUT_S
    verdict: asyncio.Future[str] = asyncio.get_running_loop().create_future()

    try:
        agents = [
            (seat, Agent.from_config(seat, adapter=seat_adapter(seat, kiro_seats), config_path=CONFIG_PATH))
            for seat in RULES
        ]
        if "builder" in kiro_seats:
            # The Kiro builder hands its code to Tester Agent, which runs the tests for this run only.
            from band.config.loader import load_agent_config
            from tester import make_tester_adapter

            builder_id, _ = load_agent_config("builder", config_path=CONFIG_PATH)
            tester = make_tester_adapter(builder_id, run_tag=run_tag)
            agents.append(("tester", Agent.from_config("tester", adapter=tester, config_path=CONFIG_PATH)))
        driver = Agent.from_config("driver", adapter=make_driver_adapter(run_tag, verdict), config_path=CONFIG_PATH)
    except (FileNotFoundError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    agents.append(("driver", driver))

    started: list[Agent] = []
    try:
        # Seats first, so they are listening before the driver posts.
        for name, agent in agents:
            try:
                await agent.start()
            except Exception as error:
                print(f"error: {name} did not connect: {type(error).__name__}: {error}", file=sys.stderr)
                print(f"Check the agent_id and api_key for {name} in agent_config.yaml.", file=sys.stderr)
                return 1
            started.append(agent)

        try:
            tools = AgentTools(room_id, driver.runtime.link.rest, agent_id=driver.runtime.agent_id)
            present = {getattr(p, "name", None) for p in await tools.get_participants()}
            needed = ["Planner Agent", "Builder Agent", "Checker Agent", "Driver Agent"]
            if "builder" in kiro_seats:
                needed.append("Tester Agent")
            missing = [name for name in needed if name not in present]
            if missing:
                print(f"error: not in the room yet: {', '.join(missing)}. "
                      "Add them under Participants in the Band web app.", file=sys.stderr)
                return 1
            await tools.send_message(job, mentions=["Planner Agent"])
        except Exception as error:
            print(f"error: the driver could not post the job: {type(error).__name__}: {error}", file=sys.stderr)
            print("Check the room ID, and that all the agents are participants in the room.", file=sys.stderr)
            return 1
        print(f"job posted by {driver.agent_name}, waiting for Checker Agent", flush=True)

        try:
            text = await asyncio.wait_for(verdict, timeout=pass_timeout_s)
        except TimeoutError:
            print(
                f"Checker Agent did not reply within {pass_timeout_s} seconds. "
                "Open the room: the last handoff before the stall shows which seat stopped.",
                file=sys.stderr,
            )
            return 1
        print(f"Checker Agent: {text}")
        if text.startswith("Pass"):
            print("pass received, stage closed", flush=True)
            return 0
        print("fail received, stage closed", flush=True)
        return 1
    finally:
        for agent in reversed(started):
            try:
                await agent.stop(timeout=STOP_TIMEOUT_S)
            except Exception as error:
                print(f"warning: {agent.agent_name} did not stop cleanly: {error}", file=sys.stderr)


if __name__ == "__main__":
    # Kiro's verdicts can contain characters such as a check mark. Without this,
    # printing one to a redirected output on Windows (cp1252) would end the run.
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")
    kiro_seats, task = parse_args(sys.argv[1:])
    sys.exit(asyncio.run(run(read_room_id(), kiro_seats=kiro_seats, task=task)))
