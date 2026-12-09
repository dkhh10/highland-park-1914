# Calibration 04 (CAL-04): worker-performance parameters on slice 1

- Commit: `83ad4c4eac71b41989d16642fae9a928be7f615a`
- Date: 2026-12-09T10:16:54.567Z; runtime 450 s; 422 parameter sets evaluated
- Written by `npm run calibrate` (scorer/calibrate.ts). Fits ONLY `worker.both.pace.factor`, `worker.both.variability.spread`, `worker.both.allowance.share` (D004 d, D007 d), one shared set for all three magneto scenarios. Every other input is as committed.
- Protocol per scenario and seed: warm-up 1 shift, then 1 measured shift of the state's length (the check-1 protocol, D006).
- Objective: check-1 loss = 100 - mean check-1 score over the 9 magneto targets; ties broken by the mean squared relative deviation.

## Result

| Parameter | Fitted value | Bounds | On a bound? |
|---|---|---|---|
| `worker.both.pace.factor` | 0.75 | 0.75 .. 1.25 | LOWER bound |
| `worker.both.variability.spread` | 0.5 | 0 .. 0.5 | UPPER bound |
| `worker.both.allowance.share` | 0 | 0 .. 0.2 | LOWER bound |

Loss 23.034 (mean check-1 score 77.0); tie-break term 0.03858; seeds 1,2,3,4,5,6,7,8,9,10.
**The best fit sits on a bound: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0. The bounds were not widened (brief, D007 e).**

| Target | KPI | Target | Sim mean | Deviation | Score |
|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | throughput.perShift | 1188 units per 9-h shift | 1487.10 | 25.2 % | 62.1 |
| magneto.A.labour_min_per_unit | labourMinPerUnit | 13.17 min | 10.53 | 20.0 % | 74.9 |
| magneto.A.interval_s | intervalS | 27.27 s | 21.79 | 20.1 % | 74.7 |
| magneto.B.throughput_per_shift | throughput.perShift | 1335 units per 8-h shift | 1044.20 | 21.8 % | 70.5 |
| magneto.B.labour_min_per_unit | labourMinPerUnit | 5.03 min | 6.44 | 27.9 % | 55.1 |
| magneto.B.interval_s | intervalS | 21.57 s | 27.58 | 27.9 % | 55.3 |
| magneto.B_early.throughput_per_shift | throughput.perShift | 1175 units per 8-h shift | 1172.10 | 0.2 % | 100.0 |
| magneto.B_early.labour_min_per_unit | labourMinPerUnit | 7.35 min | 7.37 | 0.3 % | 100.0 |
| magneto.B_early.interval_s | intervalS | 24.51 s | 24.57 | 0.3 % | 100.0 |

Where the paid time goes at the fitted point (share of assigned worker-time, mean over seeds):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1487.1 | 64.4 % | 25.2 % | 10.4 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st20 |
| magneto_B | 1044.2 | 79.2 % | 0.0 % | 20.8 % | 0.0 % | 0.0 % | 627.5 | 11.0 % | 2159.2 | magneto.B.s10 |
| magneto_B_early | 1172.1 | 70.6 % | 0.0 % | 29.4 % | 0.0 % | 0.0 % | 12.1 | 0.1 % | 268.9 | magneto.B_early.s07 |

## Search

Coarse grid: pace 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25; spread 0, 0.1, 0.2, 0.3, 0.4, 0.5; allowance 0, 0.04, 0.08, 0.12, 0.16, 0.2 (396 points, seeds 1,2,3).
Shortlist: best 5 coarse points re-evaluated on seeds 1,2,3,4,5,6,7,8,9,10: (0.750000,0.500000,0.000000) 23.034; (0.750000,0.500000,0.040000) 23.708; (0.750000,0.400000,0.000000) 23.667; (0.800000,0.500000,0.000000) 23.926; (0.750000,0.300000,0.000000) 24.246.
Refinement: compass search over the 26 neighbours, steps 0.025000,0.050000,0.020000 halved 2 times when no neighbour improves; clipped to the bounds.

| Step | pace | spread | allowance | loss | tie-break | step sizes |
|---|---|---|---|---|---|---|
| 0 | 0.75 | 0.5 | 0 | 23.034 | 0.03858 | 0.025000,0.050000,0.020000 |
| 1 | 0.75 | 0.5 | 0 | 23.034 | 0.03858 | 0.012500,0.025000,0.010000 |
| 2 | 0.75 | 0.5 | 0 | 23.034 | 0.03858 | 0.006250,0.012500,0.005000 |

## Loss surface (coarse grid, seeds 1,2,3)

Profile over pace: lowest loss over the other two parameters, and where it is reached.

| pace | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0.75 | 22.962 | (0.750000,0.500000,0.000000) | 38.681 |
| 0.8 | 23.794 | (0.800000,0.500000,0.000000) | 45.754 |
| 0.85 | 25.634 | (0.850000,0.500000,0.000000) | 53.711 |
| 0.9 | 33.637 | (0.900000,0.000000,0.000000) | 64.982 |
| 0.95 | 39.434 | (0.950000,0.000000,0.000000) | 73.654 |
| 1 | 44.951 | (1.000000,0.000000,0.000000) | 79.554 |
| 1.05 | 50.435 | (1.050000,0.000000,0.000000) | 84.919 |
| 1.1 | 56.885 | (1.100000,0.000000,0.000000) | 90.342 |
| 1.15 | 65.940 | (1.150000,0.000000,0.000000) | 94.560 |
| 1.2 | 71.570 | (1.200000,0.000000,0.000000) | 95.947 |
| 1.25 | 76.019 | (1.250000,0.000000,0.000000) | 97.023 |

Profile over spread: lowest loss over the other two parameters, and where it is reached.

| spread | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 25.584 | (0.750000,0.000000,0.000000) | 96.399 |
| 0.1 | 25.149 | (0.750000,0.100000,0.000000) | 96.462 |
| 0.2 | 24.739 | (0.750000,0.200000,0.000000) | 96.539 |
| 0.3 | 24.335 | (0.750000,0.300000,0.000000) | 96.680 |
| 0.4 | 23.734 | (0.750000,0.400000,0.000000) | 96.828 |
| 0.5 | 22.962 | (0.750000,0.500000,0.000000) | 97.023 |

Profile over allowance: lowest loss over the other two parameters, and where it is reached.

| allowance | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 22.962 | (0.750000,0.500000,0.000000) | 80.591 |
| 0.04 | 23.660 | (0.750000,0.500000,0.040000) | 84.801 |
| 0.08 | 24.642 | (0.750000,0.500000,0.080000) | 89.571 |
| 0.12 | 25.981 | (0.750000,0.500000,0.120000) | 94.270 |
| 0.16 | 32.734 | (0.750000,0.000000,0.160000) | 95.727 |
| 0.2 | 37.982 | (0.750000,0.000000,0.200000) | 97.023 |

Loss over pace x spread at allowance 0 (nearest grid value to the fit):

| pace \ spread | 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 |
|---|---|---|---|---|---|---|
| 0.75 | 25.6 | 25.1 | 24.7 | 24.3 | 23.7 | 23.0 |
| 0.8 | 26.5 | 26.1 | 25.8 | 25.2 | 24.6 | 23.8 |
| 0.85 | 27.5 | 27.2 | 26.7 | 26.3 | 25.8 | 25.6 |
| 0.9 | 33.6 | 33.7 | 33.7 | 33.9 | 34.0 | 34.4 |
| 0.95 | 39.4 | 39.5 | 39.6 | 39.7 | 39.9 | 40.3 |
| 1 | 45.0 | 45.0 | 45.1 | 45.3 | 45.4 | 45.8 |
| 1.05 | 50.4 | 50.5 | 50.6 | 50.8 | 51.1 | 52.5 |
| 1.1 | 56.9 | 57.1 | 57.8 | 58.8 | 60.0 | 61.5 |
| 1.15 | 65.9 | 66.2 | 66.8 | 67.7 | 68.8 | 70.5 |
| 1.2 | 71.6 | 71.8 | 72.4 | 73.3 | 74.5 | 75.9 |
| 1.25 | 76.0 | 76.4 | 77.0 | 78.0 | 79.1 | 80.6 |

Per-scenario KPI over pace (coarse grid, spread and allowance at the grid values nearest the fit): mean throughput per shift.

| pace | magneto_A | magneto_B | magneto_B_early |
|---|---|---|---|
| 0.75 | 1487.7 | 1045.3 | 1172.7 |
| 0.8 | 1395.3 | 981.7 | 1128.0 |
| 0.85 | 1315.0 | 922.7 | 1062.7 |
| 0.9 | 1241.3 | 872.0 | 1002.7 |
| 0.95 | 1176.0 | 826.3 | 949.0 |
| 1 | 1116.7 | 785.0 | 902.3 |
| 1.05 | 1062.3 | 747.0 | 859.0 |
| 1.1 | 1014.3 | 713.0 | 822.7 |
| 1.15 | 970.3 | 680.7 | 787.3 |
| 1.2 | 929.0 | 651.3 | 755.3 |
| 1.25 | 891.0 | 626.0 | 724.7 |

## Sensitivity at the fitted point (seeds 1,2,3,4,5,6,7,8,9,10)

d KPI / d parameter by a central difference (one-sided at a bound), and the elasticity (relative change of the KPI per relative change of the parameter; n/a at a parameter value of 0).

| Target | d/d pace (0.75..0.8) | d/d spread (0.4..0.5) | d/d allowance (0..0.04) | elasticity pace | elasticity spread | elasticity allowance |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | -1864.00 | -219.00 | -1407.50 | -0.94 | -0.07 | n/a |
| magneto.A.labour_min_per_unit | 14.08 | 1.53 | 10.36 | 1.00 | 0.07 | n/a |
| magneto.A.interval_s | 29.14 | 3.16 | 21.43 | 1.00 | 0.07 | n/a |
| magneto.B.throughput_per_shift | -1294.00 | -59.00 | -1020.00 | -0.93 | -0.03 | n/a |
| magneto.B.labour_min_per_unit | 8.50 | 0.36 | 6.54 | 0.99 | 0.03 | n/a |
| magneto.B.interval_s | 36.44 | 1.55 | 28.04 | 0.99 | 0.03 | n/a |
| magneto.B_early.throughput_per_shift | -848.00 | -7.00 | -475.00 | -0.54 | -0.00 | n/a |
| magneto.B_early.labour_min_per_unit | 5.54 | 0.04 | 3.04 | 0.56 | 0.00 | n/a |
| magneto.B_early.interval_s | 18.45 | 0.15 | 10.13 | 0.56 | 0.00 | n/a |

Note: within one scenario the three KPIs carry the same information. With the crew fixed, labour minutes per unit = men x shift minutes / units and interval = shift seconds / units, so the nine targets are three independent data points (one throughput per scenario) for three parameters.
