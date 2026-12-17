# The load race of char.worker.b1.glb (fe-load-race)

Frontend agent, 2026-12-17. Branch `fe-load-race` from `main` 09477ccd. Source of the question:
`docs/research/crowd_r32.md`, "First-view bytes": in 2 of 3 runs `char.worker.b1.glb`
(2,328,531 bytes) was in the scorer's first-view request list, 8,333,445 -> 10,662,795 bytes with
identical files. Nothing under `scorer/` was changed.

## Summary

- **Cause.** The worker body files wait for the first-view gate ("bodies", `World.FIRST_VIEW_GATE`).
  The gate opens when pre-show ends (`whenFirstViewWarmed`), which is *before* the loading box
  closes (`load.phase` "ready" is set one await later) and before the first view's frame is drawn.
  `Crowd.load` resumes on the same tick and requests body b1 (glb and bones). The scorer's list is
  read when `ready`, a first frame and `navToWorldBuiltMs` have all been seen by its polls, which is
  33 to 137 ms after the gate opened in these runs. On an unthrottled line b1 takes 9 to 130 ms, so
  whether it lands in the list is a race. The near men's four character textures (701,652 bytes,
  `tex.char.skin.albedo`, `tex.char.face`, `tex.char.skin.packed`, `tex.char.atlas.normal`) wait
  on the same promise (`charFilesAfter = bodiesAfter`) and, being small, made the list in every
  unthrottled run. At 50 Mbit/s neither can finish in that window, so the throttled figure did not
  race.
- **Intended plan** (D120 ruling 3, D121 ruling 2, `world.ts` FIRST_VIEW_GATE comment): body files
  follow the first view; the men's render states are built during pre-show on stand-ins, so the
  first view needs none of the files.
- **Fix.** "bodies" waiters now start after the first frame drawn with the gate open plus
  `World.FIRST_VIEW_SETTLE_FRAMES` = 10 more frames (counted in `World.render`). A point in the
  frame sequence, not a timer. The other gated kinds are unchanged; the first view waits on
  nothing new.
- **Proof.** Unthrottled, interleaved main/branch: main 10,662,794 (b1 in) in 3 of 6 runs and
  8,334,263 in 3 of 6; branch 7,632,758 in 6 of 6. Plus 5 earlier main-only unthrottled runs (4 of
  5 with b1). At 50 Mbit/s: main 7,632,611 in 10 of 10, branch 7,632,758 in 5 of 5 (+147 bytes:
  `index.js`).

## Method

`renders/dev/fe/load_race/scripts/race_probe.ts`: the scorer's first-view byte method as in
`scorer/ui/check_perf.ts loadTime()` (CDP `Network.setCacheDisabled`, `Network.loadingFinished`
`encodedDataLength` summed, `page.goto`, wait for phase "ready" and `navToFirstFrameMs`, then wait
for `navToWorldBuiltMs`, snapshot the list), viewport 2560x1440 @1x, `?state=B&slice=magneto&seed=1`,
default tier, unthrottled (scorer's `load[0]` and `loadByTier`) or 50 Mbit/s with 20 ms latency
(scorer's `load[1]`). It also reads, on the page clock: the gate's opening time
(`scene().warm.gate.openedMs`), ready, first frame, world built, the page time right after the
snapshot, and Resource Timing of the body files. `race_run.sh RUNS MBIT RESNAME NAME...` runs the
builds interleaved (vite preview on 5600+, builds by `renders/dev/fe/d171/scripts/build_ref.sh`:
M = 09477ccd, L = this branch). Results: `renders/dev/fe/load_race/results/{main0,ml0,main50,ml50}/`.
Machine busy (load about 4 to 7, macOS indexing); the byte counts do not depend on it, the race
margins do.

## Results

Unthrottled, interleaved (`ml0`), times in ms on the page clock:

| run | build | bytes at first view | requests | b1 in list | gate | first frame | snapshot | b1 start-end |
|---|---|---|---|---|---|---|---|---|
| 1 | main | 10,662,794 | 185 | yes | 3605 | 3607 | 3649 | 3605-3633 |
| 1 | branch | 7,632,758 | 180 | no | 4511 | 4558 | 4590 | 4926-5050 |
| 2 | main | 8,334,263 | 184 | no | 3834 | 3844 | 3885 | 3834-3881 |
| 2 | branch | 7,632,758 | 180 | no | 4134 | 4136 | 4161 | 4365-4384 |
| 3 | main | 8,334,263 | 184 | no | 4516 | 4518 | 4626 | 4517-4629 |
| 3 | branch | 7,632,758 | 180 | no | 3724 | 3734 | 3796 | 3908-3970 |
| 4 | main | 10,662,794 | 185 | yes | 4503 | 4518 | 4558 | 4510-4533 |
| 4 | branch | 7,632,758 | 180 | no | 4514 | 4521 | 4583 | 4728-4794 |
| 5 | main | 10,662,794 | 185 | yes | 4550 | 4561 | 4654 | 4560-4623 |
| 5 | branch | 7,632,758 | 180 | no | 4519 | 4534 | 4604 | 4765-4826 |
| 6 | main | 8,334,263 | 184 | no | 4518 | 4530 | 4655 | 4528-4658 |
| 6 | branch | 7,632,758 | 180 | no | 4062 | 4072 | 4100 | 4478-4546 |

Main-only unthrottled (`main0`, earlier): 10,662,794 in runs 1, 2, 3, 5; 8,334,263 in run 4 (b1
finished 1 ms after the snapshot). On main b1 starts 0 to 10 ms after the gate opens, i.e. before
or with the first frame, and ends 31 ms before to 3 ms after the snapshot. On the branch b1 starts
184 to 416 ms after the gate and 112 to 378 ms after the snapshot.

The 8,334,263 figure on main is not "clean" either: it holds the four character textures
(701,652 bytes) in all 11 unthrottled main runs. The branch figure leaves them out as well, so
the unthrottled and the 50 Mbit/s first-view lists are now the same set of files.

50 Mbit/s, interleaved (`ml50`): main 7,632,611 bytes, 180 requests, in 5 of 5; branch 7,632,758,
180, in 5 of 5. Main-only (`main50`): 7,632,611 in 5 of 5. Gate to b1 start: main 0 to 1 ms, branch 171 to 184 ms.

Note: crowd_r32's 8,333,445 / 10,662,795 were taken before crowd r32 merged; `main` now reads
8,334,263 / 10,662,794 by the same method (index.js size).

## Cost

The first worker body is requested 0.17 to 0.42 s later than before (10 frames of the first view;
those frames are slow, 17 to 40 ms each). The line's men stay on their stand-ins that much longer
on a cold load. Nothing in the first view changes; the gate, `ready` and the first frame are not
moved by the change. Second-stage downloads that wait on `crowd.firstBody` (later unit stages,
full lightmaps, late background assets) move with it.

## Changed files

- `world/src/world.ts`: `afterFirstView` routes "bodies" to `shownWaiters`;
  `FIRST_VIEW_SETTLE_FRAMES` (10) and `framesSinceGate`, counted at the end of `render()`.
  `?fvgate=` and the pre-show/warm-up diagnosis switches behave as before (with "bodies" not
  gated, or pre-show off, the files start at once).

## Checks on the branch

Run on 9335b00c: typecheck 0; vitest 909 passed, 4 skipped (92 files); check:ui 13/13
capabilities, 0 console and page errors, frames over 100 ms 11 of 3309 (9 excluding loads; machine
busy); check:warm-hidden pass; tour hash 5e1760b2...5d557e04 (`npm run tour:hash`, same as `main`;
`world/cameras/tour.json` not in the diff). Render mode: R110 and R001 frozen renders
(`plates.ts`, photo1914, t 1800, high, 1600 px) from the branch build complete and match `main`'s
(R001 0 pixels differ; R110 0.0006 % by 1 grey level).

## Not determined

- The race margin on a slower machine. The order is fixed in the frame sequence (gate, first
  frame, 10 frames, then the request), but the scorer's snapshot is taken by its own polls; it
  came 25 to 125 ms after the first frame here, and the request 112 ms or more after the
  snapshot. A machine whose first frames are much faster than its CDP round trips would shorten
  that margin.
- Phone and WebGL2 loads were not measured.
