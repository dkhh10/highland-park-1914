# Status

Phase: 1 (scorer first), started 2026-12-08 under D005 (mission command: Dennis delegated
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
| 8 | 2026-12-08 | Sim engineer: Phase 1, DES core + scorer, round 01 (own worktree) | Opus | high | pending | running |
| 9 | 2026-12-08 | Historian: magneto bill of materials, operation reconstruction, blind bottom-up time and geometry estimates | Opus | high | 300-400k (agent's estimate) | Delivered, NOT yet reviewed by the lead. Bottom-up work content about 600 s per magneto (bench and 1913 line alike), about 505 s on the 1914 line; proposed sources S130-S138 not merged yet |
| 10 | 2026-12-08 | Historian: find Engineering Magazine 1914 serial, American Machinist 1913, intact plans | Opus | medium | 310k, 20 min | Delivered, NOT yet reviewed. S001 is a near-verbatim reprint, so the magazine repeats the same doubtful numbers; Colvin 1913 found (stationary method, shifts, one public-domain State A chassis photo); plans need manual HathiTrust fetch; 10 billed Firecrawl calls; proposed sources S140-S148 not merged yet |

Lead session (Fable, high): setup, decisions, interfaces, review. Token use not measured
from inside the session; read it from the session cost report.

## Latest scores

None. The scorer does not exist yet (Phase 1).

## Handoff (2026-12-08, end of work block 1)

- Public repository: https://github.com/dkhh10/highland-park-1914 (branch `main`). Push only
  when Dennis says so (his instruction, 2026-12-08); commit locally meanwhile. `main` only.
- Local history was rewritten once before the first push to drop a PDF of 1977 survey
  photos whose rights are unconfirmed (now in `docs/reference/restricted/`, git-ignored).
  **Consequence:** the sim engineer's worktree branch
  (`worktree-agent-af4378eaec1ee4ae6`, under `.claude/worktrees/`) is based on the old
  history. Bring its work into `main` with `git merge --squash` or by cherry-picking its
  own commits; never with a plain merge, and never push that branch.
- Runs 8, 9 and 10 were still running at handoff. Their outputs, when complete:
  run 8 on the worktree branch (code under `sim/src/`, `scorer/`, round 01 in `docs/qa/`);
  run 9 in `docs/research/magneto_estimates.md` and the two magneto tables;
  run 10 in `docs/research/periodicals.md` and `docs/reference/periodicals/`.
  A new session should check `git status`, the worktree branch log and those files, treat
  anything half-written as unreviewed, and re-run the task if a deliverable is missing.
- What may be public: everything tracked. Not public by rule: `docs/reference/**/raw/`,
  `docs/reference/restricted/`, `eval_private/`, `.claude/worktrees/`.

## Next steps
1. Review and merge the Phase 1 branch; publish round 01 (expected: mostly zeros, with reasons).
2. Review the blind magneto estimates; then Phase 2: magneto scenarios, calibration of the
   generic worker-performance parameters on the three magneto targets, round 02.
3. In parallel with Phase 2 sim work: scene-graph and asset interfaces, then the magneto
   slice in 3D (environment, machinery, crowd), then lighting, frontend, QA critic.

## Open questions for Dennis
None that block work (D005). For information only:
- The `benchmark-v1` tag is unset; baseline commit is `32cb701`.
- The holdout file for `eval_private/` must be drafted by a separate session (D003);
  `docs/research/d001_evidence.md` section 5 lists the candidate values and their dates.
- Optional manual download: HathiTrust copy of S001, `mdp.39015002059551` (automated
  access is blocked).
