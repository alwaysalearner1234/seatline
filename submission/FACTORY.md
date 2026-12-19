# Dark Factory Design & Report

An autonomous multi-agent software factory built inside **Band** using three Kiro-powered coding-agent seats (`Planner Agent`, `Builder Agent`, `Checker Agent`), a deterministic verification seat (`Tester Agent`), and an orchestration driver (`Driver Agent`). Once `Driver Agent` posts a job into the room, the factory plans, implements, statically validates, executes unit tests, reviews against the plan, and loops for up to three build rounds with zero human steering.

## 1. Factory Roster

| Seat | Harness | Model | Responsibility | Mandate File |
| --- | --- | --- | --- | --- |
| **Planner Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Turns incoming jobs into 2–5 numbered, testable steps scoped to factory limits | [`mandates/planner.md`](mandates/planner.md) |
| **Builder Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Writes self-contained Python + `unittest` tests; ships full revised builds on Fix rounds | [`mandates/builder.md`](mandates/builder.md) |
| **Tester Agent** | `band-sdk` `LangGraphAdapter` | none (deterministic) | AST allowlist/safety gate + isolated `python -I -X utf8 -m unittest` runner | [`mandates/tester.md`](mandates/tester.md) |
| **Checker Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Audits code + test output against the plan; emits `Fix`, `Pass`, or `Fail` (max round 3) | [`mandates/checker.md`](mandates/checker.md) |
| **Driver Agent** | `band-sdk` `LangGraphAdapter` | none (orchestrator) | Posts one tagged job mentioning Planner Agent and exits `0` on `Pass` / `1` on `Fail` | `run_room.py` |

## 2. How the Autonomous Loop Works

```text
Driver Agent
  │  "Job: <task> (run <6-hex-tag>)."  @Planner Agent
  ▼
Planner Agent (Kiro / minimax-m2.5)
  │  "Stage 1: ... (run <tag>)"  @Builder Agent
  ▼
Builder Agent (Kiro / minimax-m2.5)  ◄─────────────────────┐
  │  "Build (run <tag>, round n): ..."  @Tester Agent       │
  ▼                                                         │
Tester Agent (Deterministic AST Gate + unittest)            │
  │  "Tests (run <tag>, round n): PASSED|FAILED|NOT RUN"    │ "Fix (run <tag>, round n):"
  │  @Checker Agent                                         │ (rounds 1 & 2 only)
  ▼                                                         │
Checker Agent (Kiro / minimax-m2.5) ────────────────────────┘
  │
  │  "Pass (run <tag>, round n): ..."  OR  "Fail (run <tag>, round 3): ..."
  ▼
Planner Agent (calls band_no_reply) + Driver Agent (closes run, exits 0 or 1)
```

## 3. Design & Guardrail Decisions

1. **Fail-closed tool permissions (`band_tools_only`)**: Every Kiro seat runs with `--workspace-trust=untrusted`. The permission resolver approves only Band MCP tools (`allow_once`) and refuses shell commands, file reads, and file edits so agents collaborate purely through room handoffs.
2. **Run-tag isolation**: Every job gets a random 6-character hex run tag (`uuid4().hex[:6]`). `Tester Agent` and `Driver Agent` ignore messages from other tags or duplicate `(tag, round)` pairs so stale room history can never trigger a false pass.
3. **Deterministic test gate between Builder and Checker**: LLMs never self-report whether tests pass. `Tester Agent` executes `python -I -X utf8 -m unittest discover -v` inside an isolated per-run folder with a stripped environment and 60-second timeout, and overrides exit code `0` to `FAILED` if zero tests were discovered.
4. **Instruction-hashed Kiro workspaces**: `kiro_seat.py` names each seat's working folder after the SHA-256 hash prefix of its mandate so any prompt change starts a fresh session rather than resuming stale Kiro context.
5. **Bounded retry budget**: `Checker Agent` can return a build to `Builder Agent` at most twice (rounds 1 and 2). After round 3, it closes the stage with `Fail` instead of looping indefinitely.

## 4. Known Scope Constraints (Before Multi-Stage Isolated Docker Runs)

The current `kiro_seat.py` and `tester.py` safety envelope restricts builds to a **single Python file of ≤ 100 lines** using 15 standard-library modules (no files, network, threads, or external packages). That works well for algorithmic and unit-tested logic tasks, and is safe to run without Docker. To complete multi-file isolated service stages (`stage-1/` .. `stage-4/` with `Dockerfile` and HTTP/API requirements), replace the single-file tester gate with a containerized workspace runner and remove the 100-line / stdlib cap from the seat mandates.

## 5. Run Results & Cost Accounting

> Replace the `[FILL FROM YOUR RUN]` values below using `room.json` and `python -m harness usage` before submitting. Do **not** estimate or leave placeholders in your final submission.

- **Final stage reached**: `[FILL FROM YOUR RUN: e.g., stage-1]`
- **Total autonomous runs**: `[FILL FROM YOUR RUN]`
- **Total wall-clock time**: `[FILL FROM YOUR RUN]`
- **Total tokens used**: `[FILL FROM YOUR RUN — see usage.json]`
- **Total spend (USD)**: `[FILL FROM YOUR RUN — see usage.json]`
- **Band room export**: `room.json` (`[ADD AFTER EXPORTING FROM BAND DESKTOP]`)
- **Usage export**: `usage.json` (`[ADD AFTER RUNNING: python -m harness usage]`)

### Per-Seat Usage

| Seat | Model | Turns | Input Tokens | Output Tokens | Spend (USD) |
| --- | --- | --- | --- | --- | --- |
| Planner Agent | `minimax-m2.5` | `[FILL]` | `[FILL]` | `[FILL]` | `[FILL]` |
| Builder Agent | `minimax-m2.5` | `[FILL]` | `[FILL]` | `[FILL]` | `[FILL]` |
| Checker Agent | `minimax-m2.5` | `[FILL]` | `[FILL]` | `[FILL]` | `[FILL]` |
| Tester Agent | none (rule-based) | `[FILL]` | 0 | 0 | $0.00 |
| Driver Agent | none (orchestrator) | `[FILL]` | 0 | 0 | $0.00 |

## 6. Bad Results Caught & Fixed Autonomously

> Copy concrete examples directly from your exported `room.json` where `Tester Agent` returned `FAILED`/`NOT RUN` or `Checker Agent` returned `Fix` and `Builder Agent` resolved the issue in round 2 or 3.

| Run Tag | Round | Caught By | Defect / Failure | How It Was Fixed | Final Verdict |
| --- | --- | --- | --- | --- | --- |
| `[FILL]` | `[FILL]` | `[Tester / Checker]` | `[FILL verbatim test error or review finding]` | `[FILL change made by Builder Agent]` | `[Pass / Fail]` |

## 7. How to Reproduce

```bash
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows:     .venv\Scripts\activate
pip install -r requirements.txt

cp agent_config.example.yaml agent_config.yaml
# Fill room_id and all 5 agent credentials from app.band.ai

python check_connections.py planner builder tester checker driver
python run_room.py --kiro --job "your task description"
```

Note: always pass `--kiro`. Running `run_room.py` without `--kiro` falls back to the non-AI scripted smoke test in `seats.py`.
