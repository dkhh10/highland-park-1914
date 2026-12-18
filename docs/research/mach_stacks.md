# Machinery pass mach-stacks: the pale, regular stacks at R004, W06, W08 (2026-12-18)

Branch `mach-stacks` from main 11e3f81c. Brief: QA round 18 (N10, machinery item 2; blind-pair tell at
R004; tour rows W06, W08) reads "the pale, perfectly regular crate stacks": every stack the same height
and alignment. Model Opus. One headless Blender process (`--only prop.bg.flywheel_stock`, peak 0.16 GB),
no Cycles, no bake.

## 1. Which objects these are

The critic calls them crate stacks. In the round-18 renders (`renders/round-18/critic/R004_B_t1800_colour.png`
right third; `renders/round-18/tour/W06_B_t1800_colour.png` centre right; `W08_B` upper right) they are
the stacks of finished flywheels on the two static racks of section 4: `bg.flywheel_racks.01` and `.02`
(`prop.bg.rack_flywheel`, six wheels per stack in its own mesh) with `bg.r004_stacks.01` and `.02`
(`prop.bg.rack_flywheel_fill`, wheels 7 to 9 on top). These are the only stacks in those views. D184's
"R004 crate stacks" are the same objects. No crate asset was changed. The pale octagon-sided discs read
as crates or boxes at a distance. The plate shows the same thing: R004 (S001 p.110 lower), "tall stacks
of pale round parts" (`check4_target_plate.md` W3).

## 2. Why they read as made by a computer

- Both racks drew the same fill mesh (one seed, `random.Random(27)`). So both racks showed the same
  heights.
- The fill packed almost every stack to the shelf above (8 or 9 of a possible 9). So every stack had
  about the same height.
- The six baked wheels alternate +0.03 / -0.02 ft. Every wheel has the same facet orientation and the
  same tone.
- Paleness: the wheels use `mat.cast_iron_machined` (the slot `mat.mach.cast_iron_machined`, clean iron F0,
  linear 0.512, S319) with no tint. D184 measured the 35e rack's stack contrast against the path trace
  (3.14 against 3.13; crop `renders/dev/light/pass35e/stacks_R004_pt_main_35e.png`). So the light is
  right, and the paleness is the albedo of an iron face that is clean all over. I did not fit any value
  to a plate (D082).

## 3. What changed

All variation is inside each rack's footprint. The rack positions and their file do not move (D087).

1. **`prop.bg.rack_flywheel_fill` is removed** (file, manifest, build function, packer meta).
   **`prop.bg.flywheel_stock`** replaces it: one loose wheel, 14.63 in (S311), 0.19 ft, hub boss.
   It has 104/52/12 triangles at lod0/lod1/lod2 and is 11,704 bytes, probe-lit (`light_pass.py`
   `BG_PROBE_LIT`).
2. **`world/src/stackVary.ts`** (pure; the generator and the runtime both use it):
   - per stack (key `rackId/s<shelf>/k<stack>`): 0 to 3 loose wheels, and a lean;
   - per loose wheel (key = its placement id, fixed per slot): a turn about the vertical, an offset
     (up to 0.3 in, or 0.8 to 1.8 in for 12 %), and a tilt of 0.3 to 1.2 deg for 30 %;
   - per wheel, baked or loose: a tone. Figures and reasons are in `docs/sources.md`
     ("Added by machinery pass mach-stacks"). All are estimates, confidence low.
3. **Layout:** `make_background.ts` writes 38 loose wheels as placements (`bg.r004_stacks.NN`,
   n = 36 i + 12 s + 3 k + e + 1, with gaps). Rack 01 has 15 and rack 02 has 23. Per stack: 4 stacks
   with 0 loose wheels, 7 with 1, 8 with 2, 5 with 3. That gives six to nine wheels per stack. Before
   this pass there were about 59 fill wheels, and both racks were the same.
4. **Runtime (`background.ts`, `instancing.ts`):**
   - The loose wheels get their tilt (instance matrix) and tone (new `InstanceOpts.colour`, three's
     `instanceColor`).
   - The rack's wheel mesh gets the same per-wheel tone as a vertex colour. The colour is computed at
     load from the vertex positions (`bakedWheelAt`; checked on the shipped file: 72 wheels at lod0 and
     lod1, 108 vertices each, no vertex unassigned).
   - That mesh is drawn with its own runtime material, the library alias
     `mat.cast_iron_machined_stock` (same slot, `vertexColors` on).
   - The `.glb` is not touched, so the background bake check still matches. The stand-in warm-up goes
     through the same code, so the vertex layout is the same as the real one.
5. **Tone:**
   - 0.70 to 1.00 for 85 % of wheels, 0.45 to 0.65 for 15 %, and a warm shift of up to 4 %.
   - Mean 0.818 over the 72 baked wheels.
   - The mean albedo of the stacks therefore falls by about 18 % against the slot, which is still
     inside the range from clean iron (0.512) to oiled small parts (0.10, `mat.cast_iron_machined_small`).
6. **Low tier:** the loose wheels are not drawn on the low tier. The fill was not drawn there either
   (2 placements, under `CLUTTER_MAX`), and neither is the rack. The low tier's draw calls do not change.

## 4. Limits

- The six baked wheels per stack stay where the rack's mesh has them: same alternating offset and
  facets, no tilt. Only their tone varies. The rack's mesh is shared by both placements, so their
  baked wheels show the same tone pattern (the loose wheels differ). The only way to remove both limits
  is to take the wheels out of `prop.bg.rack_flywheel` and re-bake the bg atlas. Not done here.
- The bg atlas and line AO B were baked with the fill as an occluder. The loose wheels stand where its
  upper wheels stood, but with fewer wheels. The bake check uses file hashes only and still matches. A
  later re-bake would take the new wheels as occluders.
- The debug-white light test multiplies by the tone on these wheels.
- No crate has lids off. These are flywheels.

## 5. Measured

Renders on f1a24296 (high tier, WebGPU, seed 1, t 1800, tree clean): `renders/dev/mach/stacks/`. Main side:
the round-18 renders (7f9a5f23; main 11e3f81c changes only docs and renders since). Every state hash is equal.

| View | Draws main -> mine | Triangles main -> mine |
|---|---|---|
| R001 A | 397 -> 397 | 1,246,470 -> 1,246,470 (0) |
| R002 B | 514 -> 514 | +56 |
| R003 B | 394 -> 394 | 0 |
| R004 B | 485 -> 485 | -1,136 |
| R108 A | 522 -> 522 | 0 |
| R110 B | 567 -> 565 | -2,516 |
| R111 B | 541 -> 541 | +168 |
| R112 B | 520 -> 520 | +168 |
| R004 B colour | 481 -> 481 | -1,136 |
| W06 B | 463 -> 463 | +112 |
| W08 B | 428 -> 428 | -928 |

Draw calls do not change, except R110, which has 2 fewer. Triangles change by -2,516 to +168. No uncapped
frame-time run was made (not allowed in this brief).

Pairs I opened (main left, mine right): `renders/dev/mach/stacks/pairs/*_main_mine.jpg` (all eight
plates) and the stack crops `R004_colour_stacks_crop.jpg`, `W06_stacks_crop.jpg` and `W08_stacks_crop.jpg`.

- At R004, W06 and W08 the stacks now differ in height from stack to stack and from rack to rack.
  Open space shows under the boards, and the wheels on top are turned and stand out of line.
- Wheel tones vary. On the photo plate R004 the stack wall is darker and broken where it was an even
  pale block.
- The other seven plates show no visible change: the stacks are not in frame, or only far and small.
- A tell remains at W06 and W08: the wheel outlines still read as polygons, not circles, at middle
  distance (lod1 has 9 sides). I did not check the cause in the shading. The baked rack's facets cannot
  be changed without a re-bake.

Checks: `npm run typecheck` 0; `npm test` 100 files, 1,070 passed, 6 skipped; `npm run tour:hash`: the
approval still covers the waypoints; `npm run score -- --skip-ui`: check 1 82.4, check 3 99.7, check 7
100, leakage 0 hits (2 allowlisted); `check:ui` 13/13, console errors 0; `check:photo` curve 20/20, R001, R003 and R004 fixed points 0.999 to 1.04, exit FAIL only for R108's stale reference (as on main, QA round 18 line 441); `check_lod_uv2` 119 assets,
0 fail; camera clearance OK (strict).
