# First-view bytes under 4.5 MB (fe-first-view-5mb)

Frontend agent, 2026-12-17. Branch `fe-first-view-5mb` from `main` da8364d3. Question: QA round 17
check 6 refuses both load budgets as "NOT physically consistent": 7,667,946 bytes before the first
view need 1,227 ms at 50 Mbit/s, the world was built at 811 ms. Target: first-view bytes at
50 Mbit/s (scorer method, D151) at or below 4.5 MB, consistent in every run, by moving bytes, not by
delaying world-built. Nothing under `scorer/` was changed; no asset content or lightmap bake was
changed; Blender was not run.

## Summary

- **Result.** 4,313,099 bytes, 92 requests, in 3 of 3 runs at 50 Mbit/s and 3 of 3 unthrottled
  (main: 7,637,074 bytes, 180 requests, every run). Minimum wire time 690 ms; world built 995 to
  1,013 ms at 50 Mbit/s: consistent in 3 of 3 (main: 0 of 3 in the same interleaved series, 1,222 ms
  needed, built 952 to 992 ms).
- **What moved behind the first view** (`World.FIRST_VIEW_GATE` gains "bg", "dress", "tex"):
  - the background layer (gate "bg": 31 drawn entries in the opening view, all at the far end of the
    shop; its low lightmap `bg.lm.low`, 213,172 bytes, goes with it);
  - the floor dressing (gate "dress": machines, benches, racks, work in progress, barrels, crates
    around the line). The hung dressing (countershafts, belt drops, pulleys, pipe runs, cords, ducts:
    every dressing asset whose geometry starts 1 m or more above the floor, by the manifest bounding
    box) stays in the first view: the opening camera looks through it over the line;
  - the normal and ORM maps of every tiling material (gate "tex": 1,258,418 bytes at main's first
    view). Until they arrive each is drawn with a 4 x 4 image of the file's mean colour
    (`world/materials/tex_means.json`, made by `world/tools/tex_means.ts` from the shipped files;
    the albedo mean is taken in linear light). Albedo maps still load before the first view, except
    those first asked for by a stand-in (below), which wait too.
- **No new node builds in visible frames.** The moved layers' render states are built during
  pre-show on stand-ins (D121 ruling 2's plan): `world/src/standIn.ts` makes each background and
  floor-dressing asset from a build-time table of its file (`ui/build/standin_plugin.ts`, virtual
  module `virtual:hp-standins`, 4,140 bytes gzipped: node tree, names, LOD levels, parts, materials,
  vertex layout, manifest bounding box; one degenerate triangle per primitive). The layers' own
  layout code (`assembleBackground`, `assembleDressing`, split from the async loaders) makes the same
  sets, kept disabled under a `standins` group in the scene, warmed like any set, and disposed once
  the real sets have been queued and warmed (three drops a cached node state when its last user
  goes). D102 count: 2 node builds after ready in every configuration, main and branch (below).
- **Total bytes of the full load:** +7,858 bytes (43,784,939 -> 43,792,797 unthrottled; the bundle
  grows by the stand-in table and the means). Full load at 50 Mbit/s ends later: 10.7 to 11.2 s
  against 10.2 to 10.4 s (3 runs each), as the floor dressing, background and maps start after the
  first view.
- **Visible change:** the first view lacks the floor dressing and the background layer (5.34 % of
  pixels differ by more than 10 levels from main's first view in one screenshot pair; 17.50 % before
  the hung dressing was kept in). They appear some seconds later, warmed, without builds. After full
  load the views match (0.86 %, the men having moved). Plates: below.

## Plates and checks

- **Plates** (photo1914, t 1800, high, 1600 px; main `build/fv/dist_main` vs branch, served on 5631/5632;
  `build/fv/plates.ts` is a copy of `renders/dev/fe/flash_clear/scripts/plates.ts`, which waits for
  the full load): pixels differing by more than 10 levels: R001 0, R002 0, R003 0, R004 0, R108 0,
  R110 0, R111 0, R112 0 %; max difference 1 level in every plate. A second main render (noise floor)
  gives the same figures.
- typecheck: 0 errors. vitest: 96 files, 926 passed, 4 skipped (new: `world/test/standIn.test.ts`,
  `world/test/texGate.test.ts`, `world/test/dressingPart.test.ts`).
- `npm run check:ui`: 13/13, 0 console errors, 0 page errors.
- `npm run check:photo`: FAIL from R108's stale reference only (`staleCameras: ["R108"]`); every
  fixed point that was measured is "ok"; curve pass.
- `npm run tour:hash`: 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged).
- `npm run score -- --skip-ui --no-write`: check 1 82.4 PASS, check 3 99.7 PASS (1 failure line),
  check 7 100.0 PASS, leakage 0 hits.
- `npm run check:warm-hidden`: pass.

## Byte breakdown at 50 Mbit/s (scorer method, run 1 of each)

| Category | main bytes | req | branch bytes | req | Why the opening frame needs it |
|---|---:|---:|---:|---:|---|
| glb | 3,419,385 | 87 | 1,574,898 | 52 | building, line, stock, crowd tools, hung dressing |
| js bundle | 1,090,555 | 1 | 1,098,413 | 1 | the app (+7,858: stand-in table, means) |
| tex orm | 798,554 | 24 | 0 | 0 | moved: mean colour until the first view is shown |
| inst.lm.low | 701,480 | 1 | 701,480 | 1 | light of the line's and building's instances |
| tex normal | 459,864 | 10 | 0 | 0 | moved: flat mean normal until shown |
| tex albedo | 317,376 | 15 | 317,376 | 15 | colour of the building and line materials |
| floor_mask | 291,208 | 1 | 291,208 | 1 | the floor's wear and stains |
| bg.lm.low | 213,172 | 1 | 0 | 0 | moved with the background layer |
| probes_line_B.bin | 158,396 | 1 | 158,396 | 1 | probe light of the men and moving parts |
| floor.lm.low | 52,064 | 1 | 52,064 | 1 | floor light |
| data URIs | 49,420 | 32 | 33,664 | 14 | inline buffers of small GLBs |
| other textures | 40,938 | 3 | 40,938 | 3 | |
| shell.lm.low | 39,966 | 1 | 39,966 | 1 | building shell light |
| html, css | 4,696 | 2 | 4,696 | 2 | |
| **total** | **7,637,074** | **180** | **4,313,099** | **92** | |

GLBs that left the list: the background layer's 19 own files and those it shares with the floor
dressing, and the floor dressing's own files (35 in all, 1,844,487 bytes). The ten largest of those
still in it: `prop.bin.trough.short` 152,177, `mach.magneto.line_b.drive` 120,545,
`mach.magneto.line_b.tail` 116,869, `part.flywheel.bare` 61,235, `mach.shafting.countershaft` 59,375,
`mach.magneto.line_b.pipe_bay` 57,355, `prop.rack.magneto_finished` 56,107, `prop.truck.platform`
50,059, `env.craneway.bay` 47,039, `env.shop.sawtooth_tile` 41,347.

## Measured runs (interleaved main / branch, same machine, not quiet)

| Run | Build | Mbit | Bytes | Req | World built ms | Ready ms | Wire ms | Consistent | Complete ms |
|---|---|---:|---:|---:|---:|---:|---:|---|---:|
| 1 | main | 50 | 7,637,074 | 180 | 990 | 3,614 | 1,222 | no | 10,271 |
| 1 | branch | 50 | 4,313,099 | 92 | 996 | 3,667 | 690 | yes | 11,244 |
| 2 | main | 50 | 7,637,074 | 180 | 952 | 3,448 | 1,222 | no | 10,184 |
| 2 | branch | 50 | 4,313,099 | 92 | 995 | 3,527 | 690 | yes | 10,964 |
| 3 | main | 50 | 7,637,074 | 180 | 992 | 3,649 | 1,222 | no | 10,383 |
| 3 | branch | 50 | 4,313,099 | 92 | 1,013 | 3,375 | 690 | yes | 10,688 |
| 1 | main | 0 | 7,637,074 | 180 | 971 | 3,920 | | | 5,383 |
| 1 | branch | 0 | 4,313,099 | 92 | 921 | 3,737 | | | 5,119 |
| 2 | main | 0 | 7,637,074 | 180 | 975 | 3,928 | | | 5,286 |
| 2 | branch | 0 | 4,313,099 | 92 | 1,027 | 4,081 | | | 5,504 |
| 3 | main | 0 | 7,637,074 | 180 | 978 | 4,113 | | | 5,488 |
| 3 | branch | 0 | 4,313,099 | 92 | 957 | 3,962 | | | 5,372 |

Method: `build/fv/probe.ts` (git-ignored), a copy of `scorer/ui/check_perf.ts` loadTime's method
(CDP cache off, `Network.loadingFinished` encodedDataLength, snapshot once ready, a first frame and
`navToWorldBuiltMs` are seen; 20 ms latency at 50 Mbit/s), on production builds served by
`vite preview` on a port of its own. Times are on a busy machine: figures of merit are the bytes and
counts; times serve only the consistency test. Main 3 of 3 inconsistent here; QA round 17 saw the
same.

An earlier version of the branch also kept the hung dressing out: 4,049,983 bytes (6 of 6 runs
consistent), but the opening view lost the countershafts and belts over the line (17.50 % of pixels
off by more than 10 levels from main's first view). Keeping them costs 263,116 bytes.

## D102 counts (node builds after ready, `?diag=pipes`, `build/fv/builds.ts`)

| Config | main 0 Mbit | main 50 | branch 0 | branch 50 |
|---|---:|---:|---:|---:|
| high (WebGPU) | 2 | 2 | 2 | 2 |
| medium (WebGPU) | 2 | | 2 | 2 |
| webgl2 (medium) | 2 | 2 | 2 | 2 |
| phone (390 x 844 @2, low) | 2 | 2 | 2 | 2 |

The 2 are the same in every run: `crowd.tool.part.flywheel.screwsdown16.warm` and one unnamed mesh,
both `mat.cast_iron_machined`, on main too. One branch run before the dispose fix showed 22 bg builds
after ready on high: the stand-ins were disposed in the same warm step in which the real background
arrived, before its sets were queued; fixed (dispose check after the queueing, and a real set counts
only once released). After the fix: 2 in each of 19 branch runs over the four configurations and both line speeds. Main runs with
a timed-out pre-show (busy machine) show 15 to 47, as before.

`npm run check:warm-hidden`: pass (after-ready 0 failing samples of 20, preshow 0 of 10, crowd
stand-ins 0 hidden draws).

Draw lists (`__hp.drawList()`): first view main 147 entries / 295 calls, branch (without the hung
dressing) 59 / 116; after full load 182 / 407 on both, identical entry by entry: the stand-ins are
never drawn.

## What is uncertain

- The first view no longer shows the floor dressing and background layer; whether that is an
  acceptable opening frame is a judgement for the chief (D151 allows "behind the first view").
- Normal and ORM maps pop in after the first view (mean colour first). They arrive in the first
  seconds; I did not measure when each is in.
- The hung/floor split threshold (1.0 m above the floor, manifest bbox) is mine.
- Times are from a busy machine; the consistency margin at 50 Mbit/s is 300 ms of build time against
  690 ms of wire time, in 3 runs.
- No shader or post-processing was changed. Draw counts after full load are unchanged; first-view
  draw counts fall. The stand-ins are drawn only in the warm-up (off screen, degenerate triangles).
