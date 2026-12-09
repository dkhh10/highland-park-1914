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
| 28-40 | 2026-12-09 | Second half of the day: D010 parameters, segments and scorer v0.2, CAL-04, round 04, environment pass 2, machinery pass 2, workers pass 1, frontend (three runs), lighting and materials pass 1 | Opus | medium/high | roughly 4.5 M tokens in total across the runs (sum of the agents' own estimates) | All merged except the two runs named in the handoff notes |

Lead session (Fable, high): setup, decisions, interfaces, review. Token use not measured
from inside the session; read it from the session cost report.

## Latest scores

Round 05 (`docs/qa/round-05.md`, at `ae6d65f`; first round with checks 4 to 6 computed
by the scorer; no simulation input changed since round 04):

| Check | R03 | R04 | R05 | Note |
|---|---|---|---|---|
| 1 Historical fit (average / lowest KPI) | 82.2 / 62.1 | 77.0 / 55.1 | 77.0 / 55.1 PASS | fragile: 54.2 at neutral pace (would fail); CAL-04 on all bounds |
| 3 Causal plausibility | 100 | 100 | 100 PASS | causal arm and WebKit parity included |
| 4 Visuals | 0 | 0 | 0 FAIL | file refused by a scorer bug (tour pose type); about 11 by the critic's arithmetic; photo rubric 1.77, tour 1.93 (pass 3.5), fool rate 0 %, 5 of 20 photos scorable |
| 5 Interaction | 0 | 0 | 100 PASS | 13 of 13; not excellent |
| 6 Performance | 0 | 0 | 33.3 FAIL | trusted run; desktop 1 % low 30.5 fps (budget 45); median rule not met; first view 0.54 s; phone not measured |
| 7 Sourcing | 100 | 100 | 100 PASS | leakage line red in the round: one stale allowlist entry, no real hit (removed afterwards; scan 0 hits) |
| Overall (builders) | 47.0 | 46.2 | 68.4 | rise is from checks 5 and 6 being measured |

Slice 1 gate: not passed (checks 4 and 6).

## Handoff notes (state on 2026-12-09, evening)

- Public repository: https://github.com/dkhh10/highland-park-1914, `main`, last pushed at
  `a97de5b`. Push only when Dennis says so. Not public by rule: `docs/reference/**/raw/`,
  `docs/reference/restricted/`, `eval_private/`, `.claude/worktrees/`.
- Since round 04 on local `main`: scorer v0.3 (checks 4, 5, 6 computed by the scorer;
  check 6 trust rule by competing load; causal arm; neutral-pace line; WebKit parity),
  decisions D011 to D014, historian block (28-photo reference set, stocks table,
  allowance fixed for the chassis line, flywheel diameter unresolved), environment pass
  (lightmap UV2, overhead dressing, clutter), MakeHuman-based workers (S159, owner
  approved) with posture, grips and penetration check, lighting pass 2 (re-bake,
  verified hashes, low-key tone), runtime lighting (key light, GTAO, haze, flash),
  progress snapshots 08 to 10.
- Scratch score at `f996824` (not a round): overall 62.8; check 1 = 77.0 (54.2 at neutral
  pace, unscored), check 3 = 100, check 5 = 100 (13 of 13), check 6 = 0 (untrustworthy
  run under the old rule), check 4 = 0 (no visual round), check 7 = 100.
- Known defects in the runtime picture: instanced surfaces sample wrong lightmap texels
  (agent debugging), overhead and far field too dark against the photographs, hall
  empty beyond the line (D014 background layer planned), cuffs and waistcoat armholes
  penetrate, white clothing clamped at load.
- Open evidence questions: 1913 station spacing (22 in is below shoulder width) and
  which side of the rail the men and troughs are on (historian reviewing blind to
  scores); flywheel diameter 16 in against "perhaps 18 in" (D013); July 1914 pages.
- Live preview for the owner: `git worktree` `preview-08` served by Vite on port 5180
  (restart with `npx vite --config ui/vite.config.ts --port 5180` in that worktree).
- Owner inputs on record: MakeHuman download approved; phone run offered (ask when the
  viewer is worth measuring).

### Suspension, 2026-12-09 late evening

Four agents were interrupted after round 05 and told to checkpoint with a WIP commit
and a `HANDOFF.md` in their worktrees (`git worktree list`; branches
`worktree-agent-<id>`): a5495c10a1670d26e sim engineer (scorer fixes from round 05,
leakage gates check 7, blind-pair crop, tour approval, trough and rack stocks);
a629000574ef5b2fd crowd (faces, waiting poses, stagger data, worn clothing);
a20710e2530147d97 environment (D014 background layer); a033e99925a70868f frontend
(periodic frame hitch, stalls, tiers, phone-run setup). On resume: read each HANDOFF,
continue or relaunch, merge with tests. Local `main` is ahead of GitHub (`a97de5b`);
the repository is about 400 MB: reduce render history before the next push. The live
preview (port 5180) and the keep-awake were stopped.

## Next steps
1. Land the instance-lightmap fix; snapshot 11; then QA round 05 by the critic with
   `--round` on a quiet machine (formal visual round with blind pairs from
   `npm run blind:pairs`, tour renders, `round-05.visual.json`).
2. Decide the 1913 layout review when the historian reports (adopt what the evidence
   says, in either direction; re-run calibration only if inputs change).
3. D014 background layer around the line; crowd clean-up (cuffs, armholes, faces,
   clothing albedo); machinery (State B skids and racks distance, brace height,
   trays instead of boards, merge stage pieces).
4. Sim: trough and rack stocks from `sim/params/magneto_stocks.json`; UI binds them.
5. Slice 2 preparation: chassis parameters review, holdout file by a separate session
   (D003), worker spread and allowance as fixed in D013.

## Open questions for Dennis
None that block work (D005). For information only:
- The `benchmark-v1` tag is unset; baseline commit is `32cb701`.
- The holdout file for `eval_private/` must be drafted by a separate session (D003);
  `docs/research/d001_evidence.md` section 5 lists the candidate values and their dates.
- Manual download wanted most: Engineering Magazine July 1914, HathiTrust
  `mdp.39015011400986` seq 581 to 583 (three pages; automated access is blocked). They decide
  sides worked, pitch and carriers on the 1914 magneto line.
