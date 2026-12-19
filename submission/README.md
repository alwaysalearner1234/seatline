# Autonomous Band Dark Factory

An autonomous multi-agent coding factory built for the **Starfield Labs Dark Factory Hackathon** using **Band** (`band-sdk` + Band Desktop) and **Kiro** (`kiro-cli` ACP v3, `minimax-m2.5`).

**Repository:** https://github.com/alwaysalearner1234/seatline  
**Demo Video:** https://youtu.be/Jq4Zo7I9sEs  
**Presentation:** [`presentation.pdf`](presentation.pdf)

Post one tagged job into a Band room and five agents take over with zero human steering: **Planner** decomposes the work, **Builder** writes Python code and `unittest` tests, **Tester** statically validates and runs those tests in isolation, **Checker** reviews the build against the plan and triggers up to two fix rounds, and **Driver** closes the stage on `Pass` or `Fail`.

---

## How It Works

```text
Driver Agent
  │  "Job: <task> (run <6-hex-tag>)."  @Planner Agent
  ▼
Planner Agent  (Kiro ACP · minimax-m2.5)
  │  "Stage 1: ... (run <tag>)"  @Builder Agent
  ▼
Builder Agent  (Kiro ACP · minimax-m2.5)  ◄────────────────────┐
  │  "Build (run <tag>, round n): ..."  @Tester Agent          │
  ▼                                                            │
Tester Agent  (Deterministic AST Gate + unittest)              │
  │  "Tests (run <tag>, round n): PASSED | FAILED | NOT RUN"   │ "Fix (run <tag>, round n):"
  │  @Checker Agent                                            │ (rounds 1 & 2 only)
  ▼                                                            │
Checker Agent  (Kiro ACP · minimax-m2.5) ──────────────────────┘
  │
  │  "Pass (run <tag>, round n)"  or  "Fail (run <tag>, round 3)"
  ▼
Planner Agent (band_no_reply)  +  Driver Agent (exit 0 on Pass / exit 1 on Fail)
```

---

## Seat Roster & Mandates

| Seat | Harness | Model | Role | Mandate |
| --- | --- | --- | --- | --- |
| **Planner Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Turns incoming jobs into 2–5 concrete, testable steps | [`mandates/planner.md`](mandates/planner.md) |
| **Builder Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Writes complete Python + `unittest` builds across fix rounds | [`mandates/builder.md`](mandates/builder.md) |
| **Tester Agent** | `band-sdk` `LangGraphAdapter` | none (rule-based) | Runs AST safety gate and isolated `unittest` suite | [`mandates/tester.md`](mandates/tester.md) |
| **Checker Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Audits code + test output; emits `Fix`, `Pass`, or `Fail` | [`mandates/checker.md`](mandates/checker.md) |
| **Driver Agent** | `band-sdk` `LangGraphAdapter` | none (orchestrator) | Posts one tagged job and awaits matching verdict | [`run_room.py`](run_room.py) |

Every mandate in `mandates/` is generic (no task-specific hints) and includes `Harness:`, `Model:`, and the exact required headings: `Owns`, `Picks up work`, `Passes work on`, and `Says no when`.

---

## Safety & Reliability Guardrails

- **Band-only tool permissions (`band_tools_only`)**: Every Kiro seat runs with `--workspace-trust=untrusted`. Shell commands, file reads, file edits, and non-Band MCP calls are automatically denied.
- **Deterministic test execution**: Models never self-report passing tests. `Tester Agent` validates builds via Python's `ast` module, blocks disallowed imports/builtins/OS attributes, and runs `python -I -X utf8 -m unittest discover -v` inside an isolated per-run folder with a stripped environment and 60-second timeout.
- **Run-tag isolation & deduplication**: Each job carries a 6-character hex tag (`uuid4().hex[:6]`). `Tester Agent` and `Driver Agent` ignore stale room messages and duplicate `(tag, round)` builds.
- **Bounded retries**: `Checker Agent` can request at most two `Fix` rounds (rounds 1 and 2) before closing with `Fail` on round 3.
- **Instruction-hashed sessions**: `kiro_seat.py` names each seat's workspace folder after the SHA-256 prefix of its prompt so mandate edits start a clean Kiro session.
- **Cross-platform defaults**: `kiro_seat.py` checks `KIRO_CLI`, then `PATH`, then the Windows per-user install path; `tester.py` sets `SYSTEMROOT` only on Windows.

---

## Prerequisites

- **Python 3.11+**
- **`kiro-cli`** installed and authenticated with access to `minimax-m2.5` (check with `kiro-cli chat --list-models`, or override via `KIRO_MODEL`)
- A **Band** account (`app.band.ai`) with one room and all 5 participants added:
  `Planner Agent`, `Builder Agent`, `Tester Agent`, `Checker Agent`, `Driver Agent`

---

## Quickstart

### 1. Install dependencies

```bash
python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Configure credentials (never commit keys)

```bash
cp agent_config.example.yaml agent_config.yaml
```

Paste your `room.room_id` and each agent's `agent_id` and `api_key` into `agent_config.yaml`. It is listed in `.gitignore` and must never be committed to a public repository.

### 3. Verify all connections

Posts nothing to the room — confirms each agent authenticates cleanly:

```bash
python check_connections.py planner builder tester checker driver
```

### 4. Run the autonomous factory

Always pass `--kiro` for real multi-agent runs:

```bash
python run_room.py --kiro --job "build a token-bucket rate limiter with unit tests"
```

- Exit code `0`: `Checker Agent` returned `Pass` for the matching run tag.
- Exit code `1`: `Fail` after round 3, timeout (900 s), or startup error.

*(Running `python run_room.py` without `--kiro` runs the fixed non-AI smoke test in `seats.py`.)*

### Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `KIRO_CLI` | `PATH` lookup, then `%LOCALAPPDATA%\Kiro-Cli\kiro-cli.exe` on Windows | Path to the `kiro-cli` executable |
| `KIRO_MODEL` | `minimax-m2.5` | Model ID passed to `kiro-cli acp` |

---

## Repository Structure

```text
.
├── README.md                    # Project overview and quickstart (this file)
├── FACTORY.md                   # Architecture, guardrails, cost metrics & defects caught
├── SUBMISSION_CHECKLIST.md      # Form copy, video script, PDF deck outline & push steps
├── presentation.pdf             # 7-slide 16:9 presentation deck
├── mandates/
│   ├── planner.md               # Generic Planner Agent mandate
│   ├── builder.md               # Generic Builder Agent mandate
│   ├── checker.md               # Generic Checker Agent mandate
│   └── tester.md                # Deterministic Tester Agent mandate
├── run_room.py                  # Entrypoint: launches seats, posts tagged job, awaits verdict
├── kiro_seat.py                 # Cross-platform Kiro ACP adapter + Band-only permissions
├── tester.py                    # AST safety gate + isolated unittest runner
├── check_connections.py         # Verifies Band credentials without posting
├── seats.py                     # Fixed-rule non-AI smoke-test seats
├── requirements.txt             # Pinned band-sdk and agent-client-protocol versions
├── agent_config.example.yaml    # Safe credential template (zero live secrets)
├── stage-1/
│   └── RUN.md                   # Template — replace with generated stage output + Dockerfile
├── room.json                    # Add unmodified Band Desktop room export from your real run
└── usage.json                   # Add output of: python -m harness usage
```

---

## Hackathon Verification & Export Commands

```bash
# Export token and spend metrics
python -m harness usage

# Verify isolated stage container(s) offline
python -m harness check --mode isolated
```

Export the unmodified Band room transcript from Band Desktop as `room.json`, replace `stage-1/` with the factory's generated application and offline `Dockerfile` (plus `stage-2/`–`stage-4/` as passed), and populate the `[FILL]` placeholders in [`FACTORY.md`](FACTORY.md) with your measured results.

---

## Current Limitations & Security Note

- **Single-file scope**: `kiro_seat.py` and `tester.py` currently limit generated builds to one Python file (≤ 100 lines) using 15 standard-library modules with no filesystem, network, thread, or subprocess access. Moving to multi-file Docker stages requires replacing the single-file AST runner with a containerized workspace runner.
- **AST filtering is not an OS sandbox**: Static checks reduce risk for trusted code generation, but untrusted LLM output should always run inside an isolated container (`--network none`).
- **Keep secrets out of git**: Never commit `agent_config.yaml`. If a key is ever pasted or exposed, rotate it immediately in Band.
