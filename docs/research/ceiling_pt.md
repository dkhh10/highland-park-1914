# Ceiling test: the same scene, path traced (Cycles) against the browser (RT)

Branch `ceiling-pt`. This is a diagnostic, not a fix. Check 4 has been flat for 13 rounds (rubric 1.90 to 1.98, fool rate 0).
The question is whether the ceiling comes from our assets or from our real-time renderer.
Here only the renderer changes. The assets, layout, sim moment (t = 1800 s, seed 1), poses, cameras, sun and print step stay the same.
I do not score the images. A separate critic does that.

Outputs (no period photos in any of these folders):
- `renders/dev/ceiling/pt/<view>.png`: Cycles, with the browser's print step under the same rule (see 3).
- `renders/dev/ceiling/rt/<view>.png`: the browser plates from main 9e2fb38a, rendered fresh with `scorer/ui/render.ts` settings.
- `renders/dev/ceiling/pairs/<view>_PT_RT.jpg`: side by side, PT on the left.
- `renders/dev/ceiling/pt/summary.json`: exposure keys, print fits, mean print values, render times, memory.
- Scripts: `renders/dev/ceiling/scripts/`.

## 1. Method

**Static scene.** The scene is `world/blender/light_pass.py` (the D165 bake/render scene), run without its `main()`, as the pass41 `pt37.py` does.
It holds the building, the background machine shops, the dressing and the sky/sun.
Sun and sky are the bake's own. They are the same sun the runtime's lightmaps and probes were baked from.

**Dynamic scene.** Everything the browser draws that is not baked comes from the live viewer.
`page_dump.ts` is injected into the scorer's own build and page: same URL, same waits as `render.ts`, plus `?diag=who` to expose `window.__hpWorld`.
At t = 1800 s and paused, it reads back the following:
- **Near men.** Each SkinnedMesh is CPU-skinned with the runtime's own bone matrices, so stance variation is included.
- **Far men.** Each InstancedMesh is skinned from the same half-float bone texture rows and blend the vertex shader reads.
  The per-man flat-cap deform is a JS port of `crowd.ts` capDeform, with the slump quantised as the shader decodes it.
- **Per-vertex data.** Worn pieces only, region colour × wear, face, skin and atlas UVs, weave and atlas weights, and the rest position and normal.
- **Flow root.** Units at their stage, stock and rack fill, plus the tools in the men's hands.
- **Line machinery (mach root).** The magneto line as the runtime places it.
  This excludes its `bg.*` and `dress.*` children, which the Blender scene places from the same files.
  The first pass used Blender's own `render_line` copy, which differs from the runtime at R004: drive end, spoked wheel.
  That pass was discarded, and the runtime's line now replaces Blender's.
- **Equivalence check.** A screenshot taken in the same page, just before each dump, matches its RT plate.
  The mean absolute difference is 0.0004 for R001 and 0.0000 for the other seven, on a 0–1 scale.
  So the dump comes from the exact frame that was scored.

**Men's material in Cycles.** A node copy of the colour path of `NearCrowdMaterial`:
- region colour × wear;
- weave cavity and roughness (box projection on the rest position);
- cloth atlas tone ×1.25 and normal map at strength atlasW;
- face texture on the head regions;
- skin albedo and packed maps on the flagged vertices, with weather, relief and hair mix.

Far men use region colour × wear at roughness 0.88, as at runtime. Flow, tools and line are bound through `light_pass.bind_materials` (slot names, aliases, box projection). No material came out unbound in any view (`run.json`: `unbound []`).

**Left out on purpose.** These are renderer approximations, and the path trace computes them as light transport:
- baked AO and GTAO;
- the skin-alpha GTAO mask;
- the runtime's key light;
- contact shadows;
- the atlas `viewClamp`.

The flash plates use the same flash (position, energy from `camera_setup`) in both renderers.

**Cycles settings:**
- Cycles 512 spp, adaptive sampling off;
- OpenImageDenoise with albedo and normal guides, prefilter ACCURATE, quality HIGH;
- 1600 px wide, with each sidecar's aspect, HFOV and pose (`world/cameras/*.json`, recorded per view in `build/ceiling/pt/<v>.run.json`);
- `CYCLES_CONCURRENT_STATES_MAX=262144`, to keep the peak under the memory cap.

## 2. Coverage: what is missing per view

The same for all eight views:
- **Weave normal perturbation.** Omitted. The weave tone is kept, approximated by box projection.
- **Atlas `viewClamp`.** Omitted (a runtime anti-alias term).
- **Static scene parity.** The static scene (building, background shops, dressing) comes from `light_pass.py`, not from a runtime dump.
  It is built from the same glTF files and layout. Parity was checked only by eye (alignment of columns, lamps and shafting in the pairs), not per object.
- **`flow.units.shadow`.** Skipped. It is a runtime fake-shadow decal, and PT makes real shadows.
- **Fx and light roots.** Empty at these views (inventory). Nothing is missing there.

Per view, the counts dumped and rendered:

| View | State | Men (near/far) | Instances (flow/mach/crowd props) | Missing beyond the list above |
|---|---|---|---|---|
| R001 | A | 24/120 | 256/68/78 | none found |
| R002 | B | 14/104 | 281/162/40 | none found |
| R003 | B | 18/100 | 281/119/40 | none found |
| R004 | B | 9/109 | 281/167/40 | none found |
| R108 | A | 24/120 | 256/60/73 | none found |
| R110 | B | 15/103 | 281/121/40 | static scene differs at lower left, about 13 % of frame: RT shows a crate with a textured top, PT a small bench with two hex-head posts. No dumped (dynamic) instance lies within 4 m of the camera, so the difference is in the static Blender scene against the runtime's env/bg/dress placement. Cause not resolved. |
| R112 | B | 14/104 | 281/124/40 | static scene differs at the left edge, about 4 % of frame: PT shows a wooden shelf rack that RT does not. Same class of difference as R110, cause not resolved. |

## 3. Print step (photo1914) on the linear Cycles output

`pt_post.py` runs the numpy reference of `photo1914.ts` (`light_pass.photo1914`) on the linear, denoised Cycles radiance (`<v>.npy`). The settings:
- **Parameters.** Taken from `world/src/photo1914.params.json` unchanged: tone curve, orthochromatic weights, softness, halation, grain.
- **Exposure key, same rule as the runtime (no fitting to photos, D082).**
  - Daylight plates (R001, R004) use the shadow-percentile key on the PT image itself.
  - Flash plates use the flash dose chain with `FLASH_SUBJECT_E` from `camera_setup`.
    For the six flash views, the PT and RT exposures come out identical to 4 digits (R111 67.888 both, R108 71.090 both).
  - The daylight key is image-driven, so PT gets its own exposure: R001 650 vs RT 411, R004 338 vs RT 277.
  - The PT image is darker in the shadow percentile because nothing in it lifts shadows the way baked AO plus probes do.
- **Second variant (`build/ceiling/pt/<v>.rtexp.png`).** Uses the RT sidecar's absolute exposure and print fit instead, so tone differences can be read at equal exposure.
- **Grain.** The runtime's one-cell-per-pixel grain (the numpy reference's blurred grain gave 2–3 px blobs and was replaced).
- **Known differences from the runtime print:**
  - percentiles are taken over the full frame, not the runtime's 64×36 grid;
  - grain noise is gaussian, not a 4-uniform sum.

  Both are second-order effects on the print.

## 4. Render times and memory

Apple M2. Cycles device: Metal GPU only (CPU device off), threads FIXED 4, one Blender process.
All renders ran while `build/d171/LOCK` was in place, with the lead's explicit exception for this test.

| View | Render s (512 spp) | Process peak GB | Notes |
|---|---|---|---|
| R004 | 747 | 3.96 | v2 job, first view |
| R001 | 986 | 5.32 | v2 job |
| R111 | 887 | 5.32 (cumulative) | v2 job |
| R108 | 1122 | 6.04 (cumulative) | over the 6 GB cap; the job was stopped after this view |
| R002 | 1759 | 7.06 | own process, states 262144: over the 6 GB cap |
| R003 | 646 | 5.67 | own process, states 65536 |
| R110 | 794 | 6.20 | own process, states 65536: over the cap by 0.2 GB |
| R112 | 807 | 6.24 | own process, states 65536: over the cap by 0.24 GB |

The process peak (`/usr/bin/time -l`) is cumulative across views in one process: R004 alone peaked at 3.96 GB, while the same process reached 6.04 GB by its fourth view.
After R108 the job was stopped and each remaining view ran in a fresh process.
R002 in its own process still reached 7.06 GB, so the states were cut to 65536 for R003, R110 and R112.
Lowering the states did not bring the peak clearly under 6 GB: the peak is not dominated by the path states.
The footprint at the end of the render was 3.4–3.9 GB, so the peak most likely comes from the BVH build or the denoiser (not measured separately).
A further cut would need tiled rendering or a lower OIDN prefilter. Four of the eight renders went over the brief's 6 GB per-render limit (R108, R002, R110, R112), by 0.04 to 1.06 GB.
No other Blender process ran during these renders.
Each process also spends about 3.5 min building the static scene before rendering.

Earlier runs, discarded:
- 128 spp test: 6.1 GB peak with the default states, which led to the states cap.
- First 512 run: R001 1154 s and R004 905 s, peak 4.92 GB. It ran on hybrid CPU+GPU at about 600 % CPU, because `light_pass.setup_cycles` enables every device. It was stopped after R004 on the lead's request.
  Its R004 also used Blender's line copy rather than the runtime's.

## 5. Where PT and RT differ, per view

(PT = left in the pairs; RT = right.)

**R001 (A, daylight, near men at the magneto line).**
- **Same in both:** geometry, poses, garments and caps match.
- **Contrast:** PT is lower in contrast and softer overall.
- **Bounce and skin:** the men are modelled by broad skylight with soft occlusion between neighbours.
  Their lower bodies and the space under the bench fall darker, and the faces are lighter and less carved.
  In RT, the key light and the face-texture contrast give hard, dark "carved" faces (eye sockets, cheek lines).
- **Floor:** the RT floor has bright specular plank streaks. The PT floor is matte and darker.
- **Troughs:** PT trough interiors are darker. PT shows the grime and litter specks on bin sides that RT flattens.
- **Cloth:** shirts look similar in both: smooth, large facets, few folds. PT makes the shirt read slightly more like fabric (soft self-shadow in the sleeve folds), but the silhouettes stay polygonal.

**R004 (B, daylight, down the B line).**
- **Exposure:** the two plates are very close in overall tone at the rule's own exposure (mean print 0.163 vs 0.161).
- **Contact and occlusion:** PT grounds the men and benches better. Feet, bench legs and the stacked flywheel racks sit in soft occlusion, and the racks read as solid stacks.
  RT shows more uniform fill, and the floor has a dark vignette band from the AO bake.
- **Distance:** distant figures and the window wall are lighter and hazier in PT.
- **Geometry:** the same in both. The near drive-end wheel and the bench now match after the line was taken from the runtime.

**R108 (A, flash, oblique on the magneto line).**
- **Exposure:** same exposure (flash rule): mean print PT 0.157, RT 0.161.
- **Faces:** PT faces are smooth and pale under the flash, with little texture contrast.
  RT faces carry dark, high-contrast skin texture that reads as dirt or mask-like.
- **Grounding:** PT gives soft contact shadows under hands, tools and trays. RT trays and floor are flatter.
- **Background:** the PT background (ceiling trusses, lamps) falls off more naturally with the flash's inverse square.
- **Cloth:** the cloth and the silhouettes of arms and caps are the same low-poly shapes in both.

**R111 (B, flash, near men at the bench from behind).**
- **Exposure:** same exposure: mean print PT 0.158, RT 0.160.
- **Near shirts:** almost identical, flat white with no fold detail in either.
- **Contact and occlusion:** PT adds soft shadow where the bench meets the men and under the vise. Its under-bench crate and parts are darker; RT lights them like the floor.
- **Back of the shop:** in PT it falls darker and more uniformly.
- **Unchanged:** the caps (identical rigid saucer shapes), the shoulder and hand silhouettes, and the faceted ears look the same.

**R002 (B, flash, a magneto turntable stand in the foreground, one man near).**
- **Overall:** the two plates are very close (mean print 0.132 vs 0.129).
- **Occlusion:** PT darkens the space under and inside the stand's X-frame and the cylinder under the top more strongly, and the stand reads as heavier.
- **Floor:** the RT floor shows the plank shading and a lighter band near the stand.
- **Near man:** shirt, apron and cap are the same, with no fold detail in either.
- **Detail:** PT shows slightly more grain and texture on the wood top.

**R003 (B, flash, men from behind along a long bench).**
- **Overall:** very close (0.104 vs 0.111).
- **Grounding:** PT gives soft floor shadows under each man and under the bench; in RT the men stand on a uniform floor.
- **Background:** PT background figures are a little more separated from the dark back wall.
- **Unchanged:** shirts, suspenders, aprons and trousers look the same; the folds are as flat in PT as in RT.

**R110 (B, flash, looking down a long bench from above).**
- **Tone:** at the same exposure PT is a little brighter on the bench top and parts (0.153 vs 0.150).
  The cans, pistons and vises have stronger self-shadowing and contact, and read more solid in PT.
- **Near the camera:** the man's bald head and the shoulders are almost identical.
- **Faces:** PT faces lack the dark texture contrast of RT.
- **Static scene:** PT shows a bench with hex posts at the lower left where RT shows a crate (section 2). This part of the pair is not a renderer comparison.

**R112 (B, flash, behind two near men at the bench).**
- **Exposure:** same exposure (0.139 vs 0.144).
- **Near men:** shirts, vest and caps are the same shapes. PT has soft occlusion where the arms meet the torso and under the cap brims; RT is flatter there.
- **Lamps:** the RT lamp shades at the top read as bright, near-white hemispheres. In PT they are dark undersides lit only by the flash and bounce.
- **Static scene:** PT shows a shelf rack at the left edge that RT does not (section 2).

## 6. Opinion: renderer or assets

This is my reading of the pairs, not a score. The critic scores.

**What the renderer changes.** With identical assets, path tracing changes the following, consistently across all eight views:
- **Contact and occlusion.** Feet, bench legs, under-bench spaces, stacked parts, arm-to-torso, cap brims. PT grounds objects that RT leaves floating on an evenly lit floor.
- **Light falloff and depth.** Flash falloff into the room, and haze-like lightening of the daylight far field. The backgrounds separate better in PT.
- **Floor and metal speculars.** The RT plank streaks and bright lamp shades are a renderer artefact (probe/specular approximation). PT does not have them.
- **Faces.** RT faces look harsh and "carved"; PT faces are softer and paler. Part of this is the RT key light, part is the face texture's contrast interacting with the key light. Under PT's soft light the same texture looks clean but blank.

**What stays the same, because of the assets.** In every pair, the things a viewer uses first to tell a render from a photo are unchanged by PT:
- **Cloth.** Low-poly garments with almost no folds, creases or drape. Shirts read as smooth shells, in both renderers.
- **Silhouettes.** Polygonal shoulders, hands, ears and caps. The flat caps are the same rigid saucer on every man.
- **Faces.** The head and face geometry and the texture resolution. At these distances PT gives a cleaner but equally doll-like face.
- **Sameness.** Repeated bodies and garments across the crowd.
- **Wear.** Little visible wear or variation on the near props. Benches and bins are clean, regular shapes (PT shows a little more grime texture, but the shapes stay regular).

**Judgement.** The renderer accounts for part of the gap: grounding, depth and the speculars. A path-traced frame of our scene looks more coherent than the browser frame.
But at the rule-based exposure the two prints are within a few percent of each other in mean tone, and the near men dominate most of these frames.
In those, the assets are the same, and they look like CG in both. I expect PT plates would score somewhat higher than RT on the rubric's lighting and atmosphere lines.
I do not expect them to move the "which is real" result much, because the figures (cloth, faces, caps, silhouettes) stay the giveaway.
My opinion is that the ceiling is mostly the assets, especially the near figures, with a smaller renderer share. That share can be reached in real time with better contact shadows and AO on men and props, no floor specular streaks, and a softer key on faces.
This is an opinion from eight pairs. The critic's scores of `pt/` against `rt/` are the test.

## 7. Uncertainty and limits

- **Static scene parity.** It was checked only by eye. R110 and R112 show static-scene differences near the camera (section 2), and these pairs are not pure renderer comparisons there.
- **Camera poses.** Taken from `world/cameras/*.json`, the same files `render.ts` uses. The alignment in the pairs is visually exact; it was not compared numerically against the round-19 sidecars.
- **RT plates.** Rendered fresh from main 9e2fb38a. The State A hash matches round 19 (64cb68d15d545507). These are not the round-19 plates themselves (commit 404d5307).
- **Daylight exposure.** For R001 and R004, PT's own exposure is higher than RT's, because the key is image-driven. The `.rtexp.png` variants show PT at RT's exposure: R001 is noticeably darker there (mean print 0.258 vs 0.320).
- **Weave.** The weave detail of the men's material is approximated, and its normal perturbation is omitted.
- **Memory.** Four renders exceeded the 6 GB cap (section 4).
