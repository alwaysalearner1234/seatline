"""Three seats that hand one stage down a line through a Band room.

Usage: python seats.py planner|builder|checker

The seats run no model. Each one reads who mentioned it and posts a fixed
handoff back. The point is the room: a mention routes a message to the seat
it names, and nobody else in the room is woken up.
"""
import asyncio
import json
import logging
import sys
from collections.abc import Callable

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, MessagesState, StateGraph

from band import Agent, configure_logging
from band.adapters import LangGraphAdapter
from band.runtime.formatters import strip_leading_mentions

configure_logging(logging.WARNING)


def newest_message(graph_input: str) -> tuple[str, str]:
    """Return (sender display name, content) of the newest message in the adapter's input.

    The adapter lists the messages for this turn as JSON lines, oldest first, after a
    short heading. Each line has sender_name and content.
    """
    lines = [line for line in graph_input.splitlines() if line.startswith("{")]
    if not lines:
        return "Unknown", graph_input
    message = json.loads(lines[-1])
    return message["sender_name"], message["content"]


# A rule takes (sender display name, message text) and returns (content, mention names)
# or None to stay quiet.
Rule = Callable[[str, str], tuple[str, list[str]] | None]


def planner(sender: str, text: str):
    if sender == "Driver Agent":
        job = text.rstrip(".")
        return f"Stage 1: {job}. Builder Agent, build it and hand it to Checker Agent.", ["Builder Agent"]
    if sender == "Checker Agent":
        return f"Stage 1 closed. Checker said: {text}", []
    return None


def builder(sender: str, text: str):
    if sender == "Planner Agent":
        return f"Built stage 1 from the plan: {text.rstrip('.')}. Checker Agent, please check it.", ["Checker Agent"]
    return None


def checker(sender: str, text: str):
    if sender == "Builder Agent":
        return f"Pass: stage 1 handoff received. Builder said: {text.rstrip('.')}", ["Planner Agent", "Driver Agent"]
    return None


RULES: dict[str, Rule] = {"planner": planner, "builder": builder, "checker": checker}


def make_adapter(rule: Rule) -> LangGraphAdapter:
    def graph_factory(band_tools):
        send_message = next(t for t in band_tools if t.name == "band_send_message")

        async def reply(state: MessagesState):
            if not state["messages"]:
                return {"messages": []}
            sender, content = newest_message(str(state["messages"][-1].content))
            text = strip_leading_mentions(content).strip()
            answer = rule(sender, text)
            if answer:
                body, mention_names = answer
                await send_message.ainvoke({"content": body, "mentions": mention_names})
            return {"messages": []}

        builder_graph = StateGraph(MessagesState)
        builder_graph.add_node("reply", reply)
        builder_graph.add_edge(START, "reply")
        builder_graph.add_edge("reply", END)
        return builder_graph.compile(checkpointer=InMemorySaver())

    return LangGraphAdapter(graph_factory=graph_factory)


async def main(seat: str) -> None:
    adapter = make_adapter(RULES[seat])
    async with Agent.from_config(seat, adapter=adapter) as agent:
        await agent.run_forever()


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in RULES:
        raise SystemExit(__doc__)
    asyncio.run(main(sys.argv[1]))
