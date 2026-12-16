# Light pass 35a: K2 (the R111 near man's shirt albedo) and the haze source sampled along the ray

Branch `light-pass35a` from `main` fa695bc7. No lightmap bake. Two Cycles path-trace jobs (one at a time, 640 px,
128 samples, peak 4.1 GB and 3.6 GB) and three Cycles unit tests (16 to 32 px). Judged against Cycles path traces
of our own scene only (D165); no parameter tuned to a plate (D082); haze densities unchanged (0.008 roof, 0.003
floor, D165). Scripts: `renders/dev/light/pass35a/scripts/`; evidence: `renders/dev/light/pass35a/{k2,haze}/`.

## 1. K2: which figure is wrong

Answer: **the 0.85 is wrong.** The runtime gives the R111 near man the palette's albedo (about 0.49 ortho on his
shirt pixels, 0.57 at the 90th percentile), and adds no lift. Pass 34's inference divided the runtime's flash
radiance by the path trace's flash irradiance on a proxy capsule, assuming both put the same light on him. They do
not: on the same pixels the runtime's flash E/pi on the man is **1.71 times** the path trace's capsule.

### 1.1 The look he gets (crowd.ts lookOf, decodeWorker; `k2/look.txt`)

`bg.man.north_piston_bench.01`, state B, outfit `shirt_apron` (shirt with rolled sleeves, long apron, braces, low flat
cap); body b4 at run time (a body override; the colours do not depend on the body). Torso and upper sleeves
`#bcc1c7`: linear 0.503 / 0.533 / 0.571, Rec.709 luminance 0.530, ortho 0.570, under the clamp. Apron `#c9c6bc`:
luminance 0.564, above `clothingAlbedoMax()` = **0.552** (not 0.57 as K2 states), scaled at load to ortho 0.493.
In R111 he stands with his back to the camera at 1.75 m; the camera sees the shirt's back and the braces.

### 1.2 The shader path of a clothing albedo (read in full)

- `crowd.ts rowFor`: palette hex, sRGB to linear, coat tone (jackets only; 1 for him), clamp to `ALBEDO_MAX` on
  Rec.709 luminance (hue kept). Written to the look texture (float, nearest).
- `lookNodes`: look colour x per-vertex wear (`COLOR_0.a`, 1 down to 0.55), per vertex.
- `NearCrowdMaterial`: x garment weave (`garmentDetail.ts colourMul` = weave cavity / its own mean, so about 1 on
  average), x cloth atlas tone (`garmentAtlasNodes` tone, stored / 1.25, so up to **1.25**), face and skin textures
  on the head regions only. This product is `colorNode` (the diffuse albedo).
- Lighting: `MeshStandardNodeMaterial` (roughness 0.85, F0 0.04): Lambert x (probe SH irradiance minus the key's
  share, key light, flash spot with shadow), GGX specular of the same lights and the probe specular. No ambient,
  minimum or per-material term. `skinAlphaOutput` writes alpha only (GTAO weight); the GTAO post multiplies colour.
- Photo mode (pass 34 section 1, re-read): no per-material or per-object term; ortho weights, exposure, negative
  and print act on the whole frame.

So the clamp acts on the palette colour, and the cloth atlas tone (up to 1.25) and the weave multiply after it.
Measured below, this lifts 5.5 % of his shirt pixels past the clamp (largest luminance 0.612). Small, but the clamp
is not a hard ceiling on the final albedo. Not a fault I would call a bug (the tone carries folds and seams, and
its mean is near 1); recorded for the crowd builder.

### 1.3 Measured on his pixels (`rt35k2.ts`, `k2.py`; `k2/k2.json`, `k2/k2_masks_small.png`)

A URL-only diagnosis switch was added to `crowd.ts` (`?crowddiag=albedo` draws the men's final `colorNode`, encoded
^(1/2.2), with `lightTest({ albedo: true })`; `?crowddiag=white` lights the men with albedo 1). It is read once at
load; without the parameter no node of the material is touched (by construction: `applyCrowdDiag` runs only when
the parameter is set). Same view, seed, time and tier as pass 34 (R111, B, t 1800, high, 1280 px), exposure held at 94.35
in every capture; flash term = (flash x 0.1 - flash x 0) / 0.1; haze and GTAO off for these frames.

Cloth pixels of the near man (56,603 px; mask in `k2_masks_small.png`, red):

| quantity (ortho) | mean | p10 | p50 | p90 | max |
|---|---|---|---|---|---|
| albedo the shader uses | 0.495 | 0.399 | 0.507 | 0.572 | 0.624 |
| flash E/pi on him (white-man frame) | 0.212 | 0.154 | 0.209 | 0.270 | 0.281 |
| flash radiance / flash E/pi (effective albedo) | 0.506 | 0.412 | 0.517 | 0.584 | 0.660 |
| effective / albedo map | 1.024 | 1.004 | 1.019 | 1.044 | 1.32 |
| day E/pi | 0.0014 | | | | |

The light adds 2 % to the albedo (the GGX lobe of the flash at F0 0.04, roughness 0.85): no lift and no double count.

### 1.4 Light on him, runtime against path trace (`k2_pt.py`, `k2_repro34.py`, `k2_pt_all.py`, `k2_capsule.py`)

A second path trace of R111 with pass 34's camera-only proxy capsule (albedo 0.5) at the man's position
(`--man 171.925,43.152,0,1.5389`). Its flash E/pi on the capsule's front, 1.0 to 1.5 m, is 0.1235 (pass 34: 0.124).

- Pass 34's estimator, re-run on today's frames (`k2_repro34.json`): 0.850. On exactly the pixels it selects, the
  runtime's albedo map reads **0.493** and the runtime's flash E/pi **0.212 = 1.71 x the path trace's 0.124**.
  0.85 = 0.49 x 1.71: the inference absorbed the light difference into the albedo.
- Where the 1.71 comes from, as far as measured:
  1. The path trace's flash itself delivers less than its nominal intensity in the bake scene. Diffuse Direct
     (albedo-free) against I cos / (pi d^2) at each pixel's own position and normal, I = 2.981 (power 37.46 = 4 pi I,
     as logged): red channel 0.745 on the capsule, 0.82 on the near and mid floor, 0.75 over all lit pixels; ortho
     (blue-weighted) 0.685, 0.754, 0.689 (`k2_pt_all.json`). The factor is uniform over the capsule (p10 to p90 0.65
     to 0.78, every 10 cm of height, both halves: `k2_pt_hist.txt`), so not a shadow edge.
     - Part of it is colour: `light_pass.py` gives the flash `color = (1.0, 0.97, 0.92)`; the runtime's flash
       SpotLight is white (0xffffff). Ortho ratio 0.921. Which colour is intended is not recorded that I found.
     - The rest (about 0.75 to 0.82 even in red) is **not explained**. Ruled out by Cycles unit tests in this pass:
       the point-light convention (E = P / (4 pi r^2) within 1 % at 1 to 3 m, radius 0.15 m, soft falloff;
       `cycles_point_unit.txt`); the haze layers with the 1 mm gaps at 8 ft, with the lamp in the gap at 2.438 m,
       light volume-scatter on or off (0.99; `cycles_flash_haze_unit.txt`); the camera ray through 0.3 to 5 m of haze
       (0.97 to 0.99; `cycles_flash_haze_unit3.txt`). No geometry within 0.7 m of the lamp in plan (a pulley, column,
       shaft, pipes: none around it). No direct sample clamp in `setup_cycles`. Not tried: a light-tree off render of
       the bake scene, and a bake-scene render with everything but one plane hidden.
     - This also bears on pass 34's flash-term ratios (R111 runtime / path trace: near floor 1.48, far wall 1.47):
       most of those may be this reference factor, not a runtime excess.
  2. Body against capsule: analytic flash E/pi on the capsule geometry is 0.177 to 0.183 (`k2_pt.json`,
     `k2_capsule_analytic.json`), on the real man's shirt (runtime) 0.212: the man's back and shoulders face the lamp
     (2.438 m high, 0.6 m to his side) more than the capsule's vertical flanks. Factor about 1.2.
  3. 1 / 0.70 x 1.2 = 1.71.

**Proposal, not done:** before any further flash-term comparison, find the path trace's missing 0.75 (light tree
off; scene stripped to one plane) and decide the flash colour (runtime white or reference warm), then re-run
`cmp34.py`. No palette value changes because of K2 (D173 ruling 2): the palette and clamp figures are what the
runtime uses.

No runtime fault was found, so nothing was fixed for K2.

## 2. Haze in-scatter source sampled along the ray (D172 item 3)

### 2.1 Change (`world/src/lit/lit.ts`)

`hazeFogNode`: on shop materials (not a room's, `userData.hpRoom`) and when the coarse grid is SH, the in-scatter
source is taken at `Lighting.HAZE_SRC_SAMPLES` = **2** points on the view ray, at 1/4 and 3/4 of it, from the coarse
SH probe texture already bound for the probe light (`hazeSourceSH`: bands 0 and 1, three fetches per point). The
model is unchanged: sphere-mean radiance c0 = L00 Y0, mean light direction along the band-1 vector, asymmetry gs =
|band 1| / (3 c0) capped at 0.95, phase HG(g gs), g = 0.35 (the cube's (3/2) half-difference equals Y1 L1m, so the
SH and cube give the same source where they agree). The six integration steps take the source linearly between the
two samples (constant weights per step, clamped outside 1/4 to 3/4). Room materials and SH-less bakes keep the pass
12 source at the lens. `HAZE_SRC_SAMPLES = 0` restores main's behaviour exactly on every material. Same TSL on
WebGPU and WebGL2 (one node graph).

### 2.2 How many samples (`hazesrc35.py`; `haze/hazesrc35.json`)

Offline on the path trace's own pixel positions, the runtime's integral with (a) main's source (six-face cube at the
lens), (b) the same at the lens from the SH, (c) the SH at all 64 steps (the exact along-ray integral), (d) K samples
as the shader takes them. K against exact, band means (median per-pixel |log2|):

| view, band | K = 1 | K = 2 | K = 3 |
|---|---|---|---|
| R004 far wall | 1.086 (0.052) | 0.970 (0.031) | 1.001 (0.014) |
| R001 far wall | 1.024 (0.074) | 0.996 (0.023) | 0.996 (0.012) |
| R111 far wall | 1.092 (0.101) | 0.979 (0.024) | 0.985 (0.015) |
| W02 far wall | 1.065 (0.074) | 0.999 (0.036) | 0.997 (0.011) |
| ceilings | 0.97 to 1.01 | 0.98 to 0.99 | 0.99 to 1.00 |
| floor bands | 0.95 to 1.02 | 0.98 to 1.00 | 0.99 to 1.00 |

K = 2 is within 3 % of the exact integral in every band of the four views; K = 1 misses by up to 9 %. Chosen: 2.
Of the change, the SH data at the lens alone gives x 0.92 to 0.97 (`sh_lens / cube_lens`), the rest is position.

### 2.3 Veil against the path trace, before (main) and after, per band (`haze34.py`, pass 34's method)

In-scatter runtime / path trace, daylight term (runtime: bare frame minus T x the no-haze frame; path trace: Volume
Direct + Indirect). Fresh path traces of this pass (`pt1`); the "before" column reproduces pass 34's table within
0.01 to 0.06.

| view | floor near | floor mid | floor far | far wall | ceiling |
|---|---|---|---|---|---|
| R001 | 1.54 to 1.45 | 1.26 to 1.15 | 1.38 to 1.14 | **1.32 to 1.12** | **1.36 to 1.24** |
| R004 | 1.60 to 1.56 | 1.44 to 1.39 | 2.22 to 2.35 | **0.51 to 0.61** | **0.85 to 0.83** |
| R111 | 1.77 to 1.61 | 1.58 to 1.38 | 1.47 to 1.25 | **1.54 to 1.20** | **1.32 to 1.15** |
| W02 | 1.26 to 1.13 | 1.26 to 1.08 | 1.24 to 1.02 | **1.57 to 1.26** | **1.59 to 1.46** |

Far wall, share of the log gap closed: R001 59 %, R111 58 %, W02 49 %, R004 27 %. Offline prediction from 2.2 (before
x K2 / cube_lens): R001 1.11, R111 1.19, W02 1.25, R004 0.66; measured 1.12, 1.20, 1.26, 0.61. The surfaces seen
through the haze do not change (0.84 to 1.64 before and after, identical to 0.01). The floor bands' in-scatter is
1e-5 to 1e-4 in absolute terms, extracted as a difference of two 8-bit captures, so their ratios are the least
reliable figures here; R004 floor far moves away from 1 (2.22 to 2.35). What remains (R004 far wall at 0.61,
the ceilings at 1.15 to 1.46) is the probe field against Cycles' volume, not the sampling.

### 2.4 Shader cost (static counts; no timing run by me, as instructed)

`fetch35.ts` (pass 34's `fetch2.ts`, served builds A = main's code, B = branch), high tier, after the W04 first view
and after play through W02, W05, W08:

| | A | B |
|---|---|---|
| fragment programs | 82 | 82 |
| textureSample calls, all fragment programs | 2,404 | 2,836 (+432 = 72 fogged programs x 6) |
| most samples in one program | 43 | 49 |
| pow calls, fragment | 523 | 379 (-2 per fogged program) |
| vertex programs / samples / loads | 39 / 264 / 760 | unchanged |
| passes, bindings | | no new pass; the probe texture is merged by UUID with the binding the probe light already has |

Per fogged fragment: +6 texture3D fetches (trilinear, RGBA half float, a 12 x 27 x 28 texture of 72 kB, cache
resident), about +50 ALU net (2 x (coordinates 25, band-1 direction and asymmetry 25, HG with one pow 12) = 125,
minus the four lens HG evaluations (about 50) and the per-step level interpolation (about 25)). Estimate on the
high tier's live view (2560 x 1440 at render scale 0.85, about 2.7 M pixels, times overdraw): 0.2 to 0.6 ms, mostly
the fetches; not measured. If the lead's `uncapped_abc.sh` finds it over the limit: `Lighting.HAZE_SRC_SAMPLES = 1`
halves the fetches (band means then within 9 % of exact, section 2.2); 0 removes the change.

## 3. Plates (frozen render, photo1914, high, 1600 px)

`renders/dev/light/pass35a/plates/{before,after}/` (before = build of main's code, served from `build/p35a/A`; the
sidecars say `treeClean: false` because the working tree had the branch edits when they ran, not because the build
had them), pairs and x8 difference images in `pairs/` (`pixel_diff.json`). Noise floor: a second "before" render,
max 1 level on every plate.

| plate | pixels changed | > 2 levels | > 5 | > 10 | mean abs | max | exposure |
|---|---|---|---|---|---|---|---|
| R001 | 89.1 % | 7.10 % | 2.02 % | 0.77 % | 1.58 | 29 | 422.8 to 437.0 (shadow meter) |
| R002 | 20.3 % | 1.22 % | 0.07 % | 0 | 0.26 | 7 | unchanged |
| R003 | 11.9 % | 1.03 % | 0.47 % | 0.04 % | 0.17 | 20 | unchanged |
| R004 | 54.1 % | 2.77 % | 1.53 % | 0.38 % | 0.71 | 22 | 266.0 to 269.7 (shadow meter) |
| R108 | 28.9 % | 1.73 % | 0.26 % | 0 | 0.37 | 7 | unchanged |
| R110 | 24.0 % | 3.85 % | 1.16 % | 0 | 0.40 | 9 | unchanged |
| R111 | 28.3 % | 2.90 % | 0.27 % | 0 | 0.39 | 7 | unchanged |
| R112 | 28.0 % | 1.28 % | 0.02 % | 0 | 0.33 | 7 | unchanged |

Seen by me (R001, R004, R111 pairs and diffs): R001 and R004 change most because their daylight meter reads the
shadows after the haze, so the whole print moves slightly; R111's distance is a little clearer; R004's far wall a
little more veiled. No new artefact seen. WebGL2: section 4.

## 4. Checks (this branch)

Logs in `renders/dev/light/pass35a/checks/`, run on the branch's working tree (the two source files as committed),
one after another, while an environment agent's Blender job and a crowd agent's renders shared the machine.

- `npm run typecheck`: exit 0.
- vitest: 92 files, 906 passed, 4 skipped.
- `npm run check:ui`: 13/13 capabilities (WebGPU); console errors 0, page errors 0; frames over 100 ms 2 of 3,427
  including loads, 0 excluding them; max 133.3 ms.
- `npm run check:photo`: curve 20/20 (WebGPU); fixed points 17 ok, R108 fails as stale (camera file hash 40aaf32bd656
  against 18e2228df035 at picking): Dennis's to re-pick, not acted on. The fixed points are taken in the baked-only
  view, which has no haze, so this pass cannot move them.
- `npm run check:warm-hidden`: pass, 0 failing samples, no body failed.
- `npm run tour:hash`: 5e1760b2... (10 waypoints), the recorded value; `tour.json` untouched.
- WebGL2 path: R004 and R111 from builds A and B with `--renderer webgl2` (`renders/dev/light/pass35a/webgl2/`,
  sidecars say backend webgl2). The change compiles and acts there as on WebGPU: R004 56.1 % of pixels changed, 2.42 %
  by more than 2 levels, max 21 (WebGPU: 54.1 %, 2.77 %, 22); R111 28.2 %, 2.89 %, max 7 (WebGPU: 28.3 %, 2.90 %, 7).
  Draw calls and triangles identical on WebGL2 (484, 540).
- Draw calls in the WebGPU plate sidecars: identical on six plates; R003 394 to 393 and R004 485 to 484 (one
  triangle fewer each). The haze change adds no geometry; cause not determined (a one-triangle draw, perhaps a helper
  pass counted on one frame and not the other).

## 5. Not determined

- The path trace's flash at about 0.75 of its nominal intensity in the bake scene (section 1.4); and which flash
  colour is intended.
- The GPU time of the haze change (lead's measurement).
- Whether the remaining veil gap (R004 far wall 0.61, ceilings 1.15 to 1.46) is the coarse probe field's own
  error against Cycles' volume (pass 34's reading) or something else; not separated here.
