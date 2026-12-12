# Materials pass 1: surfaces on the plates against the renders

Plates are reference only (`docs/reference/`, crops from `world/cameras/<id>.json` photoCrop); nothing
here is shipped or used as a texture source. Renders: `before/` = `main` at 23a5735 (identical to
`renders/round-09/` for R001 and R108, checked; R004 before is the round-09 render), `after/` = branch
`mat-pass1`, same build pipeline (`scorer/ui/render.ts`, t = 1800 s, seed 1, high tier, WebGPU),
no re-bake.

## 1. Measured (photo1914 renders against the plates)

Rectangles are frame fractions picked by eye, separately on plate and render where the matched
cameras do not register the zone (listed in `zones.json`). Printed luma 0..1, image downsized to
800 px wide. **rel** = zone median / frame median (the exposures differ, so absolute values are
not comparable); **spread** = (p90 - p10) / median; **blot** = SD of the zone low-passed at 1/80 of
the frame width, over the median (stain-scale variation); **fine** = SD of the residual, over the
median (grain, joints, litter; includes film grain and halftone on the plates, so it overstates
real surface detail there; R003, R004 and R108 are halftones, R001 a continuous-tone scan).

| View | Zone | Plate rel / spread / blot / fine | Render before | Render after |
|---|---|---|---|---|
| R001 | floor_aisle | 0.58 / 1.57 / 1.04 / 0.89 | 1.41 / 0.74 / 0.29 / 0.06 | 1.15 / 0.57 / 0.20 / 0.10 |
| R001 | trough_heap | 0.54 / 6.36 / 1.68 / 1.73 | 0.74 / 2.50 / 0.65 / 0.70 | 0.61 / 1.88 / 0.48 / 0.62 |
| R001 | painted_leg | 0.31 / 3.63 / 0.79 / 1.90 | 1.22 / 1.54 / 0.43 / 0.40 | 0.89 / 1.30 / 0.33 / 0.38 |
| R003 | floor | 1.10 / 0.32 / 0.13 / 0.20 | 1.63 / 0.89 / 0.34 / 0.11 | 1.13 / 0.56 / 0.21 / 0.11 |
| R004 | floor | 1.14 / 0.35 / 0.13 / 0.12 | 1.47 / 1.11 / 0.38 / 0.18 | 1.31 / 0.71 / 0.24 / 0.19 |
| R004 | column | 0.89 / 0.29 / 0.62 / 0.58 | 1.13 / 1.17 / 0.30 / 0.53 | 1.09 / 1.29 / 0.29 / 0.54 |
| R108 | floor_aisle | 1.44 / 0.38 / 0.15 / 0.11 | 1.97 / 0.68 / 0.25 / 0.12 | 2.06 / 0.56 / 0.20 / 0.12 |
| R108 | trough_heap | 0.91 / 1.19 / 0.32 / 0.31 | 1.28 / 1.61 / 0.31 / 0.53 | 0.97 / 1.53 / 0.26 / 0.54 |
| R108 | trough_wall | 0.74 / 0.73 / 0.20 / 0.29 | 0.64 / 1.09 / 0.48 / 0.42 | 0.63 / 1.09 / 0.36 / 0.33 |

R001 absolute medians (same exposure pipeline, before -> after): frame 0.106 -> 0.102, men 0.173 ->
0.176, roof 0.153 -> 0.157, floor right of the line 0.149 -> 0.114 (exposure 47.6 -> 48.3).

Bench tops are not in view on any of the four plates (R108's bench at the left is out of the
plate crop; R003's bench surface is under the work); no bench row was measured.

## 2. Described (by eye, plates against round-09 renders)

| Surface | Plates (R001, R003, R004, R108) | Round-09 renders | After pass 1 |
|---|---|---|---|
| Floor and aisles, tone | Dark; R001 floor right of the line at 0.58 of the frame median; the halftones print the floor near their frame median (1.1-1.4) | Floors 1.4-2.0 x the frame median: the light, clean ground the blind test named first | 1.13-1.31 on R001, R003, R004; R108's open aisle unchanged (2.06), it has no work near it and gets only the film |
| Floor, stains | R001: irregular dark patches from board width to about a metre, densest near the legs and bins; halftones: mottled, no shapes resolved | Soft cloud mask, drip discs under the line | Ragged thresholded patches, dense near line, troughs, machines and benches, sparse elsewhere |
| Floor, tracks along aisles | R001: light and dark streaks running with the boards right of the line; no wheel track resolved on any plate | Flat lanes, uniformly lighter | Lanes darker (lighten 0.22 -> 0.08), broken into strands along the boards; wheel tracks 2 ft gauge on the parts side and in the shop aisles (estimate, not visible on any plate) |
| Oil pools under machines | Not resolved on these four plates (machines out of frame or in deep shadow) | Pools and spray under background machines (pass 5) | Unchanged pools; stain density raised in the machines' work zone |
| Chips, swarf, dropped parts | R001: not resolvable on the floor (it is in shadow beyond the bins); bins overflow with loose bolts, washers and spools | None on the floor | Litter channel: specks of 0.5-3 cm (dark grit and oily steel) round troughs, under the line, round machine tools, benches and casting piles |
| Trough heaps | R001: dense field of grey glints over dark gaps; R108: mid-grey, glinty (0.91 of frame median) | R108 heaps 1.28 x frame median, pale | 0.97 (R108), 0.61 (R001; plate 0.54); per-piece tone variation +-35 % |
| Trough walls | R001: dark sheet with light worn rims; R108 0.74 | 0.64 (R108) | 0.63; unchanged in tone (already in range), rims use the existing edge wear |
| Column bases | R004: round columns dark to the floor, no white mark low down | Light-ish columns with a straight 0.6 m dark band | Ragged grime gradient to about 0.9 m |
| Painted steel at hand and foot height | R001: pipe legs black, rubbed bright spots at hand height on rail and legs | Even black paint | Sheen and small bare-iron patches in the 0.9-1.5 m band on every paint slot |

## 3. What still differs (not closed by this pass)

- R001's floor and painted legs are still about 2 x and 3 x the plate's relative tone; R108's open
  aisle 1.4 x. Lowering them further would need a darker floor slot (a reflectance change that
  feeds the bake; pass 4 raised it for bounce) or a re-bake with the new floor albedo; not done
  without the bake, and not to be done by matching these rows.
- The plates' fine structure (R001 fine 0.89) is not reached; a part of it is film grain.
- Floor spread and blot went DOWN after the pass on every floor row (darker lanes lowered the
  contrast of light lanes against dark planks). On R001 the plate is blotchier than either render;
  on the halftones the plate is flatter than either.
