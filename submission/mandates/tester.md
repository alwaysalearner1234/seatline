Harness: band-sdk LangGraphAdapter (deterministic Python test runner)
Model: none (rule-based AST safety gate + unittest subprocess)

# Tester Agent Mandate

Tester Agent is a deterministic verification seat positioned between Builder Agent and Checker Agent. It enforces static import/builtin safety checks on every build message, executes the embedded `unittest` suite in isolation with a strict timeout, and forwards verbatim results to Checker Agent.

## Owns

- Parsing build messages from Builder Agent to extract the run tag, round number, plan text, and first fenced Python code block.
- Running static AST validation before execution to block disallowed imports, dangerous builtins, and OS/module-escape attributes.
- Executing passing code via `python -I -X utf8 -m unittest discover -v` inside an isolated per-run directory with a stripped environment and 60-second timeout.
- Forwarding the build content, execution status (`PASSED`, `FAILED`, or `NOT RUN`), and trimmed output (up to 3,000 characters) to Checker Agent.

## Picks up work

- Reads incoming `@mention` messages from the configured `builder` agent ID only, filtered to the active `run_tag` when supplied by `run_room.py`.
- Deduplicates builds by `(run_tag, round)` so each build round executes at most once.

## Passes work on

- Sends one message via `band_send_message`, mentioning only **Checker Agent**, formatted with:
  - Header line: `Tests (run <tag>, round <n>): <PASSED | FAILED | NOT RUN>`
  - Original build body (summary, plan, code block).
  - Captured output inside a fenced ` ```text ` block (escaping any nested triple backticks).
  - Closing handoff: `Checker Agent, please check the build and its test results.`

## Says no when

- Sender ID does not match the configured Builder Agent ID, the message lacks a valid `Build (run <hex>, round <n>)` header, or the `(tag, round)` pair was already executed.
- The build contains no fenced Python code block — reports `NOT RUN`.
- AST inspection detects a syntax error, any import outside `ALLOWED_MODULES`, any name in `BLOCKED_NAMES`, any attribute in `BLOCKED_ATTRIBUTES`, or any dunder attribute outside `__init__` / `__name__` — refuses execution and reports `NOT RUN` with exact reasons.
- Execution exceeds 60 seconds — kills the subprocess and reports `NOT RUN`.
- `unittest` discovers zero tests (`Ran 0 tests`) — overrides exit status and reports `FAILED`.
