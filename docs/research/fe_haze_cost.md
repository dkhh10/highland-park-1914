# Where lighting pass 35a's haze costs frame time (fe-haze-cost)

Frontend agent, 2026-12-17. Branch `fe-haze-cost` from `light-pass35a` (0cdc6a05). Task: find where
the along-ray haze source of pass 35a (`Lighting.HAZE_SRC_SAMPLES = 2`) costs frame time and give
the cheapest fix that keeps its image. All figures as measured; the machine was **not quiet** in
any run (load 3.4 to 10, macOS indexing; thermal pressure 0 to 2, see each table). No Blender ran.

## Summary

- The cost is GPU time per frame, about 2 ms on high at fixed poses, not long frames from a
  separate cause. With the GPU the bottleneck (CPU submit about 5 ms per frame, GPU 11 to 14 ms)
  the browser's frame queue turns it into long/short frame pairs (about 27 ms then 1 to 5 ms),
  which is why the rAF-interval median does not move and the mean does.
- `HAZE_SRC_SAMPLES` 0 and 1 cost the same as `main` within noise; 2 costs about 2 ms. Why the
  second sample costs so much more than the first was not determined (register pressure in the
  large material shaders is my hypothesis, not shown).
- Fix (on the branch, one commit): each source sample reads two texels precomputed per probe
  (appended to the coarse SH texture) instead of three texels plus three dot products, and the
  haze integral uses scalar per-step weights. Same image to 1 grey level. Uncapped mean 13.04 ms
  against 12.91 ms on `main` and 14.65 ms on `light-pass35a` (median of three run means each).
- No haze look parameter changed. `HAZE_SRC_SAMPLES` stays 2.

## 1. Where the long frames come from

### Lead's run re-read (`renders/dev/fe/d171/results/abc_lead_l35a/` in the main checkout)

Frame-interval histogram (count of frames per bin, ms), run 1 of each build:

| bin, ms | 0-4 | 4-8 | 8-10 | 10-12 | 12-14 | 14-16 | 16-18 | 18-25 | 25-30 | 30-40 | 40+ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A a1 (main) | 14 | 27 | 89 | 220 | 301 | 171 | 52 | 12 | 10 | 14 | 5 |
| C a1 (35a) | 59 | 95 | 77 | 174 | 105 | 72 | 99 | 34 | 84 | 24 | 10 |

Runs 2 and 3 show the same shape (C: 84 and 93 frames in 25-30 ms against 16 and 32 on A; 156 and
170 frames under 8 ms against 46 and 62). C is bimodal: long frames of about 27 ms each followed by
a short one. In run a2_C the gap between long frames (> 22 ms) is 4 frames in 71 of 133 cases.
Per 1-second window the long frames are spread over the whole 12 s reading (C: 1 to 18 per
second in every window), so they do not cluster in tour segments.

### Fixed-pose bench (camera and sim held, no new pipelines, no uploads)

`renders/dev/fe/haze_cost/scripts/gpu_passes.ts`: `?diag=perf&passes=1`, the app's own
`__hpBench(60)` (60 frames back to back outside rAF, then wait for the GPU queue: wall ms per
frame = max(CPU submit, GPU), plus CPU submit ms), at six fixed poses taken from the check_perf
tour (`scripts/poses6.json`), three benches per pose, minimum kept; two interleaved rounds per
build, minimum of the rounds per pose. High tier, WebGPU, 2560x1440.

| build | bench ms per pose (6 poses) | mean | vs `main` per pose | CPU submit ms |
|---|---|---|---|---|
| A `main` | 12.28 11.33 12.49 9.63 11.12 8.07 | 10.82 | | 4.8 to 5.4 |
| C `light-pass35a` (K = 2) | 14.36 13.07 14.70 11.08 13.17 9.00 | 12.56 | +2.08 +1.74 +2.21 +1.45 +2.05 +0.92 | 4.5 to 5.1 |
| K0 (35a, K = 0) | 12.10 11.18 12.42 9.57 11.16 8.13 | 10.76 | -0.18 to +0.06 | 4.5 to 5.4 |
| K1 (35a, K = 1) | 12.22 11.39 12.65 9.39 11.17 7.93 | 10.79 | -0.24 to +0.16 | 4.7 to 5.6 |

(`results/passes1/`; thermal 1 to 2 at the end of the runs, load 3.4 to 6.5.)

Reading: the CPU submit time is the same in every build (C is not higher), and wall time per
frame is twice the CPU time, so the frame is GPU-bound and C adds about 2 ms of GPU work per
frame at every pose but the lightest. This rules out shader recompiles, per-frame uploads and
probe-texture CPU work as the owner: the difference is there with the camera and sim held, where
none of them happen, and the CPU side did not grow. In the live tour the same GPU excess shows as
the long/short pairs above (the queue fills, one frame blocks, the next is free).

`HAZE_SRC_SAMPLES` = 1 costs nothing measurable; 2 costs about 2 ms. One source sample (three
fetches of the SH texture plus the phase) therefore cannot be what a second costs on its own.
Why the step from one to two is so large was not determined. My hypothesis is register pressure
or occupancy in the material shaders, which already carry the probe lighting (the fog node is
appended to every shop material's fragment shader); it is consistent with what fixed it (below)
but I did not read compiled shaders.

### GPU timestamp queries

Available (`?diag=perf&passes=1` builds the renderer with `trackTimestamp`), but on this machine
the per-pass figures sum to about 41 ms per 13.7 ms frame (every pass reports 8 to 11 ms: the
scene pass, shadow map, GTAO, half depth, output quad). They overlap or include queue time, so I
did not use them as durations. The bench above measures GPU time by the wall clock instead.

## 2. Fix, and what did not suffice

**Step D (kept, small):** the integration loop computes scalar per-step weights
w_i = sigma_i albedo dt exp(-(tau_i + half_i)); the along-ray source enters as
sum_j A_j (sum_i a_ij w_i) with the constant interpolation weights a_ij, so each sample's fetches
and phase are taken once, after the loop, instead of both vec3 samples held live and mixed per
step. The lens-source path (room materials, K = 0) is rewritten the same way. Mathematically
identical. Bench: 12.24 ms mean against C 12.53 and A 10.79 (`results/passes2/`): about 0.3 ms of
the 1.7 to 2 ms. Not enough on its own.

**Step E (the fix):** `makeSHTexture` appends two texels per probe to the coarse SH texture
(depth 7 nz -> 9 nz; `packSHHaze`): texel 7 = (Y0 L00 rgb, Y1 l11), texel 8 = (Y1 l1-1, Y1 l10,
0, 0), l = REC709 luminance of the band-1 coefficient. Both are linear in the SH, so trilinear
filtering gives what the shader formed from texels 0 to 2, to half precision. `hazeSourceSH`
now reads those two texels (2 fetches per sample, no dot products) and keeps everything else:
the max(., 0) on the sphere mean after filtering, the gs cap, the HG phase, the sample
fractions 1/4 and 3/4, the six steps. No new texture binding (the floor material is at the
16-texture limit); the surface SH reads only changed their depth divisor (7 nz -> 9 nz).

| build | bench ms per pose | mean | vs `main` per pose |
|---|---|---|---|
| A `main` | 12.16 11.31 12.48 9.57 11.27 8.17 | 10.83 | |
| C `light-pass35a` | 14.38 13.21 14.87 11.02 12.94 8.92 | 12.56 | +2.22 +1.89 +2.38 +1.44 +1.67 +0.75 |
| E `fe-haze-cost` | 12.72 11.65 13.00 9.81 11.70 8.42 | 11.22 | +0.56 +0.34 +0.51 +0.24 +0.43 +0.25 |

(`results/passes3/`; thermal 1 to 2, load 4.3 to 10.)

Not tried: K = 1 as a fallback was not needed. Evaluating the source per vertex or in a
screen-space pass would change the image or the architecture and was not pursued.

## 3. Interleaved uncapped A/C/E (the D171 method)

`RESNAME=ace_haze1 sh renders/dev/fe/d171/scripts/uncapped_abc.sh 3 A=main C=light-pass35a
E=fe-haze-cost`, run from this worktree, 2026-12-17 04:29 to 04:34 UTC. Results in
`renders/dev/fe/d171/results/ace_haze1/`. `main` was 0f5026f1 at the time (one docs-only commit
after 09477ccd; same code). Uncapped, high, WebGPU, 2560x1440, 12 s per reading.

**Machine: not quiet.** Load 4.0 to 6.7 throughout (macOS indexing), thermal pressure 0 at the
start of every reading but one (E round 3 started at 1), 1 at the end of five readings, 2 at the
very end; swap 0; no Blender.

| build | run means, ms | median of run means | run medians, ms | p99, ms | frames |
|---|---|---|---|---|---|
| A `main` | 12.76, 12.91, 13.56 | **12.91** | 12.0, 12.2, 13.2 | 31.3, 34.3, 32.7 | 941, 930, 886 |
| C `light-pass35a` | 14.24, 14.76, 14.65 | **14.65** | 12.5, 12.9, 13.2 | 44.1, 36.3, 40.9 | 843, 814, 820 |
| E `fe-haze-cost` | 12.82, 13.04, 13.15 | **13.04** | 12.2, 11.7, 12.5 | 30.5, 37.5, 34.7 | 937, 921, 913 |

E is 0.13 ms above `main` by the median of run means (each E run -0.41 to +0.13 ms from the A run of
the same round, and 12.82 to 13.15 ms against the 13.5 ms limit). C reproduces the lead's
figure (+1.7 ms). R110 draw calls (566) and triangles (1,859,030) are identical in all three.
E's histogram is back to `main`'s shape (25-30 ms bin: 49, 47, 21 frames against C's 126).

## 4. Image: the eight plates

`renders/dev/fe/haze_cost/scripts/plates3.sh`: photo1914, t 1800, high, 1600 px, frozen render,
builds A, C, E and C again (noise floor). Pixel difference, max over RGB, grey levels:

| plate | E vs C: % pixels > 0 | E vs C: max | C vs C (noise) max | A vs E: % > 10 levels | A vs C: % > 10 levels |
|---|---|---|---|---|---|
| R001 | 0.87 | 1 | 0 | 0.834 | 0.833 |
| R002 | 0.11 | 1 | 1 | 0 | 0 |
| R003 | 0.09 | 1 | 1 | 0.072 | 0.072 |
| R004 | 0.40 | 1 | 0 | 0.411 | 0.412 |
| R108 | 0.16 | 1 | 1 | 0 | 0 |
| R110 | 0.16 | 1 | 1 | 0 | 0 |
| R111 | 0.17 | 1 | 1 | 0 | 0 |
| R112 | 0.14 | 1 | 1 | 0 | 0 |

E against `light-pass35a`: no pixel differs by more than 1 grey level in any plate (half
precision of the precomputed texels); no pixel over 2 levels. E against `main` is the haze
change of pass 35a, with the same figures as C against `main` to the third decimal. Pairs and
difference images: `renders/dev/fe/haze_cost/pairs_C_E/` and `pairs_A_E/` (`*_pair.png`
before | after, `*_diff.png` x8). The raw plate PNGs were not committed (they are inside the
pair images).

## 5. Checks on the branch

Run on bd6bbbc6 (the measured code) after the timing: typecheck 0; vitest 909 passed, 4 skipped
(92 files); check:ui 13/13 capabilities, 0 console and page errors, frames over 100 ms 3 of 3394
(1 excluding loads); tour hash 5e1760b2...5d557e04 (`npm run tour:hash`, same as `main`;
`world/cameras/tour.json` not in the diff).

## 6. Not determined

- Why the second along-ray sample costs about 2 ms while the first costs nothing measurable.
- Whether the remaining +0.2 to +0.6 ms at fixed poses (bench) is the two extra texel reads or
  noise; in the live uncapped mean it is +0.13 ms.
- WebGL2 and the medium and low tiers were not measured.
- A quiet-machine figure: none of these runs was quiet.

## Files

- `world/src/lit/lit.ts` (the fix: `makeSHTexture`, `SH_TEXELS`, `packSHHaze`, `coarseSH` divisor,
  `hazeSourceSH`, `hazeFogNode`).
- Scripts: `renders/dev/fe/haze_cost/scripts/` (`gpu_passes.ts`, `passes_run.sh`, `poses6.json`,
  `plates3.sh`). Measurement-only variant branches `fe-haze-tmp-k0` and `fe-haze-tmp-k1`
  (35a with K = 0 and 1) were deleted after the runs; each was one line of `lit.ts`.
- Results: `renders/dev/fe/haze_cost/results/{passes1,passes2,passes3,poses_rec}/`,
  `renders/dev/fe/d171/results/ace_haze1/`, plate sidecars and logs in
  `renders/dev/fe/haze_cost/plates/`, pairs in `pairs_C_E/` and `pairs_A_E/`.
