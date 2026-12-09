# HANDOFF: frontend integration of the lighting and materials pass

Branch `worktree-agent-a039d55dd947ab327`, fast-forwarded to `main` at `e22afb9`.
Interrupted by a machine suspension after reading only. **No code has been written yet.**
`node_modules` in this worktree is an untracked symlink to the main checkout's `node_modules`
(git-ignored); recreate it if missing.

## Done (reading and design only)

Read: CLAUDE.md, docs/status.md, world_scene.md §9/§12, library.json, tex/index.json,
shop_se.json, shop_se.lightmap.json, shop_se.probes.json, library.ts, lightmap.ts, probes.ts,
sun.ts, photo1914ref.ts, photo1914.params.json, current photo1914.ts (TSL, placeholder
constants), world.ts, envBuild.ts, assets.ts, instancing.ts, renderer.ts, render.ts,
round-04 critic notes C5-C10, lighting agent renders in renders/dev/light/.

Findings that shape the design:
- Runtime is three r187 `three/webgpu` with node materials: `onBeforeCompile` GLSL in
  library.ts/lightmap.ts does NOT apply. Everything must be TSL.
- NodeMaterial hooks: `setupLightMap(builder)` can be overridden to return
  `new IrradianceNode(node)`; `material.lightsNode` selects lights per material; custom
  lights register with `Light.registerNode()` (addLight is deprecated in r187).
- Camera files carry `photoCrop` [x, y, w, h] (R003, R004, R006, R108; not R001);
  `photoFile` names the period photo. No PIL/ImageMagick on the machine: compose
  side-by-sides in Chrome (playwright canvas) or Blender's numpy.
- Lamp flux power_rel 0.15 gives about 0.001 relative irradiance at 3 m against floor
  irradiance about 0.3: real lamp lights are visually negligible by day.
- CulledInstances re-orders instances every camera move, so `lightmapST` must be written per
  pushed instance (extend AssetInstances.push with a vec4), on a per-mesh shallow geometry
  clone, read in TSL via `attribute('lightmapST','vec4')`.
- Instance order for lightmapST = order of `expandEnvInstances(plant).assets[id]`
  (envBuild.ts already iterates in that order: pass index i).

## Planned design (next steps, in order)

1. `world/src/lit/` (new): load library + textures (TextureLoader, albedo sRGB, others
   linear, RepeatWrapping, repeat = 1/tile_m, UV0 in metres for env, mach, part, prop);
   `bindMaterial(gltfMat, kind)` -> MeshStandardNodeMaterial subclass with grime in TSL
   (AO darken from lightmap alpha or 1, splash/soot by positionWorld.y, floor mask with
   planar UV flipY=true, macro noise at xz/scale_m, brick heightMask), ORM -> ao/rough/metal.
2. Irradiance: env instanced = decode(inst atlas at uv1*st.xy+st.zw, flipY false) x range x pi;
   floor slots = planar floor atlas (planarFloorUVTransform, flipY true); shell non-floor and
   everything dynamic = ambient-cube probes evaluated per fragment (6 Data3DTextures
   nx x ny x nz, manual Z mapping for Z_ft [1,4,8]) as a registered custom light, so crowd
   and unbound materials are lit too; lightmapped materials exclude it via lightsNode.
   Specular radiance from the cube along the reflection vector.
3. Remove RoomEnvironment PMREM, hemisphere and sun from world.ts. Lamp glass emissive at
   bulbRadiance_rel; 3/1/0 PointLights (high/medium/low) at the nearest lamps. Glass as
   diffusing emissive panel (transmission from slot params x sky radiance). Height haze via
   `scene.fogNode` with the shop_se.json extinction profile (Simpson integration), in-scatter
   colour from the probes. Matched renders only: flash per shop_se.json `flash.perCamera`.
4. One RenderPipeline for both modes; exposure keyed on the near field (lower-centre region)
   from a 64x48 async readback of the scene pass; colour = exposure + ACES; photo mode =
   params chain exactly (ortho weights, lens blur centre/edge mixed by r^2, vignette
   1-0.35 r^2, halation threshold 2.5 x midIn with radius 0.006 W, exposure keyValue 0.12,
   log-logistic curve, grain sigma 0.018 seed 1914 fixed in render=1, print tone).
5. Tests: vitest that the constants fed to the pass equal photo1914.params.json; browser
   script rendering reference pixels through the pass vs photo1914ref.ts printPixel.
6. Tier `low`: lightmaps halved at load (createImageBitmap resize), no real-time lights.
7. Re-run `npm test`, `npm run typecheck`, `check:ui`, `check:perf` (note machine load);
   render R001/R003/R004/R006/R108 in both modes to renders/dev/ui/, side-by-sides with
   photoCrop, rubric self-scores, three biggest gaps.
8. Binding issues to fix or list: State B stand-off 0.381 m vs 2.0 ft layout; hands vs troughs
   and the `ledge` socket; finished-flywheel racks empty (no sim stock, leave and list).

Shell lightmap (0.4 % coverage) is a known gap: use probes for the shell until repacked.
