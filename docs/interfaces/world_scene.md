# Interface: world, scene graph and assets (`world/`, `assets/`)

Status: v0.1 (2026-12-09). Owner: chief architect. Change it only through the lead.
Consumers: environment, machinery, crowd and lighting builders; frontend; QA critic.
Related: `sim_api.md` (events, snapshot), `ui_state.md`, `docs/research/architecture.md`
(plant frame and dimensions).

## 1. Principles

- The world is a view of the simulation. Nothing that the simulation models (units, parts,
  workers at stations, chains, buffers) moves without a simulation state behind it. Purely
  decorative motion is allowed only for things outside the model (belts and line shafts
  turning, dust, smoke, cloth) and must stop when the simulation is paused.
- One truth per dimension. A length that the simulation uses (line length, pitch, station
  position) is read from the same parameter id in `sim/params/`; the world never keeps a
  second copy. Dimensions the simulation does not use (walls, columns, windows) live in
  `world/layout/` and carry a source id like any parameter (guardrail 2).
- No KPI target value under `world/`, `assets/` or `ui/` (the leakage scan covers them).
- Every builder works to this file so that workstreams can run in parallel and merge
  without renaming.

## 2. Coordinates and units

- **Plant frame** (research and layout files): feet, X east from the Woodward lot line, Y
  north from the Manchester lot line, Z up from ground-floor finished level of the old
  plant. "North" is plant north; the plan's north arrow puts it about 15° west of true
  north (`architecture.md` §1.2).
- **World frame** (runtime, glTF): metres, right-handed, +Y up.
  `x = X_ft × 0.3048`, `y = Z_ft × 0.3048`, `z = −Y_ft × 0.3048`.
  One function `plantToWorld()` in `world/src/frame.ts` does this; nobody converts by hand.
- Layout files are written in the plant frame in feet and inches as printed in the
  sources (`{"ft": 12, "in": 8}` or decimal feet), so a value can be checked against the
  page it cites.
- Sun position is computed from true north, date and time of day for latitude 42.41° N,
  longitude 83.10° W, then rotated into the plant frame.
- Simulation time maps to a clock time through the scenario's shift start (a parameter).

## 3. Repository layout

```
world/
  layout/        plant.json, <building>.json, <line>_<state>.json   (data, sourced)
  cameras/       R0xx.json matched cameras, tour.json 10 waypoints
  src/           frame.ts, layout loader, entity binding, instancing, animation, tiers
  blender/       headless bpy scripts that generate or bake assets (reproducible)
assets/
  manifest.json  one entry per asset (see §6)
  env/ mach/ prop/ part/ char/ tex/ light/     shipped runtime files only
renders/round-NN/   QA renders, not shipped
```

Blender source files and intermediate bakes that are large go under `assets/**/src/` and
are git-ignored unless small; every shipped asset must be reproducible from a script or a
committed source file.

## 4. Layout files (`world/layout/`)

`plant.json`: buildings and departments as footprints in the plant frame with storey
heights, column grids, window bays, roof type. `<line>_<state>.json` binds simulation ids
to places:

```json
{
  "schema": "layout/0.1",
  "scenario": "magneto_B",
  "building": "bldg.A.transmission_assembly",
  "transports": [
    {"id": "magneto.B.line1",
     "path": [{"X": 505.0, "Y": 150.0, "Z": 0}, {"X": 565.0, "Y": 150.0, "Z": 0}],
     "height": {"param": "magneto.B.line.height"},
     "lengthCheck": {"param": "magneto.B.line.length"},
     "source": "S106", "locator": "...", "confidence": "low"}
  ],
  "stations": [{"id": "magneto.B.st01", "side": "N", "standOff": {"ft": 1.5},
                "source": "estimate", "reason": "..."}],
  "buffers": [{"id": "...", "at": {"X": 0, "Y": 0, "Z": 0}, "asset": "prop.bin.flywheel"}],
  "props": [{"asset": "mach.magneto.chain_drive", "at": {"X": 0, "Y": 0, "Z": 0}, "rotZ": 0}]
}
```

- A station's place along its transport comes from the scenario (`position.at`); the layout
  adds only what the simulation does not know: which side the man stands on, stand-off,
  facing, and the 3D path of the transport.
- The loader fails if the path length differs from the `lengthCheck` parameter by more
  than 1 %.
- Every geometric value has `source` + `locator`, or `"source": "estimate"` + `reason`.
  Share of estimated layout values is reported per round next to the parameter share.

## 5. Scene graph and naming

Runtime scene root children, in this order:

| node | content |
|---|---|
| `env` | buildings, floors, structure, windows, roofs, site, backdrop |
| `mach` | fixed machinery: machine tools, line shafts, conveyors, chains, cranes, benches |
| `flow` | simulation-driven instances: units, parts, bins, carts in motion |
| `crowd` | workers (instanced far, skinned near) |
| `fx` | haze volumes, dust, light shafts, smoke |
| `light` | sun, sky, lightmaps and probes |
| `dbg` | heatmap overlays, station markers, picking proxies (never in photo renders) |

Ids are lower-case, dot-separated, stable, and never reused:

- Buildings and rooms: `bldg.<letter-or-name>[.<room>]`, e.g. `bldg.A`, `bldg.johnR.final_assembly`.
- Assets: `<class>.<family>.<name>[.<variant>]` with class `env`, `mach`, `prop`, `part`,
  `char`; e.g. `mach.magneto.chain_conveyor`, `part.flywheel.bare`,
  `part.flywheel.magnets16`, `char.worker.base`.
- Simulation ids are used unchanged as node names for anything bound to the simulation
  (`magneto.B.st01`, `magneto.B.line1`, unit ids, worker ids).
- glTF node names inside an asset: `<assetId>` root; children `<assetId>/<part>`;
  LODs as `<name>_lod0`, `_lod1`, `_lod2`; collision or picking proxy `<name>_pick`;
  attachment points as empties `<name>_socket_<what>` (for example
  `mach.magneto.chain_conveyor_socket_unit` gives the unit's seat on the carrier).
- State-dependent content is tagged with glTF extras `{"state": "A" | "B" | "AB"}`; the
  switch between states only toggles tagged sets and reloads the scenario and layout.

Units in process show their build progress: each unit kind has a list of visual stages
`part.<unit>.<stage>`; `world/layout/<line>_<state>.json` maps operation ids to the stage
shown after that operation ends. The mapping is data, so a different operation grouping
needs no new code.

## 6. Asset conventions

- Format: glTF 2.0 binary (`.glb`), metres, +Y up, front of a machine towards +Z, origin
  at the floor contact centre; transforms applied; no cameras or lights inside assets.
- Compression: Meshopt (`EXT_meshopt_compression`) with quantisation; textures KTX2/Basis
  (UASTC for normal maps and near-camera albedo, ETC1S elsewhere); no embedded PNG/JPEG in
  shipped files.
- Materials: metallic-roughness PBR. Texel density target 512 px/m near the visitor paths,
  256 px/m elsewhere; shared trim sheets and tiling materials with a second UV set for
  lightmaps (`TEXCOORD_1`, no overlaps, 2 texel padding).
- Instancing: anything that occurs more than 4 times is one asset drawn with
  `InstancedMesh` or `EXT_mesh_gpu_instancing`; builders do not duplicate geometry.
- Budgets per asset at lod0 (guide values; the frontend owns the total): hero machine
  ≤ 40 k triangles, ordinary machine ≤ 15 k, hand tool or small part ≤ 1.5 k, worker near
  ≤ 12 k, worker far ≤ 1.5 k. lod1 about 30 %, lod2 about 8 % of lod0.
- `assets/manifest.json` entry: `{id, file, class, bbox_m, triangles: [lod0, lod1, lod2],
  textures, state, sources: [ids], photoRefs: [R-ids], rights, generator}`. `sources`
  lists the source ids for the dimensions; `photoRefs` the reference photos used for
  appearance; `rights` must say that nothing from a restricted source is embedded
  (guardrail 6: restricted photos are reference only, never texture input).
- Period correctness is part of acceptance: no part, tool, fastener head, safety device,
  signage typeface or clothing that postdates April 1914. When unsure, the builder asks
  the historian and records the answer in the manifest entry.

## 7. Binding simulation state to the scene

Each rendered frame the world reads the latest snapshot plus the events since it (through
the worker client, `sim_api.md`) and interpolates between event times:

- **Units:** position = transport path evaluated at the unit's distance along the
  transport; on a `paced_chain` the distance advances with the chain speed between events
  and stops when `transport.state` says stopped. In a buffer: slot positions from the
  layout. Visual stage from the last `op.end`.
- **Workers:** anchor = station anchor from scenario + layout. State from `worker.state`
  selects the animation set; the current operation id selects the clip (§8). A worker who
  follows a unit inside his zone is placed relative to the unit, not the station.
- **Parts:** `part.arrive` and `part.consume` drive bin fill levels and the carried part
  in a carrier's hands.
- **Time scale:** above 20× the world stops playing per-operation clips and shows pooled
  motion (blur-free looping work cycle), above 200× workers are drawn in idle or work pose
  only and units are drawn at event positions. KPIs are always exact; only the drawing
  is thinned.
- Scrub and reset use `restore(snapshot)`; the world rebuilds instance buffers from the
  snapshot and never replays history itself.

## 8. Workers and animation

- Clip names: `<set>.<action>`; sets `idle`, `walk`, `carry`, `wait`, and one per
  operation family (`fasten.brace`, `fasten.geared_driver`, `place.small_part`,
  `place.heavy_part`, `lift.two_hand`, `push.slide`, `inspect.gauge`, …).
- `world/layout/anim_map.json` maps every operation id to a clip set, a tool asset and a
  handedness; an operation without a mapping falls back to `work.generic` and is listed
  in the QA round as a gap.
- A work clip is authored for a nominal cycle and time-warped to the sampled operation
  duration within 0.6× to 1.6×; outside that range it loops or holds.
- Far crowd: instanced meshes with vertex animation textures (one texture set per body
  type and clip set); near camera (default ≤ 12 m, at most 24 workers): skinned meshes with
  the same clips. Appearance variation (body type, clothing, cap, moustache, apron) is
  derived from a hash of the worker id, so it is stable across runs and states.

## 9. Lighting and render tiers

- Static daylight baked in Blender Cycles to lightmaps per building at three times of day
  (morning, midday, late afternoon); the runtime blends between them and adds real-time
  sun shadows only near the camera. Probes for dynamic objects.
- Tiers, chosen at start and switchable: `high` (WebGPU, volumetric haze, near shadows,
  full crowd), `medium` (WebGL2, screen-space haze, reduced crowd detail), `low` (phone:
  no real-time shadows, lod1 as highest, half-resolution lightmaps). The simulation is
  identical in all tiers.
- "1914 photo" mode is a post-process (orthochromatic black-and-white response, lens
  softness and vignetting, grain, halation) defined once in `world/src/photo1914.ts` and
  used both by the visitor and by the QA matched-camera renders.

## 10. Matched cameras and tour

`world/cameras/R0xx.json`: `{photo: "R0xx", state, position (plant frame), target,
focalLength_mm_35eq, sensorAspect, timeOfDay, confidence, notes}`, taken from
`docs/reference/photo_index.md`. `tour.json`: the 10 fixed waypoints of check 4c. A
command-line render entry (`npm run render -- --camera R001 --mode photo1914`) produces the
QA images headlessly with a fixed seed and simulation time, so rounds are comparable.

## 11. Performance contract

Desktop target 60 fps at 1440p: at most 350 draw calls and 2.5 M triangles in view on
`high`, texture memory ≤ 1.5 GB; phone `low`: ≤ 120 draw calls, ≤ 400 k triangles,
≤ 350 MB. First interactive view in ≤ 8 s: the entry bundle plus the first slice's lod1
assets stay under 25 MB; everything else streams by distance. The frontend measures and
reports these per round; a builder whose asset breaks a budget fixes the asset.

## 12. Rulings and additions, v0.2 (2026-12-09)

Adopted from the first builder runs; the code already follows most of these.

- **Building ids.** The one-storey machine shop is `bldg.shop`; its departments are
  `bldg.shop.<department>` (`bldg.shop.transmission_assembly`, `bldg.shop.motor_assembly`).
  The example in §4 predates this; `plant.json` is authoritative for ids.
- **`plant.json`** uses schema `plant/0.1` as implemented in `world/src/layout.ts`:
  footprints as `[min, max]` in the plant frame, provenance either inline
  (`{source, locator}` or `{source: "estimate", reason}`) or as `"#key"` into a shared
  `provenance` table, and a `structure` block per building.
- **Line layout files** may carry: `stages: {unit, initial, afterOp, wholeOps, unused}`;
  station placement by rule `along: {base, step, index}` when the scenario has no
  `position.at`; prop `attach: {to, socket}`, `scaleX`, `spanTo`; a `toolHints` block
  consumed by `anim_map.json`; `chain` on a `paced_chain` transport.
- **Child parts and tags.** Child parts with their own LODs are named
  `<id>/<part>_lodN`. glTF extras `spin: {axis, ratio}` marks a part the runtime turns in
  step with the simulated transport; `fill` marks a child scaled by a buffer level.
- **Manifest.** Top level `{schema: "manifest/0.1", note?, assets: [...]}` sorted by id.
  Optional entry fields: `dimensions` (each with source or estimate + reason), `bytes`,
  `compression`, `childParts`, `instances`.
- **Architectural pieces.** Origin at a bay corner or bay axis at floor level, facade
  facing local +Y; instance scale may differ from 1 by up to ±10 % to absorb grid
  irregularities, never more.
- **Assembled building files.** Builders ship component assets plus the instance
  expansion (`expandEnvInstances()`); an assembled `.glb` with `EXT_mesh_gpu_instancing`
  is a preview convenience and is not loaded by the runtime.
- **Lightmaps on instanced assets.** Each instance gets an atlas offset and scale as a
  per-instance attribute (`lightmapST`, vec4); the lighting agent owns the atlas layout
  and writes it next to the instance list.
- **Double-sided materials** are allowed only for open sheet surfaces (glass, cloth,
  tarpaulins); solid pieces are closed meshes with single-sided materials.
- **Leakage scan and coordinates.** Layout and manifest data are scanned. A coordinate
  that collides with a pattern is not renamed or moved to hide it; it is listed in
  `scorer/leakage_allow.json` with a reason and reviewed by the lead.
- **Triangle budget.** Unit assemblies (a flywheel with its 80 fasteners) count as
  "ordinary machine" (≤ 15 k at lod0), not as small parts; lod2 of every asset must reach
  the 8 % guide or be justified in the manifest.
