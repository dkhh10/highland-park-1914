# Handoff (2026-12-22)

State of `main` at the time of writing: D246. Full history is in `docs/decisions.md` (D001 to D246) and `docs/status.md`. This file is the short version. Numbers are as measured; where something was not measured it says so.

## 1. What works and must not be broken

| Thing | Latest measured value | How to check |
|---|---|---|
| Check 1 historical fit | 82.4 PASS | `npm run -s score -- --skip-ui` |
| Check 3 causal plausibility | 99.7 PASS (1 known failure line) | same |
| Check 7 sourcing | 100 PASS; leakage 0 hits, 2 allowlisted | same |
| Check 5 interaction | 100 in round 19; 13/13 on main before the glazing merge | `npm run check:ui` |
| Tests | 1301 passed, 3 skipped | `npx vitest run --maxWorkers=2` |
| Tour hash | `5e1760b2…d557e04` | `npm run -s tour:hash` |
| Bake inputs | 94 of 94 match the shipped lightmaps | `npx tsx world/tools/check_bake_inputs.ts` |
| Frame time (D171) | 12.87 to 12.91 ms on main before the glazing merge, gate 13.5 | interleaved runs with a control |
| Check 4 lifelike visuals | **14.8 FAIL** in round 19 (photo rubric 1.98, tour rubric 2.34, fool rate 0 %) | QA round |

Not established on the current `main`: `check:ui` failed twice on the glazing branch at load averages of 130 to 270 (two wall-clock tests) and D171 was not run. Both are owed on a quiet machine (D245). Check 6 was not measured in round 19.

Rules that protect the above:
- Never edit `scorer/` or `scorer/ui/fixed_points.json`. No KPI target under `sim/`, `ui/`, `world/`, `assets/`. Builders never read `eval_private/`, `docs/predictions/` or the two holdout evidence files.
- Any change to a bake input (materials library, `gen_textures.py`, lighting JSON, geometry) makes `check_bake_inputs` fail until a re-bake. Queue such changes as patches in `world/lighting/rebake_queue/` and bake them together.
- No appearance value may be fitted to the eight matched photos (D217 r2, D223). Critic notes name faults, never targets.
- `check:photo` fails on `main` only because the R108 reference is stale; fixing it is a scorer-side re-pick reserved for Dennis.

## 2. What was tried for check 4 and what each attempt gained

The scored rubric has not moved since round 19 (no QA round was run since). Development changes were judged by blind X/Y rounds; a change counts as rubric progress only above ±0.2. **None reached it.**

| Attempt | Blind result (branch minus main) | Other measured gain |
|---|---|---|
| Path-traced reference renderer | −0.03 | none; not shipped |
| Scanned CC0 materials | +0.02 | merged |
| Clutter and far-field props | +0.01 | merged |
| Print-mode (1914 photo) rework | 0.00 | photo fixed points pass on 3 of 4 references |
| Depth / distance falloff | +0.04 (6 of 6 views) | merged |
| Crowd r38 (two rounds) | +0.01, +0.04 (7 of 7) | merged |
| Crowd r39 hair rule | −0.01, lost 3–5 | not merged; white torn patches at nape and ears |
| Crowd r39b cloth, hands, braces | +0.06 (4–0–4) | merged |
| Combined re-bake (D237) | not a blind round | daylight factor measured at 1.19 % |
| Season factor (D240) | skipped under D231 | flash plates +0.4 to +0.8 grey levels; base assumption later found wrong (D243) |
| Per-instance crowd culling | pixel-identical | −0.29 to −0.49 ms frame time |
| Glazing and deck re-bake (D245) | 0.00 (1–1–6) | daylight factor 1.19 % → 2.10 %, inside the period range |

Every blind critic named the men as what gives the image away: mannequin faces, helmet hair, oversized claw hands, flat white shirts, figures passing through each other. Lighting and material rounds changed the scores of images by hundredths.

## 3. Dead ends and what I would do differently

- **Dead ends:** the path tracer as a route to realism (cost without a visible gain); the r39 hair rule; fitting anything by eye to the matched photos (forbidden, and it produced the unsourced pane spread and whitewash values that later had to be marked or withdrawn); tuning lighting further while the people stay as they are.
- **Many small sourced corrections do not add up to rubric progress.** Ten blind rounds in a row landed inside the noise band. I would stop spending GPU days on lighting and spend them on the characters: faces, hair, hands and cloth of the two or three men nearest the camera in each matched view, built as near-camera hero figures rather than as improvements to the instanced crowd.
- **Run a scored QA round earlier.** Round 20 was deferred until "the stack settles", so the only scored number is ten days old.
- **The machine was the bottleneck, not the work.** One GPU job at a time, and other sessions on the same Mac pushed the load to 200: a 6 h bake took 12 h and wall-clock checks became unusable. I would bake overnight on a quiet machine and never plan a frame-time test in a shared session.
- **A check that does not hash its inputs is not a check.** The roof glass shipped at half its sourced transmission because the bake-input check did not cover the material library (fixed in D245).
- **Read the source's structure before using a number from it** (D243: the exposure table's base light and the "70 rpm" shaft were both misread once).

## 4. Build, run, render, bake (real durations on this 24 GB Mac)

- Install and run: `npm install`; `npm run dev` (Vite dev server); `npm run build:ui` (about 1 min).
- Checks: `npm run -s typecheck` (under 1 min); `npx vitest run --maxWorkers=2` (3 to 5 min quiet, longer under load); `npm run -s score -- --skip-ui` (about 5 min; starts a headless Chrome even with `--skip-ui`); `npm run check:ui`, `npm run check:photo` (need a quiet machine).
- Render matched plates: `sh renders/dev/light/glazing55/scripts/render_plates.sh` renders the 8 views for a git ref from a detached worktree; `pairs.ts` and `farfield_mean.ts` beside it make the side-by-side pairs and means. Single views: `npm run render`. Eight plates take 7 to 10 min per build under load.
- Bake: `sh world/blender/bake_all.sh` (shop, all parts, then finalize and the floor-reflection table) and `sh world/blender/bake_johnr.sh`. Quiet machine: shop about 5.2 h (bg 68 min, inst parts 40 to 47 min each, floor 26 min, floor reflections 62 min), John R about 1.1 h in parallel. Under load from other sessions the last bake took 12 h. Blender runs with `-t 4`, each process under 8 GB.
- GPU, Blender and browser work is serialised by `build/d171/LOCK` (released at handoff). After a visible merge: `sh tools/progress_snapshot.sh <label>` then `npm run report:progress` (not done for the glazing merge).

## 5. Open branches

| Branch | Contains | State |
|---|---|---|
| `crowd-r40` (1805c4a4, parked) | hairline, waistband, collar, skin AO, cap sizes tied to the sourced head-size range; includes main up to D245 | built twice (60 min per full character build under load) and 8 plates rendered main vs branch (10 and 7 min) in `renders/dev/crowd/r40` of its worktree. Trousers under braces at rest 9 against 88 on main; who-check clean. **Not ready:** by the builder's own account the nape, temple hairline, hands, armpit slots and collars are not visibly fixed; per-view means moved under 0.1 grey level. One test fails (stale face-registration report), penetration check stopped, no blind round, D171 and check:ui not run. Resume: rerun `check_face_registration.py` with `--out renders/dev/crowd/r21/face_registration.json`, then `check_workers.py`, then vitest |
| `mach-shaftspin` (7c50d858) | rotating line shafts, pulleys and belts at 175 rpm (estimate), `?shaftspin=0` off-switch | code and tests pass (1321); never compiled on a GPU or seen on screen |
| `light-exposure58` (a7d1870e) | exposure rule redone per D243 and D246, off-switch `?exposure=season54`, runbook script | code and tests pass (1317); nothing rendered; expected to darken daylight parts of flash plates by about 0.3 log10, so it needs plates and a blind round |
| `light-print48` worktree | 16 uncommitted files from an earlier frame-time probe | left untouched; not mine to judge |
| older unmerged branches (`crowd-pass12`, `fe-pathtrace`, `join-45`, `light-pass26/27`, `mach-pass25/26`, others) | superseded experiments | not reviewed for this handoff |

Queued for the next re-bake (D244): broken wired panes stay in the sash, wall-sash painted and broken shares to 0, the obscured lowest pane row on the John R ground storey. Reserved for Dennis: the `benchmark-v1` tag, scorer changes, the holdout, downloads, pushes (`main` is ahead of origin by the glazing merge and D245, D246 and this file).
