# Slice 3 simulation: motor assembly, States A and B (first run)

Branch `sim-slice3` from a03f7edd. Author: sim engineer (Opus 5.5), 2026-12-20. Inputs:
`sim/params/motor_A.json`, `motor_B.json` (historian, D211), plus the new estimates table
`sim/params/motor_estimates.json`. Rulings: D211 (C-M1 to C-M13). All results below are as
measured. Nothing here is compared with a target. The slice-3 targets proposal, the holdout files,
the predictions and the chassis KPI evidence were not opened.

## 1. Model structure

### 1.1 Code

- **New module `sim/src/net/`** (`model.ts` compiler, `sim.ts` runtime). It is a general
  network DES with scenario schema `netscenario/0.1`. Its parts are stations, WIP buffers, parts
  buffers, flows (paths), machine pools, sync groups and a truck. It uses the same engine
  primitives as the line engine (heap queue, sfc32 named streams, triangular draw, JSON state).
  It obeys the same determinism lint.
- **Chassis and magneto code paths unchanged.** The one shared touch is in `sim/src/index.ts`.
  `createSim` sends a scenario whose schema is `netscenario/0.1` to the net model. Every other
  scenario takes the old line. So Node (`sim/node`, scorer) and the Web Worker
  (`sim/worker/host.ts` calls `createSim`) run the same code.
- **Generator.** `sim/node/gen_motor.ts` writes the estimates table and the four scenarios. It
  carries the method and the blind-estimate statement.
- **KPI sweep.** `sim/node/run_slice3.ts` prints JSON to stdout and writes nothing under `sim/`.
- **Scorer scope.** The slice-3 scenarios are in `sim/scenarios/slice3/`. This is outside the
  scorer's top-level scenario scan, like `slice2/`. Check 7 still indexes the new estimates table
  (no duplicate ids, all sources resolve).

### 1.2 Runtime rules

- **Unit movement.** A unit moves on when its work at a place is done and the next element has
  room. Otherwise it blocks there and waits first come, first served.
- **Team station.** One crew. Elapsed time = printed time × printed crew × factor × pace × draw
  ÷ min(men, maxMen). When the source prints an elapsed time for a crew size (op 27: "2 men,
  98 s"), that time is used instead. maxMen = the printed crew, so a man added above it stands
  idle. He is counted as paid, not as working.
- **Parallel station.** One man per place. Man-seconds × factor × pace × draw ÷ (1 − walking
  share). Machine operations take the printed time. They have no draw and hold a pool place.
- **Allowance.** After each job the man owes job × a ÷ (1 − a) of rest. Waiting pays the rest
  off.
- **Elastic block test.** The run is drawn uniform in [min, max]. It is cut at min when a motor
  waits in the test queue and no block is free.
- **Failed trial.** It goes to the repair queue, then to repair, then back to the test queue.
- **Truck.** It waits for a full batch, then loads, travels, unloads and returns. Motors count as
  complete on delivery.
- **Sync group (chain sensitivity).** All units in the group advance together. This happens when
  every occupied position is done, the tail can leave, and one cycle (spacing ÷ speed) has
  passed.
- **KPIs.** Same definitions as D001 and sim_api §5:
  - labour minutes per motor = all assigned paid man-minutes ÷ motors completed in the window;
  - WIP = time average of motors between op 1 and completion;
  - lead time = mean over motors completed in the window;
  - bottleneck rule v0.2, applied to team and parallel stations.
- **Worker set.** The D013 F5 set for non-magneto lines (pace 1.0, spread 0.49, allowance 0.083).
  It is entered as three new estimate parameters. No fitted CAL-08 value is used (D010 d, D105).

### 1.3 State B (`motor_B`, 188 stations)

- **Two complete lines, pushed by hand (C-M1, C-M2).** Each line has, in order:
  - ops 1–19, op 19½, ops 20–27;
  - the gravity slide (buffer);
  - ops 28–35, 44–58;
  - op 59, a parallel timing bench with 1 place;
  - ops 60–84.
- **Positions.** One position per operation with the printed crew (C-M3). A push of 3 s
  (estimate) after each operation.
- **Op 70 (shared).** One man, one place per line.
- **Op 66.** 1 man (estimate; men not printed), 235 s.
- **Cam-shaft bench (ops 36–43), per line.** Serial, feeding a camshaft buffer. Op 46 takes 1
  camshaft.
- **Piston-and-rod bench (new style), per line.** Two sides × pb1–pb3, then one inspector (pb4,
  2 places). They feed the shelf. Op 49 takes 4 assemblies.
- **Block test.** Shared queue. 19 blocks × 1 tester. Elastic 3–5 min run plus 90 s handling.
  Fault share 0.10 goes to the repair queue, then to 4 repair men (15 min each), then back to the
  test queue.
- **Overhead (paid, no modelled work).** Head tester and assistant (2), helpers (4).
- **Output.**
  - Tested motors go to a truck in loads of `chassis.B.motor_delivery.truck_capacity`. This is
    the frozen chassis parameter, referenced and not changed (holdout guard).
  - The truck crosses 384 ft (`motor.B.link.chassis.distance`).
  - Delivery is not coupled to the chassis model. No coupling scenario exists.

### 1.4 State A (`motor_A`, 31 stations)

- **Cylinder machines.** Ops 1–28 and 19½, one set, one position each, carried-back crews and
  times. 10 s move between machines (estimate).
- **Bench queue.** Capacity 10.
- **Benches.** 48 men, each building a whole motor:
  - ops 29–84, at man-seconds ÷ (1 − 0.444);
  - op 35 is crankshaft running-in, 105 s, on a stand from a pool of 5 stands × 2;
  - op 66 is 1 man.
- **Test.** 19 frames × 1 tester. Fixed 240 s plus 90 s handling. No repair loop. Complete at
  test.
- **Not simulated.** The old-style piston bench (time is a gap) and the transmission.

### 1.5 Sensitivities and other scenarios

| Scenario | What changes |
|---|---|
| `motor_B_chain` (C-M1) | Each line has four sync groups (ops 1–19, 20–27, 29–35+44–58, 60–84). No push. Speed 44 in/min and spacing 36 in are labelled estimates. |
| `motor_A_walk0` (C-M7) | Walking share 0. Bench count kept at 48. |
| 472 against 500 men | Headcount comparison only (C-M4). No scenario. |

### 1.6 Transmission: left out of the first run

- **Decision.** Transmission assembly and the transmission cover are not simulated. Their
  products are assumed always available at op 66 and at ops 73–74, and no labour is counted for
  them.
- **Why.** Every operation time in both transmission tables is a gap. Any rate, even a
  "pass-through with a labelled estimate", would be a number I invented for a job with no
  operation-level evidence. Leaving it out keeps the motor KPIs on sourced work content only.
- **Headcount.** The sourced cover crew of 23 is counted only in the headcount comparison.

## 2. Estimates used

All are in `sim/params/motor_estimates.json`, kind `estimate` unless marked otherwise, with
reasoning and range in each entry's notes. All were fixed before the first run.

| id | value | basis (short) |
|---|---|---|
| motor.est.worker.pace / spread / allowance | 1.0 / 0.49 / 0.083 | D013 F5 set (CV 0.20; ILO 9 %), reused unchanged |
| motor.est.B.push.time_s | 3 s (2–6) | MTM walk plus push for about 3 ft |
| motor.est.B.slide27.capacity | 3 (1–6) | short gravity slide, 101-lb castings |
| motor.est.B.testq.capacity | 6 (2–19) | "floor kept clear of untested motors" |
| motor.est.B.tested.capacity | 10 (5–20) | two truck loads |
| motor.est.B.cam_buffer.capacity | 2 (1–5) | bench beside the line |
| motor.est.B.piston_shelf.capacity | 16 (8–64) | four motors on the shelves |
| motor.est.B.pistons_per_motor / camshafts_per_motor | 4 / 1 | derived from ops 49, 55, 56 and 46 |
| motor.est.B.op70.men | 1 (derived) | "One man will take care of two lines" |
| motor.est.B.op66.men, motor.est.A.op66.men | 1 (1–2) | men not printed (C-M9) |
| motor.est.both.op27.crew_alt / time_2men_s / max_men | 2 / 98 s / 2 | sourced, p.119 (what-if only) |
| motor.est.both.test.handling_s | 90 s (45–180) | hoist on and off, couple and uncouple |
| motor.est.B.test.fault_share | 0.10 (0.02–0.30) | no rate printed |
| motor.B repair time (op motor.est.B.repair) | 900 s (300–2700) | no time printed |
| motor.est.B.test.helpers | 4 (2–8) | "enough helpers" |
| motor.est.B.truck.trucks / crew / load_s / unload_s | 1 / 2 / 45 s / 45 s | p.133 truck loads |
| motor.est.both.walk.speed / truck.loaded_speed | 314.47 / 277.47 ft/min | MTM, recomputed as in the chassis table |
| motor.est.B.chain.speed / spacing | 44 in/min / 36 in | sensitivity only |
| motor.est.A.push.time_s | 10 s (5–30) | moving a cylinder between machines |
| motor.est.A.bench_queue.capacity | 10 (2–30) | Fig. 23 |
| motor.est.A.bench.men | 48 | balance rule from inputs only (see notes): 8,062 s ÷ 170 s = 47.4 |
| motor.est.A.runin.stands | 5 (3–10) | "a number of these stands" |
| motor.est.A.test.frames / testers_per_frame | 19 / 1 | carried back from 1914 |
| motor.est.A.testq.capacity | 6 | as B |
| motor.est.A.walking_share_zero | 0 | sensitivity only |
| 6 structure statements (text) | – | positions rule, transmission left out, rough cylinders unlimited, op 59 bench, State A cylinder set |

## 3. Results as measured

Seeds 1–10. One warm-up shift (B 8 h, A 9 h), then an 8-hour window. Mean ± sd [min, max].

| Scenario | Motors/h | Labour min/motor | WIP | Lead time min (mean / p90) | Headcount in sim | Bottleneck (primary; binding set) |
|---|---|---|---|---|---|---|
| motor_B | 18.38 ± 0.44 [18.12, 19.38] | 829.8 ± 19.1 | 126.0 | 407.2 / 422.0 | 254 | L1/L2 op 59 (4/6 seeds); both op 59 in 10/10 |
| motor_A | 19.35 ± 0.21 [19.00, 19.62] | 322.5 ± 3.5 | 76.0 | 234.5 / 243.0 | 104 | cyl op 27 (10/10); {op 27, bench} 10/10 |
| motor_B_chain | 16.00 ± 0.44 | 953.1 ± 25.6 | 130.5 | 476.0 / 499.7 | 254 | op 59 (8/2); both op 59 10/10 |
| motor_A_walk0 | 19.38 ± 0.34 | 322.2 ± 5.6 | 55.4 | 171.0 / 176.7 | 104 | cyl op 27 10/10 |

Failed block trials per window (B): 17.2 ± 3.6 (about 10 % of trials, as set).

### 3.1 Utilisation, top stations (mean of 10 seeds)

**motor_B:**

| Station | Utilisation | Notes |
|---|---|---|
| op 59 L1 / L2 | 0.917 / 0.917 | cycle 362 / 354 s |
| truck | 0.62 | |
| op 66 L1 / L2 | 0.60 / 0.61 | starved 0.39 |
| op 27 L1 / L2 | 0.41 / 0.42 | blocked 0.58 |
| op 29 | 0.32 to 0.33 | |
| op 32 | 0.31 | |
| most other line positions | 0.05 to 0.30 | mostly blocked |

**motor_A:**

| Station | Utilisation | Notes |
|---|---|---|
| cyl op 27 | 0.917 | |
| bench | 0.905 | allowance 0.07, starved 0.04 |
| op 14 | 0.60 | |
| op 15 | 0.44 | |
| op 20 | 0.30 | |
| test frames | low | not binding |

### 3.2 Labour by group (minutes per motor)

| Scenario | Group | Men | min/motor |
|---|---|---|---|
| B | line (both lines, incl. op 70) | 193 | 630.5 |
| B | cam bench | 16 | 52.3 |
| B | piston bench | 14 | 45.7 |
| B | test | 25 | 81.7 |
| B | repair | 4 | 13.1 |
| B | truck | 2 | 6.5 |
| A | cylinder machines | 37 | 114.7 |
| A | bench | 48 | 148.9 |
| A | test | 19 | 58.9 |

### 3.3 Headcount against the staffing figures (finding, not an input)

| State | Men in sim | Staffing figure | Share | With 23 cover men (not simulated) |
|---|---|---|---|---|
| B | 254 | 500 (Mar 1914) | 51 % | 277 = 55 % |
| B | 254 | 472 (May 1914) | 54 % | 277 = 59 % |
| A | 104 | 1,100 (Oct 1913) | 9.5 % | – |

- The one-position-per-operation rule (C-M3) covers about half of the B department. The rest is
  not in the operation list. It may be transmission and cover men, stock men, inspectors outside
  the list, relief men, foremen, or a third line.
- The A gap is an order of magnitude. Either the 1,100 counts far more than motor assembly
  (C-M4), or the bench method used many more men than the cylinder machines can feed.

### 3.4 Perturbations (seeds 1–10, same window; scratch script, the qualitative outcomes are asserted in `sim/test/slice3.test.ts`)

| Scenario | Change | Motors/h | Labour min/motor | Bottleneck |
|---|---|---|---|---|
| B | base | 18.38 | 829.8 | op 59 |
| B | op 59: 2 men per line | 27.75 | 553.9 | op 66 (10/10) |
| B | op 59: 4 men per line | 27.75 | 562.5 | op 66 |
| B | op 27: 2 men per line (98 s) | 18.25 | 842.0 | op 59 (unchanged) |
| B | test blocks 19 → 30 | 18.38 | 865.7 | op 59 (unchanged) |
| B | op 27 × 3 | 13.75 | 1109.3 | op 27 (10/10) |
| B | repair men 0 | 13.44 | 1216.4 | op 59 (blocks fill with unrepaired motors) |
| A | base | 19.35 | 322.5 | op 27 |
| A | op 27: 2 men + bench 60 | 24.32 | 288.6 | bench |
| A | op 27: 2 men only | 18.48 (8-h window) / 19.73 (7-shift window) | 341.0 | bench |
| A | op 1: 3 men + test 30 | 19.35 | 359.7 | op 27 (unchanged) |
| A | op 14 × 2 | 15.46 | 403.8 | op 14 (10/10) |
| A | bench 30 | 11.50 | 448.8 | bench |

## 4. Tests added (`sim/test/slice3.test.ts`, 31 tests, all pass)

- Load and run all four scenarios.
- Conservation:
  - units created = completed + in process;
  - parts arrived − consumed = in buffers;
  - men created = assigned + reserve;
  - phase shares sum to 1.
- Little's law within 5 % over two measured shifts, seeds 1 and 2, all four scenarios.
- Determinism:
  - same seed gives the same events, state, KPIs and view, and another seed differs;
  - snapshot, restore and replay give the same state;
  - the worker host code path (SimClient through the loopback port, same `SimHost` as the
    browser worker) gives the same state hashes, layout, KPIs and view as a direct run, for B,
    the B chain and A.
- Perturbations:
  - B: op 59 is the baseline bottleneck;
  - B: a second op 59 man raises output by more than 20 % and moves the bottleneck;
  - B: op 27 at 2 men changes output by less than 3 %, and so do 30 test blocks;
  - B: op 27 × 3 moves the bottleneck to op 27;
  - B: no repair men lowers output;
  - A: men at both binding stations raise output by more than 15 %, and men at op 1 and the test
    do not;
  - A: op 14 × 2 moves the bottleneck to op 14;
  - A: 30 bench men make the bench the bottleneck.

## 5. What looks wrong, or is uncertain

1. **B labour per motor (830 min) is about 2.6 times A's (323).**
   - Cause in the model: op 59, a timing bench with 1 man per line and 355 s per motor (C-M3
     reading of the printed "1"). It caps each line at about 10 motors/h.
   - The other 96 or so men per line are mostly blocked (utilisation 0.05–0.40). A second man
     per line at op 59 gives +51 % output. The next limit is op 66 (1 man by estimate, 235 s),
     then the truck (1 truck, utilisation 0.62 at base).
   - The p.122 caption ("All men at this bench") suggests op 59 had several men. The printed
     "1" is probably men per motor, not men at the bench.
   - This is the single most important open input. It is for the historian and the lead to
     rule on, not for me to tune.
2. **The chain sensitivity is slower than hand pushing (16.0 vs 18.4/h).**
   - In the model, op 59 is an off-chain bench between two sync groups.
   - A sync group stops while its tail waits for op 59. The next group only takes a motor at its
     cycle. So op 59 is blocked 0.19 of the time.
   - This follows from the synchronous-advance rule plus the one-man op 59. It is not evidence
     about the 1914 chain.
3. **The walking-share sensitivity does not move output in A.**
   - The cylinder machines (op 27) bind, and the bench count is fixed at 48. Walking share 0 only
     leaves the benches idle (utilisation 0.51) and cuts WIP and lead time.
   - Labour per motor is unchanged because every bench man is paid.
   - C-M7's question cannot be answered by output while the bench count is sized from the
     baseline.
4. **The 8-hour window shows a start-up wave at the State A benches.**
   - A bench job is the sum of 56 independent operation draws. Its CV is about 0.03, so the 48
     men stay in phase from the empty start for many cycles.
   - Example: "op 27 at 2 men" reads 18.48/h on the 8-h window, but 19.73/h on a 7-shift window
     after 3 shifts.
   - The perturbation tests that touch the bench use cases large enough not to depend on this.
   - Proposal: report State A KPIs on a longer warm-up, or seed the benches in staggered phase.
     This is a decision for the lead (D021 warm-up rule).
5. **Headcount.**
   - The sim's B headcount is about half of 472/500. A's is less than a tenth of 1,100.
   - This is reported as a finding. Neither figure is an input.
6. **Op 66 (1 man by estimate) becomes the binding operation once op 59 is relieved.** Its
   printed men is a gap (C-M9).
7. **Test fault share, repair time and handling are estimates without sources.** They do not bind
   at base. "Repair men 0" shows the repair loop can block the test bay.
8. **Transmission and cover are not simulated.** If they were the real limit in 1914, this model
   cannot show it.
9. **Lead time in B (about 407 min) is dominated by blocking.** About 126 motors are in progress
   on two lines of about 50 positions each, plus buffers. Every position is full because the
   line feeds itself without limit (rough cylinders always available at op 1).

## 6. Proposed scorer changes (not made; `scorer/` untouched)

- **Check 3: add a slice-3 block** that runs `sim/test/slice3.test.ts`'s perturbation cases
  through the scorer harness on `sim/scenarios/slice3/*`:
  - Little's law;
  - more men at the binding station raises output, and elsewhere does not;
  - slowing an operation moves the bottleneck;
  - determinism and worker parity.
  - Gate it behind a `slice3` scope so slices 1–2 scores do not change.
- **Check 7 already indexes `motor_estimates.json`.** When slice 3 enters scorer scope, extend
  the scenario-reference check to `sim/scenarios/slice3/` (`netscenario/0.1` refs are
  `{param}` objects, the same as `scenario/0.1`).
- **Check 1 for slice 3** needs the lead's ruling on the motor targets. It is not proposed here.
- **Browser parity (scorer/lib/browser_parity.ts).** Include one net-model scenario when slice 3
  enters scope.
