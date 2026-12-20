# Light pass 45: foot-traffic wear from both states; the floor mask as a hashed bake input; shell and inst re-bake

Branch `light-pass45` from main cc72f3ca (D200 queue, three lighting items). Reference: our own scene (D082, D165).
Scripts: `renders/dev/light/pass45/scripts/`. Renders: `renders/dev/light/pass45/`.

## 1. Foot-traffic wear: the union of State A and State B men

Pass 43 drew foot wear only for background men standing in both states. Since D199/D200 every piston-bench crew is
one state (old style 14 a bench in A, new style in B), so the wear round the two benches had gone.

**Choice: union** (`library.json grimeModel.floorMask.footTraffic.states = "union"`; `light_pass.py floor_mask`).
- The floor atlas is one atlas for both states (part `floor`; only the line rects have per-state atlases), and the
  floor material is at the 16-texture limit. A per-state mask would need a texture swap on the state switch and,
  to stay a consistent bake input, a per-state floor bake. Not justified for a 0.05 % change of the mask.
- Physically, wear is a long-term mark of the boards. The two benches stood in both states (D199 ruling 1). The
  old-style crews worked them from 1910 to the turn of 1913/14, so their wear is still in the boards under the
  April 1914 crews. For State B the union is the physical answer, not a compromise.
- The cost falls on State A: the B-only standing places (the six men of `r003_bench` by magneto line B, the two
  inspectors, the R006 elevator man) also carry wear in September 1913. The shared mask already does the same with
  line B's oil band, stations and aisles.
- The one-state men are passed after the others, so the generator's draws (seed 1943) for the AB men and the
  stations do not move.

Mask change (the bake's floor part on the merged tree, against main 109ac8b6's mask, which equals cc72f3ca's):
R changed on 0.048 % of texels (mean 9.51 -> 9.53 of 255), G 0.037 % (2.42 -> 2.44), B unchanged, all inside the
window round the two benches (atlas rows 2559-2731, columns 885-1123). R falls by up to 74 levels on a few texels:
the standing grime of block G and the tote, moved by mach-blockg, not the wear term (which only adds). File
279,340 -> 281,172 bytes (+1,832, loaded before the first view). Generator log: 178 standing places (51 one-state
men: A 31, B 20), 88 rows, 47 row-lane segments.
Plan: `renders/dev/light/pass45/mask_plan_main_branch.png` (main | branch; men red A, blue B, green AB).

## 2. The floor mask as a hashed bake input (D198 gap)

The mask is the floor's albedo in the bounce of every part, so a mask changed after the bake is a stale bake.
- **Bake side** (`light_pass.py floor_mask_input`): each part's fragment records `floorMaskInput.pixelSha256`,
  the SHA-256 of the mask's RGB bytes (uint8, file rows top first) it was baked with. The inst@<state> crops record
  it too, and instenc refuses a crop baked with another mask.
- **Record** (`light_finalize.py`): `floorMask.bakedWith[part]` per part (kept across partial runs, like the other
  per-part records), `floorMask.sha256` (the shipped webp's bytes) and `floorMask.pixelSha256` (its decoded pixels).
  Nothing else is rehashed; a part baked with another mask stays visibly stale and finalize prints a warning.
- **Rule** (`world/src/lit/bakeCheck.ts checkFloorMaskInput`, one rule for runtime and offline): the loaded mask
  file must be the recorded one, and every part that reads the mask must have `bakedWith` equal to `pixelSha256`.
  Mask-reading parts are read from the record: floor, shell, inst, bg, floorline@<state>, probes,
  probes@<state>. Part lineao is ambient occlusion only (no albedo) and is not required.
- **Runtime sidecar**: `Lighting` hashes the mask bytes as fetched (`floorMaskSha`), `buildEnv` awaits it before
  `verifyBake`, and a mismatch rejects the bake (probes only), all or nothing as for a stale .glb. The sidecar's
  `lighting.bake.floorMask` reports the file and per-part result.
- **Offline**: `npx tsx world/tools/check_bake_inputs.ts` counts every recorded input (env glbs, bg glbs, line-probe
  files and inputs, floor mask file and parts) and exits 1 on any stale one; `world/test/bakeInputs.test.ts` fails
  on a stale shipped mask (as `lineProbes.test.ts` does for the line probes).
- Consequence: a mask-only change (as passes 40 and 43 shipped) now needs a re-bake of every mask-reading part.

Not covered: the John R room's own mask (`johnr_fa.floor_mask.webp`, `roomLight.ts`), a separate bake.

## 3. Re-bake

On `crowd-r35b` 4f23894d (main 109ac8b6 + mach-blockg + crowd-r35/r35b), merged into this branch (acd01de5):
`sh world/blender/bake_all.sh floor shell inst@A inst@B inst instenc bg probes lineao probes@A probes@B floorline@A
floorline@B`, one part at a time, partial finalize of all ten parts. Every mask-reading part had to go: the mask
changed, and the bench removal of D200 and the mach-slide / mach-blockg moves change the occluders of shell and inst
(D200 G5). Times (s): floor 1190, shell 57, inst@A 412, inst@B 392, inst 2193, instenc 93, bg 3493, probes 295,
lineao 10, probes@A 326, probes@B 325, floorline@A 234, floorline@B 229 (about 2 h 30 min). Peak footprint 7.07 GB
(inst), under 8 GB; the other parts 2.9-6.2 GB.

Input hashes (`npx tsx world/tools/check_bake_inputs.ts`): **70 of 70 match**: env 10/10, bg 42/42 (39 before; new
`prop.bg.oil_box`, `prop.bg.wip.piston_pin_out`, `prop.bg.wip.piston_pins`, `prop.bg.wip.rods`; gone `prop.bg.wip.pr_pile`), line probes 8/8, floor mask 10/10 (the file and nine mask-reading
parts). The Blender pixel digest (`floor_mask_input`, via `load_np`) and Pillow's of the same PNG agree
(7896d789...). Not regenerated: `shop_se.floorRefl.bin` (light pass 38's table from the coarse probes; D200 did
not regenerate it either). Lead's note: the bake check cannot see a moved placement (see section 6).

## 4. Renders

photo1914, t 1800, high, WebGPU, 1600 px; main = detached tree of 109ac8b6; branch = this branch after the bake.
`renders/dev/light/pass45/pairs/` (main | branch, `pairs.json`), crops `renders/dev/light/pass45/crops/` (colour,
main above, branch below; free camera 11 ft up, looking north and down at the south row of each bench: South Bench
pose 168.554,3.353,-37.948,0,-1.1442,60; North Bench 174.955,3.353,-41.300,0,-1.1442,60; both states).

Main 109ac8b6 against the branch mixes in the merged content (mach-blockg's block, tote and loads, crowd-r35's
re-stood inspectors), so a third tree, crowd-r35b 4f23894d with its old bake, separates this pass's effect
(`renders/dev/light/pass45/prebake/`):

| view | main -> branch mean, % px > 10 | 4f23894d -> branch mean, % px > 10 |
|---|---|---|
| R001 A | 73.84 -> 73.82, 0.89 | 73.81 -> 73.82, 0.10 |
| R002 B | 32.65 -> 32.68, 0.33 | 32.68 -> 32.68, 0.00 |
| R003 B | 28.69 -> 28.72, 0.81 | 28.71 -> 28.72, 0.00 |
| R004 B | 40.05 -> 40.18, 1.00 | 40.00 -> 40.18, 0.15 |
| R108 A | 38.39 -> 38.39, 0.04 | 38.40 -> 38.39, 0.00 |
| R110 B | 35.50 -> 37.36, 18.5 | 37.32 -> 37.36, 0.45 |
| R111 B | 38.83 -> 40.55, 13.8 | 40.01 -> 40.55, 1.03 |
| R112 B | 34.04 -> 36.19, 13.6 | 36.17 -> 36.19, 0.04 |
| crop South A | 45.99 -> 47.35 | 45.91 -> 47.35, 5.9 |
| crop South B | 43.83 -> 46.11 | 44.35 -> 46.11, 9.8 |
| crop North A | 47.75 -> 49.41 | 47.71 -> 49.41, 3.0 |
| crop North B | 40.99 -> 42.92 | 41.71 -> 42.92, 3.0 |

Every sidecar (main, 4f23894d, branch) reports the bake and the bg bake `verified`; the branch's sidecars report
`floorMask.file` `match`. The R110-R112 change against main is the merged content (block G, loads, inspector), not
this pass (0.04-1.0 % of pixels against 4f23894d).

What the crops show (opened at full size): dark trodden stains round the men's feet, and behind each row a lane of
lighter, scuffed boards where pass 43's worn grain (G) lands on dry boards. The floor atlas there is unchanged
(decoded light at the two benches' open floor 0.98-1.02 of 4f23894d's), so the lighter lane is the material: the
runtime's wear term is a screen blend (`lit.ts`, `wearLighten` x wear), and the row lane carries wear 0.35 with oil
0.2. Bottom third of each crop: South A 57.3 -> 61.1, South B 57.8 -> 61.6, North A 56.3 -> 60.0. No pale artefacts on
oiled boards (worn grain is scaled down by oil, pass 43). Bench tops are a little lighter after the bg re-bake (the
old bake predated mach-blockg's moves). No Cycles path trace was run in this pass: the change is a material change
seen by runtime and path trace alike (pass 43 measured bands moving by <= 0.02 for the same kind of change), and the
floor atlas does not move.

## 5. Checks (branch head)

| check | result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npx vitest run` | 103 files, 1111 passed |
| `npm run check:ui` | 13/13; console 0, page errors 0; frames > 100 ms 2 of 3,390 incl. loads (0 excl.), max 116.7 ms |
| `npm run tour:hash` | 5e1760b2...7e04 (unchanged) |
| `npm run score -- --skip-ui` | check 1 82.4, check 3 99.7, check 7 100; leakage 0 hits, 2 allowlisted |
| `npm run check:photo` | curve PASS 20/20; fixed points FAIL only on R108 (stale reference, known). Branch / main: R001 0.971-1.079 / 0.959-1.103; R003 0.993-1.056 / 1.005-1.063; R004 0.978-1.077 / 0.959-1.088 |
| `npx tsx world/tools/check_bake_inputs.ts` | 70 of 70 match |

Runtime cost: one SHA-256 of the 281 kB mask per load (WebCrypto, off the render path) and an await before the
bake check; no shader change, no new fetch. D171 not run.

## 6. Proposal (not built): detect moved placements

The bake check matches asset hashes and rect ids, so a placement moved, turned or re-tagged after the bake passes.
Proposal: each part's fragment records a **layout digest** of what its scene placed: SHA-256 over the canonical
list (id, asset, X, Y, Z rounded to 0.001 ft, rotZ to 0.01 deg, scale, state) of the background placements, the
dressing instances and the expanded env instances (the same lists `light_pass.py` reads from
`background_se.json`, `dressing_instances.json`, `env_instances.json`). Finalize keeps it per part
(`layout.bakedWith[part]`, as `floorMask.bakedWith`). Offline, `check_bake_inputs.ts` recomputes it from the files.
At runtime the background layer and the instance expansion are already in memory, so the same digest is cheap to
compute (a few thousand placements) and goes through `checkBake` as one more input. Because a moved placement
changes the light on its neighbours too, all or nothing is right, as for the mask. Cost: any layout edit then needs
a re-bake of every part whose scene holds it, which is the honest rule but makes layout-only passes as expensive as
this one.

