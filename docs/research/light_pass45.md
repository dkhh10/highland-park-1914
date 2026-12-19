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

Mask change (`--mask-only`, re-encoded lossless as `light_finalize.py` does), against main cc72f3ca's shipped mask:
R changed on 0.048 % of texels (mean 9.51 -> 9.53 of 255), G 0.036 % (2.42 -> 2.44), B unchanged; increases only, all
inside the window round the two benches (atlas rows 2559-2731, columns 885-1123). File 279,340 -> 281,054 bytes.
Generator log: 178 standing places (51 one-state men: A 31, B 20), 88 rows, 47 row-lane segments.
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

(filled after the bake)

## 4. Renders

(filled after the renders)

## 5. Checks

(filled after the checks)
