# Light pass 22: colour exposure keyed on incident light; floor reflection occluded by the bake

Branch `light-pass22`, from `main` 7cefd4f; `main` (d218858) merged before the final checks.
Two commits as ruled:
- fc6e6ae: exposure only.
- 0907138: specular occlusion and floor roughness.

No lightmap rebake. Round 1 needed no Cycles run (section 5); round 2 (section 7, the lead's items 1
to 4 after the ruling "not merged") ran one Blender baked preview for R001, R003, R004. No frame timings
(brief). Scratch scripts are in `build/pass22/` (git-ignored): `meter.ts`, `capture.ts`, `diff.ts`,
`plates.ts`, `pairs.ts`, `floorterms.ts` (pass 21's harness), and the logs.

## 1. Item 1: the exposure rule

### 1.1 Rule

The colour view no longer keys on the median of what the camera sees in the near field. It keys
on the light, as a photographer with an actinometer metered an interior.

S336 Watkins, *Photography: its principles and applications*, 8th ed. 1919, pp.45-46 (hist_r14
E7): the actinometer is exposed with the camera, held where the lighting is "a fair average",
neither in the deepest shadow nor at the window, facing the source.

- **Meter reading M**:
  - Taken at the camera position, every frame, on the CPU, from the coarse probe grid
    (`assets/light/shop_se.probes.json`, trilinear, clamped: `lighting/probes.ts
    sampleAmbientCube`). No readback, no GPU work.
  - "Facing the source" = the brightest of the six faces of the ambient cube there (an
    ambient-cube irradiance is maximal on an axis). M is that face's E/pi as Rec. 709 luminance.
  - Code: `lit.ts Lighting.meterAt`.
  - At every tour stop and matched camera the brightest face is +x (plant east, towards the
    glazing band the key light also comes from).
- **ASSUMPTION of this pass: the visitor's position is a fair average.**
  - Watkins chose the place to hold the meter; the viewer cannot, so the meter is read wherever
    the visitor stands.
  - In a dark corner this lifts the exposure (corner view: M 0.0036, exposure 277), as an eye
    adapts; a photographer would have metered elsewhere.
- **Exposure = keyValue / (referenceReflectance x M)**, with keyValue = referenceReflectance.
  - The reference card shows at its own reflectance, so exposure = 1 / M.
  - A white card at the meter, facing the source, maps to scene-linear 1, which the colour map
    prints at display white (1.25 / (1 + 1/4) = 1).
  - Every other surface shows at its reflectance times the light it receives, relative to the
    metered light.
  - The card's number therefore does not change the image; it states what the meter is
    calibrated in.
  - `world/test/photo1914.test.ts` pins keyValue = referenceReflectance and exposure = 1 / M.
- **Outside the shop**:
  - The probe grid covers the south-east shop only (X 493-713 ft, Y 40-560 ft, up to 15 ft).
  - Beyond the plan box, or above the shop's ridge (`plant.json` 20 ft), the meter blends to the
    open overcast sky facing up: E/pi = Lz (r + (1 - r) 2/3) x sky colour luminance.
  - The blend runs over one probe step (20 ft) outside the box and over 4 ft above the ridge.
  - Without it, a fly-over above the roof would keep an interior exposure and blow out.
- **Adaptation**:
  - The applied exposure eases in the log domain with tau 0.6 s, the value the old key used,
    unchanged. No range limit.
  - The coarse grid is the same in both states, so the state switch cannot move the exposure.
  - M is a continuous function of position (trilinear), so walking gives no steps.
  - Not measured live in a browser walk. This is reasoning from the code path only.
- **Photo mode**: its own chain (shadow rule or flash dose) is untouched. The readback still runs
  as before and still reports the near-field median, for diagnosis only.
- **Blender mirror**: `light_pass.py display_color(lin, cid)` reads the same meter at the camera
  file's position (numpy, same grid and blend). It was not run in this pass (section 5).

### 1.2 Parameters

| Parameter | Value | Where | Source / estimate |
|---|---|---|---|
| Rule: incident meter facing the source, at the visitor | - | `photo1914.params.json` colourPreview | S336 Watkins 1919 pp.45-46 (hist_r14 E7); the visitor's position as "a fair average" is my assumption |
| referenceReflectance | 0.18 | same | estimate (mid-grey card convention); cross-check S329 Bell 1912 p.49 "plain deal, dirty" 0.20 |
| keyValue | 0.18 (= referenceReflectance, a rule) | same | the card shows at its own reflectance; old 0.06 near-field key moved to `withdrawn.colourNearFieldKey` |
| adaptation timeConstant_s | 0.6 | same | estimate, viewer engineering (unchanged value) |
| incidentMeter outsideBlend_ft, aboveRidgeBlend_ft | 20, 4 | `world/lighting/shop_se.json` | estimate: one probe step; about a roof's depth |

The blend widths are in `shop_se.json` and not in the photo params. The photo-params test forbids
any params number appearing as a literal in `photo1914.ts`, and 20 and 4 do occur there.

### 1.3 Photo mode unchanged after the exposure commit

1914 mode at the eight photo cameras, frozen QA render, 1600 px. `main` 7cefd4f against fc6e6ae:

| Camera | Max level difference | Mean | Pixels changed | Exposure |
|---|---|---|---|---|
| R001 | 1 | 0.0000 | 0.001 % | 414.548 = 414.548 |
| R002 | 1 | 0.0000 | 0.000 % | identical |
| R003 | 0 | 0.0000 | 0.000 % | identical |
| R004 | 0 | 0.0000 | 0.000 % | identical |
| R108 | 1 | 0.0000 | 0.000 % | identical |
| R110 | 1 | 0.0000 | 0.000 % | identical |
| R111 | 1 | 0.0000 | 0.001 % | identical |
| R112 | 1 | 0.0000 | 0.000 % | identical |

The photo exposures agree to every printed digit. The isolated one-level differences are a few
pixels in a 1600-px frame. They were not traced; GPU or render run-to-run noise is the likely
cause, but no repeat of one build was captured to show it.

### 1.4 Colour exposure, before and after

Exposure x scene-linear, frozen render:

| View | Before (near-field median) | After (incident) | M |
|---|---|---|---|
| W01 (A) | 45.0 | 96.3 | 0.0104 |
| W03 (A) | 88.5 | 80.4 | 0.0124 |
| W09 (B), brightest tour stop by M | 63.4 | 75.3 | 0.0133 |
| W06 (B), darkest tour stop by M | 91.0 | 115.7 | 0.0086 |
| R001 (A) | 116.6 | 96.1 | 0.0104 |
| R108 (A) | 60.5 | 96.1 | 0.0104 |
| Dark corner (B), plant (700, 456, 5.2) towards (650, 440, 3) | 116.6 | 277.0 | 0.0036 |
| Under the glazing (B), (560, 190, 5.2) towards (600, 196, 17) | 62.9 | 89.6 | 0.0112 |

The darkest and brightest stops were chosen by the meter at the ten waypoints
(`build/pass22/meter.ts`), not by the displayed image.

The meter runs only 0.0086 to 0.0133 over the ten tour stops, so the exposure varies far less
from view to view than before (45 to 117). The image now changes when the light changes, not
when the framing does.

## 2. Item 2: specular occlusion and floor roughness

### 2.1 Occlusion

In `ProbeGridLightNode`, for lightmapped materials (floor, shell, env instances):

> spec x mix(1, clamp(lum(L) / lum(P), 0, 1), on)

- L: the decoded lightmap value, E/pi (floor: the floor map x line AO; the shell atlas on the
  shell's other faces).
- `on`: the atlas-arrived uniform.
- P: the probe irradiance along the normal, the material's own fallback `probeCube`, which it
  evaluates anyway.

**Fetches.** Counted on the compiled WGSL: `textureSample*` and `textureLoad` calls in every
fragment program after loading W01 (`__hpDiagRenderer._pipelines.programs.fragment`, 101
programs).
- Before and after: identical lists (the floor shell programs 41 to 45, the instance programs 32
  and 33, the largest 50).
- Two earlier versions added 6 sample calls in 22 programs, and were not kept:
  - Taking a fresh `cubeAlong` of the coarse faces along the geometric normal emitted the face
    samples again. `select` compiles to if/else with the sample inside each branch, so 3 of them
    would execute per fragment.
  - Reusing `bakedIrradiance` gave the same 6-call increase on the first try. Whether its probe
    fallback was also re-emitted was not separated, because the fresh `cubeAlong` was changed in
    the same rebuild.
- Only arithmetic is added: two dot products, a divide, a clamp and a mix per lightmapped
  fragment.

### 2.2 Roughness of the oiled and worn floor

`library.json grimeModel.floorMask`:
- oilRoughness -0.12 → 0.
- wearRoughness -0.2 → 0.
- Both are estimates, low confidence, with the reasoning in `roughness_why`.

Neither patch is smoother than the dry board. The slot's roughness of 0.5 to 0.8 is already a
broad, weak lobe.

Assumptions:
- The floor is swept, not mopped.
- Machine oil soaks into the grain and binds dust and swarf into a dull paste. It is weakly
  glossy only where a fresh film stands wet, at drips, which are not modelled as a state.
- Boots carry grit, chips and sand along the aisle, which scuffs the boards rather than
  burnishing them.

No source measures the gloss of oiled or worn softwood; none was found in `docs/sources.md`.
`light_pass.py` reads the same keys, so the Blender full path trace follows the next time it runs.

### 2.3 Item 3: other lightmapped surfaces

The occlusion is the same code path for every lightmapped material, so it applies to the shell's
walls and roof and to the env instances as well. Before/after views at the same exposure
(commit 1 against commit 2, mean |difference|):

| View | Mean | Pixels changed | Mean luma |
|---|---|---|---|
| W01 | 3.58 | 38 % | 88.8 → 85.1 |
| W03 | 1.75 | 48 % | 66.9 → 65.1 |
| W06 | 5.04 | 55 % | 86.1 → 81.5 |
| W09 | 2.86 | 37 % | 83.3 → 80.4 |
| R001 | 1.41 | 18 % | 72.2 → 70.7 |
| R108 | 2.25 | 26 % | 123.4 → 121.1 |
| Corner | 6.10 | 71 % | 113.1 → 107.2 |
| Glazing | 1.41 | 17 % | 145.3 → 143.9 |

This table mixes the floor roughness change with the occlusion. Roof and wall pixels did change
in the glazing view (17 % of pixels), but I did not separate the two causes per surface.

## 3. Floor terms after

Pass 21's harness (`build/pass22/floorterms.ts`, the same boxes; R001 again without a visible floor
point). Each term is a fraction of the displayed linear value, with the exposure fixed at the
view's own value.

| View, point | Haze | Probe specular | Key | Baked diffuse | Spec / diffuse | Albedo | L | Code after | Code pass 21 |
|---|---|---|---|---|---|---|---|---|---|
| W01 band 5 m | 0.03 | 0.47 | 0.25 | 0.26 | 1.81 | 0.027 | 0.0107 | 96 | 74 |
| W01 band 8 m | 0.04 | 0.50 | 0.30 | 0.16 | 3.30 | 0.023 | 0.0084 | 101 | 80 |
| W01 aisle 5 m | 0.01 | 0.35 | 0.34 | 0.30 | 1.18 | 0.064 | 0.0094 | 127 | 102 |
| W01 aisle 10 m | 0.02 | 0.37 | 0.32 | 0.29 | 1.27 | 0.067 | 0.0085 | 125 | 108 |
| W01 floor 9 m south | 0.03 | 0.40 | 0.35 | 0.23 | 1.78 | 0.045 | 0.0085 | 120 | 90 |
| A1 band 4 m | 0.03 | 0.40 | 0.24 | 0.34 | 1.20 | 0.036 | 0.0098 | 92 | 68 |
| A1 aisle 5 m | 0.02 | 0.29 | 0.21 | 0.49 | 0.59 | 0.073 | 0.0099 | 111 | 92 |
| A1 aisle 10 m | 0.03 | 0.30 | 0.26 | 0.41 | 0.74 | 0.070 | 0.0101 | 119 | 97 |
| A1 floor 10 m south | 0.05 | 0.43 | 0.35 | 0.17 | 2.53 | 0.025 | 0.0091 | 106 | 76 |

Lamps were 0 and GTAO -0.002 to -0.005 at every point.

Exposure: W01 96.3 (pass 21: 44.8), A1 94.2 (pass 21: 41.3).

What this shows:
1. **Probe specular is still 29 to 50 % of the floor.** Pass 21 measured 34 to 54 %. The ratio
   to the diffuse fell from 1.1-4.4 to 0.6-3.3.
2. **The occlusion barely acts on open floor.** There the bake and the probe irradiance agree
   (L 0.0084 to 0.0107 against the cube's upward face, about the same), so the ratio is close
   to 1. It acts where the bake is shadowed: under the line, at the troughs, beside machines.
   What remains on open floor is the Fresnel reflection, at a grazing view, of the bright
   east-facing faces of the coarse cube. That is a plausible reflection, not an unoccluded one.
   Whether its size is right would need the path-traced floor at the same points; not done.
3. **The exposure made the floor brighter, not darker, at W01 and A1.**
   - The old key printed these views at about half the incident exposure (the old key is
     arbitrary in the meter's terms: it put the near-field median at 0.06).
   - The new rule prints the floor at 2.5 to 4 times its albedo: 1 x diffuse plus specular plus
     key share, relative to a meter that reads about the same light as the floor gets.
   - In display codes the floor rose by 19 to 30 levels.
   - This does not by itself mean the floor is too light for its reflectance. It means the
     whole view is now exposed for a white card at the meter.

## 4. Plates, compared afterwards (D082: nothing was set from these)

1914 mode, median printed luma, render / plate (plate cropped with `photoCrop`):
- "before" = `main`, "after" = final.
- The exposure commit alone did not change these (section 1.3), so the change is the specular
  and roughness change.

| Camera | Frame | Top | Middle | Bottom | Near field |
|---|---|---|---|---|---|
| R001 | 1.43 → 1.38 | 0.68 → 0.64 | 1.43 → 1.43 | 3.83 → 3.59 | 3.94 → 3.82 |
| R002 | 1.07 → 1.03 | 0.93 → 0.90 | 1.47 → 1.34 | 0.99 → 0.93 | 1.13 → 1.10 |
| R003 | 1.15 → 1.17 | 1.06 → 1.05 | 1.04 → 1.04 | 1.21 → **1.27** | 1.36 → **1.42** |
| R004 | 0.97 → **1.03** | 0.98 → 0.98 | 1.07 → 1.08 | 0.92 → **1.07** | 1.00 → **1.11** |
| R108 | 0.74 → **0.72** | 0.74 → 0.73 | 0.72 → 0.71 | 0.76 → **0.72** | 0.67 → **0.65** |
| R110 | 1.25 → 1.20 | 1.06 → 1.03 | 1.15 → 1.11 | 1.41 → 1.37 | 1.07 → 1.03 |
| R111 | 2.44 → 2.36 | 1.66 → 1.57 | 2.89 → 2.80 | 3.02 → 3.02 | 3.05 → 2.98 |
| R112 | 1.11 → 1.07 | 1.15 → 1.10 | 1.41 → 1.41 | 0.97 → 0.96 | 1.54 → 1.53 |

Bold marks the values that moved away from the plate.
- **Moved towards the plate:** R001 (near floor still 3.8 x the plate), R002, R110, R111, R112.
- **Moved away:**
  - R003 near field 1.36 → 1.42.
  - R004 near field 1.00 → 1.11 and bottom third 0.92 → 1.07. R004's print fit is
    frame-relative: darker highlights on the floor lowered the 99th percentile and the whole
    frame printed lighter.
  - R108 (already too dark) 0.67 → 0.65.

Photo-mode difference from commit 2, per camera (max level, mean |difference|, pixels changed):

| Camera | Max | Mean | Pixels changed |
|---|---|---|---|
| R001 | 71 | 2.11 | 22 % |
| R002 | 28 | 1.10 | 38 % |
| R003 | 19 | 0.64 | 46 % |
| R004 | 71 | 5.32 | 95 % |
| R108 | 24 | 0.81 | 26 % |
| R110 | 27 | 1.28 | 51 % |
| R111 | 27 | 0.64 | 28 % |
| R112 | 30 | 0.56 | 24 % |

Colour mode against the plates' order of tones: at R001 the plate's floor (18 to 26) is darker
than the dark jackets (27 to 30). In the colour view after the pass, the near floor is still
lighter than the dark jackets. Not fixed.

## 5. Checks (final tree, after merging `main`)

Run on the branch after merging `main` d218858 (merge commit 53615d5). Quoted lines:

- `npm run typecheck`: exit 0, no errors.
- `npx vitest run` (run alone, with nothing else loading the machine): `Test Files  71 passed (71)`,
  `Tests  711 passed | 4 skipped (715)`. An earlier run made while browser captures were loading the
  machine had one failure in the timing test `warmDefer.test.ts`. It passed when run alone.
- `npm run check:photo`: `curve PASS (20/20, backend webgpu)`. All 17 colour-mode fixed points at
  R001/R003/R004 are `ok`. Their ratios run from 0.923 (R003 floor_near) to 1.04 (R004 floor_line),
  with tolerance 0.2. The only failure is `FAIL fixed R108 stale reference` (camera file hash
  40aaf32bd656 differs from 18e2228df035), which was already failing before this pass. As the brief
  says, R108 was not re-rendered. Because the fixed points passed, no Cycles preview was needed and
  none was run.
- `npm run tour:hash`: `5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04`, unchanged.
- `npm run check:warm-hidden`: `"pass": true` in every block, `"failingSamples": 0`.
- `npm run score -- --skip-ui --no-write`:
  - Check 1: 82.4, PASS.
  - Check 3: 99.7, PASS.
  - Check 7: 100.0, PASS.
  - Leakage scan: 0 hits, PASS.
  - Checks 4, 5 and 6 were not run: there is no round-12 visual file, and `--skip-ui` skips 5 and 6.
- `npm run check:ui`: `check 5: 13/13 capabilities pass`, `console errors: 0, page errors: 0`.
- GPU cost: the fetch lists of all 101 fragment programs match the pre-pass build exactly. Floor
  fragments have the same number of texture samples before and after; the only additions are
  arithmetic, one dot/div/clamp/mix. No frame-time figures were taken, as the brief asks.

## 6. What did not work, and what now looks wrong

- **The floor does not read less pale in the colour view at most walking views; it reads paler.**
  - The exposure change dominates: W01 45 → 96. Only R001 and W03 got a lower exposure.
  - The occlusion removes specular where the bake is shadowed, not on open floor.
  - The roughness change removed the pale blotches' extra gloss, but the aisle's pale cloud
    pattern is still visible at W01 (now from the dust film and wear lighten, which are
    albedo).
- **Faces and white shirts at R108 are near clipping** in the colour view: exposure 60.5 → 96.1,
  mean luma 104.7 → 121.1, nearest man's face and shirt at the top of the scale. The colour
  view's skin may be too bright now; not measured per pixel.
- **The dark corner** is lifted to 277, the visitor's eye adapting. It now reads as a lit hall
  rather than a dark corner. That is the "fair average" assumption at work: by Watkins's own
  rule the photographer would not meter in the corner.
- **Windows** were blown before and are blown after (the glazing view). Not changed.
- **The remaining floor paleness is the specular term.** At a grazing view it reflects the bright
  east-facing coarse-cube faces, and the occlusion leaves it at 30 to 50 % of the floor. Next
  step, as a proposal only:
  - Compare these floor points against the Blender full path trace at W01 and A1 (a Cycles
    preview).
  - Only then decide whether the probe reflection is too strong (cube faces are irradiance, not
    radiance along the lobe), or whether the floor really is this bright under a white-card
    exposure.

## 7. Round 2: the lead's items 1 to 4

The lead did not merge round 1, but ruled the finding useful: a physically keyed exposure makes the
room brighter, so the old near-field key was hiding a floor that returns too much light. Each item
below starts with a diagnosis; a change was made only where a cause was shown. Commits:
- ed39ea7: the key light adds diffuse only (item 2).
- e4e0dd1: the display curve gains headroom (item 4), with the Blender references re-rendered.

Tools, all in `build/pass22/`:
- `terms2.ts`: per-term split on the GPU. Logs `terms2*.log`, results `terms2*/terms2.json`.
- `specmodel.ts`: the specular model evaluated on the CPU.
- `clip.ts`, `cliplow.mts`: clipping statistics.
- `capture.ts` into `after2/`.

### 7.1 Method (items 1 to 3)

**Points.** Four floor points, each on mat.env.wood_plank:

| Point | Plant ft | Looking from |
|---|---|---|
| W01 band, 5 m | (537, 149.1) | W01 |
| Aisle | (553.6, 146.6) | east |
| R001 floor_far | the fixed point's world position | the R001 camera |
| W06, 5 m ahead | (597.6, 154.43) | W06 |

R001 floor_near and floor_line are hidden by pipes and troughs from these poses, so floor_far was
used.

**Views.** Two poses per point, both with the eye at 5.2 ft on the same azimuth:
- "walk": 5 m back, 72.4° from the normal.
- "d45": 5.2 ft back, 45°.

**Measurement.** Exposure was held at 100. Terms were switched off one by one: haze, key shadow,
the probe specular of lightmapped surfaces, the key, GTAO. Each screenshot was inverted through the
colour map; scene radiance is the 11 × 11 px box mean divided by the exposure.

**Reflectance.** Effective reflectance ρ = π × radiance / E_inc, where E_inc = π × the decoded bake
L at the point (debug output 2). That is the irradiance the floor receives, lamps and bounces
included. The line AO is not in the debug value; albedo × L / F_measured is 1.02 to 1.12.

**Shadow.** The key's shadow could not be split off: the shadow toggle moved nothing at any point,
because the points are on open floor.

### 7.2 Item 1: effective reflectance of the floor, per term

Albedo Y is debug output 7. ρ is listed per term; the total is without haze.

Before (branch head 25375ab, `terms2/`, `terms2_r001/`):

| Point, view | Albedo Y | Baked diffuse | Key, unshadowed | Probe specular | GTAO | Total |
|---|---|---|---|---|---|---|
| W01 walk | 0.027 | 0.0245 | 0.0233 | 0.0431 | −0.0003 | 0.091 |
| W01 45° | 0.029 | 0.0262 | 0.0132 | 0.0235 | 0 | 0.063 |
| Aisle walk | 0.068 | 0.0652 | 0.0356 | 0.0423 | −0.0005 | 0.143 |
| Aisle 45° | 0.071 | 0.0698 | 0.0175 | 0.0233 | 0 | 0.111 |
| R001 floor_far walk | 0.072 | 0.0678 | 0.0355 | 0.0476 | −0.0004 | 0.151 |
| R001 floor_far 45° | 0.064 | 0.0610 | 0.0177 | 0.0270 | 0 | 0.106 |
| W06 walk | 0.062 | 0.0593 | 0.0056 | 0.0373 | −0.0004 | 0.102 |
| W06 45° | 0.064 | 0.0621 | 0.0049 | 0.0225 | 0 | 0.090 |

After ed39ea7 and e4e0dd1 (`terms2_after/`):

| Point, view | Baked diffuse | Key, unshadowed | Probe specular | Total | Specular share |
|---|---|---|---|---|---|
| W01 walk | 0.0244 | −0.0001 | 0.0430 | 0.067 | 64 % |
| W01 45° | 0.0262 | −0.0002 | 0.0235 | 0.050 | 47 % |
| Aisle walk | 0.0652 | −0.0005 | 0.0424 | 0.107 | 40 % |
| Aisle 45° | 0.0698 | −0.0005 | 0.0231 | 0.092 | 25 % |
| R001 floor_far walk | 0.0678 | −0.0003 | 0.0476 | 0.115 | 42 % |
| R001 floor_far 45° | 0.0608 | −0.0003 | 0.0269 | 0.088 | 31 % |
| W06 walk | 0.0594 | 0.0002 | 0.0374 | 0.097 | 39 % |
| W06 45° | 0.0622 | −0.0002 | 0.0227 | 0.085 | 27 % |

**Yardstick.** S329 gives floor reflectances of 0.05 to 0.20, read as an illuminometer reads a
surface, sheen included.
- At 45° the floor is 0.050 to 0.092 after the change, inside the range. The oil-dark band at W01,
  albedo 0.029, sits at its lower edge.
- Before the change it was 0.063 to 0.111, also inside.

**So the floor does not return too much light at 45°.** At the walking angle it returns 0.067 to
0.115. That is more than at 45°: the dielectric's Fresnel rise, see 7.4.

### 7.3 Item 2: the key light

**What it is.** The key is the glazing band seen from the line, 48° up and 6° south of east
(shop_se.json keyLight). Its irradiance is share 0.5 × π × the probe cube towards it. It is half
of the probe light, moved into one direction to give the men, units and line contact shadows. It
is not the sun (sunPatchJudgement: overcast, diffusing glass), not extra sky and not a fill.

**Diffuse: not double counted.** The key's unshadowed irradiance is subtracted from the bake on
lightmapped surfaces and from the probe irradiance elsewhere (BakedMaterial.setupLightMap,
keyTerm). Measured at the floor points:
- The key's unshadowed floor irradiance is 0.34 to 0.45 × the bake's, so the max(…, 0) clamp never
  acts.
- After the change, bake with key minus bake without key is −0.0005 to +0.0002 in ρ: zero within
  the measurement.
- Diffuse is therefore bake only = bake − key + key.

**Specular: double counted, the cause found.** The probe specular (ProbeGridLightNode) evaluates
the whole cube along the reflection on every material, the key's share included. Three's
PhysicalLightingModel.direct then added a GGX lobe of the key on top of that.
- Before the change, the key's unshadowed net term was entirely this lobe: ρ 0.005 (W06, looking
  away from the glazing) to 0.036 (aisle, looking towards it).
- At W01 the lobe was as large as the floor's whole baked diffuse (0.0233 against 0.0245).
- It also lit men and machines twice in their specular.

**Fix, at the cause (ed39ea7).** lit.ts `DiffuseKeyLight` / `DiffuseKeyLightNode`: the key's direct
specular is written to a variable that is never added. Its diffuse and its shadow are unchanged.
- Arithmetic only: no new fetch and no new pass.
- The 76 fragment programs compiled at W01 have the same texture-sample counts per program as
  `main`.
- The fixed points against the Blender reference all pass (7.6). The Blender preview is
  albedo × lightmap, with no key.

### 7.4 Item 3: the specular model on rough surfaces

**Not a fault in the evaluation.** The probe specular goes through three's split-sum:

    indirectSpecular = radiance × (F0 × DFG.x + F90 × DFG.y)

- DFG is three's 16 × 16 LUT, indexed by roughness and N·V. It carries the roughness-dependent
  scale and bias; Fresnel is not applied at full strength.
- The radiance is the coarse cube along mix(R, N, r²), close to Frostbite's dominant direction.
  At r 0.65, Frostbite's lerp towards R is 0.69; this code's is 0.58.

`specmodel.ts` re-evaluates that model on the CPU from the probes, the LUT and the measured bake.
It reproduces the measured probe specular when the roughness is about 0.8:

| Point, view | Measured | r 0.5 | r 0.65 | r 0.8 |
|---|---|---|---|---|
| W01 walk | 0.0430 | 0.091 | 0.061 | 0.043 |
| W01 45° | 0.0235 | 0.038 | 0.031 | 0.024 |
| Aisle 45° | 0.0231 | 0.047 | 0.039 | 0.030 |
| W06 walk | 0.0374 | 0.033 | 0.036 | 0.038 |
| W06 45° | 0.0227 | 0.027 | 0.027 | 0.023 |

**Why specular is 25 to 64 % of the floor.** The specular is near the physical floor of a
dielectric with F0 = 0.04. With the same LUT at roughness 1.0, ρ_spec is about 0.034 at N·V 0.30
and about 0.018 at 45°. The floor's albedo is 0.03 to 0.07, so even a fully rough dielectric
makes specular about a third of it. The floor's roughness, 0.5 to 0.8 from the ORM texture, is not
"near 1".
- I did not change F0. 0.04 is the standard value for wood and finish, and nothing in the ledger
  supports less.
- I did not change roughness. The values are already estimates, and lowering the specular to
  reach a tone would be a fit.

**Remaining cause, an estimate that I could not test.** The cube faces are irradiance-like
(cosine-lobe, E/π) values. For a near-horizontal reflection the cube's +x face integrates the
whole east half-space, including the glazing high up. A GGX lobe of α ≈ 0.4 to 0.6 about a
reflection 17° above the horizon would see mostly the far walls and machines, which are darker.
So the probe specular at grazing angles is probably too bright by an unknown factor. Measuring
that needs radiance along the lobe, which the ambient cube cannot give: either a Cycles reference
of a floor patch with gloss only, or probes with more directional resolution. Proposal only.

### 7.5 Item 4: tone-mapping headroom (e4e0dd1)

**Rule.** The incident-light key is kept: exposure = 1 / M, so x = reflectance × (the light the
surface receives / the metered light). The curve keeps its form, m = gain x / (1 + x / shoulder),
then sRGB. Gain and shoulder are solved from two anchors in photo1914.params.json
colourPreview.displayCurve (viewer engineering, estimate):
- The 0.18 card at the meter goes to display mid-grey: linear 0.18, sRGB 0.46.
- A 0.9 white at the meter goes to sRGB 0.80, the lead's estimate.
- Solved: gain 1.1398, shoulder 1.2879.

**Where values land on the old and new curve:**

| x | Old curve (gain 1.25, shoulder 4) | New curve |
|---|---|---|
| 0.18 | sRGB 0.50 | 0.46 |
| 0.9 | 0.96 | 0.80 |
| 2.0 | clipped | 0.95 |
| Clips at | 1.0 | 2.75 |

A 0.9 white now clips only in about 3 × the metered light, against 1.1 × before.

**Mirrors and references.**
- light_pass.py has `display_curve()`. The scorer inverts images with COLOUR_MAP from
  photo1914.constants.ts, so it follows without any scorer edit.
- The Blender baked-preview colour references of R001, R003 and R004 were re-rendered with the new
  curve. One process ran `--preview --only R001,R003,R004` with CYCLES_CONCURRENT_STATES_MAX
  524288: peak footprint 3.95 GB, 76 s. No other Cycles run of mine was active.
- Getting it to run first needed `world/tools/expand_instances.ts` and `gen_textures.py`, both
  into `build/`, and the shipped atlases decoded to `build/light/*.lm.png` (`decode_lm.mts`, as
  pass 20). `git status` showed `assets/` unchanged.
- The preview also rewrote the 1914 references. Those differed from the committed ones by render
  noise only (max 2 levels, ≤ 0.35 % of pixels), so they were restored to the committed files.
- The preview's incident meter matches the runtime: R001 M 0.010403, exposure 96.13. Runtime
  R001: 96.1. This is the first run of the Python mirror.

**Clipping, share of pixels with a channel ≥ 254** (main | round 1 | final):

| View | Whole frame (main / round 1 / final) | Lower 60 % of the frame (main / round 1 / final) |
|---|---|---|
| R108 | 9.77 / 11.33 / 8.81 % | 1.77 / 3.94 / 0.63 % |
| W09 | 3.06 / 3.07 / 2.57 % | 0.10 / 0.10 / 0.00 % |
| W01 | 3.59 / 3.68 / 3.47 % | 0 / 0 / 0 % |
| corner | 0.48 / 1.26 / 0.38 % | not measured |
| glazing | 30.0 / 30.3 / 28.9 % (windows; allowed to clip) | not measured |

The white shirts and faces at R108 hold their folds now (pair image). What clips there is the
glazing and the lamp domes.

### 7.6 Afterwards

**Colour views** (mean luma, main → final). The before/after pairs (before = `main`) were
re-made in `renders/dev/light/pass22/` from `build/pass22/after2/`.

| View | Main | Final | Round 1 |
|---|---|---|---|
| W01 | 64.0 | 75.7 | 85.1 |
| W03 | 70.1 | 59.3 | |
| W06 | 76.9 | 73.8 | |
| W09 | 77.2 | 71.8 | |
| R001 | 79.1 | 63.0 | |
| R108 | 104.7 | 110.2 | 121.1 |
| corner | 76.0 | 97.2 | 107.2 |
| glazing | 135.0 | 137.2 | |

The floor at W01 is still lighter than on `main`, but it now shows plank colour instead of a grey
sheen.

**Photo mode, main → final** (max level, mean level, % of pixels changed):

| Camera | Max | Mean | Changed |
|---|---|---|---|
| R001 | 142 | 7.44 | 93 % |
| R002 | 70 | 2.73 | 51 % |
| R003 | 20 | 0.67 | 47 % |
| R004 | 81 | 6.35 | 96 % |
| R108 | 81 | 1.89 | 43 % |
| R110 | 70 | 3.95 | 75 % |
| R111 | 38 | 1.77 | 47 % |
| R112 | 45 | 1.12 | 41 % |

Round-1 head → final: R001 142 / 6.69, R004 81 / 1.45, the others ≤ 2.7 mean. The R001 maximum is
where its shadow-threshold exposure moved. Accepted consequences; nothing was tuned.

**Plates** (median printed luma, render / plate, main → final; D082: computed after, nothing set
from them):

| Camera | Near field | Bottom third |
|---|---|---|
| R001 | 3.94 → 4.13 | 3.83 → 3.84 |
| R002 | 1.13 → 1.00 | 0.99 → 0.90 |
| R003 | 1.36 → 1.40 | 1.21 → 1.25 |
| R004 | 1.00 → 1.13 | 0.92 → 1.09 |
| R108 | 0.67 → 0.59 | 0.76 → 0.66 |
| R110 | 1.07 → 0.94 | 1.41 → 1.28 |
| R111 | 3.05 → 2.85 | 3.02 → 2.84 |
| R112 | 1.54 → 1.49 | 0.97 → 0.91 |

**check:photo** (`build/pass22/checkphoto2.log`, with the re-rendered references):
- `curve PASS (20/20, backend webgpu)`.
- All 17 fixed points at R001, R003, R004 are `ok`. Ratios run from 0.926 (R003 floor_near) to
  1.04 (R004 floor_line).
- The only failure is `FAIL fixed R108 stale reference` (unchanged, not re-rendered).

**Checks after merging `main` be07dbf** (merge da615a4, clean; `main`'s only change to a file this
pass touches is 4 lines in library.json). Logs: `build/pass22/*4.log`, `checkui5.log`.
- Typecheck: exit 0.
- `npx vitest run`: `Test Files 73 passed (73)`, `Tests 764 passed | 4 skipped (768)`.
- `npm run tour:hash`: `5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04`.
- `npm run score -- --skip-ui --no-write`: check 1 82.4 PASS, check 3 99.7 PASS, check 7 100.0
  PASS, leakage 0 hits.
- `npm run check:warm-hidden`: all blocks `"pass": true`.
- `npm run check:photo`:
  - `curve PASS (20/20, backend webgpu)`.
  - 17 of 17 fixed points at R001, R003, R004 `ok`.
  - Only `FAIL fixed R108 stale reference`.
- `npm run check:ui`: the batch run failed C1a, "sim time advances at about real time": 0.259 sim ms
  per wall ms, while other agents' Blender processes held the load average at 17 to 19. Re-run
  alone: `check 5: 13/13 capabilities pass`, `console errors: 0, page errors: 0`. Before the merge,
  the same tree also passed 13/13.
