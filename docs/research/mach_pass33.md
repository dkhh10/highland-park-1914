# Machinery pass 33: bench and floor dressing at R110, R111, R112; the pale chute (2026-12-16)

Branch `mach-pass33`. Brief: QA round 17 (critic) reads the piston benches as sparse against the
plates, the chute pieces at R110 as pale, and the near strip at R111 as bare. Model Opus, one
Blender process at a time (three short `--only` builds, under 1 GB), no Cycles, no bake.

## 1. What the sources show, per view (kinds only)

Material read: `docs/reference/photo_index.md` (R110 to R112 entries), `docs/research/hist_r11.md`
(R112 section 2, item list section 5), `docs/research/hist_r18.md` section 4 (17-view table of what
stands between and beside the lines), `docs/sources.md` (S001 piston-bench additions, floor and stock
additions), and the two S001 page images under `docs/reference/photos/` (leaves 128, 130; PD-ship),
looked at for kinds of objects only. No `raw/` or `restricted/` content.

| View | Kind | Shown? | Source |
|---|---|---|---|
| R110 (S001 p.105) | piston-and-rod assemblies standing on their crowns, in runs | yes (already built, pass 32) | S001 p.105; sources.md pass-32 entry |
| R110 | assemblies lying in the work-slide | yes (built) | S001 pp.105, 108, 110 |
| R110 | "pistons in cans" | yes (historian's reading) | hist_r18 section 4 item 3 |
| R110 | loose rods lying on the bench | yes | hist_r11; S001 p.106 ("the rods come to the bench by themselves") |
| R110 | vises at the bench edges | yes (built in bench_flat) | S001 pp.104, 106, 109 |
| R110 | floor | not legible (dark, flash fall-off) | hist_r11 section 3 |
| R111 (S001 p.107 upper) | parts boxes / a pale open box on the bench | yes | photo_index R111; hist_r18 item 4 |
| R111 | dark parts crowding the top | yes (not separable) | sources.md pass-32 entry |
| R111 | floor | very dark, not legible | photo_index R111 |
| R112 (S001 p.107 lower) | top piled high with assemblies, lying among loose parts | yes | hist_r11 section 5 item 2; LOAD_WHY in make_background.ts |
| R112 | the inspector's four shelves | yes (built) | S001 p.107 caption, p.105 |
| R112 | floor | not legible | hist_r11 |
| other plates of the same room/plant | loose small parts and a rod on the floor | yes | S107/R001 ("small washers or nuts and a rod lie on the boards"); hist_r18 item 8 (5 of 17 views) |
| same | boxes or cans moved between men | text | S001 p.272 ("into a box or can"; slides from 1914 "cleaned up the floor") |
| any | stools | **no** (men stand; "a stooping posture very soon tires the workman") | S001 p.111 |
| any | rags | not at these benches; on other lines only | R108 (S001 p.19), S001 p.120 (hist_r18 item 5) |
| any | tins | no separate source beyond "can" | S001 p.272 |

Consequences: two kinds added, both with a source for the kind: loose small parts (pins, nuts,
bolts, rods, open wrench) on bench tops and on the floor, and open sheet-iron cans of small parts on
the bench edges. Not added: stools (contradicted), rags (no source at these benches). Floor dressing
is kept light: S001 p.272 says the 1914 slides cleaned up the floor, and no plate of these benches
shows the floor. Estimates (sizes, contents, counts, places, turns) are marked in the layout file's
group `why` (`bench_dress`, `bench_dress_nb`) and in `docs/sources.md`. Places are seeded by
`world/tools/make_background.ts` section 20; nothing is placed to a plate's pixel positions (D082,
D087).

## 2. What was added

| Asset (new, late, probe-lit) | Tris lod0/1/2 | File bytes | Materials (existing) | Placements |
|---|---|---|---|---|
| `prop.bg.wip.litter` | 580 / 580 / 10 | 23,844 | `mat.mach.iron_cast` (forging), `mat.cast_iron_machined_small` | 45 on bench tops, 14 on the floor |
| `prop.bg.can_parts` | 320 / 320 / 10 | 19,944 | `mat.mach.sheet_steel`, `mat.cast_iron_machined_small` | 13 on bench edges |
| `prop.bg.work_slide_sheet` | 876 / 876 / 12 | 30,140 | `mat.mach.sheet_steel`, `mat.cast_iron_machined_small`, `mat.mach.iron_cast` | the 2 existing slide placements (ids unchanged) |

72 new placements (groups `bench_dress` AB, `bench_dress_nb` B), all ids appended; no earlier id,
position or man changed (checked against the previous file: 0 removed, 0 moved, 2 changed = the two
slides' asset). Rules in section 20: on the top, only in the strip |local Y| 1.0-1.95 ft and in what
section 19 leaves free between loads, clear (oriented plan boxes, 0.02 ft) of every other bench-top
piece, the six vise bodies and each man's work piece grown by 0.45 ft; on the floor, clear of every
obstacle (men's boxes included) and 3 ft from every camera, as section 11.

Byte rule side change: the per-placement `note` of the seeded bench pieces (sections 8, 11, 19, 20;
they only said where and "seeded") is no longer written; the group `what`/`why` and the asset note
carry the provenance. Section 20 coordinates are written at 0.01 ft and 1 deg.

## 3. The pale chute pieces at R110

Asset and material: `prop.bg.work_slide` (placements `bg.south_piston_bench.01`, R110's bench, and
`bg.north_piston_bench.03`), trough in `mat.steel_machined` (slot `mat.mach.machined_steel`, colour
sRGB 0.66, metal 1.0, roughness 0.18-0.45), posts merged into sheet steel, pieces in
`mat.cast_iron_machined_small`. Both placements are in the background bake record, the bake was
verified at render time (status not rejected), so the slide was baked, not probe-lit.

Measured on `main` at R110 (photo mode, high tier; `lightTest` albedo output; 7x7 px means, 0-255):
trough bottom albedo 128-142, bench top 65-66, slide pieces 70-82; normal render trough bottom
89.6-94.1, pieces 41.8-67.1, bench top 29.8-52.7. The decoded-baked-light output is an encoded
debug image and was not converted to numbers; by eye its bands on the pieces match their
surroundings. Reading:
1. The trough reads pale because of its material value: pass 13 chose the machined-steel slot
   ("worn bright"), which has no source; S001 p.110 says work-slides are "usually inclined
   sheet-iron troughs" (library slot `mat.mach.sheet_steel`, "trough linings").
2. The pieces read as pale flat hexagons because the background layer draws lod1 nearest, and
   work_slide's lod1 pieces were six-sided drums with hard edges whose flat end caps face the
   camera and its flash squarely: geometry, not light.
3. Not a missing bake.

Fix: the slide file is in the background bake (all-or-nothing on asset hashes), so it cannot
change without dropping the whole layer to the probes. The two placements now draw a new
probe-lit asset `prop.bg.work_slide_sheet`: same form, footprint and seeded pieces as
work_slide's lod0, trough and posts in black sheet, pieces as lying assemblies with twelve-sided
smooth pistons and their rods. The "worn bright" bottom is not kept (no source). After: the trough
reads dark; the piston crowns facing the camera still read as mid-grey discs (round now). Whether
the crowns are still a tell is for the critic.

## 4. Cost, before (main c1bc4ca8) and after (branch), measured in the browser

`build/p33/measure.ts` (not committed): one page per tier and scored camera, waits as
`scorer/ui/render.ts` incl. the late background assets, reads `scene().cameraPass` (camera pass),
`render()` (whole frame incl. shadow passes) and the compiled programs' `textureSample` counts
(method of light pass 32's fetch script). Counts only, no frame times.

| tier | view | camera-pass draws (d) | camera-pass tris (d) | frame draws (d) | frame tris d | fragment programs b/a | fragment samples b/a | vertex samples b/a |
|---|---|---|---|---|---|---|---|---|
| high | R001 | 317 / 317 (+0) | 961,984 (+0) | 397 / 396 (-1) | -1 | 86/86 | 2421/2421 | 228/228 |
| high | R002 | 362 / 370 (+8) | 974,173 / 1,000,617 (+26,444) | 515 / 527 (+12) | +53,332 | 86/86 | 3360/3360 | 252/252 |
| high | R003 | 268 / 268 (+0) | 961,066 (+0) | 394 / 393 (-1) | -1 | 86/86 | 3348/3348 | 252/252 |
| high | R004 | 380 / 388 (+8) | 972,275 / 991,483 (+19,208) | 484 / 497 (+13) | +37,135 | 86/86 | 2436/2436 | 252/252 |
| high | R108 | 340 / 340 (+0) | 987,554 (+0) | 521 / 521 (+0) | +0 | 86/86 | 3305/3305 | 228/228 |
| high | R110 | 374 / 382 (+8) | 1,030,628 / 1,065,996 (+35,368) | 572 / 596 (+24) | +106,104 | 86/86 | 3348/3348 | 252/252 |
| high | R111 | 329 / 337 (+8) | 968,025 / 983,269 (+15,244) | 542 / 559 (+17) | +41,613 | 86/86 | 3348/3348 | 252/252 |
| high | R112 | 325 / 329 (+4) | 961,501 / 969,465 (+7,964) | 525 / 537 (+12) | +23,892 | 86/86 | 3348/3348 | 252/252 |
| medium | R001 | 292 / 292 (+0) | +0 | 362 / 362 (+0) | +0 | 83/83 | 2405/2405 | 228/228 |
| medium | R002 | 341 / 347 (+6) | +9,124 | 463 / 469 (+6) | +9,124 | 83/83 | 3342/3342 | 252/252 |
| medium | R003 | 244 / 244 (+0) | +0 | 354 / 354 (+0) | +0 | 83/83 | 3332/3332 | 252/252 |
| medium | R004 | 375 / 383 (+8) | +14,508 | 452 / 466 (+14) | +28,376 | 83/83 | 2420/2420 | 252/252 |
| medium | R108 | 311 / 311 (+0) | +0 | 453 / 453 (+0) | +0 | 83/83 | 3289/3289 | 228/228 |
| medium | R110 | 332 / 340 (+8) | +23,328 | 506 / 529 (+23) | +69,983 | 83/83 | 3332/3332 | 252/252 |
| medium | R111 | 329 / 337 (+8) | +15,244 | 521 / 537 (+16) | +41,612 | 83/83 | 3332/3332 | 252/252 |
| medium | R112 | 317 / 321 (+4) | +7,964 | 504 / 517 (+13) | +23,893 | 83/83 | 3332/3332 | 252/252 |
| low | R001 | 172 / 172 (+0) | +0 | 177 / 177 (+0) | +0 | 72/72 | 1900/1900 | 204/204 |
| low | R002 | 179 / 179 (+0) | +0 | 184 / 184 (+0) | +0 | 70/70 | 1850/1850 | 204/204 |
| low | R003 | 145 / 145 (+0) | +0 | 150 / 150 (+0) | +0 | 70/70 | 1838/1838 | 204/204 |
| low | R004 | 178 / 182 (+4) | +6,380 | 183 / 187 (+4) | +6,380 | 70/70 | 1838/1838 | 204/204 |
| low | R108 | 185 / 185 (+0) | +0 | 190 / 190 (+0) | +0 | 72/72 | 1904/1904 | 204/204 |
| low | R110 | 170 / 176 (+6) | +15,780 | 175 / 181 (+6) | +15,780 | 70/70 | 1838/1838 | 204/204 |
| low | R111 | 162 / 164 (+2) | +5,800 | 167 / 169 (+2) | +5,800 | 70/70 | 1838/1838 | 204/204 |
| low | R112 | 162 / 164 (+2) | +5,800 | 167 / 169 (+2) | +5,800 | 70/70 | 1838/1838 | 204/204 |

Against the budget: draw calls at most +8 in the camera pass and +24 per frame (R110, high):
inside +40. Triangles in view (camera pass) at most +35,368 (R110, high): inside +60k; the
whole frame adds the shadow passes and reaches +106,104 at R110 (the new pieces are under
`KEY_CASTER_TOP_M` and so cast key shadows by default; switching that off for them would need a
`background.ts` change outside my allowance). No new program and no change in texture samples in
any view or tier. R002 and R004 gain draws and triangles from benches in their background.

**Bytes.** Request list at the first view (same method as `check_perf.ts`, state B, unthrottled,
cache off): before 10,698,129, after 10,699,555: **+1,426 bytes, budget (zero) missed.** The only
request that changed is the main script (`index-*.js`, 1,090,837 to 1,092,263): the layout file
`world/layout/background_se.json` is bundled into it, so 72 placements are first-view bytes
whatever their assets do. Dropping the seeded notes (section 2) brought the gzip of the minified
JSON from +1,687 to +674 bytes; the residual cannot reach zero without loading the late placements
from a separate file in `loadLate()`, which is the other agent's code (not touched). The three
asset files are not in the first-view list (late-loaded, as intended). Bytes until `complete`:
43,706,798 to 43,782,977 (+76,179, the three files plus the script): inside +400 kB.

## 5. Joint re-bake list

Not baked here. Probe-lit meanwhile (no `lightmapST`; drawn in the plain background sets after the
first view):
- 72 placements `bg.bench_dress.01`-`.N` and `bg.bench_dress_nb.01`-`.N` (assets
  `prop.bg.wip.litter`, `prop.bg.can_parts`);
- `bg.south_piston_bench.01`, `bg.north_piston_bench.03` (now `prop.bg.work_slide_sheet`; their
  old bake entries name `prop.bg.work_slide`, so the runtime's id-and-asset match leaves them on the
  probes);
- still from pass 32: the 28 runs of `prop.bg.wip.pr_stand`.
If the joint re-bake should take them in, the three new assets must be added to the bake's asset
list and `BG_LATE_ASSETS` reconsidered (a baked asset's hash is checked before the first view);
`prop.bg.work_slide` can then leave the bake record (no placement uses it; it is still fetched for
the hash check today).

## 6. Pairs and crops

`renders/dev/mach/pass33/pairs/<R>_plate_before_after.jpg` for R001, R002, R003, R004, R108, R110,
R111, R112 (plate crop from the camera file's `photoCrop` | main | branch, photo mode, high tier,
t 1800 s, seed 1) and `R110|R111|R112_bench_3x_before_top_after_bottom.jpg`.

Seen by me: R110 trough now dark, pieces round; a can and loose parts along the near edges. R111
near strip now carries loose parts and the slide is dark. R112 loose parts on the near top; the
slide dark. R001, R003, R108 unchanged at pair size; R002 and R004 show no change I can see. The
benches are still well below the plates' density; this pass adds small pieces at the edges, it
does not close the gap.

## 7. Checks (branch, 2026-12-16)

- typecheck: clean. vitest: 90 files, 896 passed, 4 skipped.
- `npm run score -- --skip-ui --no-write`: check 1 82.4 PASS, check 3 99.7 PASS (1 failure
  line, as before), check 7 100 PASS, leakage 0 hits. The neutral figure (60.4) is not printed in
  this run's output; not confirmed.
- `npm run tour:hash`: 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged).
- `check_lod_uv2.ts --all`: 119 assets, 0 LODs fail.
- `check_camera_clearance.ts`: 0 conflicts, OK (strict). `check_men_work.ts`: near 0 of 70, far
  0 of 60 failing; `--varied`: same.
- `npm run check:ui`: 13/13, 0 console errors. `npm run check:warm-hidden`: pass.

## 8. Not determined

- Whether the piston crowns in the slide still read as a tell (pale round discs under flash).
- The baked light at the old slide pieces as numbers (debug output not decoded).
- Frame-time cost (not measured, by instruction; D171 says high has no headroom: +24 frame draws
  and +106k frame triangles at R110 are real costs).
