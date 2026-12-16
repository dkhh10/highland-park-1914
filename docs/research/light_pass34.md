# Light pass 34: photo mode against a path trace photographed the same way

Branch `light-pass34`. Question of the brief: does the "1914 photo" mode render the plank floor and the deep
vista correctly against a Cycles path trace of our own bake scene, photographed the same way (flash at the
camera where the view has one, the runtime's exposure rule, the runtime's negative and print curve)? Judged
against the path trace only (D165); nothing tuned to a plate (D082).

Status: R001, R004, R111 and W02 compared. No runtime fix (section 4); one fix in the Blender reference
(section 2); floor_mask filter and the bake record's haze field done (section 5).

## 1. The photo-mode path, term by term (read before any hypothesis, D167)

| Term | What the code does | Source id |
|---|---|---|
| Flash position | 2.438 m above the floor (pan.height_m), side -0.6 m, fore 0, at the camera | shop_se.json `flash.pan`; lit.ts `setFlash` |
| Flash law | three.js physical point/spot light, decay 2 (inverse square), distance 0 (no range cut-off), no floor or minimum term | lit.ts `setFlash` |
| Flash intensity | I = s x scale x eDay x 3^2; eDay = pi x mean luminance of the four horizontal probe faces at the camera; s = doseK (0.5602) x d_L^2 | shop_se.json `flash.rule`; litConstants.ts `flashConstants` |
| Flash cone | high/medium tier: shadowed SpotLight, angle min(80 deg, half-diagonal + 20 deg + tilt), penumbra 0: a hard angular limit (covers the frame in every view checked); low tier: unshadowed point light; `pan.cutoff_deg` null, so no extra spot | lit.ts `setFlash` |
| Flash on haze | none (the flash does not light the haze) | shop_se.json `haze.source`, `haze.pass2` |
| Daylight on lightmapped surfaces | baked irradiance (lightmap) minus the key term, `max(baked - key, 0)` | lit.ts `BakedMaterial.setupLightMap` |
| Probe specular on lightmapped surfaces | SH L2 of the coarse probes, `max(SH, 0)` x `uProbeGain` (1) x men occlusion x specular occlusion `clamp(dot(L_lm, w) / eProbe, 0, 1)` | lit.ts `ProbeGridLightNode` |
| Key light | diffuse only (its specular discarded) | lit.ts `DiffuseKeyLight` |
| GTAO (high tier) | multiplies the whole scene-linear colour, lightmapped floor included (a second occlusion on top of the baked AO) | world.ts post, shop_se.json `ambientOcclusion` |
| Haze | 6-step ray march; extinction smoothstep floor 0.003 -> roof 0.008 /m between 4 and 14 ft, 0 above 20 ft; albedo 0.5; colour (0.96, 0.95, 0.92); source = probe cube at the camera's plan position per probe level, HG about the cube's mean direction, CONSTANT along each ray | shop_se.json `haze`; lit.ts `hazeFogNode`, `updateHaze` |
| Haze in Blender | two homogeneous layers split at 8 ft (0.003 / 0.008), 0 above 20 ft | light_pass.py `add_haze`, `haze.layerSplit_ft` |
| Ortho response | weights (0, 0.024, 0.976) | photo1914.params.json `orthochromaticResponse` |
| Vignette | 1 - 0.35 r^2 | params `vignette` |
| Exposure | daylight plates: 5th percentile of ortho x vignette (64 x 36 grid, after GTAO) at the threshold 0.018; flash plates: threshold x 10^2 x pi / flashSubjectE | params `exposure`; photo1914.ts `photoCandidate` |
| Negative | gamma 0.8, 1:100 straight line, softplus toe and shoulder 0.2 log | params `negative` |
| Print fit | 1st / 99th percentile densities, key capped at D(latitude), tKey 0.5 x toe 0.3, scale 0.7-2.0, print range 25 | params `paper` |
| Halation, grain, blur | 0.025 (threshold 2.8 mid, cap 6.2 mid); grain 0.018; halftone/print blur | params |
| Print stage | medium paper white / black (halftone 0.501 / 0.05, per-page blacks; print 0.918 / 0.012), print tone | params `printStage`, `printTone` |

Not physically "inverse-square flash plus baked daylight through a film curve":

1. Haze source taken at the lens and held constant along the ray (`updateHaze`). Measured effect below (section 3).
2. GTAO over the already-occluded lightmapped floor. Measured: 0.99-1.00 on every floor band, so it does not matter for this question.
3. Specular of lightmapped surfaces from 20 ft coarse probes, bounded only by the lightmap ratio (`clamp(..., 0, 1)`). Measured below.
4. Clamps: `max(SH, 0)`, `max(baked - key, 0)`, roughness 0.04-1, the spot cone (hard edge, inside the frame margin). None is a lift or a minimum-light term.
5. No ambient lift, no minimum-light term, no distance clamp on the flash, no per-material boost on the floor was found.

## 2. The reference

`renders/dev/light/pass34/scripts/pt34.py` (run by `pt_run.sh`) path-traces the bake scene through
`light_pass.py` itself: matched camera; flash as `camera_setup` defines it (Cycles point light, power 4 pi x I;
R111 I = 2.981, the runtime's `flashIntensity` 2.981); haze from shop_se.json (`add_haze`); linear EXR with
light, colour, volume, position, normal and material-index passes. 640 px wide, 128 samples, seed 1, no
denoising, one Blender process at a time; peak footprint 2.9-3.9 GB. For R111 a camera-only proxy capsule
(proxyMan size, albedo 0.5) stands at the nearest runtime man (`who34.ts`: bg.man.north_piston_bench.01,
1.75 m from the lens).

The runtime side (`rt34.ts`): colour mode at a held exposure, high tier, read back through the inverse colour
curve; men off ("bare") for like-for-like with the path trace, which has no men; flash term =
(capture at flashScale 0.1 - capture at 0) / 0.1; extra captures with haze off, GTAO off and the probe
specular of lightmapped surfaces off (`specLm 0`). `cmp34.py` selects band pixels with the path trace's own
position / normal / material-index passes and applies the runtime's own photo chain (ortho, vignette,
exposure rule, negative, print fit, print stage) to both sides offline. Percentiles on 64 x 36 block means
(the path trace at 128 samples has black and firefly pixels), proxy capsule and pixels without a position
left out on both sides.

Bands: floor near 2-6 m, mid 6-15 m, far 15-40 m (floor materials, z < 0.15 m); far wall (vertical faces 25 m
and beyond, below 6 m); ceiling (everything above 3 m); nearest man's shirt.

### Fault found in the reference first

Cycles ignores `Light.volume_factor` (an EEVEE setting). `light_pass.py` set it to 0 so that "the flash does
not light the haze", but in the R111 path trace the flash lit the haze: Volume Direct on the far-floor band
went from 0 (day) to 1.6e-4 (flash), 17 % of that band's flash term. Fixed in `light_pass.py` (the flash
object's `visible_volume_scatter = False`); this affects only Blender renders (the reference and
`--render`), not the runtime and not the bakes (the flash is off in bakes).

R111 flash term, runtime / path trace, before and after this fix:

| band | before | after |
|---|---|---|
| floor near | 1.27 | 1.48 |
| floor mid | 0.62 | 1.22 |
| floor far | 0.10 | 0.63 |
| far wall | 0.21 | 1.47 |
| ceiling | 0.51 | 2.44 |

## 3. Results, runtime / path trace

Linear ratios are ortho-weighted band means (the photo mode's own luminance). "Print" is the printed value
after the print stage, the same chain on both sides. The near man's shirt is not in the bare captures.

R111 (flash plate, exposure by the flash rule, 68.31 on both sides; print fit high density 1.07 PT / 1.12 runtime):

| band | day | flash | total | print PT | print runtime | runtime print with men |
|---|---|---|---|---|---|---|
| floor near | 1.67 | 1.48 | 1.54 | 0.151 | 0.215 | 0.119 |
| floor mid | 1.02 | 1.22 | 1.05 | 0.124 | 0.139 | 0.102 |
| floor far | 0.97 | 0.63 | 0.96 | 0.142 | 0.151 | 0.089 |
| far wall | 1.31 | 1.47 | 1.32 | 0.067 | 0.097 | 0.064 |
| ceiling | 0.71 | 2.44 | 0.76 | 0.097 | 0.124 | 0.079 |

R004 (no flash; exposure by the shadow percentile: PT 258, runtime 174, i.e. the runtime's 5th percentile is
1.49 x the path trace's):

| band | day (total) | print PT | print runtime | runtime print with men |
|---|---|---|---|---|
| floor near | 1.12 | 0.118 | 0.109 | 0.110 |
| floor mid | 1.39 | 0.104 | 0.116 | 0.109 |
| floor far | 1.09 | 0.158 | 0.169 | 0.136 |
| far wall | 0.85 | 0.244 | 0.165 | 0.175 |
| ceiling | 0.97 | 0.171 | 0.129 | 0.130 |

R001 (no flash, state A; exposure PT 226, runtime bare 189, runtime with men 274: the men's dark coats set the
5th percentile and lower the whole print):

| band | day (total) | print PT | print runtime | runtime print with men |
|---|---|---|---|---|
| floor near | 1.62 | 0.145 | 0.257 | 0.276 |
| floor mid | 1.09 | 0.283 | 0.366 | 0.202 |
| floor far | 0.94 | 0.339 | 0.391 | 0.190 |
| far wall | 1.07 | 0.185 | 0.258 | 0.221 |
| ceiling | 0.60 | 0.239 | 0.301 | 0.296 |

R001 haze: in-scatter RT / PT 1.26-1.54 on every band (far wall 1.31, ceiling 1.34); surfaces seen through
the haze: floor near 1.62, far wall 0.84, ceiling 0.48. The ceiling surface (shell lightmap) is about half the
path trace in R001 (0.48) and R111 (0.52), recorded with the baked-texel questions.

W02 (tour view, no flash; exposure PT 165, runtime bare 139, with men 336):

| band | day (total) | print PT | print runtime | runtime print with men | diffuse RT/PT | probe spec / PT glossy |
|---|---|---|---|---|---|---|
| floor near | 1.17 | 0.161 | 0.209 | 0.255 | 1.45 | 1.11 |
| floor mid | 1.10 | 0.182 | 0.226 | 0.152 | 1.94 | 1.01 |
| floor far | 1.06 | 0.210 | 0.254 | 0.214 | 3.77 (incl. in-scatter) | 0.94 |
| far wall | 1.28 | 0.138 | 0.198 | 0.292 | - | - |
| ceiling | 0.65 | 0.217 | 0.245 | 0.357 | - | - |

W02 haze: in-scatter RT / PT 1.23-1.26 on the floor bands, far wall 1.54, ceiling 1.60; surfaces through the
haze 1.03-1.17, ceiling 0.56.

Check of the offline chain against the runtime's own photo render. R111 (flash): the plate render's sidecar
gives flashSubjectE 0.082784, exposure 68.31, fit high density 1.752; the path trace's camera_setup gives
0.082784 and the offline chain on the runtime capture with men 68.31 and 1.752; the offline band prints with
men match the actual plate PNG within 0.001 in all five bands (floor near 0.119 / 0.119, mid 0.102 / 0.101,
far 0.089 / 0.088, far wall 0.064 / 0.064, ceiling 0.079 / 0.078). The near man's shirt prints at 0.484 mean in
the plate render against paper white 0.501. For R001 the plate render's sidecar gives
exposure 423 (shadow rule, fit high density 1.56); the offline chain on the runtime capture with men gives
274 (and 189 without men). The offline chain therefore does not reproduce the runtime meter for R001 (a factor
1.54); the cause was not found (candidates: the meter's 64 x 36 point samples against block means, sim time
and crowd poses differing between the two page loads). The band prints above are the offline chain on both
sides, so they compare like with like, but they are not the plate render's absolute values.

What makes up the floor (daylight term), path trace passes against the runtime with and without probe specular:

| view, band | PT glossy share of floor radiance | runtime diffuse / PT diffuse | runtime probe specular / PT glossy |
|---|---|---|---|
| R111 near | 0.78 | 3.12 | 1.43 |
| R111 mid | 0.81 | 2.08 | 0.90 |
| R111 far | 0.80 | 3.51 (includes in-scatter) | 0.84 |
| R004 near | 0.40 | 1.21 | 1.06 |
| R004 mid | 0.42 | 1.56 | 1.34 |
| R004 far | 0.62 | 1.78 (includes in-scatter) | 0.80 |

In the ortho response the oiled planks are almost black (blue albedo about 0.02), so the floor's printed tone is
mostly sheen: 40-80 % of the path trace's floor radiance is glossy reflection.

Haze (daylight), in-scatter runtime / path trace, with the optical depth on the band's rays (runtime profile;
the Blender two-layer profile gives the same depth within 0.02 on the far bands, so the profile difference does
not matter):

| view, band | median distance | tau | in-scatter RT / PT | surface seen through the haze RT / PT |
|---|---|---|---|---|
| R004 far wall | 35.5 m | 0.18 | 0.51 | 1.12 |
| R004 ceiling | 14.2 m | 0.10 | 0.85 | 1.02 |
| R111 far wall | 39.1 m | 0.16 | 1.55 | 0.99 |
| R111 ceiling | 22.2 m | 0.13 | 1.31 | 0.52 |

Would a source taken along the ray instead of at the lens close this? Sampling the same probe field along
each far-wall ray (in-scatter-weighted) moves the source by x 1.23 at R004 (needed x 1.96), x 0.83 at R111
(needed x 0.65), x 0.89 at R001, x 0.87 at W02 (`hazesrc34.py`): the right direction in both views, about a
third of the gap in log terms. The rest is the probe field itself against Cycles' volume.

The nearest man's shirt (R111, path trace capsule at 1.48 m, front faces, 1.0-1.5 m): E/pi daylight 0.0012,
flash 0.124 (99 % flash). With the runtime's shirt albedo (0.85 ortho, read from its own flash response, see
the note below) the shirt is exposed at x = 2.60 log above the threshold under the path trace's light and 2.60
under the runtime's: 0.6 log past the top of the 1:100 straight line, in the shoulder, printed at paper white
on both sides. The path trace agrees with the runtime that the shirt clips; nothing was changed for it.
Note: the runtime men are not pickable and the albedo debug view does not show them, so the runtime shirt
albedo was inferred from the runtime flash term divided by the path trace's flash irradiance at the capsule.
That assumes the runtime flash on the man matches the path trace's (same I, inverse square, no shadow).

## 4. Answer and fixes

- R004 (daylight): photo mode prints the floor within 0.012 of the path trace in every floor band (0.109 /
  0.116 / 0.169 against 0.118 / 0.104 / 0.158). The deep vista prints DARKER than the path trace (far wall 0.165
  against 0.244, ceiling 0.129 against 0.171), because the runtime haze carries half the path trace's in-scatter
  there (0.51). The path trace's distance is the brighter, veiled one.
- R111 (flash): at the same exposure and a close print fit, the near floor prints brighter than the path trace
  (0.215 against 0.151); mid and far floor agree within 0.015. The excess comes from the near floor's daylight
  (1.67: lightmap diffuse 3.1 x and probe specular 1.4 x the path trace) and its flash term (1.48). Far wall and
  ceiling print brighter in the runtime (0.097 / 0.124 against 0.067 / 0.097).
- R001 and W02 (daylight, bare): the floor prints brighter than the path trace in every band (R001 0.257 /
  0.366 / 0.391 against 0.145 / 0.283 / 0.339; W02 0.209 / 0.226 / 0.254 against 0.161 / 0.182 / 0.210). Linear,
  the near floor is 1.62 (R001) and 1.17 (W02); mid and far 0.94-1.10.
- Summary for the floor: the near floor (2-6 m) is brighter than the path trace in all four views (1.12, 1.17,
  1.62, 1.67 linear), mainly through the lightmap's diffuse term (1.2-3.1 x) with the probe specular 1.06-1.43 x;
  mid and far floor are within 0.94-1.10 except R004 mid (1.39). The flash adds 1.48 x on the near floor of R111.
- Summary for the distance: the runtime haze in-scatter is 1.3-1.6 x the path trace's on the far wall and ceiling
  of R001, R111 and W02, and 0.5 x at R004. The surfaces behind the haze agree (0.84-1.12) except the ceiling,
  whose own radiance is about half the path trace's (0.48-0.56) in R001, R111 and W02. So the runtime's far field
  is lit more by veil and less by its own ceiling than the path trace's, and its veil does not follow the view
  (constant source taken at the lens).

No runtime fix was made. Each candidate:

1. Near-floor lightmap diffuse at R111 (3.1 x, pass 33 measured 1.6 in colour) and R004 mid (1.56): a baked-texel
   question. Per the coordinator, the joint re-bake (UV2 texel borrowing, project-wide) comes after this pass,
   so it is recorded here only and should be re-measured on the new bake with `cmp34.py`.
2. Probe specular near benches (R111 near 1.43, R004 mid 1.34; far floor 0.80-0.84): spatially mixed, so no
   single gain is right; a local fix needs more occlusion information in the shader (forbidden this pass).
3. Haze source at the lens: a per-ray source would add shader work (forbidden); a CPU-side source taken along
   the view direction closes about a third of the gap but would make the haze change as the visitor turns in
   place in walk mode. Not done; recorded as the main distance finding.
4. GTAO double occlusion: 0.99-1.00 on the floor bands; nothing to fix.

The one change that moves a path-trace ratio is in the reference (section 2: flash in-scatter in Cycles).

## 5. Other tasks

- floor_mask (D169 fault 2): background `mach.` placements now get machine-tool oil, chips and work-zone stains
  only if they stand on the floor (manifest bbox min height <= 0.05 m and placement Z below 0.3 ft, the rule of
  `standing()`); overhead pipes and pulleys (bbox 1.95-3.07 m up: 8 pipe members, 8 pulleys) are skipped. Their
  random draws are still consumed (`rng.random(18 * 4)`, verified equal to 72 scalar draws), so every later
  draw is unchanged. Proof (`mask_preview.sh`, `--mask-only` then `--preview --only R004 / R112`, shipped mask
  restored afterwards): 0.27 % of mask pixels change, all inside X 551-609 ft, Y 136-166 ft; in the window X
  551-610, Y 128-166 ft the oil channel mean goes 95.0 -> 86.6 (share above 60: 0.53 -> 0.48) and litter
  94.2 -> 62.7; wear unchanged. Previews: R004 colour 4.3 % of pixels change, R112 colour 8.0 %. Files under
  `renders/dev/light/pass34/mask/`. No bake was run.
- Stale haze in `assets/light/shop_se.lightmap.json`: dropped. Nothing read it; finalize now removes the field
  (full and partial), `LightmapMeta.haze` is gone, the runtime keeps reading the haze from
  `world/lighting/shop_se.json`. Dropping rather than copying means the bake record cannot go stale again.

Joint re-bake commands (after the environment pass's UV2 merge, from the repo root, one Cycles bake at a time):

    sh world/blender/bake_all.sh          # expand_instances, gen_textures, every part (floor rewrites
                                          # assets/light/shop_se.floor_mask.webp with the fixed filter),
                                          # then light_finalize.py (no haze field written)
    sh world/blender/bake_johnr.sh        # John R, as the environment pass specifies

If the mask alone were wanted before the re-bake: `blender -b --factory-startup -P world/blender/light_pass.py
-- --mask-only` (the floor lightmap would then be baked with the old mask's albedo; not recommended).

## 6. GPU cost

The runtime files changed in this pass (`world/src/lit/lit.ts`, `world/src/lighting/lightmap.ts`) emit
byte-identical JavaScript to main (esbuild of both versions compared): type-only edits. Shader programs and
texture-sample counts are therefore unchanged on every tier. Measured on this branch (high tier, `fetch2.ts`,
first view at W04 and after play through R004, R111, W02): fragment 82 programs, 2404 textureSample calls,
37 textureLoad, at most 43 samples in one program; vertex 39 programs, 264 samples, 760 loads, at most 12. The
"before" figures are the same build output (no second run was made; the identity is by the byte comparison).

## 7. Renders

- `renders/dev/light/pass34/pairs/`: the eight scored plates (R001, R002, R003, R004, R108, R110, R111, R112) and
  W02 in photo mode from this branch, with their lighting sidecars. No runtime change was made, and the emitted
  runtime JavaScript is identical to main, so before = after; one image per view, named `_before_equals_after`.
- `renders/dev/light/pass34/pathtrace/<view>_pathtrace_vs_runtime_print.png`: the path trace (left, lightly
  blurred against its noise) and the bare runtime (right) through the same offline chain, R001, R004, R111, W02.
- `renders/dev/light/pass34/mask/`: floor mask window (shipped | fixed) and baked previews before / after.

## 8. Not finished / not determined

- The offline chain does not reproduce the runtime's daylight meter for R001 (factor 1.54, section 3).
- The path trace is 128 samples, undenoised: band means over 2,800-35,000 pixels are stable, single pixels are not;
  the Position pass is empty for about 40 % of pixels (volume scatter on the first sample), so masks are a random
  subset.
- Runtime shirt albedo inferred, not measured (section 3).
- Whether the near-floor lightmap excess is a texel fault or a bake-scene difference.
