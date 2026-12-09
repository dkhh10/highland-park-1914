# Status

Phase: 2 (slice 1, magneto line), simulation part. Phase 1 (scorer first) was completed and
merged on 2026-12-08; round 01 is in `docs/qa/round-01.md` (overall 12.3, as expected:
no magneto scenario could load before the estimates existed). Phase 1 started 2026-12-08 under D005 (mission command: Dennis delegated
the open decisions; D001, D003, D004 adopted, D006 added).

## Work block 1 (2026-12-08)

Done:
- Git repo initialised; baseline commit `32cb701` holds the spec exactly as received
  (candidate for the `benchmark-v1` tag, which is Dennis's to set). Phase 0 research is
  committed on `main` after it.
- S001 (Arnold & Faurote 1915) stored locally: `docs/reference/S001/` (see
  `docs/reference/README.md`). OCR is poor; page images are the authority.
- Decisions: D002 (model routing), D003 (holdout is not blind; procedure adopted),
  D001 (metric definitions, PROPOSED), D004 (operation-time gap, PROPOSED).
- Eight role definitions in `.claude/agents/` (registered as agent types during the session).
- Interface v0.1 for parameter tables: `docs/interfaces/params_schema.md`.
- Research delivered: `docs/research/` (magneto, chassis, D001 evidence, two KPI evidence
  files, architecture) and `sim/params/` (four tables, inputs only, data not code).

Main research findings:
- Every headline number in S001 is labour time per unit; "93 minutes" is labour per chassis
  on the record day of 29/30 April 1914, not an interval and not a lead time.
- S001 prints no time per operation for the magneto or chassis line, and no work spacing on
  the moving lines (D004).
- No source gives a complete input-plus-output picture for September 1913 or April 1914:
  State A output is from August 1913; the State B operation list and chain speed are from
  about June 1914 (D001).
- No magneto figure is dated September 1913; the magneto operation list is not in S001.
- The six-storey buildings W/X were under construction in both states (ground broken July
  1913, complete about 20 August 1914); all in-scope production ran in the old plant.
- The S001 fold-out plant plan is cut off in this scan; the building and floor of the
  magneto line and the exact position of the chassis lines are not sourced yet.

## Agent run log

| # | Date | Role / task | Model | Effort | Tokens (measured, total) | Outcome |
|---|------|-------------|-------|--------|--------------------------|---------|
| 1 | 2026-12-08 | Historian: magneto line params + KPI evidence | Opus | high | 216k, 12 min | Delivered; accepted pending audit |
| 2 | 2026-12-08 | Historian: chassis assembly params + KPI evidence | Opus | high | 253k, 12 min | Delivered; lead spot-checked pp.136, 139, 142: correct |
| 3 | 2026-12-08 | Historian: D001 evidence, primary and secondary | Opus | high | 225k, 13 min | Delivered; 2 billed Firecrawl calls; Hounshell read from a doubtful online copy, to be re-verified |
| 4 | 2026-12-08 | Historian: architecture, site plan, layout | Opus | medium | 262k, 13 min | Delivered; loc.gov and HathiTrust blocked; 1 billed Firecrawl call |
| 5 | 2026-12-08 | Historian: reference photo set, camera estimates | Opus | medium | 318k, 18 min | Delivered: 54 entries, 46 public-domain files local; no public-domain State A chassis photo |
| 6 | 2026-12-08 | Audit: quote verification and leakage check of param tables | Sonnet | medium | 164k, 4 min | 90 entries checked: no wrong value, no missing quote; 2 `kind` mislabels and 3 minor points, all fixed by the lead; blind re-extraction of chassis ops 10 to 20 matched 11 of 11 (`docs/qa/phase0_param_audit.md`) |
| 7 | 2026-12-08 | Housekeeping: merge proposed sources into `docs/sources.md` | Sonnet | medium | about 60k (agent's estimate) | Done: 28 entries added, 39 total, duplicates merged, all cited ids resolve |
| 8 | 2026-12-08 | Sim engineer: Phase 1, DES core + scorer, round 01 (own worktree) | Opus | high | 330k, 28 min | Delivered and merged (cherry-picked; worktree and branch removed). 82 tests pass. Round 01 overall 12.3; check 7 at 73.8; leakage scan found one real leak in a table quote (fixed by the lead) |
| 11 | 2026-12-08 | Sim engineer: Phase 2 sim, wire magneto scenarios, calibration script, round 02 | Opus | high | 300-400k (agent's estimate) | Delivered on `main`. 122 tests pass. Round 02 overall 40.0. The lead's `git add -A` swept part of this agent's uncommitted work into an unrelated commit (`aed4c91`); content is intact, lesson: stage explicit paths while agents work in the main tree |
| 12 | 2026-12-08 | Housekeeping: merge sources S130-S148, index the ground plan and the Colvin photo | Sonnet | medium | 109k, 1 min | Done. Six ids in the old proposal table of `d001_evidence.md` (S108-S110, S112, S113, S115) still do not resolve |
| 13 | 2026-12-08 | Browser fetch of Engineering Magazine pages via HathiTrust UI | Sonnet | medium | 94k, 4 min | Partial: seq 743-753 and the chassis-lines plan; then HathiTrust blocked the traffic as automated. Stopped; not retried. Google Books shows no preview from Dennis's location. Dennis is handing the manual fetch to an intern |
| 9 | 2026-12-08 | Historian: magneto bill of materials, operation reconstruction, blind bottom-up time and geometry estimates | Opus | high | 300-400k (agent's estimate) | Delivered, NOT yet reviewed by the lead. Bottom-up work content about 600 s per magneto (bench and 1913 line alike), about 505 s on the 1914 line; proposed sources S130-S138 not merged yet |
| 10 | 2026-12-08 | Historian: find Engineering Magazine 1914 serial, American Machinist 1913, intact plans | Opus | medium | 310k, 20 min | Delivered, NOT yet reviewed. S001 is a near-verbatim reprint, so the magazine repeats the same doubtful numbers; Colvin 1913 found (stationary method, shifts, one public-domain State A chassis photo); plans need manual HathiTrust fetch; 10 billed Firecrawl calls; proposed sources S140-S148 not merged yet |
| 14 | 2026-12-09 | QA critic: independent review of the State B magneto inputs | Opus | high | 225k, 13 min | Delivered: `docs/qa/review-02-magneto-inputs.md`; led to D008 |
| 15 | 2026-12-09 | Historian: layout from the Feb 1914 ground plan; Ford Factory Facts read | Opus | medium | about 470k incl. its sub-agent (agent's estimate) | Delivered: `docs/research/architecture.md` revised (scaled coordinates, final/motor/transmission assembly placed), photo index R058-R107. Local Factory Facts copy dates from 1916. Proposed confidence changes to `chassis_B.json` not yet applied |
| 16 | 2026-12-09 | Sim engineer: worker host, browser parity, view(), diagnostics, interfaces v0.2 | Opus | high | 322k, 18 min | Merged (`5e47097`). Parity identical Node vs Chrome worker on all three magneto scenarios |
| 17 | 2026-12-09 | Machinery builder: magneto line, flywheel stages, tools, props (49 assets) | Opus | medium | 296k, 20 min | Merged (`b4ea0e3`). Flat-shaded first pass, uncompressed 11 MB, most dimensions estimated |
| 18 | 2026-12-09 | Historian: re-examination of the magneto inputs | Opus | high | 190k + about 143k sub-agent, 23 min | Adopted as D009 (`ca8db35`). Work content A 604.8 -> 510.8 s, B 503.9 -> 380.0 s |
| 19 | 2026-12-09 | Environment builder: machine shop shell, plant.json, frame and layout loader | Opus | medium | 314k, 23 min | Merged (`f57490a`). R001 does not match the modelled roof; shop structure about 90 % estimated |
| 20 | 2026-12-09 | Sim engineer: scenarios for D009, stage table, sim API v0.3, CAL-03 | Opus | high | 243k, 10 min | On main. CAL-03 not converged (all three on bounds): A +25 %, B -17 %, B_early on target because the chain sets it |
| 21 | 2026-12-09 | QA critic: round 03 and audit of D009 | Opus | high | 164k, 11 min | Round 03 overall 47.0; D009 (d) rated motivated (mild) -> D010 |
| 22 | 2026-12-09 | Historian: magneto line location and shop interior | Opus | high | 354k, 12 min | `docs/research/magneto_location.md`; shell too tall, ridges north-south in the SE block |
| 23-27 | 2026-12-09 | Frontend, crowd, sim engineer (segments), environment pass 2, historian (D010) | Opus | medium/high | not final | Interrupted by suspension; see handoff notes |

Lead session (Fable, high): setup, decisions, interfaces, review. Token use not measured
from inside the session; read it from the session cost report.

## Latest scores

Round 03 (`docs/qa/round-03.md`, scope: magneto line, sim only), next to round 02:

| Check | Round 02 | Round 03 | Note |
|---|---|---|---|
| 1 Historical fit (average / lowest KPI) | 54.5 / 0 FAIL | 82.2 / 62.1 PASS | weak pass, see below |
| 2 Holdout | judge only | judge only | |
| 3 Causal plausibility | 85.7 FAIL | 100 PASS | browser parity measured in Chrome, seed 1 only |
| 4 Visuals, 5 Interaction, 6 Performance | 0 | 0 | not built |
| 7 Sourcing | 100 | 100 | 420 of 420; estimates 70.5 %; leakage 0 hits |
| Overall (builders) | 40.0 | 47.0 | |

Why the check-1 pass is weak (D010): CAL-03 sits on all three bounds like CAL-02 (not
converged); at neutral pace the fit would fail; the March 1914 scores of 100 only reflect
the estimated 18 in pitch; with that pitch State B cannot reach its sourced output; A is
+25 % and B is -17 % at the fitted pace. Round 03 was scored WITH both-sides working in
1914; D010 (b) withdraws that as the baseline, so the next round will score lower.
Slice 1 gate: not passed (checks 4 to 6).

## Handoff notes (state at suspension, 2026-12-09)

- Public repository: https://github.com/dkhh10/highland-park-1914, `main`, last pushed at
  `c30726a`. Push only when Dennis says so. Not public by rule: `docs/reference/**/raw/`,
  `docs/reference/restricted/`, `eval_private/`, `.claude/worktrees/`.
- Decisions D008 (CAL-02 not converged), D009 (inputs revised on evidence), D010 (result
  accepted with the miss; both-sides back to sensitivity; chassis worker parameters not
  fitted) were added today. Interfaces: `sim_api.md` v0.3, `world_scene.md` v0.2 (§12),
  `ui_state.md` v0.1.
- Five agents were interrupted by the suspension and told to checkpoint. Their work is in
  git worktrees under `.claude/worktrees/`; each should have a `HANDOFF.md` and a WIP
  commit. Check `git worktree list` and each branch before restarting anything:
  - frontend (`worktree-agent-a238673727222c71b`): viewer shell, UI, check:ui, check:perf.
    Built against sim API v0.2; must be moved to v0.3 (worker-state names, bottleneck
    fields) and later v0.4 (segments).
  - crowd builder (`worktree-agent-a50529f76ad3ca5b2`): workers, clips, anim_map.
  - sim engineer (`worktree-agent-aa315a6afb959bcdc`): addSegment/removeSegment per the
    lead's rulings, scorer hygiene (explicit `--round` flag, leakage scan over `assets/`
    with a reviewed allowlist), initial `worker.state` events.
  - environment builder, second pass (`worktree-agent-af127bf0f5fd64fa4`): machine shop
    corrected per `docs/research/magneto_location.md` (lower roof, north-south ridges in
    the south-east block, shafting, lamps), matched cameras.
  - historian for D010, in the main checkout, uncommitted: one-sided baseline in
    `sim/params/magneto_B.json`, both-sides table as sensitivity, two leak phrases
    removed, measurement protocol for the July 1914 photos, sources for worker
    variability. See `docs/research/HANDOFF_d010.md` if present; if `sim/params/` is
    dirty and inconsistent, revert it and rerun the task.
- Merged worktrees that can be removed: `agent-a3d7bc559e3830f02`, `agent-a4402b7d91cc62587`,
  `agent-a66616d868f6cf753`.
- Assets are a flat-shaded first pass: no textures, machinery uncompressed (gltfpack not
  installed; `world/blender/compress_assets.sh` is ready).

## Next steps
1. Collect the five interrupted runs: review, finish or restart, merge one at a time with
   tests, parity and the leakage scan after each merge.
2. After the D010 parameter change: sim engineer adds the sensitivity run and the new
   leakage patterns, CAL-04, then QA round 04 (QA critic, `--round`).
3. Slice 1 in 3D: lighting and materials pass (textures, lightmaps, 1914 photo mode),
   matched-camera renders, frontend integration of real assets, checks 4, 5, 6 wired
   into the scorer, QA visual round with renders in `renders/round-NN/`.
4. Decide how "at least 20 reference photos" (check 4) applies to slice 1, which has
   about five magneto photos (lead decision, D-entry).
5. Slice 2 preparation: chassis worker variability from an outside source (D010 d),
   holdout file by a separate session (D003).
6. When the July 1914 Engineering Magazine pages (HathiTrust `mdp.39015011400986`,
   seq 581 to 583) arrive: do not open them before the protocol
   `docs/research/protocol_em_july1914_photos.md` is committed; then measure per protocol.

## Open questions for Dennis
None that block work (D005). For information only:
- The `benchmark-v1` tag is unset; baseline commit is `32cb701`.
- The holdout file for `eval_private/` must be drafted by a separate session (D003);
  `docs/research/d001_evidence.md` section 5 lists the candidate values and their dates.
- Manual download wanted most: Engineering Magazine July 1914, HathiTrust
  `mdp.39015011400986` seq 581 to 583 (three pages; automated access is blocked). They decide
  sides worked, pitch and carriers on the 1914 magneto line.
