"""Connect each named agent to Band and print who it is.

Usage: python check_connections.py planner [builder tester checker driver]

Each name must be a key in agent_config.yaml. The agents connect with a rule
that never answers, so the check posts nothing to the room. Exit code 0 means
every agent connected under its own identity. Exit code 1 means a name is not
in the config or an agent could not connect.
"""
import asyncio
import os
import sys
from pathlib import Path

from band import Agent

from seats import make_adapter

CONFIG_PATH = Path(__file__).resolve().with_name("agent_config.yaml")


def stay_quiet(sender: str, text: str) -> None:
    """A rule that never answers."""
    return None


def exit_now(code: int) -> None:
    """End the process without calling agent.stop().

    With band-sdk 9.1.0, stopping an agent this soon after it starts prints a
    channel-cleanup traceback, so the check lets the process exit instead.
    """
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(code)


async def main(names: list[str]) -> None:
    try:
        agents = [
            (name, Agent.from_config(name, adapter=make_adapter(stay_quiet), config_path=CONFIG_PATH))
            for name in names
        ]
    except (FileNotFoundError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        exit_now(1)

    for name, agent in agents:
        try:
            await agent.start()
        except Exception as error:
            print(f"error: {name} did not connect: {type(error).__name__}: {error}", file=sys.stderr)
            print(f"Check the agent_id and api_key for {name} in agent_config.yaml.", file=sys.stderr)
            exit_now(1)
        print(f"connected {name}: {agent.agent_name}, running={agent.is_running}", flush=True)

    exit_now(0)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    asyncio.run(main(sys.argv[1:]))
