# Light pass 40: near-floor wear (QA round 18), W07 near-black specks, W09 roof panes, corrected PT, haze in the floor bake

Branch `light-pass40` from main 11e3f81c. Reference: Cycles path trace (PT) of our own scene (D165), never a plate (D082).
PT: `pt37.py` via `pt_run.sh`, R004, R001, W02, R111, W09 at 128 spp, 640 px, `P36_NOFLOW=1`, D185 haze box, absorption
colour black (pass 39's `add_haze` fix, commit 503926ff, D188 ruling 1): `build/p40/pt_fix`. Bands: cmp37.py (pass 37),
runtime captures rt37.ts (`rtset37.sh`). Tour renders: `scorer/ui/render.ts --t 1800 --mode colour`, 3840 x 2160.
Scripts: `renders/dev/light/pass40/scripts/`.

## Summary

| item | cause | fix | before -> after |
|---|---|---|---|
| 1a W03/W02 wear "gone" (QA 18) | pass 34's floor_mask height filter (D169 fault 2), shipped with the 35b re-bake in the D184 join: overhead `mach.` pipes and pulleys no longer stamp machine oil, chips and litter into the mask. Bisect: 7fb76de7 good, main bad; main with only the round-17 mask restores W03's wear. The mask changed only in X 537-611, Y 127-168 ft (B 112 -> 23, R 65 -> 46 in the changed pixels). Not the floor-line AO | none: D189 (a), the phantom wear was wrong; QA's "regression" is a correction | - |
| 1b dry grit | grit drawn at its oiled colour everywhere | D189 (b): `litter.gritDry` where the floor is not oil-soaked, `grit` where oil > `gritWetOil` (smoothstep 0.2-0.55). ALU only, same in the bake mirror | tour views: < 0.003 % of pixels change by > 10 levels |
| 1c hanger drips | - | D189 (c): per-hanger strength from a seeded hash (`shaftDrip.perHanger`: seed 1940, 30 % none (drip pans), others 0.35-1 x bearingOil 0.65 < machine oil 0.9). Oil only. Mask regenerated (`--mask-only`, R channel only: 0.11 % of pixels change by > 20 levels; G and B byte-identical, the generators' draws are unchanged) | mask 284760 -> 283450 bytes |
| 1d W07 near-black specks | the key light. The key's irradiance is one value from the unoccluded probe cube ahead of the camera (`updateKey`); on lightmapped surfaces the bake loses that whole key (`max(baked - key, 0)`) and gets it back through the shadow map. Under the line, the floor-line atlas holds the line's occlusion, so the bake is darker than the key: in any shadow-map shadow, the fringes of legs and stands, the result is 0 | `BakedMaterial.keyScale` = clamp(share x bake / key, 0, 1) in luminance: the key carries at most its share of the local bake. Open floor: factor 1, no change. ALU only, no fetch | W07 crop: pixels < 0.35 x local median 0.052 % -> 0.007 %; < 0.5 x: 0.151 % -> 0.091 % |
| 2 W09 flat roof panes | the broken panes' straight view, the next tooth's roofing (pass 38 `glassStraightNode`); the PT shows the same flat dim pane | none: the runtime matches the PT | pane RT/PT 1.15, b/r 0.745 vs 0.724; all roof glass 1.12 |
| 3 PT reference | pass 39's absorption fix brought in | `build/p40/pt_fix` re-rendered, band tables re-based | reproduces pass 39's `main_fix` to +-0.01 on every day band |
| 4 haze in the bake (**dropped**, D189) | the bake had no haze (`hazeInBake` empty); the corrected PT's light reaches the floor through it | `hazeInBake: ["floor"]` (floor, floorline@A, floorline@B), the haze box's underside 1 cm above the floor (a bake ray does not enter a volume around its texel), box hidden in the AO/position/normal passes. No runtime change | floor light x 0.959 (floor), 0.961 / 0.962 (floor-line A / B); floor bands closer to the PT in 3 of 12, further in 8, mean abs dev 0.069 -> 0.077 (section 4) |

## 1. Near-floor wear

### 1a-c

See the summary. The shaft-drip collar line (materials pass 3, `shaftDrip.lineOil` 0.18 along the whole shaft, width
0.6 ft) is removed (lead's ruling, D189). A continuous oil line under a shaft is the same phantom footprint as
the overhead stamping D169 removed; no source for it was held. It drew from no generator. Mask regenerated: R channel
only, 1.60 % of pixels change, 0.90 % by > 20 levels, max 50 levels, mean R 9.98 -> 9.58 (of 255); G and B
byte-identical. Mask file 283450 -> 280170 bytes (finalize's lossless encoding).

### 1d Diagnosis

Diagnostics on W07 (main, full-size crops, x 1500-2800, y 1500-2000):

| test | change | specks |
|---|---|---|
| A | litter painted red | litter is elsewhere; specks stay black: not litter |
| B | AO from d.ao instead of fl.ao | remain: not the floor-line AO |
| C | fL = d.L (floor atlas light inside the line rect) | vanish |
| D | hpFloorRefl off | remain: not the floor table |

C pointed at the floor-line light; the atlas itself is smooth (0.34 % outlier texels, all at leg feet and stand
bases; one texel covers ~30 px at W07, the specks are 5-10 px, sub-texel). The specks follow the key's shadow map:
with fL = d.L the bake is the unoccluded floor atlas, brighter than the key, so `max(baked - key, 0)` never reaches 0.

### 1d Fix

`world/src/lit/lit.ts`: `BakedMaterial.keyScale`, set in the floor/lightmapped branch from the decoded bake and
`keyTerm`; `setupLightMap` subtracts `keyTerm x keyScale`; `DiffuseKeyLightNode` gathers the key's diffuse apart and adds
it scaled by `keyScale` (materials without `keyScale` are unchanged). Lit pixel: bake (was max(bake, key) where the
bake was below the key, a brightening above the bake); shadowed pixel: (1 - share) x bake (was 0). Per fragment:
two dot products, a division, a clamp, a multiply.

Tour renders main | 40 (share of pixels changed by > 10 levels): W07 0.668 %, W03 0.143 %, W02 0.130 %, W01 0.190 %;
mean level unchanged to 4 decimals. Of the changed pixels in W02 0 % are brighter (lit under the line, now = bake), in
W07 13 % (the specks lifted).

Final build (with section 4) W07 crop: < 0.35 x local median 0.052 % -> 0.010 %; < 0.5 x 0.151 % -> 0.095 %. Full-size
before/after crops were shown to the lead (W02, W03, W07; main above, 40 below).

Near-floor bands against the corrected PT (day; near | mid | far floor | far wall | ceiling):

| view | main | 40 (key fix, mask, grit) |
|---|---|---|
| R111 | 0.97 / 0.88 / 0.99 / 1.09 / 1.09 | 0.97 / 0.88 / 0.99 / 1.09 / 1.09 |
| R004 | 1.04 / 1.05 / 0.92 / 0.80 / 1.04 | 1.04 / 1.05 / 0.92 / 0.79 / 1.04 |
| R001 | 1.23 / 1.10 / 0.97 / 1.07 / 1.10 | 1.24 / 1.10 / 0.97 / 1.07 / 1.10 |
| W02 | 0.90 / 0.97 / 1.00 / 1.11 / 1.19 | 0.90 / 0.97 / 1.00 / 1.11 / 1.19 |

## 2. W09 roof panes

PT and runtime (rt37 capture, glass reconstructed as cmp37) at 640 px. In the PT the pane that QA saw as flat pale is
flat and dim as well: the broken pane (map 1, alpha 0) shows the next tooth's roofing straight through. Box x 357-373,
y 30-42: PT rgb 0.0235/0.0215/0.0170, runtime 0.0266/0.0248/0.0198, RT/PT 1.15, b/r 0.745 vs 0.724. All roof
glass in the view RT/PT 1.12 (PT-dark third 1.30, mid 1.14, bright 1.09); CV PT 0.79, RT 0.75. Its pale look in the tour
render comes from the neighbouring panes clipping at 255. No change; `glassViewNode.ts` untouched.

## 3. Corrected PT reference

`P36_NOFLOW=1 P34_PT=build/p40/pt_fix sh pt_run.sh ptfix R004,R001,W02,R111,W09 128 640` (W09 added; a fresh tree needs
`gen_textures.py` first). Main against it reproduces pass 39's `main_fix` to +-0.01 on every day band, so the cmp37
tables are re-based on `build/p40/pt_fix` without a change in conclusions. The R111 flash row differs from pass 39
(far 0.54 -> 0.59; far wall 1.27 -> 1.65) by the PT flash term's noise (pass 39 item 3).

## 4. Haze extinction in the bake (dropped, D189)

**Dropped by the lead's ruling.** Cycles cannot carry a bake ray's start inside a volume, so only the floor parts could
take the haze. Floors would get extinction that walls, ceilings, instances and probes do not, and that inconsistency is worse
than none. The measurement agrees: 8 of 12 floor bands moved away from the PT. The asset and setting side of
231a6c55 is reverted (floor and floor-line atlases, `hazeInBake` back to [], `add_haze` floor clearance code, the
check:photo references and `photo1914_exposure.json` back to main's, which belong to the restored atlases). The test
script `bakevoltest.py` and this record stay. What follows is the record of the trial.

Test (`bakevoltest.py`, Cycles CPU, DIFFUSE bake of a plane under an emissive sky, absorption-only box, density 0.02,
H 10 m): box enclosing the plane: ratio 1.0000 (expected 2 E3(kH) 0.704); box underside 1 cm above the plane: 0.7055.
A Cycles bake ray starts without the volumes around its texel. Hence the gap; only surfaces whose rays can enter the box
through a face (the floor) can carry the haze. Walls, ceilings, instances, background and probes stay without.

Bake (partial, `bake_all.sh floor floorline@A floorline@B`, one Cycles bake at a time, beside one PT):

| part | before s | now s | peak footprint GB |
|---|---|---|---|
| floor | 1314 | 1476 (DIFFUSE 1445) | 3.26 -> 4.43 |
| floorline@A | 258 | 292 | 3.04 |
| floorline@B | 241 | 270 | 3.09 |

Decoded floor light, new / old (covered texels): floor mean 0.959 (median 0.963), floorLine A 0.961, B 0.962. Atlas
bytes (full / low): floor 151130 -> 187134 / 44694 -> 46384; floorLine A 44648 -> 57510 / 11560 -> 12992; B 48020 ->
60330 / 12718 -> 13972: +61 kB in the full-resolution files (the volume adds sample noise the lossy encoder keeps).
First-view bytes (fv_bytes.ts, 50 Mbit): main 4522397, 40 4524957 (+2.6 kB).

Bands (day; near | mid | far floor | far wall | ceiling), corrected PT:

| view | 40 without haze in the bake | 40 with |
|---|---|---|
| R111 | 0.97 / 0.88 / 0.99 / 1.09 / 1.09 | 0.93 / 0.86 / 0.97 / 1.09 / 1.09 |
| R004 | 1.04 / 1.05 / 0.92 / 0.79 / 1.04 | 1.00 / 1.02 / 0.90 / 0.79 / 1.04 |
| R001 | 1.24 / 1.10 / 0.97 / 1.07 / 1.10 | 1.24 / 1.08 / 0.95 / 1.07 / 1.10 |
| W02 | 0.90 / 0.97 / 1.00 / 1.11 / 1.19 | 0.89 / 0.95 / 0.97 / 1.11 / 1.19 |

3 floor bands closer, 1 equal, 8 further; mean |dev| 0.069 -> 0.077. The change is the physics the PT has (D165: the
reference is a scene with haze); the floor bands that move away were above the PT for other reasons before (R111 mid
0.88 and W02 near 0.90 were already low). Not tuned. It is a separate commit so it can be dropped on its own. R001 near
stays 1.24: its excess is the probe specular (pass 39 item 2), which the bake does not touch except through the
specular occlusion ratio (clamped at 1 over the line).

Frame cost: none from the bake (same atlases, same shader). The key-scale fix (1d) adds ALU per lightmapped fragment;
D171 belongs to light 39 / the lead and was not run here.

## Process notes

- My first bisect render (7fb76de7) overlapped light 39's uncapped D171 run start by about 30 s: the command did not
  abort on the pgrep hit. Afterwards every render checks and exits.
- `pgrep -f uncapped` matched my own wait loops (their command lines contain the word) and they waited on each other for
  hours; I stopped my four processes. Now `pgrep -f "^sh renders/dev/fe/d171/scripts/uncapped"`.

## check:photo references (trial bake only; reverted to main's)

Re-rendered with `light_pass.py --preview --only R001,R108` and `R003,R004` (peak footprints 0.68 / 0.71 GB). A partial
bake leaves only the floor parts' lossless PNGs in `build/light`; no tree held the shell, inst and bg PNGs of the
shipped bake (pngSha256 searched in all worktrees). The previews therefore read those three from the shipped lossy webp
decoded to PNG (same 8-bit encoding; the floor's webp differs from its PNG by 1.2 levels on average). check:photo: curve
20/20, 37 fixed points ok. R108 fails as a stale reference (camera file hash 40aaf32bd656 vs 18e2228df035 in
`scorer/ui/fixed_points.json`). That failure was already present on light-pass39 and is not caused here; it needs a
re-pick in scorer/ (not edited).

## Final state (head of light-pass40)

Key fix (1d), dry grit (1b), hanger drips with the collar line removed (1c), no haze in the bake. Bands against the
corrected PT (day; near | mid | far floor | far wall | ceiling):

| view | main | light-pass40 final |
|---|---|---|
| R111 | 0.97 / 0.88 / 0.99 / 1.09 / 1.09 | 0.97 / 0.89 / 0.99 / 1.09 / 1.09 |
| R004 | 1.04 / 1.05 / 0.92 / 0.80 / 1.04 | 1.04 / 1.05 / 0.92 / 0.79 / 1.04 |
| R001 | 1.23 / 1.10 / 0.97 / 1.07 / 1.10 | 1.24 / 1.10 / 0.97 / 1.07 / 1.10 |
| W02 | 0.90 / 0.97 / 1.00 / 1.11 / 1.19 | 0.90 / 0.97 / 1.00 / 1.11 / 1.19 |

W07 crop, pixels < 0.35 x local median: main 0.052 %, final 0.007 % (< 0.5 x: 0.151 % -> 0.091 %). Tour sidecars report
the bake "verified". The atlases are main's, and so are the check:photo references; the mask differs from main in R
only (hanger drips, no collar line). The Blender references read the mask too; they were not re-rendered for that
(R-channel change of 1.6 % of mask pixels; check:photo tolerance 0.2).
