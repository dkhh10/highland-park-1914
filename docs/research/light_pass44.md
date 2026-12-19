# Light pass 44: reflection-visibility prototype (not shipped), board contrast under a dirt film

Branch `light-pass44` from main fd36abac. Reference: our own Cycles path trace (PT), never a plate (D082, D165).
Scripts: `renders/dev/light/pass44/scripts/`. Renders: `renders/dev/light/pass44/` (pairs, crops).

## Summary

| task | result | runtime cost |
|---|---|---|
| 1. reflection-visibility channel (D195 c, D197; design light_pass43.md section 3) | offline prototype built and measured; **targets not met, not built into the runtime** (brief: "If it does not meet them, report the numbers and stop") | none (nothing shipped) |
| 2. board contrast under grime (D197) | shipped: dirt film below the soak, `estimate` | about 10 ALU ops per floor fragment, no fetch, no binding |

Production rendering is unchanged by task 1. The branch keeps the ray pass (`light_pass.py --bake-part floorvis`, not
run by the production bake), its settings in `world/lighting/floor_vis.json` (offline only; the runtime does not read
them) and a diagnostics-only uniform pair (`uDiagOpenSet`, `uDiagOpenVal`, used only under `Lighting.diagTerms`) that
the prototype used to capture the open-floor table fade. With the diag switch off the shader graph is the main one:
an A/B of main against the diag-only build gives 0 pixels changed by more than 2 levels in all eight plates and
three waypoints (`build/p44/pairs_diag`).

## 1. Reflection-visibility prototype

### 1.1 What was built

- `world/blender/light_pass.py` `bake_floor_vis` (part `floorvis`): a 512 x 192 grid over the floor-line rect
  (X 500-620 ft, Y 130-175 ft, 14 px/m), per state. Per texel, GGX lobe rays (Heitz 2018 visible-normal sampling,
  roughness 0.65, weight Smith G1 of the reflected ray) from 2 cm above the floor at 8 azimuths x 2 N.V per band,
  8 lobe samples, 16 rotated sample sets. A ray is hidden when it hits within the reach. Encoded as designed: low band
  (N.V 0.1-0.3) c0 + c1x cos phi + c1y sin phi, mid band (0.3-0.6) c0.
- Occluders, as designed: the state's line hardware, its state-tagged env instances and dressing
  (`floorvis_occluders`; 48 054 triangles in A, 267 057 in B). The statics are left out because the coarse probes
  whose SH the floor specular reads already hold them. A first run used every static as well (360 101 / 579 104
  triangles); that was my misreading of the design and it double-counts. Both are reported.
- Reach 3.05 m (half the coarse probe step, 20 ft / 2), chosen before any result. Sensitivity at 1.52 m and 6.10 m.
- Measured hit albedo (mean of the slot albedo at the hit triangles): A 0.080, B 0.098 (state-only); used in the
  Jimenez 2016 multi-bounce fit (`_mb`). The multi-bounce changes the bands by at most 0.01.
- `renders/dev/light/pass44/scripts/vis44.py` also evaluates V exactly (64 VNDF samples) at every PT floor pixel
  of the five views, to separate the channel's encoding error from the method's error.
- `proto44.py` recombines the runtime's floor specular exactly as the shader does: from diag captures of main
  (`nospec`, the table closed and the table fully open via `uDiagOpenSet/Val`), spec(o) = S0 + o (S1 - S0) is linear
  in the fade's `open`; reconstruction of main and of the pass-42 patch is exact (rec = main, rec = patch to 0.01 in
  every band). The channel then replaces the floor-line AO factor: spec = (S0 + V (S1 - S0)) x V (open = V, the
  design's choice), with the pass-42 open-floor fade (FR_FADE_OPEN 0.4-0.6).
- Path traces: `build/p44/pt`, R001, W02 (state A), R003, R111, R112 (state B), 640 px, 128 spp, without the flow
  parts (P36_NOFLOW, as the bake).

### 1.2 Results (floor bands, runtime / PT, linear day)

Design variant: state occluders, reach 3.05 m, multi-bounce, open-floor fade (`ch3.05_mb+fade`).
`patch` is main with the pass-42 open-floor fade only.

| view | band | main | patch | **design** | target | met |
|---|---|---|---|---|---|---|
| R003 B | near 2-6 m | 1.33 | 1.27 | **1.13** | about 1.0-1.1 | no (0.03 over) |
| R003 B | mid 6-15 m | 1.22 | 1.20 | 1.09 | | |
| R001 A | near | 1.08 | 1.22 | **0.88** | about 1.0-1.05 | no (0.12 under) |
| R001 A | mid | 1.09 | 1.11 | 1.07 | | |
| R112 B | near | 1.16 | 1.22 | **0.98** | about 1.0-1.06 | borderline (0.02 under) |
| R112 B | mid | 0.98 | 1.00 | 0.98 | | |
| R111 B | near | 0.94 | 1.02 | **0.89** | about 1.0 | no |
| R111 B | mid | 0.90 | 0.96 | 0.93 | | |
| W02 A | near | 0.87 | 1.00 | **0.89** | about 1.0 | no |
| W02 A | mid | 0.98 | 1.02 | 0.97 | | |

Sensitivity (near band, same order R003 / R001 / R112 / R111 / W02):

| variant | R003 | R001 | R112 | R111 | W02 |
|---|---|---|---|---|---|
| reach 1.52 m | 1.17 | 0.94 | 1.04 | 0.94 | 0.91 |
| reach 3.05 m (design) | 1.13 | 0.88 | 0.98 | 0.89 | 0.89 |
| reach 6.10 m | 1.08 | 0.85 | 0.94 | 0.84 | 0.87 |
| design, exact V instead of the encoded channel | 1.12 | 0.82 | 0.97 | 0.90 | 0.89 |
| design, fade `open` = line AO instead of V | 1.12 | 0.90 | 1.00 | 0.89 | 0.90 |
| design, table fully open | 1.12 | 0.92 | 1.00 | 0.90 | 0.91 |
| all-geometry occluders, reach 3.05 m | 1.12 | 0.86 | 0.94 | 0.82 | 0.87 |

No reach meets all five targets: a shorter reach helps R001, R111 and W02 but moves R003 away; no single reach is
inside all ranges. Picking one after the fact would be tuning to the PT bands, so I did not.

Encoding error is not the cause: the channel against the exact V at the same pixels has a mean absolute difference
of 0.045-0.078 (state-only) and correlation 0.89-0.96; band means of encoded and exact V differ by at most 0.06
(R001 near, where the encoded channel is the closer one to target).

### 1.3 Why it misses (diagnosis, measured)

`proto44.py` also reports, per band, the factor on the open-table specular that the PT asks for,
need = (PT - nospec) / S1, against the channel's mean V (specular-weighted) in the same pixels:

| view, near band | need | channel V | floor-line AO (today) |
|---|---|---|---|
| R003 | 0.58 | 0.74 | 0.96 |
| R001 | 0.64 | 0.58 | 0.80 |
| R112 | 0.63 | 0.64 | 0.85 |
| R111 | 0.90 | 0.77 | 0.91 |
| W02 | 0.94 | 0.81 | 0.93 |

The errors have opposite signs between views: R003 is under-occluded (V 0.74 against 0.58 needed), W02 and R111 are
over-occluded (0.77-0.81 against 0.90-0.94). In R003 most of the remaining excess sits outside the line hardware: in
Y 140-150 ft (beside the line) the channel's V is 0.81 while the PT asks 0.54 there, and the floor-line AO is 1.00.
So the R003 near excess comes from something the line's own hardware does not hide: most likely the coarse probe
SH's radiance itself (statics at probe scale, 20 ft step) rather than a missing occluder; the all-geometry run
(statics included) moves R003 by 0.01 only, which supports that. In W02 and R111 the channel occludes more than the
PT shows, which points at the table-open term: the open table raises the specular (patch 1.00 / 1.02) and V then
takes away more than the PT's own visibility loss. A per-pixel visibility of the line hardware alone cannot fix both.

Proposal (not done): before another channel, measure the coarse probe SH's specular radiance at the R003 floor
against a PT of the same lobe without the line (a "probe radiance error" map), so that the probe error and the
line's occlusion are separated. If the probe error dominates R003, a finer probe step or a probe-to-floor
correction in the rect would be the lever, not this channel.

### 1.4 Runtime build: not done

Per the brief, the bake script for production, packing into the floor-line atlas, the shader term and the
open-floor fade were not built. The planned packing (no new binding: composite the tile into `lineAOActive` by
`copyTextureToTexture`, read at level 0, gated to the rect) is in light_pass43.md section 3 and still stands if a
later pass revisits it. Cost estimate of that design (not measured): 1 extra texture fetch plus about 15 ALU ops per
floor fragment inside the rect.

Timing of the ray pass (this machine, mathutils BVH): state-only grid 79 s (A) and 105 s (B), BVH build 9-10 s,
peak 0.86 GB. All-geometry grid 272 s (A), 193 s (B), peak 2.77 GB.

## 2. Board contrast under a dirt film (shipped, estimate)

### 2.1 Model

Physical reasoning in `docs/sources.md` "Board contrast under a dirt film"; values in `library.json`
`mat.env.wood_plank floorTerms.grimeFlatten` (id `est-grime-flatten-44`, `estimate`, low). In short: a film of
oil-bound dust covers a share c = 1 - exp(-k x load) of the board (random deposition), and where it covers, the
board's own tone is replaced by the mean board tone (`soak.flatten`). k = -ln(1 - soak.cover) / soak.to = 2.23, so the
film reaches the soak's cover where the soak is complete: no new free constant. The load is the value the soak
already reads (mask R with the film and the stains). Mean-preserving: no wet darkening (the soak keeps that).

Implementation: `world/src/lit/lit.ts` (floor fragments, before the soak; the soak's flat is taken from the pre-film
albedo so the soak is unchanged), mirrored in `world/blender/light_pass.py build_slot_material` (bake and PT
material) and `world/tools/floor_albedo.ts`. Uses only values already in the shader (texture, cavity, oil): no fetch,
no binding, about 10 ALU ops per floor fragment (1 exp, 1 div, clamp, 2 mix/mul).

### 2.2 Iterations (honest record)

1. Unbounded (correction = flatten / texture): dirt-packed seams and gaps in the texture (0.02 in the generator)
   were lifted to the mean board tone: pale seam lines in the W03 crop. Rejected on sight (a physical error: the film
   fills a gap, it does not lighten it).
2. Bounded by the full palette ratio (q about 2.5): seam edges still faintly pale. Rejected.
3. Bounded by sqrt of the palette ratio per channel (1.58-1.61), the correction that brings the darkest or lightest
   board to the palette's geometric middle: seams stay dark, boards closer in tone. Shipped.

The bound comes from the palette, not from a plate or the critic.

### 2.3 Measurements

Close crops (x 1200-2400, y 1500-2100 of the 3840 px waypoint renders), `renders/dev/light/pass44/crops/`
(top main, bottom branch). Board-scale contrast = standard deviation of luminance after removing an 81 px box blur:

| crop | mean main -> branch | board-scale std main -> branch |
|---|---|---|
| W03 A | 69.2 -> 69.5 | 5.73 -> 5.06 (-12 %) |
| W07 B | 44.8 -> 44.8 | 5.98 -> 5.79 (-3 %) |
| W02 A | 44.6 -> 44.5 | 10.71 -> 10.73 (0 %; the crop is mostly worker, machine and shadow edges) |

Seen: W03 boards closer in tone and a little greyer, seams dark. W07 and W02 change little (dark, oil-soaked floor
where the soak already flattens).

Floor bands against a PT rendered with the shipped material (`build/p44/pt_t2`, W02, W03, W07): main and branch
differ by at most 0.01 in every band (W02 near 0.86 -> 0.87, W07 mid 1.07 -> 1.06, others equal). The change is
below the band resolution, as expected for a mean-preserving term.

Not redone: the lightmap bake. The bake material now carries the film too (the PTs above use it), but the shipped
lightmaps are main's. The film is mean-preserving, so the bounce light change should be small; not measured.

### 2.4 Plates and waypoints (main against branch)

`renders/dev/light/pass44/pairs/` (photo1914, t 1800, high; waypoints colour). Mean print level main -> branch:
R001 76.17 -> 76.17, R002 32.79 -> 32.73, R003 29.14 -> 29.13, R004 41.30 -> 41.40, R108 39.20 -> 39.19,
R110 42.29 -> 42.30, R111 36.42 -> 36.42, R112 30.99 -> 30.99, W02 58.96 -> 59.06, W03 57.84 -> 57.87,
W07 68.66 -> 68.62. Pixels changed by more than 10 levels: at most 0.28 % (W03). Every sidecar reports the bake
verified.

## 3. Checks

- `npm run typecheck`: pass. `npm test`: 101 files, 1074 passed, 6 skipped.
- `npm run check:ui`: 13/13 capabilities pass (webgpu, headless).
- `npm run tour:hash`: 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged).
- `npm run score -- --skip-ui`: check 1 82.4 PASS, check 3 99.7 PASS (1 failure line in the sim perturbation tests; this branch changes no sim code), check 7 100 PASS,
  leakage 0 hits, 2 allowlisted. Checks 4-6 not run (no round-20 visual json; UI and perf skipped by the flag).
- `npm run check:photo`: FAIL only on the known R108 stale reference (camera file hash differs from the one recorded
  when the fixed points were picked); curve 20/20 PASS.
