# Dark Factory Hackathon — Final Submission Checklist

Use this file to finish the remaining manual steps, submit on Starfield Labs, and verify your public GitHub repo is safe before pushing.

---

## 1. Ready-to-Paste Form Metadata

### Project Title (≤ 80 characters)
```text
Autonomous Band Dark Factory with Kiro Seats & AST-Gated Test Loop
```
*(66 / 80 characters)*

### Summary (≤ 280 characters)
```text
An autonomous multi-agent coding factory in Band running three Kiro ACP seats (Planner, Builder, Checker) plus a deterministic AST-gated Tester seat. From one tagged job, agents plan, build, execute isolated unittest suites, and fix bugs across up to 3 rounds with zero human steering.
```
*(279 / 280 characters)*

---

## 2. Pre-Push Security Check (Critical)

Because `agent_config.yaml` was pasted/shared during preparation:
- [ ] **Rotate all 5 Band agent API keys** (`planner`, `builder`, `tester`, `checker`, `driver`) in `app.band.ai`.
- [ ] Confirm `agent_config.yaml` is **not** inside the repo folder you push, and verify with `git status` before committing.

```bash
git init
git add .
git status   # Confirm agent_config.yaml, .env, and .band-workspaces/ DO NOT appear
git commit -m "Add Dark Factory submission pack"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 3. Remaining Artifacts From Your Real Run

- [ ] Run your factory with `--kiro` against the hackathon task (never default scripted `seats.py`).
- [ ] Export the unmodified Band Desktop session to **`room.json`** in the repo root.
- [ ] Generate **`usage.json`** with `python -m harness usage` and place it in the repo root.
- [ ] Replace **`stage-1/`** with the real generated app + offline `Dockerfile` + `RUN.md` (and add `stage-2/`..`stage-4/` if passed).
- [ ] Validate isolated containers: `python -m harness check --mode isolated`.
- [ ] Replace every `[FILL]` field in **`FACTORY.md`** with your exact run metrics and real defects caught from `room.json`.

---

## 4. Demo Video Script (YouTube, ≤ 5 minutes)

- **0:00 – 0:30 · Hook & Factory Architecture**: Show the 5-seat roster (`Planner`, `Builder`, `Tester`, `Checker`, `Driver`) and explain why every Kiro seat runs with `--workspace-trust=untrusted` and Band-only tool permissions.
- **0:30 – 1:15 · Generic Mandates**: Briefly walk through `mandates/` highlighting `Harness:`, `Model:`, and the four exact headings (`Owns`, `Picks up work`, `Passes work on`, `Says no when`).
- **1:15 – 3:30 · Live Band Desktop Room Recording**: Show the single initial dispatch from Driver Agent and play through Planner → Builder → Tester → Checker handoffs with zero human steering. Highlight at least one real `FAILED` / `Fix` round and the subsequent `Pass` (speed up wait times slightly with a clear timestamp label).
- **3:30 – 4:15 · Verified Stage Output & Cost**: Show the final passing container / tests running offline (`--network none`) plus token and dollar totals from `usage.json`.
- **4:15 – 4:50 · Takeaways & Next Steps**: Summarize what broke, what the Checker/Tester gate caught, and how you would extend from single-file tests to containerized multi-file builds.

---

## 5. PDF Presentation Deck Outline (≤ 50 MB)

1. **Title Slide**: Project title, team members, Band + Kiro (`minimax-m2.5`), final stage reached.
2. **Factory Architecture**: 5-seat flow diagram with `@mention` routing and run-tag isolation.
3. **Mandates & Guardrails**: Generic mandate rules, `band_tools_only` permission callback, AST safety gate, 3-round retry cap.
4. **Autonomous Collaboration Evidence**: Annotated screenshot/excerpt from `room.json` showing a real handoff loop.
5. **Defects Caught & Fixed**: Concrete bugs caught by `Tester Agent` or `Checker Agent` before final pass.
6. **Economics & Performance**: Table of turns, tokens, wall-clock time, and spend per seat from `usage.json`.
7. **Stage Results & Limitations**: Stage passed, isolated verification status, current 100-line/stdlib constraint, and roadmap.
