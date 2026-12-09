# Calibration 03 (CAL-03): worker-performance parameters on slice 1

- Commit: `a3785cb1446cec7c1ac14e430f69b8323921968a`
- Date: 2026-12-09T08:36:30.135Z; runtime 369 s; 422 parameter sets evaluated
- Written by `npm run calibrate` (scorer/calibrate.ts). Fits ONLY `worker.both.pace.factor`, `worker.both.variability.spread`, `worker.both.allowance.share` (D004 d, D007 d), one shared set for all three magneto scenarios. Every other input is as committed.
- Protocol per scenario and seed: warm-up 1 shift, then 1 measured shift of the state's length (the check-1 protocol, D006).
- Objective: check-1 loss = 100 - mean check-1 score over the 9 magneto targets; ties broken by the mean squared relative deviation.

## Result

| Parameter | Fitted value | Bounds | On a bound? |
|---|---|---|---|
| `worker.both.pace.factor` | 0.75 | 0.75 .. 1.25 | LOWER bound |
| `worker.both.variability.spread` | 0.5 | 0 .. 0.5 | UPPER bound |
| `worker.both.allowance.share` | 0 | 0 .. 0.2 | LOWER bound |

Loss 17.778 (mean check-1 score 82.2); tie-break term 0.02885; seeds 1,2,3,4,5,6,7,8,9,10.
**The best fit sits on a bound: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0. The bounds were not widened (brief, D007 e).**

| Target | KPI | Target | Sim mean | Deviation | Score |
|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | throughput.perShift | 1188 units per 9-h shift | 1487.10 | 25.2 % | 62.1 |
| magneto.A.labour_min_per_unit | labourMinPerUnit | 13.17 min | 10.53 | 20.0 % | 74.9 |
| magneto.A.interval_s | intervalS | 27.27 s | 21.79 | 20.1 % | 74.7 |
| magneto.B.throughput_per_shift | throughput.perShift | 1335 units per 8-h shift | 1106.00 | 17.2 % | 82.1 |
| magneto.B.labour_min_per_unit | labourMinPerUnit | 5.03 min | 6.08 | 20.8 % | 73.0 |
| magneto.B.interval_s | intervalS | 21.57 s | 26.04 | 20.7 % | 73.2 |
| magneto.B_early.throughput_per_shift | throughput.perShift | 1175 units per 8-h shift | 1173.00 | 0.2 % | 100.0 |
| magneto.B_early.labour_min_per_unit | labourMinPerUnit | 7.35 min | 7.37 | 0.2 % | 100.0 |
| magneto.B_early.interval_s | intervalS | 24.51 s | 24.55 | 0.2 % | 100.0 |

Where the paid time goes at the fitted point (share of assigned worker-time, mean over seeds):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1487.1 | 64.4 % | 25.2 % | 10.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st20 |
| magneto_B | 1106.0 | 78.2 % | 0.0 % | 21.8 % | 0.0 % | 0.0 % | 398.1 | 5.7 % | 1830.7 | magneto.B.s10 |
| magneto_B_early | 1173.0 | 65.6 % | 0.0 % | 34.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 8.0 | magneto.B_early.s12 |

## Search

Coarse grid: pace 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25; spread 0, 0.1, 0.2, 0.3, 0.4, 0.5; allowance 0, 0.04, 0.08, 0.12, 0.16, 0.2 (396 points, seeds 1,2,3).
Shortlist: best 5 coarse points re-evaluated on seeds 1,2,3,4,5,6,7,8,9,10: (0.750000,0.500000,0.000000) 17.778; (0.750000,0.500000,0.040000) 18.279; (0.750000,0.400000,0.000000) 18.455; (0.800000,0.500000,0.000000) 18.448; (0.750000,0.400000,0.040000) 18.948.
Refinement: compass search over the 26 neighbours, steps 0.025000,0.050000,0.020000 halved 2 times when no neighbour improves; clipped to the bounds.

| Step | pace | spread | allowance | loss | tie-break | step sizes |
|---|---|---|---|---|---|---|
| 0 | 0.75 | 0.5 | 0 | 17.778 | 0.02885 | 0.025000,0.050000,0.020000 |
| 1 | 0.75 | 0.5 | 0 | 17.778 | 0.02885 | 0.012500,0.025000,0.010000 |
| 2 | 0.75 | 0.5 | 0 | 17.778 | 0.02885 | 0.006250,0.012500,0.005000 |

## Loss surface (coarse grid, seeds 1,2,3)

Profile over pace: lowest loss over the other two parameters, and where it is reached.

| pace | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0.75 | 17.644 | (0.750000,0.500000,0.000000) | 32.332 |
| 0.8 | 18.520 | (0.800000,0.500000,0.000000) | 39.542 |
| 0.85 | 19.534 | (0.850000,0.500000,0.000000) | 47.487 |
| 0.9 | 24.322 | (0.900000,0.200000,0.000000) | 58.985 |
| 0.95 | 33.694 | (0.950000,0.400000,0.000000) | 69.648 |
| 1 | 39.284 | (1.000000,0.400000,0.000000) | 78.584 |
| 1.05 | 44.752 | (1.050000,0.300000,0.000000) | 84.005 |
| 1.1 | 51.393 | (1.100000,0.000000,0.000000) | 89.483 |
| 1.15 | 60.298 | (1.150000,0.000000,0.000000) | 93.749 |
| 1.2 | 68.939 | (1.200000,0.000000,0.000000) | 95.127 |
| 1.25 | 75.095 | (1.250000,0.000000,0.000000) | 96.443 |

Profile over spread: lowest loss over the other two parameters, and where it is reached.

| spread | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 20.324 | (0.750000,0.000000,0.000000) | 95.867 |
| 0.1 | 20.042 | (0.750000,0.100000,0.000000) | 95.922 |
| 0.2 | 19.516 | (0.750000,0.200000,0.000000) | 95.992 |
| 0.3 | 19.056 | (0.750000,0.300000,0.000000) | 96.108 |
| 0.4 | 18.398 | (0.750000,0.400000,0.000000) | 96.233 |
| 0.5 | 17.644 | (0.750000,0.500000,0.000000) | 96.443 |

Profile over allowance: lowest loss over the other two parameters, and where it is reached.

| allowance | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 17.644 | (0.750000,0.500000,0.000000) | 79.613 |
| 0.04 | 18.338 | (0.750000,0.500000,0.040000) | 83.863 |
| 0.08 | 19.178 | (0.750000,0.500000,0.080000) | 88.664 |
| 0.12 | 19.873 | (0.750000,0.500000,0.120000) | 93.411 |
| 0.16 | 23.091 | (0.750000,0.100000,0.160000) | 94.924 |
| 0.2 | 31.912 | (0.750000,0.200000,0.200000) | 96.443 |

Loss over pace x spread at allowance 0 (nearest grid value to the fit):

| pace \ spread | 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 |
|---|---|---|---|---|---|---|
| 0.75 | 20.3 | 20.0 | 19.5 | 19.1 | 18.4 | 17.6 |
| 0.8 | 21.1 | 20.8 | 20.4 | 19.9 | 19.4 | 18.5 |
| 0.85 | 21.9 | 21.7 | 21.2 | 20.8 | 20.1 | 19.5 |
| 0.9 | 24.5 | 24.3 | 24.3 | 24.6 | 25.0 | 25.5 |
| 0.95 | 34.0 | 33.9 | 33.8 | 33.7 | 33.7 | 33.8 |
| 1 | 39.6 | 39.4 | 39.4 | 39.3 | 39.3 | 39.4 |
| 1.05 | 44.9 | 44.8 | 44.8 | 44.8 | 44.9 | 46.1 |
| 1.1 | 51.4 | 51.5 | 52.1 | 52.9 | 54.0 | 55.5 |
| 1.15 | 60.3 | 60.5 | 61.0 | 61.9 | 62.9 | 64.3 |
| 1.2 | 68.9 | 69.0 | 69.6 | 70.4 | 71.5 | 73.1 |
| 1.25 | 75.1 | 75.4 | 76.0 | 77.1 | 78.2 | 79.6 |

Per-scenario KPI over pace (coarse grid, spread and allowance at the grid values nearest the fit): mean throughput per shift.

| pace | magneto_A | magneto_B | magneto_B_early |
|---|---|---|---|
| 0.75 | 1487.7 | 1108.0 | 1173.0 |
| 0.8 | 1395.3 | 1038.0 | 1169.7 |
| 0.85 | 1315.0 | 978.7 | 1122.7 |
| 0.9 | 1241.3 | 922.0 | 1062.3 |
| 0.95 | 1176.0 | 874.0 | 1009.0 |
| 1 | 1116.7 | 831.0 | 957.3 |
| 1.05 | 1062.3 | 791.7 | 910.0 |
| 1.1 | 1014.3 | 754.7 | 867.3 |
| 1.15 | 970.3 | 722.0 | 830.3 |
| 1.2 | 929.0 | 690.3 | 796.7 |
| 1.25 | 891.0 | 662.3 | 766.0 |

## Sensitivity at the fitted point (seeds 1,2,3,4,5,6,7,8,9,10)

d KPI / d parameter by a central difference (one-sided at a bound), and the elasticity (relative change of the KPI per relative change of the parameter; n/a at a parameter value of 0).

| Target | d/d pace (0.75..0.8) | d/d spread (0.4..0.5) | d/d allowance (0..0.04) | elasticity pace | elasticity spread | elasticity allowance |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | -1864.00 | -219.00 | -1407.50 | -0.94 | -0.07 | n/a |
| magneto.A.labour_min_per_unit | 14.08 | 1.53 | 10.36 | 1.00 | 0.07 | n/a |
| magneto.A.interval_s | 29.14 | 3.16 | 21.43 | 1.00 | 0.07 | n/a |
| magneto.B.throughput_per_shift | -1362.00 | -59.00 | -1062.50 | -0.92 | -0.03 | n/a |
| magneto.B.labour_min_per_unit | 7.97 | 0.32 | 6.07 | 0.98 | 0.03 | n/a |
| magneto.B.interval_s | 34.17 | 1.39 | 26.01 | 0.98 | 0.03 | n/a |
| magneto.B_early.throughput_per_shift | -62.00 | 0.00 | 7.50 | -0.04 | 0.00 | n/a |
| magneto.B_early.labour_min_per_unit | 0.39 | 0.00 | -0.05 | 0.04 | 0.00 | n/a |
| magneto.B_early.interval_s | 1.30 | 0.00 | -0.16 | 0.04 | 0.00 | n/a |

Note: within one scenario the three KPIs carry the same information. With the crew fixed, labour minutes per unit = men x shift minutes / units and interval = shift seconds / units, so the nine targets are three independent data points (one throughput per scenario) for three parameters.
