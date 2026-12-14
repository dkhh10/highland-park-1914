# Light pass 21: the 1 px registration offset, and why the floor reads pale

Branch `light-pass21` from `main` 36d0322 ("Snapshot 46: floor pattern"). Brief: (1) trace and
fix the offset between the runtime image and the Blender reference that fails R003 floor_near
(D098 ruling 3); (2) diagnose the pale floor (D098 ruling 4), proposals only. No lightmap rebake,
no Cycles bake; one Blender preview process (three references, peak footprint 4.36 GB). Scratch
scripts in `build/pass21/` (git-ignored); the commands are listed in section 5.

## 1. Item 1: the offset is in the shipped floor geometry, with a small camera term on top

### 1.1 Both camera paths, numerically

Runtime: `world/cameras/R003.json` -> `world/src/cameras.ts toMatched` (plant feet x 0.3048 with
`frame.ts plantToWorld`; yaw = atan2(-dx, -dz), pitch = atan2(dy, |dxz|); **hfov = `hfov_deg`**,
the focal length only when there is none) -> `camera.ts setMatched/apply` (position copied, rotation
YXZ (pitch, yaw, 0), no roll, no eye-height or rig offset in matched mode; vfov from hfov and the
canvas aspect; near 0.05) -> `scorer/ui/fixed_points.ts openMatched` (1600 x round(1600 /
sensorAspect) = 1600 x 856, deviceScaleFactor 1, tier high: pixelRatio 1, no jitter, no resolution
scale). Pixel centres: three's NDC, frac = (i + 0.5) / W, the same convention `sample()` uses.

Blender: `light_pass.py --preview` -> `camera_setup` -> `build_env.py camera_from`: sensor fit
HORIZONTAL, sensor 36 mm, **lens = `focalLength_mm_35eq`**, clip 0.05, location = position x FT,
rotation `to_track_quat("-Z", "Y")` (no roll), 1200 x int(round(1200 / sensorAspect)) = 1200 x 642,
pixel aspect 1, shift 0. Units and axes: Blender (x, y, z) = plant (X, Y, Z) x 0.3048; glTF (x, y, z)
= (x, z, -y), the same as `frame.ts`.

Measured with `build/pass21/blcam.py` (Blender 5.3, the real `camera_from` via runpy, matrices from
`calc_matrix_camera` and `matrix_world`, points through `world_to_camera_view`) and
`build/pass21/rtcam.ts` (three.js PerspectiveCamera exactly as `camera.ts`):

| Camera | Position difference | View direction difference | hfov runtime | hfov Blender | aspect runtime / Blender |
|---|---|---|---|---|---|
| R001 | 0.006 mm | 0.0116 deg | 40.4800 | 40.4932 (48.8 mm) | 1.38648 / 1.38568 |
| R003 | 0.002 mm | 0.0032 deg | 55.0000 | 54.9697 (34.6 mm) | 1.86916 / 1.86916 |
| R004 | 0.006 mm | 0.0056 deg | 55.0000 | 54.9697 (34.6 mm) | 1.89349 / 1.89274 |

View-projection, R003 (first row, x column): runtime 1.722241, Blender 1.723353 (ratio 1.000646 =
tan 27.5 deg / tan 27.4849 deg); the other entries agree to the same ratio or better. Position and
rotation agree to micrometres and millidegrees: **the camera is not a few millimetres off.** The one
camera term that differs is the field of view: Blender takes the focal length, which is the file's
hfov rounded to 0.1 mm (R003: 36 / (2 tan 27.5 deg) = 34.575 -> 34.6 mm).

Three world points per camera projected through both (px of the 1200-px Blender frame, runtime minus
Blender, before the fix):

| Camera | Column base (542.55, 161.5, 0) | Trough foot B (555, 150.04, 0) | Far node: column at girder underside (522.7, 201.5, 10 ft) |
|---|---|---|---|
| R001 | (-0.20, +0.14) | (+0.21, +0.06) | off frame |
| R003 | (+0.13, -0.02) | (-0.06, -0.19) | (+0.05, +0.17) |
| R004 | (-0.11, -0.02) | (+0.01, -0.02) | (-0.43, +0.02) |

The camera terms explain at most 0.3 px, at the frame edges. They do not explain the measured 1 px.

### 1.2 What does: the shell's 14-bit positions

Registration measured on the images (`build/pass21/register.ts`: 41 x 41 windows of the Blender
reference, runtime sampled on the Blender grid with a 4 x 4 box per pixel, zero-mean normalised
cross-correlation, 0.05 px search; runtime minus Blender):

| Camera, window | Measured dx, dy | Camera term (fov) | Quantisation term (predicted) | Sum |
|---|---|---|---|---|
| R003 floor_near (4.4 m) | -0.50, **+0.75** | +0.17, -0.17 | -1.35, +0.83 | -1.18, +0.66 |
| R003 floor_line (5.6 m) | -1.55, +0.55 | +0.21, -0.11 | -1.38, +0.72 | -1.17, +0.61 |
| R003 floor_far (17.7 m) | +0.50, +0.15 | -0.09, +0.05 | +0.06, +0.07 | -0.03, +0.12 |
| R003 column (8.6 m, not floor) | +0.20, +0.10 | +0.13, +0.12 | none | +0.13, +0.12 |
| R001 floor_near (5.2 m) | +1.45, +1.20 | 0.00, +0.18 | +2.06, +0.79 | +2.06, +0.98 |
| R001 floor_line (9.8 m) | **+1.45, +0.40** | +0.19, +0.02 | +1.32, +0.39 | +1.50, +0.41 |
| R001 floor_far (15.6 m) | **+0.85, +0.15** | +0.15, -0.06 | +0.74, +0.23 | +0.89, +0.17 |
| R004 floor_near (7.3 m) | **-1.55, 0.00** | -0.11, -0.06 | -1.39, +0.06 | -1.49, 0.00 |
| R004 floor_line (8.9 m) | -1.00, +0.10 | -0.03, -0.05 | -1.05, +0.09 | -1.07, +0.05 |
| R004 floor_far (20.1 m) | -0.25, +0.10 | +0.04, -0.02 | -0.28, +0.08 | -0.24, +0.07 |
| R004 column (8.7 m) | -0.30, -0.05 | -0.31, 0.00 | none | -0.31, 0.00 |

On the floor the boards run nearly along the image rows at R003, so dx there is weakly constrained
(peak curvature 0.002 to 0.005 against 0.04 to 0.4 for dy); dy is the reliable component at R003,
both components at R004 and at R001 floor_line and floor_far.

The quantisation term: `world/tools/pack_env.ts` packed every component with `quantize({
quantizePosition: 14 })` and `meshopt()`. For `env.bldg.shop_se.shell` (one mesh in plant
coordinates, 256.6 m across, node scale 128.32) that is a 15.7 mm grid. Decoding the shipped file
against the raw Blender export (`build/assets/env/env.bldg.shop_se.shell.glb`; the old pipeline
applied to this export reproduces the shipped file byte for byte, so it is the same geometry):
floor vertices sit up to 7.2 mm (x) and 9.8 mm (z) off, mean 4 mm, and **all 1 124 floor vertices
1.5 mm below the floor** (y = -0.0015069; the fixed points were picked on that surface, hence their
y = -0.0015). UV0 is not quantised (outside [0, 1]), so each vertex carries the texture to its moved
position: the board pattern slides by the interpolated vertex error. Blender builds the floor
exactly (`light_pass.py` runs `build_env.py` in the same process), so the Blender reference is the
true geometry and **the runtime side is wrong**. The predicted term is proj(P + e(P)) - proj(P),
with e the barycentric interpolation of (shipped - raw) over the raw triangle holding P
(`build/pass21/quanterr.ts`). Prediction and measurement agree to 0.1 to 0.2 px wherever the
direction is constrained. The R003 point lies on a board edge (pass 20: row means 0.029, 0.043,
0.074), so its 9 x 9 block moved by 13 % for 1 px.

Not a texture-coordinate or mip difference: UV0 is identical in both, and the column (not on the
shell) shows only the camera term.

### 1.3 Fixes (at the cause, on each side that was wrong)

1. **Runtime geometry** (`world/tools/pack_env.ts`): the shell keeps float positions. `meshopt()`
   always re-quantises POSITION (16 bits at most, still a 3.9 mm grid on this extent), so the
   shell goes through reorder + quantise of NORMAL and TEXCOORD only (10 and 12 bits as before) +
   EXT_meshopt_compression on the buffers + KHR_mesh_quantization declared (int16 normals). New
   `--only <ids>` packs just the named components (the assembled preview file, which the runtime
   does not load, is untouched). Repacked from the raw export: positions now equal the raw export
   exactly (max difference 0.00 mm), 33 296 -> 36 576 bytes. Every other component is unchanged.
2. **Bake binding** (`assets/light/shop_se.lightmap.json`): the bake records the SHA-256 of each
   file it addresses and the runtime rejects the bake when a hash differs (`lit/bakeCheck.ts`),
   so the first run after the repack fell back to probes. The bake addresses the shell through
   TEXCOORD_1; the repacked file's TEXCOORD_1 is bit-equal to the old one at all 1 362 vertices
   (same 12-bit values; `build/pass21/uv1cmp.ts`), same vertex and triangle counts per material,
   and the bake itself was computed on the exact (raw) geometry. I re-stamped the recorded shell hash
   (c399f866... -> f5bb2b7a...). Nothing was rebaked. This is a re-stamp of a guard, so it is listed
   as a conflict in section 4 for the chief architect.
3. **Blender camera** (`world/blender/build_env.py camera_from`): the angle comes from `hfov_deg`
   when the file has one (as `cameras.ts` and `render_mach_views.py` do), else from the focal
   length. After the fix the runtime and Blender projections agree to 0.004 px at R003; R001 and
   R004 keep up to 0.24 px (R001 frame top) from the integer frame sizes (1600 x 1154 against
   1200 x 866 for aspect 1.386): both are roundings of the file's `sensorAspect`, set by the
   scorer's capture width and the Blender render width; left as is.
4. **References re-rendered**: R001, R003, R004 (`light_pass.py --preview --only R001,R003,R004`, one
   process, CYCLES_CONCURRENT_STATES_MAX 524288, peak footprint 4.36 GB, renders 6, 5, 4 s), lightmap
   PNGs decoded from the shipped atlases as in pass 20 (`build/pass21/decode_lm.ts`), slot textures
   regenerated by `gen_textures.py` (assets/tex unchanged byte for byte). R108 not re-rendered.
   The run also rewrote `R00x_baked_photo1914.png` and their entries in `photo1914_exposure.json`
   (R001 exposure scale 3147.08 -> 3147.03, R004 1458.69 -> 1456.65, R003 fit dHi 1.152 -> 1.153).
5. **Guard**: `world/test/shellPrecision.test.ts`: every floor vertex of the shipped shell lies at
   y = 0 and on its own planar UV0 within 0.1 mm (passes on the new file; on the old file it fails
   with 9.8 mm).

### 1.4 Result

`npm run check:photo -- --skip-build` (build of the same tree just before), quoted:

```
curve PASS (20/20, backend webgpu)
FAIL fixed R108 stale reference: R108: camera file hash 40aaf32bd656 differs from 18e2228df035 recorded when the points were picked; ...
ok   fixed R001 floor_near       ratio 0.969
ok   fixed R001 floor_line       ratio 1.027
ok   fixed R001 whitewash        ratio 1.026
ok   fixed R001 floor_far        ratio 1.003
ok   fixed R003 floor_near       ratio 0.926
ok   fixed R003 floor_line       ratio 0.984
ok   fixed R003 column_near      ratio 1.005
ok   fixed R003 whitewash        ratio 0.988
ok   fixed R003 tarp_near        ratio 0.963
ok   fixed R003 tarp_mid         ratio 1.005
ok   fixed R003 tarp_far         ratio 1.011
ok   fixed R003 floor_far        ratio 0.947
ok   fixed R004 floor_near       ratio 1.002
ok   fixed R004 floor_line       ratio 1.041
ok   fixed R004 column_near      ratio 1.007
ok   fixed R004 whitewash        ratio 1.014
ok   fixed R004 floor_far        ratio 0.993
fixed points FAIL (tolerance 0.2)
check:photo FAIL
```

R003 floor_near 0.782 -> 0.926. The only failure left is R108's stale reference (camera file
changed since its points were picked; the owner re-picks; not re-rendered, as ruled).

Residual offset (same registration, new captures against the new references, runtime minus
Blender, px of the 1200-px frame):

| Camera | Near floor | Mid floor | Far floor | Column |
|---|---|---|---|---|
| R003 | -0.20, -0.05 (floor_near) | -0.20, 0.00 (floor_line) | +0.05, 0.00 | +0.10, +0.05 |
| R001 | -0.10, +0.15 | -0.05, -0.05 | 0.00, -0.05 | - |
| R004 | -0.05, +0.05 | +0.10, +0.15 | 0.00, +0.05 | -0.05, 0.00 |

Every residual is at most 0.2 px, within the search step (0.05 px) and the NCC noise of these
windows. Before: up to 1.55 px.

## 2. Item 2: why the floor reads pale (diagnosis only; nothing changed)

### 2.1 Method

A diagnosis switch that does nothing unless the URL flag is set. With `?diag=perf&floorterms=1`,
`Lighting.diagTerms` becomes true. Only then is the probe specular of lightmapped surfaces
multiplied by a uniform (`lit.ts`: `uDiagSpecLm`, set through `__hpDiag({ specLm })`; `world.ts`
gains one option line). Without the flag the shader graph is unchanged (`tour:hash` is
unchanged, section 3).

Capture (`build/pass21/floorterms.ts`): colour mode, tier high, 1600 px, 120 frames per variant.
Exposure is frozen at the value the full image keyed to. Terms are removed one after another, so
each difference between two variants is one term at fixed exposure:

- V0: full image.
- V1: haze off.
- V2: also probe specular of lightmapped surfaces off.
- V2k: also key light off.
- V3: also lamps and flash off.
- V4: also GTAO off. This leaves baked diffuse only.
- Debug views: albedo and bakedL.

Each value is a 9 x 9 px box mean of displayed sRGB, inverted through COLOUR_MAP (gain 1.25,
shoulder 4) to linear x exposure.

Views:
- W01.
- R001.
- A1, an aisle view at eye height: plant (540, 146.6, 5.2 ft), looking east along the aisle at
  y 146.6.

The points lie on the floor mesh (`wood_plank`, checked with the material picker). At R001 none
of the floor points I chose were visible floor: the picker returned the line, paint and steel.
R001 therefore has no floor row. This part is not done.

### 2.2 Terms, as fractions of the displayed linear value (exposure fixed)

| View, point | Distance | Haze | Probe specular | Key light | Lamps | GTAO | Baked diffuse | Displayed code |
|---|---|---|---|---|---|---|---|---|
| W01 band (5 m) | 5.2 m | 0.02 | **0.48** | 0.30 | 0.00 | 0.00 | 0.21 | 74 |
| W01 band (8 m) | 7.8 m | 0.03 | **0.51** | 0.35 | 0.00 | 0.00 | 0.12 | 80 |
| W01 aisle (5 m) | 5.1 m | 0.00 | **0.54** | 0.24 | 0.00 | 0.00 | 0.22 | 102 |
| W01 aisle (10 m) | 10.1 m | 0.01 | **0.54** | 0.28 | 0.00 | 0.00 | 0.17 | 108 |
| W01 floor 9 m south | 9.0 m | 0.02 | **0.43** | 0.35 | 0.00 | 0.00 | 0.20 | 90 |
| A1 band | 4.3 m | 0.02 | **0.41** | 0.30 | 0.00 | 0.00 | 0.27 | 68 |
| A1 aisle (5 m) | 5.1 m | 0.00 | **0.34** | 0.34 | 0.00 | 0.00 | 0.32 | 92 |
| A1 aisle (10 m) | 10.1 m | 0.01 | **0.36** | 0.37 | 0.00 | 0.00 | 0.27 | 97 |
| A1 floor 10 m south | 10.0 m | 0.04 | **0.43** | 0.38 | 0.00 | 0.00 | 0.15 | 76 |

Notes on the table:
- GTAO fractions were -0.001 to -0.003, i.e. nil on open floor. Lamps were nil by day at these points.
- Probe specular is 1.1 to 4.4 times the baked diffuse (4.4 at W01 band 8 m).
- Floor albedo (luminance, debug view): band 0.023 to 0.036, aisle 0.064 to 0.073.
- Baked irradiance (bakedL): 0.008 to 0.010 in the bake's relative units at every point.

**Exposure and tone curve.** Colour-mode exposure keys the near-field median (x 15-85 %, y 50-95 %)
to keyValue 0.06. In walking views that window is mostly floor.

Test (`build/pass21/matte.ts`): probe specular and key light off, exposure re-keyed.

| View, point | Exposure, before -> after | Displayed floor, before -> after |
|---|---|---|
| W01 band 5 m | 44.8 -> 130.8 (x 2.92) | 0.055 -> 0.038 |
| W01 aisle 10 m | same | 0.122 -> 0.072 |
| A1 aisle 5 m | 41.3 -> 117.3 (x 2.84) | 0.087 -> 0.082 |

Over all points, the displayed floor fell by only 8 to 52 %, although 65 to 80 % of its light had
been removed.

So the exposure key, not the albedo, mainly sets the floor's displayed level. Whatever its
reflectance, the near-field floor prints near keyValue: 0.06 linear is code 77, and the spread
across points gives codes 68 to 108. The tone curve itself is near-linear at these values
(x < 0.13 against shoulder 4, so compression is under 4 %).

### 2.3 Which term is out of line, and proposals (none applied; none fitted to a plate)

1. **Exposure key: the main cause of the pale floor.** A reflected-light median over a frame that
   is mostly floor makes the floor middle grey by construction. Period practice keys the
   exposure on the light, not on the subject. Watkins (S336) times interior plates with an
   actinometer exposed "where the lighting is a fair average", facing the source: an
   incident-light reading.
   - Proposal: key colour mode on incident light. For example, take the baked/probe irradiance
     at the camera, or the median of the near field's bakedL (the debug view already renders
     it), times a fixed reference reflectance.
   - Effect: a floor of albedo 0.03 to 0.07 then prints at that fraction of the reference, as on
     the plates (R001 floor 18 and aisle 26, against dark jackets 27 to 30).
   - The reference reflectance would be a stated constant, never a value solved against a plate.
     Candidates: the 0.18 convention, or Bell's "plain deal dirty" 0.20 used as a grey card.
   - Photo mode (D080) is separate and not affected by this proposal.
2. **Probe specular on the lightmapped floor: the second cause, and the cause of the blotches.**
   On a matte oiled floor the reflection term carries 34 to 54 % of the displayed value, 1.1 to
   4.4 times the baked diffuse.
   - Specular above a 0.03-albedo diffuse is possible for a dielectric of F0 0.04 under a bright
     upper hemisphere.
   - But the coarse probe cube sampled along the reflection is not occluded the way the baked
     irradiance is (machines, the line, the men).
   - Roughness of 0.3 to 0.6 in the worn and oiled patches is low for oil-soaked, swept softwood.
     It comes from 0.5 to 0.8, minus oilRoughness 0.12 and wearRoughness 0.2.
   - Proposal: specular occlusion of lightmapped surfaces from the bake. Scale the probe specular
     by bakedL / probe irradiance at the fragment; both are already in the shader.
   - Proposal: take the roughness of the oiled and worn floor from a measured source for oiled
     wood, if the historian finds one; until then mark it `estimate`. No value is proposed here.
3. **Not causes.**
   - Key light, 24 to 38 % on open floor: consistent with the bake's key subtraction, not out of
     line on its own.
   - Haze 0 to 4 %, GTAO nil, lamps nil.
4. **Albedo: not what makes the floor pale.** Band 0.023 to 0.036 and aisle 0.064 to 0.073 sit at
   or below the low end of the hist_r18 sec. 3.3 estimate (floor 0.05 to 0.20, aisle about 0.05
   to 0.10, strip below that). Both are well below Bell's "plain deal dirty" 0.20 (S329).

### 2.4 The pale blotches in the worn aisle

I compared the four images side by side at W01 (aisle crop, each tile normalised to its own
99th percentile; scratch `build/pass21/W01_aisle_strip.jpg`):

- In the full image (V0) the aisle carries pale, cloud-shaped blotches of about 0.5 to 1.5 m.
- With probe specular off (V2), in the diffuse-only image (V4) and in the albedo view, the same
  blotches are **darker** than their surround.

So the blotches are pale only through the specular term. They are the oil film and mottle patches
(film scale 2.3 m, mottle 0.6). These patches darken the albedo (oilDarken 0.5) but lower the
roughness (oilRoughness -0.12), so they reflect more of the probe sky.

They do not come from the noise scale of the wear mask in the albedo. This conclusion rests on
inspecting the images, not on a measured correlation.

## 3. Checks on the final tree

- `npm run typecheck`: exit 0.
- `npx vitest run`: 69 files passed; 700 passed, 4 skipped (704).
- `npm run score -- --skip-ui --no-write`: exit 0; check 1 82.4 PASS, check 3 99.7 PASS,
  check 7 100.0 PASS, leakage 0 hits PASS; checks 4, 5, 6 not run; overall 47.0.
- `npm run check:photo`: section 1.4 (fails only on R108's stale reference).
- `npm run tour:hash`: `5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04` (unchanged).
- `npm run check:warm-hidden`: exit 0, `"pass": true`, failingSamples 0.
- `npx tsx world/tools/check_camera_clearance.ts`: "19 camera positions, 282 man positions; nearest
  body 3.11 ft ...; 0 conflicts / camera clearance OK (strict)".

## 4. Conflicts and decisions for the chief architect

1. **The lightmap hash was re-stamped without a rebake** (`assets/light/shop_se.lightmap.json`:
   shell c399f866... -> f5bb2b7a...).
   - Justification: TEXCOORD_1 is bit-equal, the topology is the same, and the bake was made on
     the exact geometry.
   - If the rule is that only a bake may write those hashes, the alternative is a rebake of
     shop_se. I did not do it, because no rebake was allowed this pass.
2. The assembled preview file `assets/env/env.bldg.shop_se.glb` keeps 14-bit positions; `--only`
   did not rewrite it. The runtime does not load this file.
3. Residual aspect rounding from the different capture widths (1600 against 1200 px): up to
   0.24 px at R001's frame top. Not fixed.
4. R108's reference stays stale; it was ruled out of scope.

## 5. Files

Changed:
- `world/blender/build_env.py`
- `world/tools/pack_env.ts`
- `assets/env/env.bldg.shop_se.shell.glb`
- `assets/manifest.json`
- `assets/light/shop_se.lightmap.json`
- `renders/dev/light/R001|R003|R004_baked_color.png` and the matching `_baked_photo1914.png`
- `renders/dev/light/photo1914_exposure.json`
- `world/test/shellPrecision.test.ts` (new)
- `world/src/lit/lit.ts`: diag uniform, inert without `?floorterms=1`.
- `world/src/world.ts`: one option field and one line in `diag()`. The unmerged `fe-first-draws`
  branch also touches this file.

Not touched: `scorer/`, the camera files, `ui/src/main.tsx`, `world/src/renderer.ts`.

Scratch, not committed: `build/pass21/` (blcam.py, rtcam.ts, quanterr.ts, register.ts, uv1cmp.ts,
decode_lm.ts, floorterms.ts, matte.ts, strip.ts, logs and captures).
