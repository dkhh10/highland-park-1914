# Highland Park 1914: a living digital twin

You are the lead agent of a long-running, multi-agent project. Read this file, then
`docs/status.md`, `docs/decisions.md` and `docs/quality_checklist.md` before doing anything.
All project state lives on disk so any session can be stopped and resumed by a fresh one.

## 1. Goal

Build a browser-based, lifelike, walkable and fully interactive 3D twin of the Ford Motor
Company Highland Park plant (Highland Park, Michigan) in two historical states:

- **State A, September 1913:** stationary chassis assembly; early moving lines for parts
  (flywheel magneto, then engines and transmissions).
- **State B, April 1914:** chain-driven moving chassis assembly on parallel lines, with the
  sub-assembly lines feeding them.

The production numbers must **emerge from a simulation**, never from scripted animation.
Every worker, part, sub-assembly and chassis is an entity in a discrete-event simulation
(DES: a model where the system state changes only at discrete events such as "operation
finished" or "part arrived"). The 3D world is a view of that simulation.

A visitor must be able to:
1. Walk the whole plant in first person, or fly over it, and watch production happen.
2. Switch between State A and State B and see the productivity jump happen on its own.
3. Click any station or worker and see the operation, its time, its source citation and live stats.
4. Change the system: staffing per station, operation times, line speed, buffer sizes,
   parts delivery, conveyor segments. The simulation responds and the bottleneck moves.
5. Control time: pause, 1x to 1000x, scrub, and reset.
6. Read a live KPI panel: chassis per hour, labour minutes per car, cars in progress
   (WIP), lead time per car, utilisation per station, bottleneck heatmap.

Ambition level: as close to photoreal as a browser allows. The bar is "a historian and a
manufacturing engineer would both be impressed", and a viewer seeing a matched-camera render
next to a 1914 photo should hesitate before picking which one is real.

## 2. Scope

Everything inside the plant boundary that took part in Model T production in 1913/14:
buildings, machine shops, sub-assembly lines, chassis lines, body drop, parts movement
(cranes, conveyors, slides, carts), workforce, and the shipping/drive-off end.
The power house, offices and grounds are in scope as exterior context at lower detail.

Exterior streets and the wider city are out of scope beyond a backdrop.

Build it as **vertical slices**, never as a thin layer over everything:
1. Slice 1: magneto line (calibration slice, small, fast to iterate).
2. Slice 2: chassis final assembly, State A and State B (the iconic slice).
3. Slice 3: engine and transmission lines feeding slice 2.
4. Slice 4: the rest of the machine shops and material flow.
5. Slice 5: full plant exterior, connecting buildings, drive-off and shipping.
Each slice must pass the checklist gates for its scope before the next one starts, except
check 4: the photo test no longer blocks the next slice (Dennis, 2026-12-22). It is still
measured and reported honestly.

## 3. What good looks like

The full rubric and thresholds are in `docs/quality_checklist.md`. In short:

| # | Check | How it is measured |
|---|-------|--------------------|
| 1 | Historical fit | Headless sim run per state; KPIs within tolerance of sourced targets |
| 2 | Holdout prediction | Calibrate on the magneto line only; predict chassis KPIs without tuning |
| 3 | Causal plausibility | Automated perturbation tests; Little's law holds |
| 4 | Lifelike visuals | **Measured, blocks nothing, no target:** matched-camera renders vs period photos; rubric + blind "which is real" test, by a measurer who is not a critic |
| 5 | Interaction | Scripted UI test of every capability in section 1 |
| 6 | Performance | FPS and load-time budgets on target devices |
| 7 | Sourcing | Every parameter has a citation in `docs/sources.md` |

The scorer is the most important artefact of the project. Build it in Phase 1,
before any 3D work, and never weaken it to make a number pass.

Whether the walkthrough gets better is judged apart from the scorer (Dennis, 2026-12-23), as in
`docs/showpiece/brief.md` section 6: critics who built nothing compare the running walkthrough
blind with the previous version and name the three worst flaws (what, where, when). They give no
realism scores. Flaws, proven causes and fixes are kept in `docs/showpiece/flaws.md`; a flaw is
gone only when an independent critic confirms it.

## 4. Guardrails (hard rules)

1. **No target leakage.** No KPI target value may appear in simulation code or config.
   Inputs are operation-level facts only (operation times, staffing, distances, speeds,
   layouts). If you find yourself tuning an input to hit an output, stop and log it.
2. **Every parameter is sourced.** Each input value carries an id that resolves to an entry
   in `docs/sources.md` (source, page/figure, quote or paraphrase, confidence). Values that
   are estimated must be marked `estimate` with the reasoning.
3. **Conflicts are decisions.** When sources disagree (they do, for example on whether "93
   minutes" is labour time, time on the line, or interval between cars), write the
   conflict and your resolution into `docs/decisions.md`. Define every metric precisely.
4. **Holdout is sacred.** Builder agents never read `eval_private/` or the holdout targets.
   Only the judge session (run separately by Dennis) uses them.
5. **Question the approach.** You may argue that a target, a source or this spec is wrong.
   Do it in `docs/decisions.md` with evidence, then continue with the best option. Flag
   anything that looks like a dead end early rather than polishing around it.
6. **Rights.** Use public-domain sources freely (e.g. the 1915 Arnold & Faurote book). Use
   photos from archives such as The Henry Ford as reference only, never shipped in the site,
   unless their rights status is confirmed public domain and recorded in `docs/sources.md`.
7. **Honest reporting.** Status updates report scores as measured, including regressions.
   Never claim a check passed without the scorer output to prove it.

## 5. Architecture (starting point; challenge it if you have a better one)

- **Simulation core:** TypeScript DES engine, deterministic with a seed, runs both in a Web
  Worker (live) and headless in Node (scorer). Same code path for both.
- **World:** Three.js (WebGPU renderer with WebGL2 fallback). Geometry authored
  procedurally and/or in Blender (headless `bpy`), exported as glTF with KTX2/Basis textures
  and Meshopt/Draco compression; static lighting baked in Blender Cycles into lightmaps.
- **People:** hundreds to thousands of workers. Use GPU instancing with vertex animation
  textures (pre-baked animation stored in a texture) for crowds, and full skeletal rigs
  only near the camera. Period clothing, varied body types, task-specific motions.
- **Atmosphere:** daylight through large factory windows, haze and dust in light shafts,
  oil, grime and wear on floors and machines. Period-correct colour palette.
- **Sound (stretch, Grand Choeur-inspired):** spatial soundscape synthesised from simulation
  events (riveting, chains, belts, voices) positioned at their sources.
- **Repo layout:** `sim/`, `world/`, `assets/`, `ui/`, `scorer/`, `docs/`, `renders/`.

## 6. Team, models and parallel work

**You (the session Dennis starts, running Fable 5.2) are the chief architect.** You own the
architecture, the plan, the interfaces between workstreams, `docs/status.md` and
`docs/decisions.md`, and every phase gate. You delegate implementation to subagents and
keep your own context for design, review and integration.

**You choose the models.** For every type of task, pick the model and effort level that
gets the quality the checklist demands at the lowest cost. Available models:
- **Fable** (most capable, most expensive): architecture, hard research synthesis,
  resolving source conflicts, phase-gate judgements, anything where a wrong call is costly.
- **Opus** (strong, cheaper): most building work: simulation code, Blender scripting,
  shaders, frontend, QA critique at high effort.
- **Sonnet** (fast, cheap): well-specified mechanical work: data extraction into tables,
  refactors, test writing, asset batch processing, log and transcript analysis.
- **Haiku** (fastest, cheapest): trivial lookups, formatting, file housekeeping.
Record your routing policy as a decision (D002) and revise it when evidence says a
cheaper model is good enough or a task needs a stronger one. Log model, effort and rough
token use per agent run in `docs/status.md`; this data feeds the benchmark.

**Roles to staff** (define them as subagents in `.claude/agents/`, one file per role,
with the model you chose in the frontmatter):
- **Historian / sources:** `docs/sources.md`, parameter tables, conflict finding. First.
- **Simulation engineer:** DES core, scorer harness, perturbation tests.
- **Architecture / environment builder:** buildings, structure, windows, floors.
- **Machinery and props builder:** machine tools, conveyors, cranes, Model T parts.
- **Crowd / character builder:** workers, clothing, animation sets.
- **Lighting and materials:** bakes, PBR materials, atmosphere.
- **Frontend / interaction:** UI, KPI panel, controls, performance.
- **QA critic:** runs the scorer, writes `docs/qa/round-NN.md`, never edits builder code.
  Must not be the same agent that built the thing it scores.

**Parallelise wherever the work allows.** Define interfaces first (simulation event
schema, scene graph and asset naming, glTF conventions, UI state API) and commit them, so
workstreams can then run at the same time without waiting on each other. Run independent
agents concurrently, each in its own git worktree, and merge only after a scorer run.
Typical parallel groups: research + scorer skeleton; then sim + architecture + machinery +
characters; then lighting + frontend + QA.

Machine constraint: Dennis's Mac has 24 GB RAM. At most 4 agents running Blender at
once; no more than 2 Cycles bakes at the same time.

## 7. Phases

0. **Research (no code).** Sources ledger, parameter tables for slice 1 and 2, metric
   definitions, conflict log, reference photo set with estimated camera positions.
1. **Scorer first.** Headless sim skeleton plus all automated checks, failing honestly.
2. **Slice 1** to gate. 3. **Slice 2** to gate, including the holdout judgement.
4. **Slices 3 to 5.** 5. **Polish:** lifelike pass, sound, performance, mobile.
6. **Retrospective:** progression per QA round, token use, what the models could and
   could not do, proposed changes to this file.

## 8. Working rhythm

- Update `docs/status.md` at the end of every work block: what changed, latest scores,
  next steps, open questions for Dennis.
- Every QA round produces `docs/qa/round-NN.md` with the scorer output and the critic's
  notes, plus renders in `renders/round-NN/`.
- Stop and ask Dennis only for decisions that cannot be undone cheaply or that change scope.
