# Light pass 42: flywheel stacks against the path trace, the open near floor, W02 panes, haze shares

Branch `light-pass42` from main 404d5307. Reference: Cycles path trace (PT) of our own scene (D165), haze absorption
colour black (D188), `P36_NOFLOW=1`, 640 px: R001, R003, R111, R112, W02, W07 at 128 spp; R004, W06, W08 at 128 and
1024 spp (`build/p42/pt`, `build/p42/pt1k`; two PT processes at a time, peak 3.7 GB each). Runtime captures by `rt37.ts`
(bare scene, colour mode, held exposure, inverted through the colour curve); bands by `cmp37.py` (unchanged). Scripts:
`renders/dev/light/pass42/scripts/` (pass 41's set, paths moved, plus `stacks42.py`, `stackcrop42.py`, `stackz42.py`,
`rackao42.py`, `near42.py`, `panes42.py`, `floorcrop42.py`; `rtone.sh` now takes any W* waypoint; `rt37.ts` adds a
`bare_f0_nospecall` capture).

Main reproduces pass 41's branch bands against this PT within 0.02 (R001 1.06 / 1.06 / 0.95 / 1.06 / 1.10; W02 0.87 /
0.94 / 0.98 / 1.11 / 1.19; R111 0.91 / 0.87 / 0.97 / 1.09 / 1.09).

**Runtime change on the branch: none in a normal view.** One diagnosis switch (`World.diag({ specProbe })`, only under
`?floorterms=1`): the probe specular of probe-lit surfaces, as `specLm` does for lightmapped ones. Without the URL flag
the shader is the same as main; the eight plates main | branch differ by at most 1 grey level on a few pixels.
A measured variant for task 2 is kept as a patch, not committed (section 2.4).

## Summary

| task | finding | change | before -> after |
|---|---|---|---|
| 1 stacks band | Mean light is right: probe-lit wheels without the D190 tone read 0.96-0.99 of the PT. With the tone (mean 0.818), they read 0.77-0.79. The bg lightmap had read the wheels 15-25 % too bright, which hid the tone, so D193's darker print is the tone becoming visible. Contrast (sd of log luminance at 9 x 9 px) is 0.79-0.83 of the PT; the lightmapped path had 0.82-1.06. The height gradient is too flat: Z 1-3 ft reads 1.03-1.14 and Z 6-8 ft 0.76-0.88 (no tone). | none (rack AO tested offline and rejected, 1.4) | - |
| 2 open near floor R111, W02 | Specular, not diffuse (diffuse 1.10-1.29 of PT there). The floor table fades out at N.V 0.15-0.3 (pass 38), and the open near floor is at N.V 0.3-0.5, where the SH L2 deficit persists: probe specular / PT glossy 0.50-0.57 (R111 outside the line rect), 0.68-0.80 (W02). | none committed; patch `variants/floor_table_open_fade.diff` | near band with the patch: R111 0.91 -> 0.99, W02 0.87 -> 1.00, but R001 1.06 -> 1.19, R112 1.13 -> 1.19 |
| 3 W02 panes | The (581, 102, 16) cluster at 4.07 is not found by per-pane clustering on this tree. The glazing band (pixels both sides call glass) is 1.30, spread over panes at 1.1-1.3. Three small outliers (19-29 px, under 1 % of the PT glass light) remain. | none | - |
| 4 haze | Measured only: haze share of the far floor RT 0.02-0.07 against PT 0.06-0.11 in every view. Ceiling share about half the PT's in R003, R004, W06, W07, W08. | none | - |

## 1. Flywheel stacks (R004, W06, W08)

### 1.1 Masks and runs

The masks come from the PT's object and material index passes: objects `bg.bg.flywheel_racks.01/.02`, material
`mat.cast_iron_machined(.NNN)` (the rack wheels), and every `bg.bg.r004_stacks.*` (the loose wheels). The runtime is read
at the same pixels. Runtime sets (captures of the same pose, exposure held at the same value):
- `rt_main`: main.
- `rt_notone`: diagnosis build with `stackVary.wheelTone` set to 1. The PT scene has no tone, so this set compares
  light alone.
- `rt_lm`: diagnosis build with the rack wheels bound to the bg lightmap, as before mach-wheels 064d776c (tone kept).
- `rt_diag`: main with the `specProbe` switch.

### 1.2 Band, wheel pixels, day, orthochromatic luminance RT/PT (1024 spp PT)

| view | main | no tone | lightmapped (with tone) | contrast 9 x 9 main / no tone / lm |
|---|---|---|---|---|
| R004 | 0.77 | 0.96 | 0.97 | 0.82 / 0.81 / 0.94 |
| W06 | 0.79 | 0.99 | 0.90 | 0.79 / 0.80 / 0.82 |
| W08 | 0.77 | 0.97 | 0.94 | 0.81 / 0.83 / 1.06 |

Contrast is RT sd / PT sd of log10 luminance over the wheel mask after a 9 x 9 masked box mean. At 3 x 3 the 1024 spp
PT still carries noise. At R004 I estimated the PT noise variance from the 128 and 1024 spp renders: the noise-free
ratio is about 0.90 at 3 x 3 and 0.82 at 9 x 9.

PT split on the wheels: glossy 0.75-0.77 of the light, diffuse 0.21-0.22. The runtime split (`rt_diag`, with tone)
is diffuse 1.03-1.15 of the PT and specular 0.72-0.75; without the tone the specular is about 0.9.

### 1.3 Where the contrast goes (no tone, 1024 spp)

| height (PT position) | R004 | W06 | W08 |
|---|---|---|---|
| Z 1-2 ft | 1.03 | 1.08 | 1.06 |
| Z 2-3 ft | 1.14 | 1.16 | 1.13 |
| Z 3-4 ft | 1.03 | 1.05 | 1.07 |
| Z 4-5 ft | 0.98 | 1.03 | 1.00 |
| Z 5-6 ft | 0.93 | 0.93 | 0.94 |
| Z 6-8 ft | 0.82 | 0.86 | 0.76 |

By the rim's facing, the rims toward the aisle (east) read 0.98-1.01. Rims facing the neighbouring stack along the rack
(south, PT 3-4 x darker than the east rims) read 1.06-1.20. NE / SE rims read 0.85-1.02. The PT's light rises with
height by x 1.9 over Z 1-8 ft; the runtime's rises by x 1.6. The lightmapped path held the height better
(R004 1.03 / 0.97 / 0.97 / 0.85 / 1.09 / 0.92 with tone), but it is too bright overall and it drew the facet seams
that D193 removed.

### 1.4 Candidate rejected: ambient occlusion of the rack's own geometry (`rackao42.py`, offline)

Test: cosine-weighted AO at 0.6 m (bakeSettings `aoDistance_m`), applied to the runtime's wheel pixels. Occluders: the
rack's boards, posts and the other stacks (RACK of `stackVary.ts`), ray-cast at the PT's positions and normals. R004:
AO mean 0.76, and the band would go from 0.97 to 0.78. By height it goes 0.86 / 0.91 / 0.80 / 0.78 / 0.70 / 0.78, so
the gradient is not restored, only lowered. By facing, the aisle rims go to 0.86 and the rims toward the neighbour
stack to 0.71. The line probes (2 ft, baked with the rack present) already hold the rack's occlusion at this scale. A
per-vertex AO in the vertex colour would cost nothing per pixel, but it would make the band worse, so it was not
built.

### 1.5 Reading

- **Brightness: no fault in the light.** The PT cannot judge the tone, because the PT scene has none. The tone is a
  material estimate (machinery, mach-stacks).
- **A rough physical check of the tone** (no value changed): oil (n 1.47) over iron reflects at normal incidence 0.77-0.79
  of bare iron. This holds for any (n, k) that gives S319's F0 0.512 at 549 nm, including the 4 % oil-air surface. So the
  tone mean of 0.818 for oiled wheels is plausible, and the darker print agrees with it.
- **Contrast fault: about 0.8 at the stack scale.** The probe-lit wheels lose the light's rise with height. The lower
  stacks under the boards and the rims facing the next stack are too bright, and the top stack is too dark. The cause
  is the probe lookup, not missing occlusion in the probe data. The probes read 0.3 m out along the normal, on a 2 ft
  grid, and the specular uses the line grid's irradiance cube along the reflection (`lit.ts` ProbeGridLightNode:
  `cubeAlong(lg.fine, dir)` with weight 1 in the rect). This is cosine-blurred, much wider than the wheels' GGX lobe,
  and it has no reflection occlusion by the board above. 76 % of the wheels' light is glossy.
- **Fix not built:** a per-vertex reflection-visibility cone (bent direction and aperture), evaluated only in the
  wheels' own material. This would add one vertex attribute and a few ALU per wheel fragment. It needs its own pass and
  a D171 run.

Crops (PT 1024 spp | main | lightmapped | no tone, linear on one scale): `renders/dev/light/pass42/stacks/*.jpg`.

## 2. Open near floor (R111, W02)

### 2.1 Split (`near42.py`, 128 spp PT; columns: total RT/PT, diffuse RT/PT, probe specular / PT glossy)

| region | N.V | main |
|---|---|---|
| R111 near, outside the line-probe rect (Y 130-136) | 0.39 | 0.67 / 1.16 / 0.53 |
| R111 near N.V 0.30-0.35 / 0.35-0.40 / 0.40-0.50, outside | | 0.71 / 0.66 / 0.62 total; spec 0.57 / 0.51 / 0.50 |
| W02 near Y 155-160 (open floor) | 0.36 | 0.85 / 1.10 / 0.68 |
| W02 near Y 140-150 | 0.35 | 0.85 / 1.23 / 0.75 |
| W02 near Y 150-155 (under the line) | 0.37 | 0.98 / 1.19 / 0.94 |

Diffuse is above the PT everywhere on the near floor (1.10-1.29), so the bake is not the cause. The deficit is the
probe specular, at N.V 0.3-0.5. That is the N.V range where pass 38's floor table is faded out (FR_FADE 0.15-0.3). The
table's top node is N.V 0.4.

### 2.2 Why the fade ends at 0.3

Pass 38 (`light_pass38.md` section 1): "above it the table overshot the near floor of R001". That overshoot was the
reflection under the magneto line. Pass 41 partly occludes it with the floor-line AO. It is still there: probe
specular / PT glossy under the line is R001 Y 150-155 1.43, R112 Y 140-150 1.23, R111 Y 140-150 1.31 on main.

### 2.3 Variants measured (day RT/PT, floor near / mid)

| | R001 | R003 | R004 | R111 | R112 | W02 | W07 | mean abs dev near / mid |
|---|---|---|---|---|---|---|---|---|
| main (fade 0.15-0.3) | 1.06 / 1.06 | 1.27 / 1.19 | 0.99 / 1.03 | 0.91 / 0.87 | 1.13 / 0.92 | 0.87 / 0.94 | 1.10 / 1.06 | 0.113 / 0.087 |
| fade 0.4-0.6 everywhere | 1.22 / 1.07 | 1.22 / 1.17 | 0.99 / 1.03 | 1.00 / 0.92 | 1.20 / 0.95 | 1.00 / 0.97 | 1.10 / 1.05 | 0.107 / 0.073 |
| fade 0.4-0.6 on open floor, chosen by mix(1, ao, w) (patch) | 1.19 / 1.07 | 1.22 / 1.17 | 0.99 / 1.03 | 0.99 / 0.92 | 1.19 / 0.94 | 1.00 / 0.97 | 1.10 / 1.05 | 0.103 / 0.070 |

The open-floor fade fixes the two views of the brief (R111 near 0.91 -> 0.99, W02 0.87 -> 1.00, R111 mid 0.87 -> 0.92).
On average it is slightly nearer the PT. But it moves R001's near band from 1.06 back to 1.19, which pass 41 had just
removed, and R112 from 1.13 to 1.19. The gate by the floor-line AO hardly separates them (1.22 -> 1.19), because the
AO under R001's strip is near 1 over much of it: R001 Y 150-155 spec 1.43 -> 1.63.

### 2.4 Not committed; the patch

The two problems are coupled: the open floor needs the table up to N.V 0.6, and the floor under the line needs a
lateral reflection occlusion first (pass 41 open item 3; R003's 1.60 is the same kind). I did not commit a change that
undoes pass 41's R001 gain. The patch is `renders/dev/light/pass42/variants/floor_table_open_fade.diff`
(`patch -p0`, against the branch's `lit.ts`).
- Plates main | patch: `renders/dev/light/pass42/variants/pairs_open_fade/`. R001 changes on 7.6 % of pixels (max 18
  of 255, floor beside and under the trough row brighter); R110 on 0.2 %; the rest under 0.01 %.
- Near-floor crops PT | main | patch: `renders/dev/light/pass42/floor/*_lowerhalf_pt_main_openfade.jpg`.
- **Cost if applied:** the table's dynamic branch is taken up to N.V 0.6 on open floor instead of 0.3. That puts its
  2 texture fetches (and about 20 ALU) on most of the near floor, which skipped them before. Also two smoothsteps and
  three mixes per floor fragment. No vertex work, no new binding. This is not cost-neutral, and it needs a D171 run.

## 3. W02 pane cluster

`panes42.py`: the PT glass pixels that the runtime also draws as glass, split into screen-connected clusters per
6 x 6 x 3 ft cell, glass rebuilt from the 1/16 and 1/32 captures.
- Band 1.30 (pixels both call glass; cmp37's ceiling band 1.19). The largest excesses are panes at 1.11-1.30, each
  adding 0.6-1.2 % of the PT glass light.
- No cluster near (581, 102) is above 1.16.
- Outliers: (601.6, 122.0, 14.3 ft) 16.5 (29 px, PT nearly black at the pane's lower edge, RT lit; PT share 0.0003);
  (581.8, 82.1, 14.2) 2.92 and (601.6, 82.2, 14.2) 2.43 (19-20 px each, 0.3 % of the light).
- Pass 38's cluster coordinates came from a script in an untracked `build/p38`, so the old 4.07 could not be matched
  exactly. On this tree it does not show up as a cluster.

Crop: `build/p42/panes/` (local). Not fixed.

## 4. Haze (measured only)

Haze share of the band, runtime (1 - nohaze / f0) and PT (volume passes / combined), main:

| view | far floor RT / PT | far wall RT / PT | ceiling RT / PT |
|---|---|---|---|
| R001 | 0.04 / 0.10 | 0.41 / 0.44 | 0.12 / 0.14 |
| R003 | 0.03 / 0.09 | 0.54 / 0.55 | 0.32 / 0.50 |
| R004 | 0.03 / 0.08 | 0.33 / 0.46 | 0.13 / 0.27 |
| R111 | 0.05 / 0.09 | 0.59 / 0.58 | 0.21 / 0.25 |
| R112 | 0.04 / 0.09 | 0.39 / 0.44 | 0.03 / 0.05 |
| W02 | 0.07 / 0.11 | 0.42 / 0.45 | 0.07 / 0.10 |
| W06 | 0.08 / 0.10 | 0.29 / 0.42 | 0.10 / 0.22 |
| W07 | 0.02 / 0.06 | 0.23 / 0.39 | 0.24 / 0.48 |
| W08 | -0.01 / 0.06 | 0.37 / 0.47 | 0.19 / 0.35 |

The far floor's haze is about half the PT's in every view. The views that look west from X 570-615 (R004, W06, W07,
W08) also have about half the PT's haze on the far wall and ceiling. I did not work out which term (phase dependence or
the source east of the grid) carries it.

**Superseded by 7.4:** this half was a measurement artefact (a net share against a gross share), not a lighting
fault.

## 5. Checks (branch head)

- `npm run typecheck` exit 0; `npm test` 101 files, 1074 passed, 6 skipped.
- `npm run tour:hash` 5e1760b2...7e04 (unchanged).
- `npm run score -- --skip-ui`: check 1 82.4, check 3 99.7, check 7 100; leakage 0 hits, 2 allowlisted.
- `npm run check:ui` 13/13, console errors 0, page errors 0, 5 of 3,822 frames over 100 ms incl. loads (machine under
  load from other agents).
- `npm run check:photo`: curve 20/20; fixed points FAIL only on the known stale R108 reference; R001 0.963 / 1.014 /
  1.022 / 1.017, R003 0.982-1.031, R004 0.99-1.009.
- Plates (photo1914, t 1800, high), main | branch: `renders/dev/light/pass42/pairs/` (max 1 grey level, 0 % over
  0.02).
- D171 not run (the lead runs it). The branch has no runtime cost. The task-2 patch has one (2.4).

## 6. Open

1. Stacks: a reflection-visibility term for the probe-lit wheels (1.5); the tone is the machinery agent's to keep or
   change.
2. Floor under the line: lateral reflection occlusion (R001 Y 150-155 1.43, R112 1.23, R003 1.60). Then apply the
   open-floor table fade (patch) for R111 and W02.
3. Far-floor haze at half the PT everywhere; far wall and ceiling haze at half in the west-looking views.
4. W02 glazing band 1.30, spread over panes (no cluster).

## 7. Part 2 (after the lead's reply): line reflection occlusion, table fade, wheel cone, haze

Main merged first (be305fc2, docs only). Runtime result of part 2: **no production shader change**. Every runtime edit
is behind `?floorterms=1` (Lighting.diagTerms); the plates main | branch are identical (max 1 grey level, 0 % over
0.02; `renders/dev/light/pass42/pairs2/pairs.json`). Production cost: 0 per pixel, 0 per vertex.

### 7.1 Directional reflection occlusion under and beside the lines (item 1): five forms, none adopted

What the floor's specular is inside the line rect (lit.ts, read before ruling, D167): the far-field SH only (the line
grid is blended into the specular of probe-lit surfaces, not of lightmapped ones), times the pass-22 ratio (about 1 in
the rect, its denominator is the line-grid blend), times the pass-41 floor-line AO (0.6 m). The forms tested
(`World.diag({lineDir: 1, lineDirMode: k})`, needs `?floorterms=1`; captures `build/p42/rt_ld`, `rt_ldm`, `rt_ldh`):

- **m0**, line grid over coarse grid along the lobe's dominant direction, r(dir) = fine(dir) / coarse(dir). Both cubes
  are already evaluated (no fetch): 2 cubeAlong, 2 dots, a divide, a clamp, a mix, about 30 ALU per floor pixel in
  the rect.
- **m1**, its excess over the normal, r(dir) / r(N): 2 more cubeAlong.
- **m2**, the bake against the far field along the normal, L / coarse(N), times m1.
- **m3 / m4**, a height-field proxy: the floor-line atlas AO at the plan points where the dominant direction crosses
  the line grid's two lowest levels (1.0 and 2.5 ft; at most 3 m out), as a mean (m3) or a minimum (m4). This is the
  same bound texture, with 2 more fetches and about 20 ALU.

Near floor 2-6 m, total day RT/PT | probe specular / PT glossy (`near42.py`, 128 spp PT):

| view | main | m0 | m1 | m2 | m3 | m4 |
|---|---|---|---|---|---|---|
| R001:A | 1.09 / 1.05 | 0.48 / 0.36 | 1.08 / 1.05 | 0.67 / 0.57 | 0.91 / 0.85 | 0.87 / 0.81 |
| R003 | 1.33 / 1.60 | 1.05 / 0.98 | 1.30 / 1.52 | 1.10 / 1.09 | 1.29 / 1.49 | 1.26 / 1.43 |
| R112 | 1.17 / 1.16 | 0.85 / 0.69 | 1.16 / 1.14 | 0.82 / 0.64 | 1.05 / 0.99 | 1.02 / 0.93 |
| R111 | 0.94 / 0.85 | 0.74 / 0.59 | - | 0.71 / 0.56 | 0.89 / 0.78 | 0.87 / 0.77 |
| W02 | 0.89 / 0.80 | 0.67 / 0.48 | - | 0.78 / 0.63 | 0.85 / 0.74 | 0.84 / 0.72 |

Under the line (specular / glossy): R001 Y 150-155 is 1.43 on main and 0.23 / 1.41 / 0.55 with m0 / m1 / m2. R001
Y 140-150 is 0.92 on main (needs nothing) and 0.38 / 0.92 / 0.59 / 0.79 with m0 / m1 / m2 / m3. R112 Y 140-150 is
1.23 on main and 0.72 / 1.20 / 0.67 / 0.97 with m0 / m1 / m2 / m3.

Reading:
1. **The line grid holds no directional occlusion near the floor.** m1 is 1.00 in every bin of every view: the 2 ft
   cube at 1 ft above the floor is darkened about equally on all six faces.
2. **The grid ratios work in B and fail in A.** m0 and m2 fix R003 (sideways into line B: 1.60 to 0.98 or 1.09). They
   take R001:A to 0.36-0.57, where the PT asks for about 1.0 in Y 140-150 and 0.7 in Y 150-155. They also pull the
   already low R111 and W02 further down. That is darkness of the grid, not of the reflection.
3. **The height-field proxy is directional but too weak sideways.** m3 helps R112 (1.17 to 1.05) and R111 under the
   line (1.31 to 0.94), and barely moves R003 (1.60 to 1.49). The summed |log| error of the five near bands goes
   only from 0.71 to 0.68, and R001, R111 and W02 lose.
4. Not adopted. A true sideways term needs new data: a reflection-visibility (bent-cone) channel in the floor-line
   bake, or a real height field of the line hardware (machinery's placements). The floor material is at the
   16-texture limit, so either would have to pack into the floor-line atlas. That is a bake change for the lead to
   order. The diagnosis modes stay in lit.ts (diag only) so the next pass can re-measure it.

### 7.2 Open-floor table fade (item 2): not applied

The lead's condition was "once item 1 holds R001 near 1.0". Item 1 adopted nothing. The patch alone takes R001 near
to 1.22 and R003 to 1.22 (section 2.3), so it stays a patch:
`renders/dev/light/pass42/variants/floor_table_open_fade.diff`.

### 7.3 Wheel reflection-visibility cone (item 3): tested offline, not adopted

Method (`rackso42.py`): at the PT's rack-wheel pixels (1024 spp), 96 GGX reflection rays (alpha 0.64^2, the slot's
roughness mid) were traced against the rack's own primitives (shelf boards, posts, the other stacks; rackao42
geometry). The runtime's probe specular (bare_f0 - bare_f0_nospecall) was scaled by the visible share and compared
with the no-tone set (the PT has no tone).

| view | band no tone: main / cone / cone + multi-bounce | contrast 9x9 RT/PT: main / cone / cone + mb |
|---|---|---|
| R004 | 0.97 / 0.82 / 0.87 | 0.85 / 0.97 / 0.92 |
| W06 | 0.99 / 0.83 / 0.89 | 0.84 / 0.98 / 0.93 |
| W08 | 0.99 / 0.83 / 0.89 | 0.84 / 0.91 / 0.88 |

Multi-bounce is the Jimenez et al. 2016 GTAO fit with occluder albedo 0.512 (iron F0, S319), because the occluded
rays end on shiny wheels, not on black.

Height gradient with cone + mb, RT/PT Z 1-2 / 6-8 ft: R004 0.94 / 0.83, W06 0.95 / 0.86, W08 0.96 / 0.80 (main no
tone 1.03-1.08 / 0.84-0.91).

Reading:
- The cone fixes the contrast, but takes 10-17 % off the mean that the no-tone set had right.
- The cone does not cause the gradient: the top shelf has the highest visibility (0.82-0.91) and still reads lowest.
  The gradient is in the probe field at 6-8 ft, between the line grid's top level (7.5 ft) and the coarse 5 / 11 ft
  levels.
- With the D190 tone (shipped, mean 0.818), the cone would take the band from 0.77 to about 0.65-0.70.
- Not adopted. The next lever is the probe field's height profile at the racks (a probe-level question, for a bake).

### 7.4 Haze share (item 4): a measurement artefact, no runtime fault

Cause: cmp37's runtime share is 1 - nohaze / haze = (L_in - S (1 - T)) / total, net of the surface's extinction. The
PT share is Volume / Combined = L_in / total, gross. `haze42.py` compares like with like: runtime gross in-scatter =
haze - nohaze x T, with T integrated along each PT pixel's ray through the runtime's sigma profile. T of the PT's two
layers agrees within 0.013 in every band. The PT medium was checked first (light_pass.py add_haze): sigma, albedo 0.5
with black absorption, g 0.35, the same layer means (0.0060 against 0.0058 per m over 0-20 ft).

| view | far floor: share net / gross / PT; in-scatter RT/PT | far vertical: net / gross / PT; RT/PT |
|---|---|---|
| R001 | 0.04 / 0.10 / 0.10; 1.00 | 0.44 / 0.50 / 0.38; 1.11 |
| R003 | 0.03 / 0.11 / 0.09; 1.04 | 0.46 / 0.53 / 0.48; 1.02 |
| R004 | 0.03 / 0.09 / 0.08; 1.12 | 0.26 / 0.37 / 0.39; 0.96 |
| R111 | 0.05 / 0.11 / 0.09; 1.24 | 0.51 / 0.56 / 0.44; 1.18 |
| R112 | 0.04 / 0.11 / 0.09; 1.20 | 0.20 / 0.29 / 0.15; 1.21 |
| W02 | 0.07 / 0.13 / 0.11; 1.12 | 0.33 / 0.40 / 0.29; 1.18 |
| W06 | 0.08 / 0.14 / 0.10; 1.42 | 0.19 / 0.30 / 0.31; 1.03 |
| W07 | 0.02 / 0.10 / 0.06; 1.24 | 0.22 / 0.34 / 0.34; 0.95 |
| W08 | -0.01 / 0.07 / 0.06; 1.11 | 0.29 / 0.40 / 0.37; 1.04 |

- Ceiling (Z > 12 ft, Nz < -0.3), in the views where it is well sampled: in-scatter RT/PT 0.83-1.11 (R003, R004, W06,
  W07, W08).
- In R001, R111, R112 and W02 the ceiling mask is small (208-3,121 px) and reads PT share 0.01, which is impossible
  for a surface 18-25 m away. The mask probably catches glazing. Not verified.
- The runtime in-scatter is 0.95-1.24 of the PT, not half. No change. cmp37's `rt_haze_share` should be read as net,
  and haze42 used for like-with-like comparisons.

### 7.5 Checks (part 2, branch head)

- `npm run typecheck` exit 0; `npm test` 101 files, 1074 passed, 6 skipped.
- `npm run tour:hash` 5e1760b2...7e04 (unchanged).
- `npm run score -- --skip-ui`: check 1 82.4, check 3 99.7, check 7 100; leakage 0 hits, 2 allowlisted. Checks 4,
  5 and 6 were not run (expected).
- `npm run check:ui` 13/13, console errors 0, page errors 0, 2 of 3,441 frames over 100 ms incl. loads (0 excl.).
- `npm run check:photo`: curve 20/20; fixed points FAIL only on the known stale R108 reference; R001 0.963 / 1.014 /
  1.022 / 1.017, R003 0.982-1.031.
- Plates main | branch identical (`pairs2/pairs.json`; the part-1 pair JPGs in `pairs/` still show them).
- Item 1 crops (lower half; PT | main | m0 | m2 | m3, linear on one scale): `renders/dev/light/pass42/linedir/`.
- D171 not needed for this branch (no production shader change).

### 7.6 Open after part 2

1. Floor under and beside the line: a reflection-visibility channel in the floor-line bake (bake change, lead's call).
   The open-floor fade patch waits on it.
2. Stack height gradient: the probe field at 6-8 ft over the racks (probe levels), not the wheels' material.
3. A cmp37 fix to report gross haze shares. It is not under `scorer/`, but it is shared tooling, so it is left to the
   lead.
