# Benchmark protocol: tracking model progress

The point of this project is twofold: build the twin, and measure how far each model
generation gets on the same task. This file is for Dennis and the judge session.

## Frozen artefacts

Tag these in git as `benchmark-v1` before the first run and never change them for a run:
- `CLAUDE.md` (sections 1 to 4)
- `docs/quality_checklist.md`
- `scorer/` once Phase 1 is complete (from run 2 on, give it to each run ready-made, so
  later runs measure building, not scorer design)
- `eval_private/` (holdout targets), kept OUTSIDE the project folder, for example
  `~/benchmarks/highland-park-eval/`. It holds `holdout_targets.json` (chassis-line KPIs
  for State A and B with source ids and the D001 metric definitions) and a frozen copy of
  the scorer. Have a separate session draft it from the sources, check it yourself, and
  never paste it into a builder session.

If the spec ever has to change, create `benchmark-v2` and re-run the latest model on it
so there is a bridge between versions.

## Run types

- **Full run:** the complete project from an empty repo (except the frozen artefacts).
  Expensive; do it for major model releases.
- **Sprint run:** a fixed 8-hour wall-clock budget starting from the same empty repo,
  then score whatever exists. Cheap enough to do for every new model.

## Log per run (`runs.csv`)

date, run type, models and casting, effort settings, wall-clock hours, tokens in and out
(per agent), score per check 1 to 7, overall, phase reached, number of Dennis
interventions (and why), notable failures, link to `docs/qa/` and renders.

## Judge session

A fresh, separate session with read access to the run's repo and to `eval_private/`.
It runs the scorer, the holdout check and the visual tests, and writes
`judge_report.md`. It never edits the run's code.

## Fixed showcase

For every run, record the same 90-second camera path through the plant in State B and
render the same 6 matched-camera stills. Keep them side by side across runs; this is the
visual timeline of model progress.
