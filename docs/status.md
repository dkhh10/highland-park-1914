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

Lead session (Fable, high): setup, decisions, interfaces, review. Token use not measured
from inside the session; read it from the session cost report.

## Latest scores

Round 02 (`docs/qa/round-02.md`, commit `9b5ec66`, scope: magneto line, sim only):

| Check | Score | Pass | Note |
|---|---|---|---|
| 1 Historical fit | 54.5 | FAIL | State A 62.6 / 75.2 / 75.1 (throughput, labour, interval); March 1914 start-up 84.5 / 76.5 / 76.7; State B 40.3 / 0 / 0 |
| 2 Holdout | judge only | - | |
| 3 Causal plausibility | 85.7 | FAIL | every runnable subtest 100 on all three scenarios; browser parity 0 (no worker host yet) |
| 4 Visuals, 5 Interaction, 6 Performance | 0 | FAIL | not built |
| 7 Sourcing | 100 | PASS | 415 of 415 items; leakage scan 0 hits |
| Overall (builders) | 40.0 | | |

Calibration CAL-02 (`docs/qa/calibration-02.md`): all three worker parameters sit on a
bound (pace 0.75, spread 0.5, allowance 0). CAL-02 is marked "not converged" (D008) and is
not to be carried to other lines. Diagnosis after the independent QA review
(`docs/qa/review-02-magneto-inputs.md`): the 1914 inputs are inconsistent with each other.
Estimated work per flywheel (about 504 s) over 14 men is about 36 s per man, but the chain
presents a flywheel every 24.5 s, so the chain stops for almost every unit. Chain pitch
does NOT bind (an earlier note here said it did; corrected). State A alone fits at about
normal pace. Nothing has been adjusted (D007 e, D008).

## Handoff notes

- Public repository: https://github.com/dkhh10/highland-park-1914 (branch `main`). Push only
  when Dennis says so (his instruction, 2026-12-08); commit locally meanwhile. `main` only.
- Local history was rewritten once before the first push (a rights-unconfirmed PDF was
  dropped). The one agent branch based on the old history has been merged by cherry-pick
  and deleted, so no special handling remains.
- Not public by rule: `docs/reference/**/raw/`, `docs/reference/restricted/`,
  `eval_private/`, `.claude/worktrees/`.
- Browser downloads (2026-12-08): Engineering Magazine v.47 page images are fetched through
  Dennis's Chrome from HathiTrust as tar files into `~/Downloads/EM_v47_*.tar`; to be moved
  to `docs/reference/periodicals/engineering-magazine/raw/`. The complete ground-floor plan
  of February 1914 is already in `docs/reference/architecture/`.
- Runs 11 and 12 may still be running; run 11 commits on `main` itself.

## Next steps
1. Independent review (QA critic, not the historian who made them) of the State B inputs:
   pitch (needs the July 1914 magazine photos, seq 581-583, or a better scan), the 14-man
   station grouping, tool assumption, and whether the 1914 line still did all 29 operations.
   Inputs may change only on new evidence about the inputs, never to move a KPI; any
   change gets a D-entry and a new calibration round.
2. Update `docs/research/architecture.md` from the February 1914 ground plan (line
   positions of motor, transmission, axle and final assembly are now sourced).
3. Adopt or reject the sim engineer's interface deviations into `sim_api.md` /
   `params_schema.md`; resolve the six dangling source ids.
4. Scene-graph, asset-naming and UI-state interfaces; then the magneto slice in 3D
   (environment, machinery, crowd in parallel), worker host for browser parity, frontend.
5. Slice 1 cannot pass its gate until check 1 passes; 3D work on slice 1 can proceed
   meanwhile because it does not depend on the calibration.

## Open questions for Dennis
None that block work (D005). For information only:
- The `benchmark-v1` tag is unset; baseline commit is `32cb701`.
- The holdout file for `eval_private/` must be drafted by a separate session (D003);
  `docs/research/d001_evidence.md` section 5 lists the candidate values and their dates.
- Optional manual download: HathiTrust copy of S001, `mdp.39015002059551` (automated
  access is blocked).
