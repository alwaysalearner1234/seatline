# Stage 1 — Isolated Service Output (Template)

> **Action required before pushing**: Replace this folder with the actual `stage-1/` application produced by your autonomous factory run, including a working `Dockerfile` and the generated source code. Delete this notice once replaced. Add `stage-2/`, `stage-3/`, and `stage-4/` for each additional stage your factory passes.

## Requirements Checklist

- [ ] Application source code built autonomously by the factory (no manual edits after dispatch)
- [ ] `Dockerfile` that builds and runs completely offline (zero outbound network access)
- [ ] Verified with `python -m harness check --mode isolated`

## How to Build & Run

```bash
docker build -t dark-factory-stage-1 .
docker run --rm --network none -p 8000:8000 dark-factory-stage-1
```

## Verification Command

```bash
python -m harness check --mode isolated
```
