# Calibration 02 (CAL-02): worker-performance parameters on slice 1

- Commit: `7d8ace06e06e2ef743d39ea0ee4845f5e1cdc052`
- Date: 2026-12-08T22:05:17.198Z; runtime 324 s; 422 parameter sets evaluated
- Written by `npm run calibrate` (scorer/calibrate.ts). Fits ONLY `worker.both.pace.factor`, `worker.both.variability.spread`, `worker.both.allowance.share` (D004 d, D007 d), one shared set for all three magneto scenarios. Every other input is as committed.
- Protocol per scenario and seed: warm-up 1 shift, then 1 measured shift of the state's length (the check-1 protocol, D006).
- Objective: check-1 loss = 100 - mean check-1 score over the 9 magneto targets; ties broken by the mean squared relative deviation.

## Result

| Parameter | Fitted value | Bounds | On a bound? |
|---|---|---|---|
| `worker.both.pace.factor` | 0.75 | 0.75 .. 1.25 | LOWER bound |
| `worker.both.variability.spread` | 0.5 | 0 .. 0.5 | UPPER bound |
| `worker.both.allowance.share` | 0 | 0 .. 0.2 | LOWER bound |

Loss 45.455 (mean check-1 score 54.5); tie-break term 0.09831; seeds 1,2,3,4,5,6,7,8,9,10.
**The best fit sits on a bound: pace at its lower bound 0.75; spread at its upper bound 0.5; allowance at its lower bound 0. The bounds were not widened (brief, D007 e).**

| Target | KPI | Target | Sim mean | Deviation | Score |
|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | throughput.perShift | 1188 units per 9-h shift | 1484.60 | 25.0 % | 62.6 |
| magneto.A.labour_min_per_unit | labourMinPerUnit | 13.17 min | 10.55 | 19.9 % | 75.2 |
| magneto.A.interval_s | intervalS | 27.27 s | 21.82 | 20.0 % | 75.1 |
| magneto.B.throughput_per_shift | throughput.perShift | 1335 units per 8-h shift | 882.60 | 33.9 % | 40.3 |
| magneto.B.labour_min_per_unit | labourMinPerUnit | 5.03 min | 7.61 | 51.4 % | 0.0 |
| magneto.B.interval_s | intervalS | 21.57 s | 32.63 | 51.3 % | 0.0 |
| magneto.B_early.throughput_per_shift | throughput.perShift | 1175 units per 8-h shift | 984.70 | 16.2 % | 84.5 |
| magneto.B_early.labour_min_per_unit | labourMinPerUnit | 7.35 min | 8.77 | 19.4 % | 76.5 |
| magneto.B_early.interval_s | intervalS | 24.51 s | 29.25 | 19.3 % | 76.7 |

Where the paid time goes at the fitted point (share of assigned worker-time, mean over seeds):

| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |
|---|---|---|---|---|---|---|---|---|---|---|
| magneto_A | 1484.6 | 75.5 % | 9.3 % | 15.2 % | 0.0 % | 0.0 % | 0.0 | 0.0 % | 0.0 | magneto.A.st08 |
| magneto_B | 882.6 | 82.8 % | 0.0 % | 17.2 % | 0.0 % | 0.0 % | 800.0 | 24.8 % | 1549.1 | magneto.B.s07 |
| magneto_B_early | 984.7 | 72.7 % | 0.0 % | 27.3 % | 0.0 % | 0.0 % | 687.8 | 16.1 % | 1218.3 | magneto.B_early.s18 |

## Search

Coarse grid: pace 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25; spread 0, 0.1, 0.2, 0.3, 0.4, 0.5; allowance 0, 0.04, 0.08, 0.12, 0.16, 0.2 (396 points, seeds 1,2,3).
Shortlist: best 5 coarse points re-evaluated on seeds 1,2,3,4,5,6,7,8,9,10: (0.750000,0.500000,0.000000) 45.455; (0.750000,0.400000,0.000000) 46.630; (0.750000,0.500000,0.040000) 46.846; (0.800000,0.500000,0.000000) 47.284; (0.750000,0.300000,0.000000) 47.653.
Refinement: compass search over the 26 neighbours, steps 0.025000,0.050000,0.020000 halved 2 times when no neighbour improves; clipped to the bounds.

| Step | pace | spread | allowance | loss | tie-break | step sizes |
|---|---|---|---|---|---|---|
| 0 | 0.75 | 0.5 | 0 | 45.455 | 0.09831 | 0.025000,0.050000,0.020000 |
| 1 | 0.75 | 0.5 | 0 | 45.455 | 0.09831 | 0.012500,0.025000,0.010000 |
| 2 | 0.75 | 0.5 | 0 | 45.455 | 0.09831 | 0.006250,0.012500,0.005000 |

## Loss surface (coarse grid, seeds 1,2,3)

Profile over pace: lowest loss over the other two parameters, and where it is reached.

| pace | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0.75 | 45.181 | (0.750000,0.500000,0.000000) | 60.738 |
| 0.8 | 47.059 | (0.800000,0.500000,0.000000) | 63.109 |
| 0.85 | 49.582 | (0.850000,0.500000,0.000000) | 65.722 |
| 0.9 | 55.749 | (0.900000,0.400000,0.000000) | 71.593 |
| 0.95 | 61.455 | (0.950000,0.500000,0.000000) | 77.321 |
| 1 | 63.061 | (1.000000,0.500000,0.000000) | 82.630 |
| 1.05 | 63.928 | (1.050000,0.300000,0.000000) | 87.609 |
| 1.1 | 65.928 | (1.100000,0.000000,0.000000) | 92.115 |
| 1.15 | 70.528 | (1.150000,0.000000,0.000000) | 95.596 |
| 1.2 | 75.020 | (1.200000,0.000000,0.000000) | 96.352 |
| 1.25 | 79.333 | (1.250000,0.000000,0.000000) | 97.030 |

Profile over spread: lowest loss over the other two parameters, and where it is reached.

| spread | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 49.138 | (0.750000,0.000000,0.000000) | 96.423 |
| 0.1 | 48.948 | (0.750000,0.100000,0.000000) | 96.469 |
| 0.2 | 48.306 | (0.750000,0.200000,0.000000) | 96.532 |
| 0.3 | 47.498 | (0.750000,0.300000,0.000000) | 96.656 |
| 0.4 | 46.479 | (0.750000,0.400000,0.000000) | 96.820 |
| 0.5 | 45.181 | (0.750000,0.500000,0.000000) | 97.030 |

Profile over allowance: lowest loss over the other two parameters, and where it is reached.

| allowance | min loss | at (pace, spread, allowance) | max loss |
|---|---|---|---|
| 0 | 45.181 | (0.750000,0.500000,0.000000) | 83.765 |
| 0.04 | 46.665 | (0.750000,0.500000,0.040000) | 87.495 |
| 0.08 | 48.074 | (0.750000,0.500000,0.080000) | 91.508 |
| 0.12 | 50.034 | (0.750000,0.500000,0.120000) | 95.425 |
| 0.16 | 54.782 | (0.750000,0.400000,0.160000) | 96.228 |
| 0.2 | 60.332 | (0.750000,0.500000,0.200000) | 97.030 |

Loss over pace x spread at allowance 0 (nearest grid value to the fit):

| pace \ spread | 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 |
|---|---|---|---|---|---|---|
| 0.75 | 49.1 | 48.9 | 48.3 | 47.5 | 46.5 | 45.2 |
| 0.8 | 51.1 | 50.8 | 50.3 | 49.4 | 48.3 | 47.1 |
| 0.85 | 53.0 | 52.8 | 52.3 | 51.4 | 50.3 | 49.6 |
| 0.9 | 55.9 | 56.0 | 55.9 | 55.8 | 55.7 | 55.8 |
| 0.95 | 61.6 | 61.5 | 61.5 | 61.5 | 61.5 | 61.5 |
| 1 | 63.1 | 63.1 | 63.1 | 63.1 | 63.1 | 63.1 |
| 1.05 | 63.9 | 63.9 | 63.9 | 63.9 | 64.2 | 65.6 |
| 1.1 | 65.9 | 66.2 | 66.8 | 67.7 | 68.9 | 70.4 |
| 1.15 | 70.5 | 70.8 | 71.5 | 72.4 | 73.5 | 75.0 |
| 1.2 | 75.0 | 75.3 | 75.9 | 76.9 | 78.0 | 79.5 |
| 1.25 | 79.3 | 79.6 | 80.3 | 81.3 | 82.4 | 83.8 |

Per-scenario KPI over pace (coarse grid, spread and allowance at the grid values nearest the fit): mean throughput per shift.

| pace | magneto_A | magneto_B | magneto_B_early |
|---|---|---|---|
| 0.75 | 1480.0 | 884.0 | 984.7 |
| 0.8 | 1388.0 | 829.7 | 923.3 |
| 0.85 | 1305.7 | 778.3 | 868.3 |
| 0.9 | 1231.7 | 735.7 | 822.0 |
| 0.95 | 1168.3 | 700.0 | 779.3 |
| 1 | 1110.0 | 665.0 | 740.0 |
| 1.05 | 1057.0 | 632.0 | 704.0 |
| 1.1 | 1009.3 | 603.7 | 672.7 |
| 1.15 | 966.3 | 577.7 | 644.3 |
| 1.2 | 926.7 | 554.0 | 616.7 |
| 1.25 | 890.7 | 532.7 | 592.0 |

## Sensitivity at the fitted point (seeds 1,2,3,4,5,6,7,8,9,10)

d KPI / d parameter by a central difference (one-sided at a bound), and the elasticity (relative change of the KPI per relative change of the parameter; n/a at a parameter value of 0).

| Target | d/d pace (0.75..0.8) | d/d spread (0.4..0.5) | d/d allowance (0..0.04) | elasticity pace | elasticity spread | elasticity allowance |
|---|---|---|---|---|---|---|
| magneto.A.throughput_per_shift | -1858.00 | -232.00 | -1385.00 | -0.94 | -0.08 | n/a |
| magneto.A.labour_min_per_unit | 14.08 | 1.62 | 10.22 | 1.00 | 0.08 | n/a |
| magneto.A.interval_s | 29.14 | 3.36 | 21.15 | 1.00 | 0.08 | n/a |
| magneto.B.throughput_per_shift | -1086.00 | -16.00 | -860.00 | -0.92 | -0.01 | n/a |
| magneto.B.labour_min_per_unit | 9.98 | 0.14 | 7.72 | 0.98 | 0.01 | n/a |
| magneto.B.interval_s | 42.78 | 0.59 | 33.08 | 0.98 | 0.01 | n/a |
| magneto.B_early.throughput_per_shift | -1224.00 | -2.00 | -985.00 | -0.93 | -0.00 | n/a |
| magneto.B_early.labour_min_per_unit | 11.63 | 0.02 | 9.14 | 0.99 | 0.00 | n/a |
| magneto.B_early.interval_s | 38.76 | 0.06 | 30.47 | 0.99 | 0.00 | n/a |

Note: within one scenario the three KPIs carry the same information. With the crew fixed, labour minutes per unit = men x shift minutes / units and interval = shift seconds / units, so the nine targets are three independent data points (one throughput per scenario) for three parameters.
