# Light pass 41: the pale near man at R111/R112 (flash), reflection occlusion of the floor under the line

Branch `light-pass41` from main 4c1fe9a0. The reference is a Cycles path trace (PT) of our own scene (D165) with the
corrected haze (Volume Absorption colour black, D188): R111 and R112 at 256 spp with the camera-only proxy capsule
(albedo 0.5) at `bg.man.north_piston_bench.01` (X 564.058, Y 142.5 ft; `build/p41/pt_man`), R001, R003, R004, W02 and
W07 at 128 spp (`build/p41/pt_fix`), all 640 px, `P36_NOFLOW=1`. Runtime captures by `rt37.ts` (bare scene, colour mode,
held exposure, inverted through the colour curve), bands by `cmp37.py` (pass 37, unchanged). Main reproduces pass 40's
bands against the corrected PT to ±0.02 (R001 1.24 / 1.10 / 0.97, W02 0.90 / 0.97 / 1.00). Scripts:
`renders/dev/light/pass41/scripts/` (pass 40's set, paths moved, plus `man41.py`, `occeval41.py`, `flratio41.py`,
`rhochk41.py`, `rtfull.sh`, `pairs41.py`; `rt37.ts` takes `RT_URLX` extra URL parameters and `--no-pick`). No atlas
was re-baked; no glb changed; check:photo references unchanged.

## Summary

| task | finding | change | before -> after (day RT/PT) |
|---|---|---|---|
| 1 pale near man R111/R112 | The flash model does not over-expose him against the PT. The flash on him is inverse square from the same lamp at the same intensity as the PT; the PT capsule's flash is the analytic point source to 0.1 %. The exposure is exactly the dose rule's, from the same flashSubjectE as the PT. His shirt lands 0.3-0.5 log (p50) past the end of the negative's straight line because the rule doses for the subject point 4.4 / 6.1 m from the lamp and he is 1.9 / 2.0 m from it (x 5-9 the irradiance). The flattening is the negative's shoulder (width 0.2 log, no source), not the paper curve. | **none** (no fix, numbers in section 1) | - |
| 2 near floor under the line | Inside the floor-line rect the pass-22 specular occlusion is about 1 under the line (its denominator blends in the line grid, baked with the line); the floor table works at 20 ft. Of four candidate occlusion terms from data the floor material already fetches, the floor-line atlas's baked AO (Lagarde's specular occlusion from AO, which equals ao at the floor's roughness) is the one that moves the near bands towards the PT without darkening open floor | `lit.ts`: floor fragments in the rect scale their whole probe reflection by mix(1, floorLine.ao, w). No fetch, no varying, no vertex work | near floor R001 **1.24 -> 1.06**, R112 1.28 -> 1.13, R003 1.30 -> 1.27, W07 1.12 -> 1.10, R004 1.04 -> 0.99; R111 0.95 -> 0.89, W02 0.90 -> 0.87 (their open floor reads low for another reason, section 2.4) |
| 3 W02 panes, haze phase, haze sources east and Craneway No. 2 | not attempted | - | - |

## 1. The pale near man at R111 and R112 (`man41.py`, `build/p41/man41.json`)

Captures of main: the normal crowd (`rt_main`) and `?crowddiag=white` (`rt_main_white`: the men lit with albedo 1, so
(men_f1 - men_f0) / FS on him is the flash E/pi directly). His pixels: where the white-man frame differs from the
bare frame in the left third, lower half; the shirt is the brighter half of them by albedo (R111 70,141 px, R112
49,671 px of 1280 px wide frames). The plate values are from the main plates (`build/p41/plates_main2`, photo1914, t
1800, high).

### 1.1 Flash falloff with distance

| quantity (E/pi, orthochromatic) | R111 | R112 |
|---|---|---|
| lamp to man (PT, capsule front) | 2.03 m | 1.87 m |
| lamp intensity runtime / PT (power / 4 pi) | 3.1318 / 3.1321 | 1.5348 / 1.5346 |
| runtime flash on his shirt p10 / p50 / p90 | 0.079 / 0.171 / 0.236 | 0.026 / 0.091 / 0.138 |
| analytic I / (pi d^2), surface facing the lamp, at 1.0 / 1.25 / 1.5 m | 0.195 / 0.224 / 0.254 | 0.105 / 0.122 / 0.141 |
| PT capsule flash p10 / p50 / p90 | 0.017 / 0.099 / 0.146 | 0.039 / 0.091 / 0.124 |
| PT capsule over analytic I cos / (pi d^2) at its own pixels | 0.999 | 1.001 |

The runtime's flash on him never exceeds a surface facing the lamp at his distance (p90 0.236 against 0.254 at 1.5 m;
0.138 against 0.141). The runtime flash is three.js decay-2 (inverse square, no cutoff) from the lamp position of
`flash_lamp.json`, which the PT reads too (D178). The PT's flash equals the analytic point source on the capsule,
so the old shortfall (pass 35a/35b) is gone. The capsule's median is lower than the man's because its flanks face the
lamp more obliquely (pass 35a: factor about 1.2). There is no over-exposure from the light model.

### 1.2 Flash share in the exposure key

| | R111 | R112 |
|---|---|---|
| exposure used by the plate (sidecar) | 67.821 | 70.643 |
| dose rule thr x 10^subjectWhite_x x pi / flashE | 67.821 | 70.643 |
| flashE runtime = PT flashSubjectE | 0.08338 | 0.08005 |
| lamp to the subject point (from I / flashE) | 6.13 m | 4.38 m |
| daylight on him / flash on him (E/pi) | 0.0013 / 0.171 (0.8 %) | 0.0012 / 0.091 (1.3 %) |

The key ignores daylight at the subject. The PT puts the daylight on a vertical surface at about 0.0027 E/pi (capsule,
R111), against 0.0265 of flash at the subject point, so a key that counted it would expose about 0.04 log less. That
is a tenth of his excess (below) and not the cause.

### 1.3 Where the shirt lands, and the print curve

x = log10(exposed value / threshold), the negative's straight line ending at x = 2.0 (1 : 100), where the dose rule
puts a white surface at the subject point (`subjectWhite_x` 2.0):

| | R111 | R112 |
|---|---|---|
| shirt x p10 / p50 / p90 | 2.18 / 2.53 / 2.68 | 1.78 / 2.30 / 2.47 |
| shirt density p10 / p50 / p90 (D(L) = 1.489) | 1.546 / 1.589 / 1.595 | 1.377 / 1.568 / 1.585 |
| print fit dHi / Lp (frame) | 1.752 / 1.751 | 1.752 / 1.751 |
| shirt printed mean, sd (halftone page, paper white 0.501) | 0.471, 0.053 | 0.449, 0.089 |
| frame p99 printed | 0.486 | 0.484 |
| shirt pixels at paper white (>= 0.495) | 0 % | 0 % |

Why he is there: albedo about 0.53, cos about 0.76, and (6.13 / 2.03)^2 = 9.1 times the subject's irradiance at R111
(5.5 at R112): +0.53 log (R111). He is not at paper white, but within 0.03 of it: the paper prints him in its toe
(t about 0.09 of the scale). The compressor is the negative: at x 0.5 past the straight line the shoulder's local
slope is 0.053 (gamma 0.8 on the line), so 0.5 log of shirt exposure spans 0.05 density, and his folds (±0.04 log of
albedo) span 0.002-0.005 density. The paper's slope there (dDp/dD about 0.29) would show 0.05 of negative density;
the shoulder has already removed it.

Sensitivity of the shirt's density spread (p10 to p90, R111) to the shoulder width (no source, estimate range 0.1 to
0.3): 0.012 / 0.048 / 0.080. The straight-line ratio (sourced range 1 : 25 to 1 : 256) does not move him, because the
rule ties the subject's white to the end of the line whatever its length.

**Ruling: no fix.** The flash falloff, the key and the print chain behave as specified and as the PT does; the PT
lights the capsule so that a surface of the shirt's albedo (0.53) there lands at x 2.30 (p50) to 2.47 (p90) under the same exposure (R111), also past the line.
The pale, flat back is the consequence of two documented choices that the PT cannot judge:
1. The dose rule's subject (`perCamera.subject_m`, "the man nearest the lens axis", 5.88 m at R111, 4.13 m at R112)
   while a man stands at 1.75 m (1.55 m). Whom a period operator dosed for is a sourcing question.
2. The negative's shoulder (`negative.shoulderWidth_log` 0.2, "NO SOURCE"). Period H and D curves of ordinary and
   orthochromatic plates (Hurter and Driffield; Sheppard and Mees, S337) would say how gradual the over-exposure region
   is. That is a historian's question; I changed nothing (D082: no value is moved to make him print like the plate).

## 2. Near-floor reflection occlusion under the line

### 2.1 Diagnosis (`ybin39.py`, `flratio41.py`)

Runtime probe specular over PT glossy, near band by plan Y (main): R001 Y 150-152.5 **2.21** (open floor Y 145-150
1.03), R111 Y 140-145 **1.95** (open Y 120-140 0.77), R112 Y 140-145 **1.73**, W02 Y 150-152.5 **1.32**. The strips are
the floor under the line's troughs, slides and benches. Pass 39 found why the pass-22 ratio (bake L / probe irradiance)
does not reduce them: inside the floor-line rect its denominator blends in the line grid, which is baked with the line
and as dark as the floor there, so the ratio is about 1.

The two atlases agree away from the line (floor-line bake / floor bake, Y 165-175 ft: median 0.98-0.99 in both states),
so either can be read against the other.

### 2.2 Candidates (all from data the floor fragment already has; `occeval41.py`, offline on main's captures)

Day RT/PT, near band, with the floor's probe specular scaled by f inside the rect:

| f | R001 | W02 | R003 | R004 | R111 | R112 | W07 | mean abs dev |
|---|---|---|---|---|---|---|---|---|
| none (main) | 1.24 | 0.90 | 1.30 | 1.04 | 0.95 | 1.28 | 1.12 | 0.161 |
| rho = floor-line L / floor L | 0.62 | 0.75 | 1.06 | 0.94 | 0.63 | 0.72 | 0.97 | 0.204 |
| rho over its own 2 ft box mean | 1.10 | 0.87 | 1.28 | 1.03 | 0.90 | 1.18 | 1.10 | 0.131 |
| floor-line AO (Lagarde, = ao) | 1.06 | 0.87 | 1.27 | 0.99 | 0.89 | 1.13 | 1.10 | 0.116 |
| GTSO cone (Jimenez 2016), AO as the visibility cone | 0.62 | 0.69 | 1.05 | 0.87 | 0.73 | 0.87 | 0.98 | 0.20 |

rho (the irradiance ratio) was built and captured first (`build/p41/dist_b1`): R001 near 0.78, R111 0.65, W02 0.78.
It darkens open floor beside the line too (R001 Y 145-150 1.03 -> 0.71): the line takes cosine-weighted light from
the side, which a grazing reflection does not see. The same holds for the pass-39 variant a. AO at 0.6 m registers
only what is close, i.e. over the texel, and leaves open floor at 1 (AO 1.00 on every Y bin outside the line). The
GTSO cone reading of a short-range AO over-occludes everywhere. The 2 ft high-pass of rho is close but needs two more
fetches. The AO form is chosen: published, no free constant, no fetch.

### 2.3 Change (`world/src/lit/lit.ts`)

- The floor material passes the floor-line term's AO (`fl.ao`, alpha of the texel it already samples) and weight
  (`fl.w x onFloor`) to the probe light node in `hpSpecOcc.line`.
- `ProbeGridLightNode`: after the floor table's correction, `spec *= mix(1, ao, w)`. Lagarde and de Rousiers 2014
  `computeSpecOcclusion` reduces to ao within 1.2 % at the floor's GGX alpha (>= 0.30: roughness 0.55-0.85), so ao is
  used. It scales the whole probe-scale reflection (SH specular and the table) and is 1 outside the rect, on shell
  faces and before the floor-line atlas is bound.
- Diagnosis only: `World.diag({ lineOcc })` weights it under `?floorterms=1` (`uDiagLineOcc`).
- No new value; `docs/sources.md` "Floor reflection occlusion under the line".

**Cost.** Per floor fragment: one mix and one multiply (two ALU ops), on a value already in a register. No texture
fetch, no binding, no varying, no vertex-stage work, no new branch. Other materials: none (the node is emitted only
when `hpSpecOcc.line` exists, i.e. the shop floor material). Per vertex: none. I did not run D171.

### 2.4 Bands against the corrected PT (day RT/PT; near | mid | far floor | far wall | ceiling)

| view | main 4c1fe9a0 | light-pass41 |
|---|---|---|
| R001 | 1.24 / 1.10 / 0.97 / 1.07 / 1.10 | **1.06** / 1.06 / 0.95 / 1.07 / 1.10 |
| R003 | 1.30 / 1.23 / 0.86 / 0.92 / 1.04 | 1.27 / 1.19 / 0.86 / 0.92 / 1.04 |
| R004 | 1.04 / 1.05 / 0.92 / 1.02 / 1.11 | 0.99 / 1.03 / 0.91 / 1.02 / 1.11 |
| R111 | 0.95 / 0.87 / 0.97 / 1.09 / 1.10 | 0.89 / 0.86 / 0.96 / 1.09 / 1.10 |
| R111 flash | 0.94 / 0.93 / 0.70 / 1.27 / 2.10 | 0.94 / 0.93 / 0.69 / 1.27 / 2.10 |
| R112 | 1.28 / 0.94 / 1.01 / 1.09 / 1.23 | 1.13 / 0.92 / 1.01 / 1.09 / 1.23 |
| W02 | 0.90 / 0.97 / 1.00 / 1.10 / 1.19 | 0.87 / 0.94 / 0.98 / 1.10 / 1.19 |
| W07 | 1.12 / 1.07 / 0.83 / 1.05 / 1.18 | 1.10 / 1.06 / 0.83 / 1.05 / 1.18 |

(R004 far wall reads 1.02 on main here, pass 39's west regions included; the PT is the corrected one.)

Probe specular over PT glossy by plan Y, near band, main -> branch:

| view | under the line | open floor |
|---|---|---|
| R001 | Y 150-152.5 2.21 -> 1.54; 152.5-155 1.41 -> 1.20 | Y 145-150 1.03 -> 0.92 |
| R111 | Y 140-145 1.95 -> 1.39 | Y 120-140 0.77 -> 0.77 |
| R112 | Y 140-145 1.73 -> 1.27 | Y 120-140 1.06 -> 1.05 |
| W02 | Y 150-152.5 1.32 -> 1.02 | Y 155-160 0.63-0.70, unchanged |

Every under-line strip moves towards 1, none past it. R111 and W02's near bands move away (0.95 -> 0.89, 0.90 -> 0.87)
because their open floor already reads low (R111 Y 120-140 0.77, W02 Y 155-160 0.63-0.70) and the over-bright strip
had been lifting the band mean. That open-floor deficit predates this pass and is not touched by it. R003's near and
mid floor stay high (spec / glossy 1.60): its reflection looks into line B's sides, a lateral occlusion that a
short-range AO does not hold (rho did: 1.06), and its near diffuse is 1.11. R001's remaining 1.06 is mostly diffuse
(near diffuse RT/PT 1.34, unchanged). The flash band is unchanged by construction (the flash is a direct light).

### 2.5 Plates and pairs (`pairs41.py`)

Eight plates, photo1914, t 1800, high, main 4c1fe9a0 and the branch (`build/p41/plates_main2`, `plates_b3`).
Pairs main | branch as JPG, 1600 px wide: `renders/dev/light/pass41/pairs/<view>_pair.jpg`; crop around the largest
change (main | branch | |diff| x 8, full resolution): `<view>_crop_main_branch_diffx8.jpg`; colour-mode crops of the
lower half of the bare captures (main | branch): `<view>_colour_bare_lowerhalf_main_branch.jpg` (R001, R003, R111,
R112, W02, W07).

| plate | pixels changed > 0.02 | mean abs diff (of 255) | max |
|---|---|---|---|
| R001 | 7.63 % | 1.43 | 85 |
| R002 | 0.17 % | 0.15 | 12 |
| R003 | 0.00 % | 0.11 | 4 |
| R004 | 0.65 % | 0.62 | 14 |
| R108 | 0.32 % | 0.16 | 12 |
| R110 | 0.26 % | 0.06 | 15 |
| R111 | 0.04 % | 0.06 | 12 |
| R112 | 0.04 % | 0.05 | 8 |

R001: the floor beside and under the trough row is darker; the difference follows the troughs' AO footprint, soft,
no edge or seam at the rect boundary (the floor-line weight already fades over 2 ft). R004: the floor round the machine
bases darkens a little, and the frame prints 0.4 grey brighter (the daylight exposure keys on the frame's shadow
percentile). The flash plates hardly change (their near floor is flash-lit). No new artefact in the crops I opened (R001,
R004, R108, W02 colour).

## 3. Not attempted

W02 pane cluster (581, 102, 16) at 4.07; haze phase dependence inside the grid; haze sources east of the grid and in
Craneway No. 2. No time left after the two measurements; the machine ran at load 12-60 with other agents' bakes.

## Checks (branch head)

- `npm run typecheck` exit 0; `npm test` 101 files, 1074 passed, 6 skipped.
- `npm run tour:hash` 5e1760b2...7e04 (unchanged).
- `npm run score -- --skip-ui`: leakage 0 hits, 2 allowlisted.
- `npm run check:ui` 13/13, console errors 0, page errors 0; 10 of 3,959 frames over 100 ms incl. loads (another agent's
  Cycles bake was running).
- `npm run check:photo`: curve 20/20; fixed points FAIL only on the known stale R108 reference (camera hash
  40aaf32bd656 against 18e2228df035). The other points are ok: R001 floor_near 0.963, floor_line 1.014, whitewash
  1.022, floor_far 1.017; R003 0.982 / 1.018 / 1.019; R004 1.009 / 1.006 / 1.000. (check:photo compares the runtime
  in its baked-preview configuration with the Blender preview, which has no probe specular, so it does not see this
  change.)
- D171 not run (the lead runs it).

## Open

1. Near man: the dose rule's subject choice and the negative's shoulder shape are the levers; both need sources, not
   light. For the historian: period H and D curves of the over-exposure region; whom an operator dosed for in a group
   with a man at 1.5-2 m.
2. R111 and W02 open near floor reads 0.77 and 0.63-0.70 of the PT glossy (outside the line): not diagnosed.
3. R003's floor under lateral occlusion by line B (spec / glossy 1.60); a directional term would need data at the
   floor-line resolution (rho's 2 ft high-pass came closest of the cheap forms but costs two fetches).
4. R001's near diffuse 1.34 of the PT.
5. Task 3 items, as listed.

## 4. Follow-up after D192: the negative's shoulder from sources; the subject label

Main b53a5e40 merged (historian note `docs/research/flash_exposure_practice.md`, S365-S371; the `docs/sources.md`
conflict was two appended sections, both kept). Main's runtime files are identical to 4c1fe9a0, so the main plates
above stand for b53a5e40.

- `photo1914.params.json` `negative.shoulderWidth_log` 0.2 -> **0.25**, range 0.15-0.35, source S365 (H and D 1890,
  Exp. 21-22) and S334 (Davis and Walters 1922, Tables 2-3) as fitted in the note's section 2.3, confidence low-medium;
  the "NO SOURCE" label is gone. The note's form flag (F3: the period curve keeps about 0.3 of gamma 0.4-0.7 log past
  the line end, which a softplus cannot) is recorded in the reason, not acted on.
- `world/test/lighting.test.ts`: the "shoulder flat at 1 log past the end" assertion held only for w 0.2; it now
  tests flatness five widths past each end (slope < 0.01 gamma), which holds for any width.
- `shop_se.json` `flash.perCamera.*.subject_src`: re-worded to "the principal object on the lens axis (the working
  row the plate shows)"; the values are unchanged.

Plates, main | branch (both changes, light pass 41 head): `renders/dev/light/pass41/pairs_shoulder/` (pairs, crops,
`pairs.json`, `highlights.json`). The shoulder alone (branch before against after it) moves no pixel by more than 3
of 255 (mean 0.2-1.1).

| plate | printed p99 main -> branch | top 1 % of main, mean change (of 255) |
|---|---|---|
| R001 | 0.796 -> 0.799 | +0.09 |
| R002 | 0.391 -> 0.392 | +0.38 |
| R003 | 0.448 -> 0.448 | -0.12 |
| R004 | 0.429 -> 0.431 | +0.03 |
| R108 | 0.476 -> 0.480 | +0.80 |
| R110 | 0.444 -> 0.444 | -0.05 |
| R111 | 0.476 -> 0.480 | +0.79 |
| R112 | 0.473 -> 0.476 | +0.54 |

Near man (shirt pixels as section 1): R111 printed mean 0.471 -> 0.473, sd 0.053 -> 0.053; density p10-p90 spread
0.049 -> 0.065; R112 mean 0.449 -> 0.451, sd 0.090 -> 0.089, spread 0.208 -> 0.219. He stays flat and near paper
white: at 0.25 the shoulder's slope 0.5 log past the line end is 0.12 of gamma (was 0.05), still far from what the
fold detail would need. The lever left is the shoulder's form (flag F3), not its width.

Checks after the follow-up: typecheck 0; `npm test` 101 files, 1074 passed, 6 skipped; tour hash 5e1760b2...7e04;
`score --skip-ui` check 7 100, leakage 0 hits, 2 allowlisted; check:ui 13/13, 0 console errors, 2 of 3,381 frames
over 100 ms incl. loads; check:photo curve 20/20, 37 fixed points ok, only the stale R108 reference fails.
