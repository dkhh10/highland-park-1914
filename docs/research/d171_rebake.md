# D171 gate: `rebake-join` (db4dae58) against `main` (49962bff)

Frontend agent, 2026-12-17. Branch `fe-d171-rebake`. Raw results:
`renders/dev/fe/d171_rebake/results/` (per-run JSON with every frame interval, `run.log`,
R110 sidecars; the R110 PNGs were not kept).

## Method

`renders/dev/fe/d171/scripts/uncapped_abc.sh 4 main=49962bff join=db4dae58` with
`BASEPORT=5530` (ports 5530, 5531; servers stopped by the script's trap). Each ref built
from its committed tree with `build_ref.sh` (git archive, so the light-pass35e worktree was
not touched). Probe `uncapped.ts`: fresh headless Chrome, `--disable-gpu-vsync
--disable-frame-rate-limit`, 2560x1440, high tier, WebGPU, `state=B&slice=magneto&seed=1`,
check_perf tour at 60x, 2 s warm-up, 12 s of rAF intervals. Order main, join, main, join, ...
for 4 rounds; before each probe the script waits for thermal pressure 0.

Machine: load 6 to 16 (rising during the run, from other processes), swap 2,384 MB constant,
free memory 80 to 180 MB at the start of each reading. Thermal pressure 0 at the start of
every reading; it reached 1 at the end of main rounds 3 and 4 and of the whole run.
`pmset -g therm` recorded no thermal or performance warning throughout.

## Per run (ms per frame interval)

"Long" = interval > 33.4 ms (two 60 Hz frames); also > 50 ms and > 500 ms.

| round | build | mean | median | p95 | p99 | max | > 33.4 | > 50 | > 500 | frames | therm start/end | load | free MB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | main | 13.21 | 12.8 | 18.5 | 32.0 | 114.3 | 8 | 4 | 0 | 910 | 0/0 | 9.9 | 176 |
| 1 | join | 12.93 | 11.8 | 27.5 | 30.9 | 82.4 | 8 | 4 | 0 | 928 | 0/0 | 9.0 | 106 |
| 2 | main | 13.19 | 12.9 | 26.3 | 34.1 | 82.4 | 10 | 4 | 0 | 911 | 0/0 | 8.4 | 169 |
| 2 | join | 13.11 | 12.4 | 17.5 | 33.0 | 119.1 | 8 | 5 | 0 | 916 | 0/0 | 8.0 | 89 |
| 3 | main | 13.28 | 12.3 | 26.1 | 33.0 | 135.3 | 9 | 4 | 0 | 905 | 1/1 | 7.5 | 97 |
| 3 | join | 13.17 | 12.6 | 17.9 | 33.4 | 102.6 | 9 | 5 | 0 | 913 | 0/0 | 10.5 | 85 |
| 4 | main | 12.98 | 12.5 | 18.0 | 30.8 | 80.2 | 7 | 4 | 0 | 926 | 0/1 | 13.0 | 179 |
| 4 | join | 13.21 | 12.6 | 18.6 | 32.7 | 79.0 | 9 | 4 | 0 | 909 | 0/0 | 14.1 | 155 |

## Per build

| build | median of run means | mean of run means | SD of run means | range of run means | median of run medians |
|---|---|---|---|---|---|
| main | 13.20 | 13.16 | 0.13 | 12.98 to 13.28 | 12.65 |
| join | 13.14 | 13.11 | 0.12 | 12.93 to 13.21 | 12.50 |

join − main (means of run means): −0.06 ms, standard error 0.09 ms, 95 % interval about
±0.22 ms (t, 6 df). No difference is resolved; any cost of the join is below about 0.2 ms.

p95 is bimodal (about 18 ms or about 26 to 28 ms) on both builds, run by run; it does not
follow the build.

## Counts (frozen R110, photo1914, t 1800, high, 1600 px)

| build | draw calls, all passes | triangles, all passes | camera pass draws / triangles |
|---|---|---|---|
| main | 566 | 1,859,030 | 382 / 1,065,814 |
| join | 566 | 1,859,030 | 382 / 1,065,814 |

Identical. In the join's sidecar `lighting.floorLine` is `{state B, stage full,
shop_se.floorLine_B.lm.webp}`, so the floor-line atlas and its shader path are live in the
same slice the tour uses. The tour JSONs do not record whether it was bound during each
12 s reading (not verified per run; the full lightmaps stream before or during it).

## Gate reading

PASS on the direct reading: join's mean is 12.93 to 13.21 ms in every run (median of run
means 13.14 ms), at or under 13.5 ms, and main is also under it (13.20 ms). The
"both above 13.5 ms" fallback does not apply. Margin is thin: 0.3 ms, about 2 %, on a loaded
machine (load 6 to 16, under 200 MB free).

## Not done / caveats

- No quiet-machine figure (still owed, D171 ruling 3).
- Only the WebGPU high tier was measured; the WebGL2 path and other tiers were not.
- The tour runs in State B only; the State A floor-line atlas was not measured (same
  shader, same binding, different texture).
