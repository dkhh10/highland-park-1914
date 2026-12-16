# Check 6 after QA round 17: build against machine (fe-perf-r17, diagnosis only)

Frontend agent (Opus 5.5), 2026-12-16, 12:30 to 13:45 UTC. Asked for by D170. No file under
`world/`, `ui/`, `sim/`, `assets/` or `scorer/` was changed. Build A = `e5b8c59c` (round 16),
build B = `8395c95b` (round 17). Scripts, raw results and samplers: `renders/dev/fe/perf_r17/`.

## Verdict

**Both, but not in the way round 17's figures suggest.**

- **Desktop high tier (the failed budget): the machine, not the build.** Run interleaved, A and
  B are equally slow (table 1). Measured without vsync, A and B have the same GPU frame cost on
  the high tier: 15.87 to 15.90 ms against 15.87 to 15.92 ms (table 5). The slow state (about
  33 ms frames) arrives within 25 to 60 s of sustained high-tier rendering, once macOS thermal
  pressure reaches "heavy" (level 2), on either build (table 4). The high tier runs at about
  63 fps of GPU throughput when cool, so it has about 5 % headroom over 60 Hz; any clock
  reduction pushes frames past 16.7 ms and vsync rounds them up to 33 ms.
- **On top of that, the machine adds single stalls of 0.7 to 1.4 s** (free memory 56 to 130 MB,
  swap 4.5 to 6.5 GB) in any tier, on either build: 1 or 2 per `check:perf` run. One such frame
  in a 20 s tour sets its 1 % low at 6 to 12 fps.
- **WebGL2 medium: a real build cost, from `ddbf7b54` (lighting passes 31 and 32, D167).** On a
  cool machine the exposure readback blocks twice as long from that merge on. Sync time per
  20 s tour: 137 to 279 ms before, 341 to 455 ms after. Long frames: 3 to 5 before, 8 to 12
  after. 1 % low without a giant frame: 42 to 48 fps before, 25 to 29 after (table 3). The
  ordinary frames cost the same. In round 17 the hot, memory-short machine then multiplied this
  into 2.4 to 19 fps.
- Size, as far as this machine lets me separate them:
  - High tier 1 % low, 29.9 in round 17: all machine (thermal state plus memory stalls), 0 build.
  - WebGL2 medium 1 % low: build about 45 to 27 fps on a cool machine; machine 27 to 2 to 12.
  - Medium WebGPU's one slow run in round 17 also happens on A here (runs 3 and 5): machine.

## 1. Build against build, interleaved (`check:perf`, unchanged scorer)

Each build in its own sparse git worktree (no `renders/`), built once with `vite build` from the
repo's `node_modules`. Each run is `tsx scorer/ui/check_perf.ts --skip-build --json` inside that
worktree. The scorer is identical in A, B and `main` (`git diff` empty for `scorer/ui`,
`scorer/lib`, `check6_perf.ts`). One detached chain ran A B A B A B. State was read before each
run (`vm_stat`, `vm.swapusage`, load average, `pmset -g batt`, thermal pressure). Every run was
on AC power, 100 %, charged. 1 % low is computed as the scorer does (1000 / mean of the slowest
ceil(1 %) frame times).

**Table 1.** Median fps / 1 % low fps (frames over 25 ms) [index of the first long frame].

| Run | Build | UTC | free MB / swap MB / load1 / thermal before | high 60x | medium | low | WebGL2 medium: 1 % low / max ms (frames > 25 ms) | high 1000x | readyMs unthrottled / 50 Mbit (built) | competing cores peak / mean |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | A | 12:32 | 76 / 4,506 / 6.21 / 0 | 59.88 / 7.06 (18) [0] | 59.88 / 59.52 (0) | 59.88 / 11.79 (1) | 25.70 / 50 (15) | 59.88 / 29.94 (112) | 3,311 / 3,243 (817) | 3.52 / 2.55 |
| 2 | B | 12:35 | 4,235 / 5,917 / 8.28 / 2 | 30.03 / 28.16 (435) [0] | 59.88 / 29.93 (33) | 59.88 / 10.89 (1) | 12.00 / 83 (233) | 30.03 / 2.96 (180) | 3,031 / 3,459 (878) | 4.50 / 2.40 |
| 3 | A | 12:38 | 3,604 / 5,781 / 7.38 / 2 | 30.03 / 13.99 (491) [1] | 59.88 / 7.27 (7) | 59.88 / 59.52 (0) | 4.74 / 1,217 (224) | 30.03 / 26.61 (223) | 4,342 / 4,508 (813) | 4.90 / 2.35 |
| 4 | B | 12:42 | 3,941 / 5,913 / 5.55 / 1 | 30.12 / 6.57 (382) [1] | 59.88 / 59.52 (0) | 59.88 / 59.52 (0) | 5.45 / 983 (205) | 30.03 / 29.92 (217) | 2,999 / 3,283 (846) | 2.66 / 2.02 |
| 5 | A | 12:45 | 4,022 / 5,905 / 7.13 / 2 | 59.52 / 5.22 (399) [0] | 59.88 / 28.74 (58) | 59.88 / 11.24 (1) | 12.85 / 83 (309) | 30.03 / 2.76 (192) | 4,225 / 4,535 (954) | 3.36 / 2.40 |
| 6 | B | 12:48 | 4,106 / 6,530 / 9.78 / 2 | 30.03 / 19.99 (546) [0] | 59.88 / 7.17 (66) | 59.88 / 59.52 (0) | 11.99 / 83 (234) | 30.03 / 29.94 (217) | 3,472 / 4,289 (1,158) | 3.56 / 2.14 |

"Free MB" before runs 2 to 6 is high only because the previous run's Chrome had just closed.
During the runs the sampler read 56 to 130 MB free (median 86 to 129 MB), and swap grew from
4.5 to 6.5 GB. The scorer's `busy` flag (peak over 4 cores) was set in runs 2 and 3. The
competing load was `corespotlightd` at 0.85 to 0.88 cores throughout, WindowServer 0.4, the
owner's Brave up to 0.24, and my own `git` (0.1, runs 2 and 3: my error, a diff run during the
chain).

**Is B slower than A beyond the spread within A?** No, on every tour.

| Tour | Spread within A | Spread within B |
|---|---|---|
| High 60x, frames > 25 ms | 18 to 491 | 382 to 546 |
| High 60x, 1 % low | 5.2 to 14.0 | 6.6 to 28.2 |
| Medium, frames > 25 ms | 0 to 58 | 0 to 66 |
| WebGL2, frames > 25 ms | 15 to 309 | 205 to 234 |
| WebGL2, 1 % low | 4.7 to 25.7 | 5.5 to 12.0 |
| High 1000x, frames > 25 ms | 112 to 223 | 180 to 217 |

A (the round-16 build) also produced the round-17 symptoms: a 1,217 ms WebGL2 frame, 30 fps
medians, and a slow medium tour.

Two kinds of long frame:
- **Giant single frames of 0.8 to 1.4 s** (frames over 150 ms, all tours).
  - A: run 1 high@0 1,333, low@545 833; run 3 medium@253 1,367, WebGL2@427 1,217; run 5
    high@0 1,267, low@309 883, 1000x@319 1,317.
  - B: run 2 low@0 917, 1000x@333 1,233; run 4 high@617 983, WebGL2@0 983; run 6
    medium@782 1,200.
  - They occur in any tier, at any frame index, about 2 per run. They set every 1 % low below
    15 fps in table 1. They coincide with free memory under about 130 MB and swap growth; their
    cause is not proven (section 4).
- **The 33 ms slow state:** 30 to 83 % of high-tier frames from run 2 on, both builds.

Static counts from these runs (high tier): draw calls (all passes) A 521 to 526, B 532 to 534;
triangles A 1.56 to 1.60 M, B 1.56 to 1.61 M. Bytes at the first view, 50 Mbit: A 7,551,566
(180 requests), B 7,667,947 (182 requests). Bundle: A 56,918,009, B 57,084,006.

## 2. WebGL2: compiles, uploads, warm-up, readback

The probe (`scripts/gl_probe.ts`) wraps `WebGL2RenderingContext.prototype` in the page. It
records per frame (one count per rAF timestamp): programs linked, programs used for the first
time, shader compiles, texture uploads with their bytes, textures bound for the first time, and
time spent in synchronous calls (`getProgramParameter`, `getError`, `readPixels`,
`clientWaitSync`, `getBufferSubData` and others). It runs `check:perf`'s tour steps on
`tier=medium&renderer=webgl2`. Each probe uses a fresh Chrome, after a wait until thermal
pressure reads 0. The probes in table 2 load twice in the same browser (cold, then warm).

**Table 2.** WebGL2 probe, A and B interleaved.

| Probe | Load | Ready ms | Pre-show ms, timed out | Programs linked in page | Links / first uses / uploads / first binds in the tour | Same, ready to tour start | Frames > 25 ms | 1 % low | Max ms | Sync ms in tour |
|---|---|---|---|---|---|---|---|---|---|---|
| gl1 A | cold | 3,968 | 2,781, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 3 | 47.77 | 33.4 | 137.5 |
| gl1 A | warm | 4,457 | 3,417, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 4 | 44.81 | 33.4 | 180.2 |
| gl2 B | cold | 2,942 | 2,051, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 12 | 10.14 | 700 | 419.3 |
| gl2 B | warm | 3,139 | 2,363, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 9 | 23.98 | 66.8 | 425.9 |
| gl3 A | cold | 3,950 | 2,763, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 3 | 47.77 | 33.4 | 156.5 |
| gl3 A | warm | 3,723 | 2,632, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 5 | 11.99 | 733 | 161.5 |
| gl4 B | cold | 2,914 | 2,045, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 11 | 10.58 | 683 | 378.2 |
| gl4 B | warm | 3,075 | 2,283, no | 81 | 0 / 0 / 0 / 0 | 0 / 0 / 18 / 13 | 17 | 21.81 | 66.7 | 491.6 |

Findings:
- **No program is linked or used for the first time during the tour, and no texture is
  uploaded or first bound, on A or B, cold or warm.** All 81 programs are linked before
  `ready`. 18 uploads and 13 first binds fall between `ready` and the tour window (full
  lightmaps and the like), all before the measured window starts; `loadStage` is "complete" at
  tour start in every probe.
- **The warm-up is not skipped on WebGL2.** Pre-show ran 2.0 to 3.4 s over 668 to 674 objects
  and ended by itself (not by its 4.5 s deadline) in all eight loads. The deferred-build cap
  recorded 0 builds after `ready`.
- **MTLCompilerService was idle** (0 cores, max 0.09) in every sample of all my runs, including
  every WebGL2 tour. In round 17 the critic saw it at 2.4 cores. My hypothesis, not tested: that
  was the system's Metal shader cache filling for a build new to the machine. I cannot clear
  that cache to test it.
- **What the WebGL2 long frames are:** the exposure readback. They come every 31 to 33 frames
  (`photo1914.ts`: every 32nd frame on WebGL2). The per-call breakdown in the bisect probes puts
  all the sync time in `getBufferSubData`: 37 calls per tour, one per readback, up to 49 ms
  each. `readPixels` and the fence polls (`clientWaitSync`, about 3.9 per readback) cost under
  0.1 ms. three's `copyTextureToBuffer` polls the fence once per frame and calls
  `getBufferSubData` only after it has signalled, yet that call still blocks 16 to 48 ms. Why it
  blocks after the fence has signalled is not established; my hypothesis is a synchronous round
  trip to Chrome's GPU process that waits for the commands queued so far.
- The worst frames do not cluster in the first 250 tour frames in this session. Share of
  WebGL2 long frames in the first 250 frames: 23 to 28 %, against 21 % of the tour, both builds.
  Round 17's cluster (1,700 ms at frame 0 and 14 frames of 116 to 250 ms) is not reproduced on a
  cool machine. The giant-frame class (683 to 733 ms, one per probe at most) appears on both
  builds.

**Bisect.** Runtime-relevant merges between A and B on the first-parent line: `2dd63cbb`
machinery 30, `0a1edee4` crowd 29, `9aa28897` machinery 31, `fef64213` crowd 30 (m4),
`ddbf7b54` lighting 31+32 (m5), `20dae1a7` machinery 32 (m6), `5ec36049` lighting 33 (m7),
`dba8585a` crowd r31. Nothing after it touches `world/ui/assets/sim`, so B stands for it. Each
probe: one cold WebGL2 load per fresh Chrome, after a cool-down to thermal pressure 0. Order:
A m4 m5 m6 m7 B A B m7 m6 m5 m4 A.

**Table 3.** Sync ms per 20 s tour / frames > 25 ms / 1 % low.

| Build | Before or after `ddbf7b54` | Probes |
|---|---|---|
| A | before | 137.5 / 3 / 47.8; 156.5 / 3 / 47.8; 208.1 / 5 / 42.2; 278.5 / 46 / 17.2; **604.6 / 18 / 18.0** (first probe after the thermal run, see below) |
| m4 `fef64213` | before | 144.4 / 5 / 42.2; 241.7 / 5 / 37.8 |
| m5 `ddbf7b54` | after | 341.2 / 8 / 28.8; 437.9 / 9 / 25.7 |
| m6 `20dae1a7` | after | 407.8 / 10 / 27.7; 417.0 / 9 / 25.7 |
| m7 `5ec36049` | after | 368.1 / 9 / 27.7; 415.5 / 9 / 24.8 |
| B | after | 419.3 / 12 / 10.1; 378.2 / 11 / 10.6; 347.7 / 9 / 27.7; 454.9 / 10 / 24.8 |

**Guilty merge: `ddbf7b54`, "Merge lighting passes 31 and 32: coarse probes as SH L2 radiance"
(D167).**
- The step lies between m4 and m5 in both passes, in opposite orders.
- One outlier: A at 604.6 ms was the first probe after 10 minutes of thermal-probe load. The
  thermal level read 0, but the GPU had clearly not recovered. So the sync time also depends on
  machine state, which is why only interleaved figures are compared.
- Median readback stall on readback frames: 22 to 31 ms before, 41 to 47 ms after.

Without vsync (table 5), the step shows on WebGL2 as +0.35 ms mean frame time (15.52 to 15.70
before, 15.98 to 16.05 after; one m5 run at 17.44). The frames without a stall are equal
(about 14 ms both). The difference is in the readback frames. On WebGPU high there is no step.

**Static counts, A / m4 / m5 (guilty) / B** (`scripts/static_counts.ts`). After `ready` and a
20 s tour at 60x with `?diag=perf`: three's `renderer.info.memory`, and the compiled programs
in `renderer._pipelines.programs`. Texture sample calls are counted in the code
(`textureSample*`/`textureLoad` in WGSL; `texture*`/`texelFetch` in GLSL). They are call
sites, not executed samples.

| Build | Tier / backend | Draw calls max (all passes / camera) | Triangles max (all / camera) | Programs | Program code MB | Vertex programs / sample calls (max in one) | Fragment programs / sample calls (max in one) | Textures / MB on GPU | Geometry MB | three memory total MB |
|---|---|---|---|---|---|---|---|---|---|---|
| A | high/webgpu | 527 / 405 | 1.61 M / 1.15 M | 122 | 7.3 | 40 / 4105 (203) | 82 / 3027 (52) | 104 / 358.5 | 15.7 | 382.4 |
| A | medium/webgpu | 515 / 403 | 1.36 M / 0.99 M | 117 | 7.2 | 37 / 4105 (203) | 80 / 2982 (52) | 101 / 324.9 | 15.6 | 348.5 |
| A | low/webgpu | 194 / 193 | 0.58 M / 0.58 M | 96 | 5.8 | 29 / 3397 (203) | 67 / 2303 (47) | 99 / 186.1 | 10.9 | 203.2 |
| A | medium/webgl2 | 510 / 401 | 1.44 M / 1.01 M | 121 | 8.8 | 41 / 4105 (203) | 80 / 2982 (52) | 101 / 270.3 | 15.1 | 295.2 |
| m4 | high/webgpu | 527 / 408 | 1.62 M / 1.16 M | 122 | 7.3 | 40 / 4105 (203) | 82 / 3027 (52) | 104 / 358.2 | 15.8 | 382.1 |
| m4 | medium/webgpu | 517 / 404 | 1.45 M / 1.02 M | 117 | 7.2 | 37 / 4105 (203) | 80 / 2982 (52) | 101 / 318.6 | 15.7 | 342.3 |
| m4 | low/webgpu | 194 / 193 | 0.58 M / 0.58 M | 96 | 5.8 | 29 / 3397 (203) | 67 / 2303 (47) | 99 / 193.1 | 11.1 | 210.3 |
| m4 | medium/webgl2 | 508 / 399 | 1.45 M / 1.02 M | 121 | 8.8 | 41 / 4105 (203) | 80 / 2982 (52) | 101 / 262.9 | 15.2 | 288.0 |
| m5 | high/webgpu | 527 / 408 | 1.62 M / 1.16 M | 122 | 3.8 | 40 / 1069 (71) | 82 / 2429 (47) | 104 / 309.2 | 15.8 | 329.7 |
| m5 | medium/webgpu | 510 / 400 | 1.44 M / 1.01 M | 117 | 3.7 | 37 / 1069 (71) | 80 / 2384 (47) | 101 / 265.9 | 15.7 | 286.1 |
| m5 | low/webgpu | 194 / 193 | 0.58 M / 0.58 M | 96 | 2.9 | 29 / 889 (71) | 67 / 1804 (42) | 99 / 136.8 | 11.1 | 151.1 |
| m5 | medium/webgl2 | 508 / 399 | 1.45 M / 1.02 M | 121 | 4.4 | 41 / 1069 (71) | 80 / 2384 (47) | 101 / 263.6 | 15.2 | 284.2 |
| B | high/webgpu | 527 / 408 | 1.62 M / 1.16 M | 121 | 3.7 | 39 / 1024 (71) | 82 / 2441 (47) | 104 / 309.2 | 15.7 | 329.6 |
| B | medium/webgpu | 512 / 400 | 1.43 M / 1.01 M | 116 | 3.7 | 36 / 1024 (71) | 80 / 2396 (47) | 101 / 265.3 | 15.7 | 285.4 |
| B | low/webgpu | 200 / 199 | 0.58 M / 0.58 M | 95 | 2.9 | 28 / 844 (71) | 67 / 1811 (42) | 99 / 131.1 | 11.0 | 145.3 |
| B | medium/webgl2 | 511 / 397 | 1.45 M / 1.02 M | 120 | 4.4 | 40 / 1024 (71) | 80 / 2396 (47) | 101 / 260.6 | 15.1 | 281.2 |

The guilty merge is lighter or equal by every static count: vertex sample calls 4,105 to 1,069,
program code 7.3 to 3.8 MB, about 50 MB less texture memory on WebGPU, the same on WebGL2. So
the counts do not explain its WebGL2 stall. What it changed that touches every probe-lit
fragment: the coarse probes became a half-float `Data3DTexture`, seven RGBA texels per probe
stacked in depth, plus SH evaluation. Hypothesis, not tested: on WebGL2 (ANGLE on Metal) that
texture makes each frame's queued work in the GPU process longer, so the readback's synchronous
call waits longer. Test: the same A/B with the SH path off on WebGL2 only (the six-face path is
still in the code for rooms and SH-less bakes).

## 3. First-view list: the two pipe-end files

**Mechanism.** `BG_LATE_ASSETS` does defer the layer's sets. The fetch comes from a second path
in `buildBackground` (`world/src/background.ts`, line 184 on `main`):

```ts
for (const id of Object.keys(BG_BAKE.assets)) hashes[id] = (A[id] ?? (await loadAsset(id, errors)))?.sha256 ?? null;
```

To check that the background atlas belongs to the loaded files, every asset in the bake record
(`shop_se.lightmap.json` → `background.assets`) is loaded for its hash, late or not. Lighting
pass 33's re-bake (`9d4d5255`, merged in `5ec36049`) added `mach.bg.pipe_r112_cap` and
`mach.bg.pipe_r112_nw_end` to that record, with placements `bg.r112_member_ends.02` and `.03`
and their `lightmapST`. At A neither file is in the record.

`prop.bg.wip.pr_stand` is not in the record, so it stays late. It is not timing. Measured in
the browser (`probes/late_probe.txt`, Resource Timing against `warm.gate.openedMs`):
- B: cap requested at 583 ms and nw_end at 653 ms, while the gate opened at 2,401 ms (world
  built 446). pr_stand at 2,525 ms, after the gate.
- A: the late pipe files (`drop`, `cap`) requested at 3,056 ms, after its gate at 2,928 ms.

`loadAsset` caches, so nothing is fetched twice. Cost: 30,590 bytes on the wire before the
first view (13,235 + 17,355), plus the hashing.

Side note on the scorer's list: `check_perf.ts` snapshots `requestListAtBuilt` after `ready`
(it waits for `ready` first, then for `navToWorldBuiltMs`). So the list holds every request
finished by `ready`, not by "built". Here the gate opens at `ready`, so the list is still "before
the first view", as the budget means.

**Smallest change that enforces it (proposal, not done).** `verifyBackground` rejects the whole
background atlas when any recorded asset has no hash ("not-loaded"), so simply skipping late ids
would switch the whole layer to probe light. About 10 lines in `background.ts`, none in
`lit.ts`:
1. In the hash loop, for ids in `BG_LATE_ASSETS`, pass the recorded hash (`BG_BAKE.assets[id]`)
   instead of loading the file. The early layer is verified as before.
2. In `loadLate()`, after loading, compare each late asset's `sha256` with the record. On a
   mismatch, add that asset's sets without the bg atlas (the `withST` filter takes `[]` for it,
   i.e. probe-lit) and push a gap line.

**Check that would catch it (proposal for the owner of `scorer/`).** In `check:ui` or
`check:perf`, after `ready`: read `performance.getEntriesByType("resource")` and
`__hp.scene().warm.gate`. Fail if any request for a held kind started before `gate.openedMs`:
`BG_LATE_ASSETS` files, worker body files, full lightmaps. Cheaper static twin (vitest): fail if
`BG_LATE_ASSETS ∩ keys(BG_BAKE.assets)` is not empty while the loop in step 1 is absent. The
runtime check is the one that also catches future paths.

## 4. The slow state, from outside the app

Sampled every 5 s during all chains (`scripts/sampler.mjs`; `checkperf/ab_sampler.jsonl.gz`,
`probes/p2_sampler.jsonl.gz`):
- thermal pressure (`notifyutil -g com.apple.system.thermalpressurelevel`: 0 nominal, 1
  moderate, 2 heavy);
- free memory, compressor, swap and swap-outs;
- MTLCompilerService CPU (delta of cumulative CPU time);
- the playwright Chrome GPU process's CPU and `footprint` (total, IOAccelerator and IOSurface);
- `vmmap --summary` on it every 60 s.

`powermetrics` needs a password (`sudo -n` refused), so it was skipped; GPU clock and power were
not observed. `pmset -g therm` recorded no thermal or performance warning at any time.

**Table 4.** Thermal probe (`scripts/thermal_probe.ts`). One Chrome, high tier, 20 s tours at
60x, A and B alternating. Block 1 started after the machine had cooled to pressure 0.

| Block | Build | UTC | Frames | > 25 ms | > 100 ms | Max ms | Median ms | 1 % low | Thermal (frames at level: long frames) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A | 13:09:32 | 1,134 | 21 | 1 | 783 | 16.7 | 10.4 | 0: 514 frames, 19 long; 1: 620, 2 |
| 1 | B | 13:09:57 | 1,169 | 32 | 0 | 33 | 16.7 | 29.9 | 2: 1,169, 32 (long frames from second 7 on) |
| 1 | A | 13:10:22 | 860 | 283 | 1 | 983 | 16.7 | 7.2 | 2: 860, 283 |
| 1 | B | 13:10:48 | 740 | 459 | 0 | 50 | 33.3 | 25.2 | 2: 740, 459 |
| 1 | A | 13:11:15 | 704 | 481 | 0 | 67 | 33.3 | 18.5 | 2: 704, 481 |
| 1 | B | 13:11:42 | 680 | 508 | 0 | 50 | 33.3 | 20.0 | 2: 680, 508 |
| 2 | B | 13:16:11 | 759 | 437 | 0 | 50 | 33.3 | 21.8 | 2: 232, 163; 1: 527, 274 |
| 2 | A | 13:16:37 | 808 | 325 | 1 | 1,133 | 16.7 | 6.4 | 1: 808, 325 |
| 2 | B | 13:17:03 | 816 | 382 | 0 | 50 | 16.7 | 27.0 | 1: 816, 382 |
| 2 | A | 13:17:29 | 777 | 361 | 1 | 1,083 | 16.7 | 6.1 | 1: 777, 361 |
| 2 | B | 13:17:54 | 828 | 372 | 0 | 34 | 16.7 | 29.9 | 1: 828, 372 |
| 2 | A | 13:18:20 | 810 | 357 | 0 | 50 | 16.7 | 28.3 | 1: 810, 357 |

Block 2's cool-down did not reach 0 in its 240 s. My design error: the paused page went on
rendering at 60 fps during the wait, and pressure swung between 1 and 2.

What it shows:
- From cool, pressure went 0 → 1 → 2 within about 25 to 45 s of high-tier rendering.
- The slow state set in about 1 to 1.5 minutes in and did not clear while our page kept
  rendering.
- It cleared within about 60 s of Chrome closing (pressure back to 0 at 12:53 and 13:09).
- At level 2 the median itself goes to 33 ms (round 17's run 3: "median 30 fps").
- Order decides, not build: in block 1 the first two tours were clean on both builds.
- In block 2, at level 1, B had 372 to 437 long frames against A's 325 to 361. A small
  difference in B's disfavour, measured once. The uncapped run (table 5) shows no GPU cost
  difference.
- Giant frames: A in 4 of 12 tours, B in 0 of 12. In the `check:perf` and thermal runs together
  A had 11 and B 5; in the WebGL2 probes A had 1 and B 2. A also holds about 50 MB more texture
  memory on WebGPU. This is consistent with memory-pressure stalls, not proven.

**Table 5.** GPU frame cost without vsync (`scripts/uncapped_probe.ts`: Chrome with
`--disable-gpu-vsync --disable-frame-rate-limit`, the method of `scorer/ui/perf_passes.ts
--uncapped`; fresh Chrome per probe, cool start, 12 s tour). Mean ms per frame.

| Backend | A | m4 | m5 (guilty) | B |
|---|---|---|---|---|
| high / WebGPU | 15.90, 15.87 | 16.06, 15.94 | 15.96, 15.89 | 15.92, 15.87 |
| high / WebGPU, frames under 40 ms only | 15.03, 14.84 | 15.16, 15.09 | 15.03, 15.01 | 14.86, 15.02 |
| medium / WebGL2 | 15.67, 15.52 | 15.69, 15.70 | 17.44, 15.98 | 15.99, 16.05 |
| medium / WebGL2, frames under 40 ms only | 14.20, 13.86 | 13.86, 14.12 | 15.14, 14.04 | 14.05, 14.12 |

So the high tier's GPU throughput is about 63 fps cool, on every build. 5 % of headroom is
gone with any clock reduction.

Other samples:
- **GPU process memory:** footprint 0.9 to 2.4 GB, IOAccelerator dirty 50 to 540 MB; vmmap peak
  1.7 to 2.3 GB. No upward trend across tours (no leak). No difference between A and B beyond
  run-to-run spread.
- **MTLCompilerService:** idle throughout (section 2).
- **Free memory:** 56 to 130 MB during every run; swap 4.5 → 6.5 GB over chain 1, with 91,364
  and 48,704 swap-outs in runs 1 and 5. The giant frames fall in this state. Whether they are
  page-ins in the GPU or renderer process, or something else, needs per-process fault counts
  that I could not read without privileges.

**Coincidence, stated plainly.**
- The high tier's slow state coincides with thermal pressure ≥ 1 reached by our own sustained
  rendering. That holds in every tour of table 4 and in chain 1 run 1: the high tour ran at
  pressure 0 with 18 long frames, and the same run's WebGL2 and 1000x tours at 1 to 2 were
  slow.
- It does not coincide with MTLCompilerService (idle), GPU-process memory growth (none) or
  other processes. corespotlightd (0.9 cores in chain 1) was no longer among the top
  processes at 12:54; the slow state still came at 13:10.
- Hypothesis: the GPU clock or power is reduced under thermal pressure, and the high tier, with
  about 5 % headroom, misses vsync. Not proven without powermetrics.
- This also explains round 16's "clean in runs 1 and 2, slow from 10 minutes on".

## What I could not determine

- Why `ddbf7b54` doubles the WebGL2 readback stall while its counts fall (hypothesis and test
  in section 2).
- What the giant 0.7 to 1.4 s frames are (memory paging is the leading candidate; no
  per-process page-fault or GPU-clock data without privileges).
- Whether round 17's WebGL2 1,700 ms first frame and MTLCompilerService at 2.4 cores were a
  cold Metal shader cache (cannot clear the system cache).
- A quiet-machine figure. Load stayed 4.2 to 10 through the session (Spotlight in chain 1); free
  memory never rose above about 130 MB while Chrome ran. The A/B verdict rests on interleaving,
  not on quiet.

## Fixes, in order of expected gain (proposals; no code changed)

1. **High tier headroom (the failed budget).** Cut the high tier's GPU frame by at least 15 to
   20 % (about 15.9 → 13 ms), so a throttled GPU still makes 16.7 ms.
   - Candidates: GTAO at half rate or off on high (D150: halves the long frames in the slow
     state; visual cost near nil at R108 and W02), or render scale 0.9 at 1440p.
   - Better, but larger: dynamic resolution driven by measured frame time.
   - Expected: high 1 % low from about 30 back toward 45+ in the hot state.
   - Cost: 0.5 to 1 frontend day plus a matched-view check; dynamic resolution 2 to 3 days.
2. **WebGL2 readback.**
   - Read the exposure key back far less often on WebGL2: every 256 frames, or only on large
     camera moves. Or keep exposure from the last value with a slower adaptation.
   - Expected: removes most WebGL2 long frames on a cool machine. Before `ddbf7b54` the
     readback already caused 3 to 5 per tour; after it 8 to 12. 1 % low about 27 → near 59.
   - Cost: a constant plus a check that the tour's exposure still settles; under half a day.
   - This also removes most of the cost of item 3.
3. **`ddbf7b54` on WebGL2.** Run the SH-off A/B on WebGL2 (section 2). If confirmed, give
   WebGL2 the six-face path or a 2D-texture packing of the SH. Expected small once item 2 is
   in; cost 0.5 to 1 day (lighting).
4. **Measurement protocol (scorer, Dennis's call).**
   - Start check 6 from thermal pressure 0.
   - Record thermal pressure, free memory and swap in `machineLoad.samples`.
   - Read the median of three runs.
   - Report giant frames (> 500 ms) apart from the 1 % low.
   - Cost: small. Expected: removes most of the run-to-run swing seen in rounds 16 and 17;
     does not make the high tier pass in the hot state.
5. **Late path (section 3).** About 10 lines in `background.ts` plus the resource-timing check.
   Saves 30,590 bytes before the first view (about 5 ms at 50 Mbit). Small; worth it for the
   rule, not for the number.
6. **Memory pressure.** The app's three memory is 285 to 383 MB per tier, and the GPU process
   holds 1 to 2.4 GB. On a machine with about 100 MB free, any extra GB matters. A texture
   budget per tier (high has about 310 MB of textures) is a later lever; no measured gain yet.

## Housekeeping

- `git sparse-checkout` in the A and B worktrees set `extensions.worktreeConfig = true` in the
  shared repository config. It only enables per-worktree config, and I left it as is.
- All A, B and m4 to m7 worktrees were removed, and my servers (ports 5481, 5482, 5484 to 5487)
  stopped. A process check found none of my processes or sleep loops left. The owner's Vite
  server on 5391, the listener on 7265 and Brave were not touched.
