# Machinery pass mach-slide: the piston-and-rod work-slide after S001's p.104 drawing

Machinery builder (Opus 5.5), 2026-12-19, branch `mach-slide` from `main` cc72f3ca. Closes gap G1 of
`docs/research/env_pistonbench.md` (D199, D200). Generator: `world/blender/build_background.py` (SLIDE14,
`work_slide_sheet`), `world/tools/make_background.ts` (section 1b PB.slideX/slideY, section 8, section 12, 12b,
section 19). Sources: S001 p.104 drawing (leaf 127) and pp.108-110 text. The scored plates (R001-R004, R108,
R110-R112) were not used for any size or place (D082); they are used only for the before/after pairs.

## 1. The slide, figure by figure

The page image of leaf 127 was rendered at 400 dpi into the session scratchpad and measured by pixel runs along
rows and columns (bench 14 ft 0 in = 1473 px in plan, so 8.77 px/in along the bench; 4 ft 0 in = 429 px, so
8.94 px/in across it). The drawing is "Plan and Elevation of Piston-and-Rod-Assembling Bench and Slide, Showing
Dimensions"; it is not a scored plate.

| Figure | Value built | Source | Kind |
|---|---|---|---|
| Length | 14 ft 0 in | drawing dimension "14'-0"" over the slide in plan (measured 1477 px = 14.08 ft) | printed |
| Place across the bench | on the centre line | plan: slide centre 270 px, bench centre 270.5 px | measured (high) |
| Overhang at the high end | 18 in beyond the bench end | drawing dimension "18"" (measured 17.9 in) | printed |
| Height at the high end | underside 18 in over the bench top | elevation dimension "18"" (measured 18.1-18.5 in) | printed |
| Which end is high | east; low end at the inspector (west) | drawing: inspector I and block G beyond the low end; west from S001 p.105 caption text (D199 ruling 5) | printed + D199 |
| Fall | 6.5 deg (0.113 ft/ft) | elevation: underside 0.113-0.115 ft/ft; it meets the bench top about 13.2 ft from the high end | measured (estimate) |
| Low end | last 0.75 ft flat on the bench top, closed by an end plate | elevation: a closed end piece 8.8 in long on the bench top | measured (estimate) |
| Low end position | 1.5 ft inside the inspector's end of the bench | plan: 17.5 in | measured, follows from 14 ft and 18 in |
| Width | 8 in outside | plan: 8.05 in between the line centres (7.0 in inside, 9.1 in outside) | measured (estimate) |
| Side height | 5 in | elevation: drawn depth 5.0 in; a second line 0.9 in under the top read as a turned edge, not modelled | measured (estimate) |
| Sheet | 0.36 in (0.03 ft) | none; kept from pass 33 so the sides draw at distance | estimate |
| Support | one upright at the bench's high end, outer face at the bench end; nothing else | elevation: one post 2.5 in wide at x 0-2.5 in inside the bench end | measured |
| Post form | 2-in pipe (2.375 in outside) on a foot flange, 0.1 ft inside the end | none (the drawing gives an outline) | estimate |
| Material | black sheet iron (`mat.mach.sheet_steel`) | S001 p.110 as recorded in `docs/sources.md` ("usually inclined sheet-iron troughs"; not found again in the djvu OCR in this pass); S001 p.160 OCR "such metal troughs, or 'work slides'" | inference |
| Load | 5 completed assemblies: 3 queued at the low end, 2 on the way down | S001 p.109 OCR: "delivers the completed assemblies close in front of the inspector"; count and places seeded | estimate |

S001 text checked for figures on the slide (pp.105-110, djvu OCR and the earlier page-image readings in
`docs/research/piston_bench_count.md`): p.106 "no inclined work-slide over the bench" (old style); p.108 "Bench
provided with slide"; p.109 the slide carries the completed assembly only and delivers it in front of the
inspector. None gives a size. Every number above comes from the drawing.

In the asset's own frame the high end is local +X, so the slide's middle stands 1.5 ft east of the bench centre
(high end at bench-local +8.5 ft, low end at -5.5 ft). Top of the slide over the floor: 4.83 ft at the high end.

Asset `prop.bg.work_slide_sheet`: triangles 744 / 736 / 36 (lod0 / lod1 / lod2; before 876 / 876 / 12), 3
materials as before, footprint 14.0 x 0.67 ft, height 1.91 ft, UV2 pass (64 px rect, 8.1 texels/m).

## 2. What else changed with it

- **Loads under the slide (section 8).** The seeded loads along the bench centre were placed for a slide 0.82 ft
  over the top. Under the new slide, a load whose plan box comes within 0.05 ft of the slide's and whose top is
  less than 0.1 ft under the slide's underside is drawn in State A only (AB loads) or not at all (State B loads).
  The walk goes on as before, so no State A load moves. Taken out of State B: 3 totes of finished assemblies,
  2 rod tangles, 3 lying piles. Kept under the slide's high part: 2 piles and 1 rod tangle, 0.26-0.35 ft under it.
- **Standing runs (section 19).** The slide is left out of the runs' shared obstacle list; a run that fits
  everything else but stands under the slide's plan box is drawn in State A only. State B loses 2 runs.
- **Bench-edge dressing (section 20).** Dressed per state as before; the B walk now meets the new slide and the
  freed top: State B litter and cans re-flow (see section 4).
- **State A.** Measured against main: the A placement set (asset, place, turn) differs by one standing run
  added (it was blocked on main by a State B pile that is now gone) and 9 litter patches re-flowed on the North
  Bench top. No man moves (section 5).

## 3. Clearance

Measured on the branch layout (plan boxes from the manifest footprints; slide underside from SLIDE14).

| Check | Result |
|---|---|
| Men's bodies (State B, both benches) to the slide's plan box | 2.76 ft nearest (`north_piston_bench.01`, the inspector), assemblers 2.92 ft |
| Men's work pieces (their clip work points) to the slide's plan box | 1.14 ft nearest (North inspector, where the slide is 0.42 ft tall); assemblers 1.31-1.50 ft. The slide lies beyond each work point, never between a man and his work |
| Vises (State B) to the slide | 1.22 ft in plan at every vise: the slide does not pass through or over any vise |
| Inspector's block G | 0.06 ft beyond the slide's end plate (both benches), 0.5 ft south of the centre line |
| North Bench tote of finished assemblies (`north_piston_bench.04`) | 0.01 ft from the slide's low end (box gap) |
| Bench-top loads left under the slide | 3, each 0.26-0.35 ft under the slide's underside |
| Columns (X 562.38 and 582.23 at Y 141.5) | North slide's high end 0.82 ft west of the column box at 582.23 and 0.57 ft north of it; the South slide has no column near |
| `check_men_work` | near 0 of 71, far 0 of 64 failing |
| `check_camera_clearance` | 0 conflicts, nearest 2.09 ft (`south_piston_bench.01` at R110), unchanged |
| `check_workers.py --reach-only` | hand-to-target worst 0.0031 m, OK (unchanged; the check does not see the slide) |

**Conflict with the D200 layout.** The drawing puts the block G on the centre line about 4.5 in from the bench's
west end (bench-local X -6.6) and draws it 6.6 x 9.4 in; the model has it at X -5.8, 0.5 ft south of the centre
line, 6 x 6 in (env-pistonbench, "on the slide's line" of the old slide). It was not moved: on the centre line it
would stand inside the North Bench's tote of finished assemblies (`north_piston_bench.04`, placed from an R112
plate reading). Moving the block, or the tote, is a layout ruling.

## 4. Drop cords at X 609 (task item 2)

`far.far_overhead.06` (X 609, Y 132, AB) and `far.far_overhead.08` (X 609, Y 143.5, B) are `env.shop.drop_cord`
placements in `world/layout/dressing_se.json`, group `far_overhead` (environment pass 7). That file is the
environment's dressing layer: the environment build (`npm run build:env`, `env.bldg.shop_se.glb`) and the line
probes' input hashes (`lineProbes.*.inputs`) read it. They belong to the environment, so they are left as they are
and reported (as env-pistonbench gap G3 already says). make_background.ts section 7f still writes them.

## 5. Bake

`sh world/blender/bake_all.sh bg probes@B lineao floorline@B` (one Blender process per part, one after the other;
these are the parts whose scene holds the State B background placements: the bg atlas, and the State B line
probes, line AO and floor-line atlas, whose rect X 500-620, Y 130-175 covers both benches).

| Part | Time | Peak footprint |
|---|---|---|
| bg (A run, then B run) | 4604 s | 5.75 GB |
| probes@B | 323 s | 3.10 GB |
| lineao | 14 s | 2.96 GB |
| floorline@B | 245 s | 2.97 GB |

Whole script 1 h 51 min. Changed: `shop_se.bg.lm(.low).webp`, `shop_se.floorLine_B.lm(.low).webp`,
`shop_se.probes_line_B.bin`, `shop_se.lightmap.json`. The line-AO images came out byte-identical.
Input hashes after the bake: 52 of 52 `sha256` file records match (assets, background assets incl. the new slide),
and 6 of 6 line-probe `inputs` match; `probesSH` carries an inline hash with no file. Every branch render reports
the bake `verified` with no mismatched asset.

Not re-baked: shell, inst, floor, probes, probes@A, floorline@A. The slide is a State B placement, hidden in every
static and State A part.

## 6. Renders, views, checks

photo1914, t 1800, seed 1, high tier, WebGPU; main = detached sparse worktree of cc72f3ca, branch = 4859fc2a.
JPG pairs (1600 px) in `renders/dev/mach/slide/` (`<plate>_<state>_main.jpg`, `_branch.jpg`), and free-camera
close views of each slide in State B (colour mode, not scored): `close_south_B_*.jpg` (pose 167.1828, 1.8898,
-37.9781, yaw -0.71574, pitch -0.29715, hfov 60), `close_north_B_*.jpg` (173.2788, 1.8898, -41.8795, -0.81987,
-0.32878, 60).

| View | Draw calls main -> branch | Triangles main -> branch | Men in view (who.ts) main / branch, moved |
|---|---|---|---|
| R001 A | 397 -> 398 | 1,259,324 -> 1,259,325 | 55 / 55, 0 |
| R002 B | 498 -> 492 | 1,544,119 -> 1,535,659 | 44 / 44, 0 |
| R003 B | 394 -> 394 | 1,636,160 -> 1,636,160 | 36 / 36, 0 |
| R004 B | 471 -> 469 | 1,278,822 -> 1,262,306 | 54 / 54, 0 |
| R108 A | 541 -> 541 | 1,588,887 -> 1,588,887 | 53 / 53, 0 |
| R110 B | 511 -> 510 | 1,625,572 -> 1,599,067 | 40 / 40, 0 |
| R111 B | 508 -> 502 | 1,628,756 -> 1,614,184 | 35 / 35, 0 |
| R112 B | 529 -> 523 | 1,687,982 -> 1,673,410 | 39 / 39, 0 |
| W03 A | not rendered | not rendered | 63 / 63, 0 |
| W10 B | not rendered | not rendered | 65 / 65, 0 |
| close south B | 463 -> 464 | 1,494,624 -> 1,479,209 | - |
| close north B | 399 -> 395 | 1,277,761 -> 1,269,153 | - |

"Moved": the who.json record of every man (id, clip, clip time, screen positions) compared main against branch.

Checks on the branch: typecheck clean; vitest 1086 passed, 6 skipped; check:ui 13/13 (0 console and page
errors); tour hash 5e1760b2...7e04 (tour.json untouched); `npm run score -- --skip-ui`: leakage 0 hits,
2 allowlisted; check 1 82.4, check 3 99.7 (1 failure line, simulation untouched), check 7 100; check_lod_uv2 0 of
122 fail; check_men_work near 0 of 71, far 0 of 64 failing; check_camera_clearance 0 conflicts;
check_workers --reach-only worst 0.0031 m, OK.

## 7. Gaps and process notes

- **G1 closed** for size and place. The section of the trough, the post and the run-out are drawing readings or
  guesses (section 1).
- **Block G** stays off the drawing's place (section 3, conflict with the D200 layout).
- **Assemblies in the slide** are hidden by the 5-in sides from most views; their count is seeded.
- **Process:** when `check_workers.py` was started, `pgrep -x Blender` counted 5 Blender processes on the machine
  (this pass's bake and other agents' short diagnostic runs), so the 4-process limit was exceeded for the length of
  that check (about 2 min). One Cycles job (this bake) ran at a time; no Blender process of this pass went over
  5.75 GB. The render harness serves on an ephemeral port (port 0, scorer/ui/harness.ts), not in 5890-5899; scorer/
  was not edited.

## mach-blockg (2026-12-19; D202 rulings 1-2; crowd-r35 merged at 539a5a97)

Layout and asset only; no bake. Sources entry: `docs/sources.md`, "Added by machinery pass mach-blockg".

**Block G.** Moved to the p.104 drawing place on both benches: on the centre line, centre 4.5 in from the west end
(bench-local (-6.63, 0); it was at (-5.8, -0.5)). South `bg.south_piston_bench.03` is at (545.832, 131.5), North
`bg.north_piston_bench.05` at (565.678, 143). The asset is still 5.8 in square; the drawing gives about 6.6 x 9.4 in.

**Inspectors (crowd-r35 merge, lead's ruling).** Crowd r35 work point `[0, 1.017, 0.5]` is the block top (35-in top
plus the 0.42-ft block; the generator checks this). Each man stands at the block minus the work-point offset for his
turn. Turns are estimates.
- North `bg.man.north_piston_bench.01`: from (564.058, 142.5) at 90 deg to (564.137, 142.439) at 110 deg. That is
  0.10 ft and 20 deg; he stays south of the centre line, clear of his shelves.
- South `bg.man.south_piston_bench.01`: from (544.212, 133.1) to (544.191, 131.5) at 90 deg. That is 1.6 ft, onto
  the centre line, where the drawing puts I.
  - Turns 20-78 deg were tried. 35-70 deg were refused by the camera check (1.84-1.98 ft from R110, under 2). Every
    accepted turn put him on the west-end floor stock.
  - At 90 deg he is 2.07 ft from R110.
  - Both men's obstacle boxes stay at their old places, so every seeded walk runs as before. A piece of both states
    on the floor inside an inspector's new 1.8-ft square is drawn in State A only: one litter patch
    (`bg.bench_dress.14`). No man is within 1.8 ft of either inspector.
- The South man keeps crowd's right-hand clip variant. The b3 body is excluded from `inspect.piston.h35`, and the
  slide's low end is now straight ahead of him, not to his right.
- The rod that lay at each inspector's hands is set aside by the block at local (-6.9, +-0.8), rotZ 0 (estimate).

**North Bench tote.** The tote of finished assemblies (`bg.north_piston_bench.04`) was placed on the bench top from
R112 (D082 leak). It now stands on the low shelf at the west end, pushed in from the south side: local (-4.75, -1.18),
Z 0.68, rotZ 183 (estimate). The floor north of the shelves was refused by the line's obstacle envelope.

**State B part supply (section 21, group `bench_supply`, 32 placements).** Placed from the text of S001 pp.106-109.
Operation 1 is at the west vise and operation 3 at the east vise, under the slide's high end; both are estimates.
| Piece | Asset | Local x | abs(local y) |
|---|---|---|---|
| op 1: pistons with pins | `prop.bg.wip.piston_pins` (new, 6 pistons) | -4.5 | 0.95 |
| op 1: box of oil | `prop.bg.oil_box` (new) | -4.5 -/+ 0.85 | 1.0 |
| after op 1 (30 in from each vise) | `prop.bg.wip.piston_pin_out` (new, 2 pistons, pin 1.2 in out) | -2.0 | 1.0 |
| op 2: rods | `prop.bg.wip.rods` (new, 4 rods) | 0.5 -/+ 0.45 | 0.95 |
| op 2: pinch screws | `prop.bg.can_parts` | 0.5 -/+ 1.3 | 1.0 |
| after op 2 (30 in from each vise) | 2 x `prop.bg.wip.piston_rod` | 3.0 -/+ 0.35 | 0.70, 1.10 |
| op 3: cotter pins | `prop.bg.can_parts` | 5.5 -/+ 0.8 | 1.0 |
(-/+: towards the bench's west end on the north side, east on the south side, away from the man's side of the vise.)
- The generator stops on any clash with another State B bench-top piece. The check uses oriented boxes, 0.05 ft
  apart, and covers the slide, vises, work pieces, block and jig.
- The new assets are probe-lit and load late (`BG_LATE_ASSETS`, no key shadow). Triangles at lod0/lod1: pistons
  5256/4152, pin_out 1824/1416, rods 2128/1456, oil box 72/72.
- Hand tools are not drawn.

**State B tops no longer from plates.** Section 8 loads and section 19 runs are State A only. Section 20 no longer
dresses the State B tops; its floor litter stays. State A placements are identical to main 109ac8b6, checked by
comparing asset, place and turn sets. Places that are gone from State B (the old B piles, the old block, the old tote)
stay in the State A walk as ghosts (GHOST_B), with the inspectors' rods at their old places (SEED_AT).

**Checks.**
| Check | Result |
|---|---|
| typecheck | clean |
| vitest | 102 files, 1097 passed, 4 skipped |
| `check_men_work` | near 0/71, far 0/64 failing |
| `check_camera_clearance` | 0 conflicts, nearest 2.07 ft (South inspector, R110) |
| `check_lod_uv2` | 0 of 126 fail |
| `check_upright_clear` (crowd r35 up_v5 + up_base rows) | 72 men, 0 new contacts |
| `check_workers --reach-only` | FAIL, 0.7585 m worst, only in crowd r35's new inspector clips |
| who, 10 views vs main 109ac8b6 | place/turn changed only for the two inspectors; no body changes; variant changes from crowd r35 |
| bake status in render sidecars | "verified" in all 8 views, no new gaps |

- **Reach failure.** The failing contacts are: `inspect.piston.h35` R "piston, his right side" 0.709 m;
  `inspect.piston.right.h35` L 0.755 m, R 0.759 m, R rod shank 0.272 m. Every other contact passes. The check reads
  the clip code only, and that code is crowd-r35's (539a5a97) unchanged, so the layout does not cause the failure.
- **Who-check variant changes.** Many background men change variant only: `v0`, `v2` or the plain clip go to `v5`.
  This is crowd r35's upright variant.
- **Bake.** The runtime check matches asset hashes and rects by id, so the stale bake (moved block, moved tote, gone
  B piles, ids of `bench_dress` renumbered) is not reported by any test or sidecar. Light pass 45 must re-bake bg,
  probes@B, lineao and floorline@B.

Renders: `renders/dev/mach/blockg/<plate>_<state>_main.jpg` and `_branch.jpg`. Crops of every changed near man:
`crop_<view>_<man>_main_left_branch_right.jpg`.
