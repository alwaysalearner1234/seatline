"""Tester Agent: runs the tests in Builder Agent's code and hands the results to Checker Agent.

This seat runs no model. When Builder Agent mentions it with a build, it:

1. takes the first ```python code block from the message,
2. refuses code that imports a module outside ALLOWED_MODULES, uses a name in
   BLOCKED_NAMES, or reaches for an attribute in BLOCKED_ATTRIBUTES,
3. writes the code to .band-workspaces/tester/<run tag>/round<n>/test_solution.py,
4. runs `python -I -X utf8 -m unittest discover -v` there with a stripped
   environment, and stops it after TEST_TIMEOUT_S seconds,
5. posts the build and the test output to Checker Agent.

Step 2 lowers the risk of running code a model wrote, but it is not a sandbox:
the code still runs as you, on your machine. Use the tester only for code you
would run yourself, or move it into Docker.
"""
import ast
import asyncio
import json
import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, MessagesState, StateGraph

from band.adapters import LangGraphAdapter
from band.runtime.formatters import strip_leading_mentions

RUNS_ROOT = Path(__file__).resolve().with_name(".band-workspaces") / "tester"
TEST_TIMEOUT_S = 60
OUTPUT_LIMIT = 3000

ALLOWED_MODULES = frozenset({
    "unittest", "unittest.mock", "time", "random", "math", "functools", "itertools",
    "collections", "dataclasses", "typing", "enum", "re", "json", "datetime", "copy",
})
BLOCKED_NAMES = frozenset({
    "open", "exec", "eval", "compile", "__import__", "breakpoint", "input",
    "globals", "locals", "vars", "getattr", "setattr", "delattr", "__builtins__",
})
# Attributes that reach the operating system through an allowed module, such as unittest.mock.sys.
BLOCKED_ATTRIBUTES = frozenset({"os", "sys", "builtins", "subprocess", "system", "popen", "modules", "_os", "_sys"})
DUNDERS_ALLOWED = frozenset({"__init__", "__name__"})

BUILD_HEADER = re.compile(r"Build \(run (?P<tag>[0-9a-f]{6}), round (?P<round>[1-9])\)")
CODE_BLOCK = re.compile(r"```(?P<lang>[\w+-]*)[ \t]*\r?\n(?P<code>.*?)```", re.DOTALL)


@dataclass(frozen=True)
class Build:
    tag: str
    round: int
    body: str
    code: str | None


def input_records(graph_input: str) -> list[dict]:
    """The message records in the adapter's input: one JSON object per line."""
    records = []
    for line in graph_input.splitlines():
        if line.startswith("{"):
            try:
                records.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return records


def parse_build(text: str) -> Build | None:
    """Read a build message: its run tag, round, text and Python code (None if there is none)."""
    header = BUILD_HEADER.search(text)
    if header is None:
        return None
    block = CODE_BLOCK.search(text)
    code = block["code"] if block and block["lang"].lower() in ("python", "py", "") else None
    lines = text.rstrip().splitlines()
    if lines and "Tester Agent" in lines[-1]:
        lines = lines[:-1]
    return Build(header["tag"], int(header["round"]), "\n".join(lines).rstrip(), code)


def unsafe_reasons(code: str) -> list[str]:
    """Why the tester will not run `code`; empty when it passes the checks."""
    try:
        tree = ast.parse(code)
    except SyntaxError as error:
        return [f"syntax error on line {error.lineno}: {error.msg}"]
    reasons = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            reasons.update(f"imports {alias.name}" for alias in node.names if alias.name not in ALLOWED_MODULES)
        elif isinstance(node, ast.ImportFrom):
            if node.level or (node.module or "") not in ALLOWED_MODULES:
                reasons.add(f"imports from {node.module or '.'}")
        elif isinstance(node, ast.Name) and node.id in BLOCKED_NAMES:
            reasons.add(f"uses {node.id}")
        elif isinstance(node, ast.Attribute):
            dunder = node.attr.startswith("__") and node.attr not in DUNDERS_ALLOWED
            if dunder or node.attr in BLOCKED_ATTRIBUTES:
                reasons.add(f"uses .{node.attr}")
    return sorted(reasons)


def trim(output: str) -> str:
    output = output.strip().replace("```", "'''")
    return output if len(output) <= OUTPUT_LIMIT else "(start of output trimmed)\n" + output[-OUTPUT_LIMIT:]


def _minimal_env(run_dir: Path) -> dict[str, str]:
    """Build a stripped cross-platform environment for the unittest subprocess."""
    env = {"TEMP": str(run_dir), "TMP": str(run_dir), "TMPDIR": str(run_dir)}
    if os.name == "nt":
        env["SYSTEMROOT"] = os.environ.get("SYSTEMROOT", r"C:\Windows")
    return env


async def run_tests(code: str, run_dir: Path, timeout_s: float = TEST_TIMEOUT_S) -> tuple[str, str]:
    """Run the unittest tests in `code`. Returns (status, output); status is PASSED, FAILED or NOT RUN."""
    run_dir.mkdir(parents=True, exist_ok=True)
    (run_dir / "test_solution.py").write_text(code, encoding="utf-8")
    process = await asyncio.create_subprocess_exec(
        sys.executable, "-I", "-X", "utf8", "-m", "unittest", "discover", "-s", str(run_dir), "-v",
        cwd=str(run_dir),
        env=_minimal_env(run_dir),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        raw, _ = await asyncio.wait_for(process.communicate(), timeout_s)
    except TimeoutError:
        process.kill()
        await process.wait()
        return "NOT RUN", f"The tests did not finish within {timeout_s:g} seconds, so the tester stopped them."
    output = raw.decode("utf-8", "replace")
    if re.search(r"^Ran 0 tests", output, re.MULTILINE):
        return "FAILED", "No tests were found. Put the tests in unittest.TestCase classes.\n\n" + trim(output)
    return ("PASSED" if process.returncode == 0 else "FAILED"), trim(output)


async def test_build(build: Build, runs_root: Path = RUNS_ROOT) -> tuple[str, str]:
    if build.code is None:
        return "NOT RUN", "The build has no ```python code block, so there was nothing to run."
    reasons = unsafe_reasons(build.code)
    if reasons:
        allowed = ", ".join(sorted(ALLOWED_MODULES))
        return "NOT RUN", f"The tester refused to run this code: {'; '.join(reasons)}. Import only: {allowed}."
    return await run_tests(build.code, runs_root / build.tag / f"round{build.round}")


def report(build: Build, status: str, output: str) -> str:
    return (
        f"Tests (run {build.tag}, round {build.round}): {status}\n\n"
        f"{build.body}\n\n"
        f"Test output:\n```text\n{output}\n```\n"
        "Checker Agent, please check the build and its test results."
    )


def make_tester_adapter(builder_id: str, run_tag: str | None = None, runs_root: Path = RUNS_ROOT) -> LangGraphAdapter:
    """Test builds sent by the agent with id `builder_id`, only for `run_tag` when it is given."""
    done: set[tuple[str, int]] = set()

    def graph_factory(band_tools):
        send_message = next(t for t in band_tools if t.name == "band_send_message")

        async def test_and_report(state: MessagesState):
            if not state["messages"]:
                return {"messages": []}
            for record in input_records(str(state["messages"][-1].content)):
                if record.get("sender_id") != builder_id:
                    continue
                build = parse_build(strip_leading_mentions(str(record.get("content", ""))).strip())
                if build is None or (run_tag and build.tag != run_tag) or (build.tag, build.round) in done:
                    continue
                done.add((build.tag, build.round))
                status, output = await test_build(build, runs_root)
                await send_message.ainvoke({"content": report(build, status, output), "mentions": ["Checker Agent"]})
            return {"messages": []}

        tester_graph = StateGraph(MessagesState)
        tester_graph.add_node("test", test_and_report)
        tester_graph.add_edge(START, "test")
        tester_graph.add_edge("test", END)
        return tester_graph.compile(checkpointer=InMemorySaver())

    return LangGraphAdapter(graph_factory=graph_factory)
