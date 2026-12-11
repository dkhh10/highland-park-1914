# Calibration 08 (CAL-08): worker-performance parameters on slice 1

- Commit: `c294ea6e4b60e47cd8901d62bbdfe4c1302b85fd`
- Date: 2026-12-11T18:48:00.261Z; runtime 629 s; 422 parameter sets evaluated
- Written by `npm run calibrate` (scorer/calibrate.ts). Fits ONLY `worker.both.pace.factor`, `worker.both.variability.spread`, `worker.both.allowance.share` (D004 d, D007 d), one shared set for all three magneto scenarios. Every other input is as committed.
- Protocol per scenario and seed: warm-up 1 shift, then 1 measured shift of the state's length (the check-1 protocol, D006).
- Objective: check-1 loss = 100 - mean check-1 score over the 9 magneto targets; ties broken by the mean squared relative deviation.

## Result

| Parameter | Fitted value | Bounds | On a bound? |
|---|---|---|---|
| `worker.both.pace.factor` | 0.75 | 0.75 .. 1.25 | LOWER bound |
| `worker.both.variability.spread` | 0.5 | 0 .. 0.5 | UPPER bound |
| `worker.both.allowance.share` | 0 | 0 .. 0.2 | LOWER bound |

Loss 17.639 (mean check-1 score 82.4); tie-break term 0.03027; seeds 1,2,3,4,5,6,7,8,9,10.
**The best fit sits on a bound: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0. The bounds were not widened (brief, D007 e).**

| Target | KPI | Target | Sim mean | Deviation | Score |
|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | throughput.perShift | 1188 units per 9-h shift | 1487.10 | 25.2 % | 62.1 |
| magneto.A.labour_min_per_unit | labourMinPerUnit | 13.17 min | 10.53 | 20.0 % | 74.9 |
| magneto.A.interval_s | intervalS | 27.27 s | 21.79 | 20.1 % | 74.7 |
| magneto.B.throughput_per_shift | throughput.perShift | 1335 units per 8-h shift | 1107.70 | 17.0 % | 82.4 |
| magneto.B.labour_min_per_unit | labourMinPerUnit | 5.03 min | 6.07 | 20.6 % | 73.5 |
| magneto.B.interval_s | intervalS | 21.57 s | 26.00 | 20.5 % | 73.6 |
| magneto.B_early.throughput_per_shift | throughput.perShift | 1175 units per 8-h shift | 1261.50 | 7.4 % | 100.0 |
| magneto.B_early.labour_min_per_unit | labourMinPerUnit | 7.35 min | 6.85 | 6.8 % | 100.0 |
| magneto.B_early.interval_s | intervalS | 24.51 s | 22.83 | 6.9 % | 100.0 |

Where the paid time goes at the fitted point (share of assigned worker-time, mean over seeds):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1487.1 | 64.4 % | 25.2 % | 10.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st20 |
| magneto_B | 1107.7 | 78.3 % | 0.0 % | 21.7 % | 0.0 % | 0.0 % | 721.3 | 12.8 % | 1970.4 | magneto.B.s10 |
| magneto_B_early | 1261.5 | 70.6 % | 0.0 % | 29.4 % | 0.0 % | 0.0 % | 62.0 | 0.7 % | 681.6 | magneto.B_early.s12 |

## Search

Coarse grid: pace 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25; spread 0, 0.1, 0.2, 0.3, 0.4, 0.5; allowance 0, 0.04, 0.08, 0.12, 0.16, 0.2 (396 points, seeds 1,2,3).
Shortlist: best 5 coarse points re-evaluated on seeds 1,2,3,4,5,6,7,8,9,10: (0.750000,0.500000,0.000000) 17.639; (0.750000,0.500000,0.040000) 18.175; (0.750000,0.400000,0.000000) 18.366; (0.800000,0.500000,0.000000) 18.358; (0.750000,0.300000,0.000000) 19.043.
Refinement: compass search over the 26 neighbours, steps 0.025000,0.050000,0.020000 halved 2 times when no neighbour improves; clipped to the bounds.

| Step | pace | spread | allowance | loss | tie-break | step sizes |
|---|---|---|---|---|---|---|
| 0 | 0.75 | 0.5 | 0 | 17.639 | 0.03027 | 0.025000,0.050000,0.020000 |
| 1 | 0.75 | 0.5 | 0 | 17.639 | 0.03027 | 0.012500,0.025000,0.010000 |
| 2 | 0.75 | 0.5 | 0 | 17.639 | 0.03027 | 0.006250,0.012500,0.005000 |

## Loss surface (coarse grid, seeds 1,2,3)

Profile over pace: lowest loss over the other two parameters, and where it is reached.

| pace | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0.75 | 17.454 | (0.750000,0.500000,0.000000) | 32.319 |
| 0.8 | 18.431 | (0.800000,0.500000,0.000000) | 39.616 |
| 0.85 | 19.502 | (0.850000,0.500000,0.000000) | 47.431 |
| 0.9 | 24.290 | (0.900000,0.100000,0.000000) | 58.901 |
| 0.95 | 33.563 | (0.950000,0.400000,0.000000) | 69.572 |
| 1 | 39.263 | (1.000000,0.400000,0.000000) | 78.577 |
| 1.05 | 44.663 | (1.050000,0.300000,0.000000) | 83.989 |
| 1.1 | 51.283 | (1.100000,0.000000,0.000000) | 89.475 |
| 1.15 | 60.277 | (1.150000,0.000000,0.000000) | 93.733 |
| 1.2 | 68.918 | (1.200000,0.000000,0.000000) | 95.119 |
| 1.25 | 75.074 | (1.250000,0.000000,0.000000) | 96.412 |

Profile over spread: lowest loss over the other two parameters, and where it is reached.

| spread | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 20.404 | (0.750000,0.000000,0.000000) | 95.867 |
| 0.1 | 20.042 | (0.750000,0.100000,0.000000) | 95.906 |
| 0.2 | 19.516 | (0.750000,0.200000,0.000000) | 95.968 |
| 0.3 | 19.003 | (0.750000,0.300000,0.000000) | 96.093 |
| 0.4 | 18.318 | (0.750000,0.400000,0.000000) | 96.225 |
| 0.5 | 17.454 | (0.750000,0.500000,0.000000) | 96.412 |

Profile over allowance: lowest loss over the other two parameters, and where it is reached.

| allowance | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 17.454 | (0.750000,0.500000,0.000000) | 79.590 |
| 0.04 | 18.281 | (0.750000,0.500000,0.040000) | 83.847 |
| 0.08 | 19.148 | (0.750000,0.500000,0.080000) | 88.672 |
| 0.12 | 19.840 | (0.750000,0.500000,0.120000) | 93.403 |
| 0.16 | 23.056 | (0.750000,0.100000,0.160000) | 94.892 |
| 0.2 | 31.874 | (0.750000,0.200000,0.200000) | 96.412 |

Loss over pace x spread at allowance 0 (nearest grid value to the fit):

| pace \ spread | 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 |
|---|---|---|---|---|---|---|
| 0.75 | 20.4 | 20.0 | 19.5 | 19.0 | 18.3 | 17.5 |
| 0.8 | 21.1 | 20.8 | 20.3 | 19.8 | 19.3 | 18.4 |
| 0.85 | 21.9 | 21.6 | 21.2 | 20.7 | 19.9 | 19.5 |
| 0.9 | 24.5 | 24.3 | 24.4 | 24.6 | 24.9 | 25.4 |
| 0.95 | 34.0 | 33.8 | 33.8 | 33.7 | 33.6 | 33.6 |
| 1 | 39.5 | 39.4 | 39.3 | 39.3 | 39.3 | 39.3 |
| 1.05 | 44.9 | 44.8 | 44.7 | 44.7 | 44.9 | 46.0 |
| 1.1 | 51.3 | 51.4 | 52.0 | 52.9 | 53.9 | 55.3 |
| 1.15 | 60.3 | 60.4 | 61.0 | 61.8 | 62.8 | 64.3 |
| 1.2 | 68.9 | 69.0 | 69.6 | 70.4 | 71.5 | 73.0 |
| 1.25 | 75.1 | 75.4 | 76.0 | 77.0 | 78.2 | 79.6 |

Per-scenario KPI over pace (coarse grid, spread and allowance at the grid values nearest the fit): mean throughput per shift.

| pace | magneto_A | magneto_B | magneto_B_early |
|---|---|---|---|
| 0.75 | 1487.7 | 1110.3 | 1261.0 |
| 0.8 | 1395.3 | 1039.0 | 1194.0 |
| 0.85 | 1315.0 | 979.0 | 1124.3 |
| 0.9 | 1241.3 | 923.0 | 1063.0 |
| 0.95 | 1176.0 | 875.3 | 1010.3 |
| 1 | 1116.7 | 832.0 | 958.3 |
| 1.05 | 1062.3 | 792.0 | 910.7 |
| 1.1 | 1014.3 | 756.0 | 868.3 |
| 1.15 | 970.3 | 722.0 | 831.0 |
| 1.2 | 929.0 | 691.3 | 797.3 |
| 1.25 | 891.0 | 663.3 | 767.0 |

## Sensitivity at the fitted point (seeds 1,2,3,4,5,6,7,8,9,10)

d KPI / d parameter by a central difference (one-sided at a bound), and the elasticity (relative change of the KPI per relative change of the parameter; n/a at a parameter value of 0).

| Target | d/d pace (0.75..0.8) | d/d spread (0.4..0.5) | d/d allowance (0..0.04) | elasticity pace | elasticity spread | elasticity allowance |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | -1864.00 | -219.00 | -1407.50 | -0.94 | -0.07 | n/a |
| magneto.A.labour_min_per_unit | 14.08 | 1.53 | 10.36 | 1.00 | 0.07 | n/a |
| magneto.A.interval_s | 29.14 | 3.16 | 21.43 | 1.00 | 0.07 | n/a |
| magneto.B.throughput_per_shift | -1376.00 | -53.00 | -1075.00 | -0.93 | -0.02 | n/a |
| magneto.B.labour_min_per_unit | 8.03 | 0.29 | 6.12 | 0.99 | 0.02 | n/a |
| magneto.B.interval_s | 34.43 | 1.24 | 26.25 | 0.99 | 0.02 | n/a |
| magneto.B_early.throughput_per_shift | -1364.00 | -39.00 | -1010.00 | -0.81 | -0.02 | n/a |
| magneto.B_early.labour_min_per_unit | 7.83 | 0.21 | 5.67 | 0.86 | 0.02 | n/a |
| magneto.B_early.interval_s | 26.10 | 0.70 | 18.89 | 0.86 | 0.02 | n/a |

Note: within one scenario the three KPIs carry the same information. With the crew fixed, labour minutes per unit = men x shift minutes / units and interval = shift seconds / units, so the nine targets are three independent data points (one throughput per scenario) for three parameters.
