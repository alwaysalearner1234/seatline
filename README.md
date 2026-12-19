# Autonomous Band Dark Factory

An autonomous multi-agent coding factory built for the **Starfield Labs Dark Factory Hackathon** using **Band** (`band-sdk` + Band Desktop) and **Kiro** (`kiro-cli` ACP v3, `minimax-m2.5`).

**Repository:** https://github.com/alwaysalearner1234/seatline  
**Demo Video:** https://youtu.be/Jq4Zo7I9sEs  
**Presentation:** [`submission/presentation.pdf`](submission/presentation.pdf)

Once given a single tagged job, five agents collaborate inside a Band room with zero human steering: **Planner** creates a numbered plan, **Builder** writes Python code and `unittest` tests, **Tester** enforces an AST safety gate and runs the tests in isolation, **Checker** reviews code and test output against the plan across up to three rounds, and **Driver** closes the stage on `Pass` or `Fail`.

This repository contains:
- **`submission/`** — the clean, push-ready Dark Factory Hackathon submission repository (cross-platform Python factory, generic `mandates/`, `FACTORY.md`, `SUBMISSION_CHECKLIST.md`, `stage-1/RUN.md`, `agent_config.example.yaml`, and 7-slide `presentation.pdf`).
- **Submission Pack Web App (`src/`)** — a local packager UI to browse files, enter measured run metrics (`room.json` / `usage.json`), edit Starfield Labs form copy, export the live 7-slide PDF deck, and download `dark-factory-submission.zip`.

---

## Architecture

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

## Seat Roster

| Seat | Harness | Model | Responsibility | Mandate |
| --- | --- | --- | --- | --- |
| **Planner Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Breaks jobs into 2–5 concrete, testable steps | [`submission/mandates/planner.md`](submission/mandates/planner.md) |
| **Builder Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Ships complete Python + `unittest` builds | [`submission/mandates/builder.md`](submission/mandates/builder.md) |
| **Tester Agent** | `band-sdk` `LangGraphAdapter` | none (rule-based) | Runs AST allowlist gate + isolated `unittest` | [`submission/mandates/tester.md`](submission/mandates/tester.md) |
| **Checker Agent** | `kiro-cli acp` (`v3`, `untrusted`) | `minimax-m2.5` | Reviews code + output; emits `Fix`, `Pass`, or `Fail` | [`submission/mandates/checker.md`](submission/mandates/checker.md) |
| **Driver Agent** | `band-sdk` `LangGraphAdapter` | none (orchestrator) | Posts tagged job and waits for matching verdict | [`submission/run_room.py`](submission/run_room.py) |

---

## Quickstart (Running the Factory)

```bash
cd submission

python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt

cp agent_config.example.yaml agent_config.yaml
# Add your room_id and all 5 agent credentials from app.band.ai

python check_connections.py planner builder tester checker driver
python run_room.py --kiro --job "build a token-bucket rate limiter with unit tests"
```

Always pass `--kiro` for model-powered multi-agent runs (without it, `run_room.py` uses fixed smoke-test rules in `seats.py`).

### Before Submitting to Starfield Labs

1. **Keep secrets out of git**: never commit `agent_config.yaml` (and remove any temporary credential attachments before making a repo public). Rotate exposed keys in Band.
2. **Add real run outputs**: export unmodified `room.json` from Band Desktop, generate `usage.json` (`python -m harness usage`), replace `submission/stage-1/` with your generated app and offline `Dockerfile`, and validate with `python -m harness check --mode isolated`.
3. **Fill real metrics**: replace `[FILL]` entries in [`submission/FACTORY.md`](submission/FACTORY.md) and re-export `presentation.pdf` with your measured numbers.
4. **Record demo video**: upload a ≤ 5-minute YouTube recording showing the Band Desktop room handoffs (outline in [`submission/SUBMISSION_CHECKLIST.md`](submission/SUBMISSION_CHECKLIST.md)).

---

## Guardrails & Limitations

- **Fail-closed tool permissions**: Kiro runs with `--workspace-trust=untrusted` and `band_tools_only`, refusing shell, file, and non-Band MCP tool calls.
- **Cross-platform paths**: `kiro_seat.py` checks `KIRO_CLI`, then `PATH`, then Windows `%LOCALAPPDATA%`; `tester.py` sets `SYSTEMROOT` only on Windows.
- **Run-tag isolation & bounded retries**: 6-char hex run tags prevent stale verdicts; `Checker Agent` allows at most 2 `Fix` rounds before closing with `Fail`.
- **Current scope limit**: builds are currently capped at 1 Python file (≤ 100 lines) and 15 stdlib modules. AST filtering lowers risk but is not an OS sandbox — use Docker (`--network none`) for untrusted generated code.
