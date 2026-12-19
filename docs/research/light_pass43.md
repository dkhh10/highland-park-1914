# Light pass 43: floor wear from foot traffic, gross haze share in cmp37, design of a reflection-visibility channel

Branch `light-pass43` from main 13195859. Reference: our own path trace (PT), never a plate (D082, D165).
Scripts: `renders/dev/light/pass43/scripts/`. Renders: `renders/dev/light/pass43/` (pairs, crops, mask plan).

## Summary

| task | change | runtime cost |
|---|---|---|
| (a) foot-traffic wear (D194 ruling 4) | new term in the plan floor mask (`world/blender/floor_foot.py`, called by `light_pass.py floor_mask`; values `library.json grimeModel.floorMask.footTraffic`, all estimates, `docs/sources.md` "Foot-traffic floor wear"). Mask regenerated with `--mask-only`, encoded lossless as `light_finalize.py` does. No re-bake (section 1.5). | **no shader change**, no new fetch. Mask file +3,268 B (280,170 -> 283,438), loaded before the first view |
| (b) cmp37 gross haze share | `renders/dev/light/pass43/scripts/cmp37.py`: `rt_haze_share` is now gross (haze - nohaze x T, T along each PT pixel's ray through the runtime sigma profile, as `haze42.py`); the old net share is kept as `rt_haze_share_net`; `rt_haze_T_mean` added | tooling only |
| (c) reflection-visibility channel | design only, section 3 | estimate in section 3 |

## 1. Foot-traffic wear

### 1.1 Inputs (positions only)

- `world/layout/background_se.json` `men`: the crowd's placements (X, Y, rotZ, group). 109 of 130 stand in both
  states and are used; the 21 one-state men (18 B, 3 A) are skipped (see 1.3).
- `world/layout/magneto_A.json` and `magneto_B.json` stations: the station rule of `cause_grime` (entry end + base +
  step x index along the axis, `standOff` off it on the station's side). 29 + 14 stations.
- The worn aisles of `line_pattern` (light pass 20) of both states, same rule (from max(aisle.from, band edge) to
  aisle.to off the axis).
- No KPI value is read; the sim params read are the layout's own station spacing parameters, already read by
  `cause_grime`.

### 1.2 Model

Per man: a flat-topped oval at his feet, long along the bench or line (2.2 x 1.6 ft), soft edge 0.5 ft, centre
0.3 ft towards the work, jitter 0.15 ft, strength 0.7-1 per man (own generator, seed 1943, so no older draw moves):
R oil/dirt 0.45, G worn grain 0.5, no grit. Per row of men (same group, facing and line within 1 ft,
neighbours within 9 ft): a lane 1.8 ft behind them, 1.8 ft wide, R 0.2, G 0.35. On the line aisles: R 0.22 over the
existing worn grain (G 0.9). Worn grain is written only on dry boards: G is scaled by 1 - R / 0.55
(`wearDryUntil`, the plank soak threshold), see 1.4a. All combined by max() like every other term. Reasoning and context sources:
`docs/sources.md` (S001 p.23 plank floor over cinders; p.185 and p.406 sweepers; S142 p.760 weekly soda-ash wash;
hist_r18 3.2 only for the order of tones). Rates, radii and intensities are `estimate`, low confidence.

Not in the model: loose grit. The first version had grit (B 0.3 at the feet, 0.15 in the aisles); dry grit renders
paler than oiled boards (`litter.gritDry`), so it printed as pale crumbs on the walked places, and the floors were
swept (S001 p.185, p.406). Dropped in the second version. Also not in the model: gloss (wear and oil roughness stay 0, light pass 22). Tried and dropped: access paths from each row
end to the nearest lane (+14.5 kB of mask, straight lanes through benches that looked drawn, no position input
behind their route).

### 1.3 State A and State B

One floor mask serves both states (light_pass.py draws both magneto layouts into it). I followed its two existing
rules: the magneto stations of both layouts are drawn (as `cause_grime` and `line_pattern` do), and background men
of one state only are skipped (as `standing()` skips one-state background placements, so their benches carry no
grime either). Consequence: the B-only benches north of the piston benches (`far_piston_bench_north`,
`north_piston_bench`, `r003_bench`) show no foot wear in State B. That is a gap of the shared mask, not of this term;
a per-state mask would need a second texture or packing (not done; the floor material is at the 16-texture limit).

### 1.4 Mask change

`python3.13 renders/dev/light/pass43/scripts/maskdiff43.py` (main against branch head 05df7719): R changed on
0.18 % of texels (mean 9.58 -> 9.65 of 255), G 0.08 % (2.45 -> 2.49), B unchanged; only increases. Plan crop main | branch
with the men drawn: `renders/dev/light/pass43/mask_plan_main_branch.png`. The Blender-free preview
(`ftprev43.py`) was used to choose between the parts by their byte cost (standing ovals about 7 kB, row lanes about
1.6 kB, aisle walk about 0).

### 1.4a A defect found by check:photo, and its fix

The first version (commit 222abd35) failed check:photo far outside the usual R108 failure: R004 floor_near 1.71,
R003 floor_near 1.23 and every other R003 point 0.81-0.82 (the ratios are normalised per image, so one bright
floor point moves all of them), R001 floor_far 0.81. Main's assets in the same worktree passed every fixed point
except R108 (R001 0.963-1.022, R003 0.982-1.031, R004 0.99-1.009), so the mask caused it. Cause: the three
floor_near points lie on 1914 / 1913 magneto standing places inside the line's oil band (mask R 150-204). The
term wrote worn grain (G 54-81) there, and the runtime's wear lightening is a screen blend on the albedo, so a
soaked, dark board turned pale (runtime floor_near albedo at R004 +70 %). That is the wrong physics: abraded fibres
on an oiled floor stay wetted and dark. Fix (05df7719): worn grain scaled by 1 - oil / 0.55, so it shows only on dry
boards; grit removed (above). check:photo after the fix: every fixed point back in band (section 4).

### 1.5 Bake

No re-bake. The floor atlases are diffuse light; the mask enters the bake only through the floor's albedo in the
bounce. 0.18 % of the mask texels changed, mean R by 0.07 of 255; the bounce change is far below the bake's noise.
This follows light pass 40, which also shipped a mask-only change. Bake check after the change: every render sidecar
(8 plates, W02, W03, W07) reports the bake `verified`; no atlas, probe or glTF file changed, so every recorded asset
hash is unchanged. `lightmap.json` changes only `floorMask.bytes` (283438, the shipped file's size).

### 1.6 Renders (main | branch)

Plates (photo1914, t 1800, high, 1600 px) and W02, W03, W07 (colour, t 1800, high, 3840 px), branch head 05df7719:
`renders/dev/light/pass43/pairs/` (`pairs.json` has the numbers). Pixels changed by more than 10 levels:
R001 0, R002 0, R003 0, R004 0.013 %, R108 0, R110 0.31 %, R111 0.23 %, R112 0; W02 0.06 %, W03 0.14 %, W07 0.11 %.
Image means move by at most 0.33 levels (R111 36.09 -> 36.42, R110 42.13 -> 42.29, both lighter: worn grain on the
dry boards of the 1914 piston benches). Every sidecar reports the bake `verified`.

Close-range crops (full resolution, main above, branch below): `renders/dev/light/pass43/crops/`.
- W03 (near floor, the line's parts-side aisle in State A): darker trodden stains on the aisle where main had clean
  boards (crop mean 62.0 -> 61.6); the boards between keep their board-to-board tone variation.
- W02 (north aisle behind the 1913 men): a few darker stains on the aisle (76.4 -> 75.9); the standing places
  themselves lie in the oil band beside the line, already dark, and now carry no extra worn grain.
- W07 (1914 men, south side): a slightly darker patch round the near man's feet (47.1 -> 47.0); subtle at this
  range, because the place is in the line's oil band.

My judgement at close range: more plausible than main, but subtle, and W03's near floor still reads fairly clean.
What keeps it clean-looking is the plank texture's board-to-board tone contrast, which the runtime flattens only
inside a soak (oil above 0.55, `floorTerms.soak`); foot traffic at these estimates stays below that. Raising the
walking values to reach a soak would be tuning to the critic's look, so I did not. A material question for the lead:
whether worn, dirty boards should lose part of their board-to-board contrast below the soak threshold.

### 1.7 Bands against the PT

`cmp37.py` (this pass's copy), each runtime against a path trace with its own mask (`pt37.py` with
`P43_MASK=<png>`, 128 spp, 640 px, `P36_NOFLOW=1`): main RT / main PT, then branch RT / branch PT. RT/PT linear
total (day plus flash), bands near floor | mid floor | far floor | far wall | ceiling:

| view | main | branch (05df7719) |
|---|---|---|
| W03:A | 1.05 / 1.10 / 1.04 / 0.95 / 0.93 | 1.05 / 1.10 / 1.04 / 0.93 / 0.93 |
| W02:A | 0.87 / 0.94 / 0.98 / 1.10 / 1.19 | 0.87 / 0.93 / 0.98 / 1.11 / 1.19 |
| W07:B | 1.10 / 1.06 / 0.83 / 1.04 / 1.16 | 1.11 / 1.06 / 0.83 / 1.04 / 1.17 |
| R001:A | 1.06 / 1.06 / 0.95 / 1.07 / 1.10 | 1.06 / 1.06 / 0.95 / 1.07 / 1.10 |
| R111:B | 0.94 / 0.88 / 0.96 / 1.10 / 1.14 | 0.94 / 0.88 / 0.96 / 1.10 / 1.14 |

No band moves by more than 0.02. The new term changes runtime and PT alike (the same mask in both), so the
runtime/PT agreement is unchanged; the wear is a material change, not a light change. The first version
(222abd35, with grit and unscaled worn grain) gave the same bands within 0.01 (W03 1.05 / 1.09 / 1.04 / 0.95 /
0.93, W02 0.86 / 0.93 / 0.98 / 1.11 / 1.19, W07 1.09 / 1.05 / 0.83 / 1.04 / 1.17, R001 1.06 / 1.05 / 0.95 / 1.06 /
1.10); bands at 640 px do not see a 1-2 ft standing patch, which is why the crops and check:photo carry the close-range
judgement. Pass 42's main bands match these within 0.01 (R001 1.06 / 1.06 / 0.95 / 1.06 / 1.10, R111 0.91-0.94 /
0.87 / 0.97 / 1.09 / 1.09-1.14 by day or total).

## 2. cmp37 gross haze share

`renders/dev/light/pass43/scripts/cmp37.py` now reports per band:
- `rt_haze_share` = `rt_haze_share_gross`: (haze - nohaze x T) / haze, with T the transmittance along each PT
  pixel's ray through the runtime's sigma profile (`world/lighting/shop_se.json` haze, 64-step mean), the same
  definition as `haze42.py`. Comparable with the PT's Volume / Combined (`pt_volume_share_day`).
- `rt_haze_share_net`: the old (haze - nohaze) / haze, kept for continuity.
- `rt_haze_T_mean`: the mean T in the band.
The printed line reads "haze gross RT x (net y) PT z".

Branch head, day (gross RT | net RT | PT Volume share):

| view | far floor | far wall |
|---|---|---|
| W03 | 0.16 / 0.09 / 0.13 | 0.57 / 0.48 / 0.55 |
| W02 | 0.13 / 0.07 / 0.11 | 0.50 / 0.42 / 0.45 |
| W07 | 0.10 / 0.02 / 0.06 | 0.38 / 0.23 / 0.39 |
| R001 | 0.10 / 0.04 / 0.10 | 0.49 / 0.41 / 0.43 |
| R111 | 0.11 / 0.05 / 0.09 | 0.65 / 0.59 / 0.58 |

Gross RT is within 0.07 of the PT: RT higher by 0 to 0.07 (largest R111 far wall +0.07, R001 far wall +0.06),
lower only at W07 far wall (-0.01). This agrees with
pass 42's `haze42.py` found (R001 far floor 0.10 / 0.10). The net share was about half the gross share, the
artefact of D195 ruling 3. Main and branch give the same shares within 0.001 (the haze does not depend on the
mask).

## 3. Design (not built): a reflection-visibility channel in the floor-line bake (D195 c)

Goal (pass 42 section 7.6 item 1): a sideways reflection occlusion for the floor inside the floor-line rect, so
that the floor's specular under and beside the line is cut where the line hardware hides the reflected sky, and the
open-floor table fade (pass 42 patch `floor_table_open_fade.diff`) can then be applied without lifting R001 and R003.

### 3.1 What it stores

Per floor texel inside the rect (per state), the visible share V of the floor's GGX reflection lobe (slot roughness
of `mat.env.wood_plank`, one roughness), for the reflection directions that matter here:
- R: c0 of the low band (N.V 0.1-0.3): visibility averaged over the reflection azimuth;
- G, B: c1x, c1y of the same band: the first azimuthal harmonic (encoded 0.5 + 0.5 c), so V(phi) = c0 + c1x cos phi
  + c1y sin phi carries "hidden towards the line, open away from it";
- A: c0 of the mid band (N.V 0.3-0.6).
At N.V above 0.6 V is taken as 1 (the reflection looks steeply up; the floor table is faded out there anyway).
Runtime: cos phi, sin phi are the normalised horizontal part of the reflection vector (no trigonometry);
V = mix(V_low(phi), c0_mid, smoothstep(0.3, 0.45, N.V)), then towards 1 above 0.6. It replaces the pass-41
floor-line AO factor on the specular inside the rect (AO stays on the diffuse). A multi-bounce lift (Jimenez et al.
2016 fit, occluder albedo of the line hardware, about 0.1-0.3) keeps a fully hidden lobe from going black, as pass
42's wheel test needed.

### 3.2 Packing (the floor material is at the 16-texture limit)

No new binding. The floor-line atlas texture (`lineAOActive`, 1024 x 384 RGBA, 28 px/m: RGB light, A AO) becomes
1024 x 576: rows 0-383 as now, rows 384-575 a visibility tile at 14 px/m (512 x 192, left half; the right half
spare). The specular lobe at roughness 0.55-0.8 is broad, so half the light's resolution is enough (to be checked
on the offline prototype, 3.5).
- Files: the light atlas stays lossy webp; the tile is its own **lossless** webp (lossy webp is YUV 4:2:0 and would
  blur c1x and c1y into each other). Both decoded with premultiplyAlpha 'none' and copied into one GPU texture with
  `renderer.copyTextureToTexture` (WebGPU and WebGL2), not through a 2D canvas (canvas premultiplies, and the light
  atlas's alpha is the AO).
- Shader: the tile is read at v' = 384/576 + v x 192/576 of the same binding; the existing light/AO read moves to
  v x 384/576. One more fetch of a bound texture.
- Bytes: smooth 4-channel data at 512 x 192, lossless: estimate 20-40 kB per state. Loaded with the full lightmaps
  (stage `full`), not before the first view: first-view bytes 0.

### 3.3 Bake cost

Not a Cycles bake (Cycles cannot bake a lobe-weighted visibility). A Blender Python pass over a `mathutils.bvhtree`
of the state's line hardware, its state-tagged env instances and dressing in and around the rect (the scene of the
floor-line bake):
- texels: 512 x 192 = 98,304 per state; rays per texel: 2 N.V bands x 8 azimuths x 8 GGX samples = 128 (low band),
  enough for c0 and the first harmonic; 12.6 M rays per state;
- at about 2-4 us per ray from Python (one `ray_cast` per call), 25-50 s per state; with the scene build about
  5 minutes per state, one core, under 2 GB. A Blender process but not a Cycles bake (does not count against the two
  Cycles bakes; counts against the four Blender processes).
- Re-run only when the line, its dressing or the floor roughness change (same trigger as `floorline@A/B`).
- `light_finalize.py`: a `floorLineVis` record per state (file, px, bands, encoding, sha256), checked like the
  floor-line atlas.

### 3.4 Runtime cost

Floor fragments inside the floor-line rect: 1 texture fetch (same binding) and about 15 ALU (2 dots, a
normalise of the horizontal reflection, 2 mixes, 2 smoothsteps, the multi-bounce polynomial). Outside the rect:
nothing (it sits behind the rect test that the floor-line term already has). If the open-floor fade is then applied,
its own cost from pass 42 section 2.4 comes on top (the table's 2 fetches and about 20 ALU on open floor up to
N.V 0.6). Estimate for both together: +0.1 to +0.3 ms at the D171 high tier, by comparison with pass 38's table (2
fetches behind a dynamic branch). Not measured; needs D171.

### 3.5 Expected effect (from pass 42's m0-m4, near floor 2-6 m, probe specular / PT glossy, total in brackets)

The channel is the quantity m3 / m4 approximated (pass 42 7.1: a height-field proxy from the AO at two points along
the dominant direction), but with real sideways rays over the lobe. m0 and m2 show how much occlusion each view
asks for where the grid ratios happen to be right (line B); m3 / m4 bound a weak directional form. Expected
ranges, not measurements:

| view | main | m0 / m2 / m3 / m4 | expected with the channel | then with the open-floor fade |
|---|---|---|---|---|
| R001:A | 1.05 (1.09); Y 150-155 1.43, Y 140-150 0.92 | 0.36 / 0.57 / 0.85 / 0.81 | 0.95-1.05 (1.00-1.05): Y 150-155 to about 1.0, Y 140-150 unchanged (open floor, V near 1) | about the same: the fade adds where V is near 1 and is cut where V is low |
| R003 | 1.60 (1.33) | 0.98 / 1.09 / 1.49 / 1.43 | 1.0-1.15 (1.05-1.12): the sideways view into line B is the case the channel is for | 1.0-1.15 |
| R112 | 1.16 (1.17) | 0.69 / 0.64 / 0.99 / 0.93 | 0.95-1.02 (1.02-1.06) | about 1.0 (1.05-1.08) |

and for the open floor, which the channel leaves alone and the fade then lifts (pass 42 2.3 patch): R111 0.94 ->
about 0.99, W02 0.89 -> about 1.00. The risk is R001: the fade alone took it to 1.19-1.22, and the channel must cut
exactly the part under the line. The test before any build: compute V offline at the PT pixels of R001, R003, R111,
R112, W02 (as `rackso42.py` did for the wheels), apply it to the runtime's captured probe specular, and read the
bands. That prototype is about one agent day and needs no bake and no shader change.


## 4. Checks (branch head)

All on branch head 05df7719 (final mask), 2026-12-19:

| check | result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | 101 files, 1074 passed, 6 skipped |
| `npm run tour:hash` | 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged) |
| `npm run score -- --skip-ui` | check 1 82.4 PASS, check 3 99.7 PASS, check 7 100 PASS; leakage 0 hits, 2 allowlisted; checks 4-6 not run (as usual for this mode) |
| `npm run check:ui` | 13/13; console errors 0, page errors 0; frames > 100 ms 7 of 3,789 incl. loads (4 excl.), max 266.7 ms |
| `npm run check:photo` | curve PASS 20/20 (webgpu); fixed points FAIL only on R108 (stale reference, known); R001 0.963-1.022, R003 0.982-1.031, R004 0.976-1.009 |

A first check:ui run on the final head ran while a Blender path trace was rendering and gave 146 of 2,001 frames
over 100 ms; the rerun with the machine otherwise idle gave the figures above. The first version (222abd35) had
passed check:ui 13/13 (9 of 3,914 frames over 100 ms) and failed check:photo on R001, R003 and R004 (section 1.4a).
check:photo for main's two assets in the same worktree, for comparison: the same pass/fail as the final branch
(R001 0.963-1.022, R003 0.982-1.031, R004 0.99-1.009; R108 stale).

Runtime cost: no shader, material-code or loader change; no new fetch. The floor mask, loaded before the first view,
grows by 3,268 bytes (280,170 -> 283,438). `library.json` grows by 1,648 bytes of text (the `footTraffic`
block). D171 is not needed for this pass (no shader change); the lead decides.
