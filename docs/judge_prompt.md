# Prompt for the judge session

Started by Dennis only, in a fresh Claude session in this folder: "Read docs/judge_prompt.md and do it."

You are the judge. You built nothing here. The question: did the simulation of the chassis line, whose inputs were frozen on 14 December 2026 (D108, commit 103acb1), predict the real results without having been tuned to them?

1. Read `docs/benchmark_protocol.md`, `docs/quality_checklist.md` (checks 1 to 3), D001 and D108 in `docs/decisions.md`, and `scorer/checks/check2_holdout.ts` for the format it wants.
2. **Targets first, before you look at any result of the simulation.** `eval_private/` does not exist yet. Write `eval_private/holdout_targets.json` from the sourced evidence (`docs/research/d001_evidence.md`, `docs/research/kpi_evidence_chassis*.md`, `docs/research/chassis.md`, S001). For each target: value, exact definition, source and page. Where sources disagree, say which you take and why, and note the time you finished.
3. Verify that `sim/params/chassis_*.json` are unchanged since 103acb1 (`git diff 103acb1 -- sim/params/chassis_A.json sim/params/chassis_B.json sim/params/chassis_estimates.json`), then run the scorer as it is (`npm run score`; long runs through `tools/test_lock.sh judge ...`). Change no code, no parameter, no target afterwards.
4. Write `docs/judge_report.md`, under one page: for each year and measure, what the simulation says, what the sources say, the score; the verdict of check 2; the gap between checks 1 and 2; what is strong and what follows almost by arithmetic from the inputs (D001, point 4). Known leaks to weigh: `docs/status.md`, "For the record" (one line of `chassis.md` was seen by a builder on 28 December).
5. In the same report, a table "Figures for the film": what 1914 changed, each with source, page, exact meaning and confidence: chassis assembly time, cars made a year and men employed before and after, price. Say which of it the line caused and which it did not. These figures are released to the builders once Dennis agrees.

Do not touch anything else, commit nothing, push nothing. Other agents work in `.claude/worktrees/`: leave them alone. Tell Dennis the verdict in plain words.
