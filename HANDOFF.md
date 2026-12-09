# Handoff: background layer (D014), environment builder, suspended 2026-12-09

Branch fast-forwarded to main 6e98b3d before work.

## Done
- `world/blender/build_env.py`: `main()` guarded by `if __name__ == "__main__"` so the toolkit can be imported (no geometry change).
- `world/blender/build_background.py` (new): builds 10 background assets with lod0/1/2, sockets, UV2 via build_env's packer/checker, glTF extras `simulated: false` + photoRefs:
  mach.bg.lathe, mach.bg.drill_press, mach.bg.miller, mach.bg.chain_elevator (R006, state B, post-B),
  prop.bg.bench_flat (14 x 4 ft, vises 60 in: S001 pp.106/109), prop.bg.bench_motor, prop.bg.wip.cylinder_block,
  prop.bg.rack_stock, prop.bg.rack_flywheel (R004, state B), prop.bg.pile_castings.
  Last run (before the beam fix below): all 10 pass the UV2 check; lod0 triangles 224 to 5532. Runs in about 5 s.
  Raw exports go to git-ignored `assets/*/src/`, report to `assets/prop/src/background_build.json`.
- Finding (measured): `build_env.MB.beam` winds faces inward (signed volume of a unit beam is -0.25; boxes, cylinders, tubes, prisms are outward). Fixed only inside build_background.py by a subclass; the environment's own beams (21 call sites + ibeam) need the same fix together with a lightmap re-bake. Report to lead and lighting agent.
- W09 diagnosis (not yet written anywhere else): plant.json girder underside 10 ft, top 11.5 ft, valley 13, ridge 20. W09 (Z 15) and W03 (Z 14) sit above the girders inside the sawtooth roof volume, so the waypoints are wrong, not the roof. Proposal for the frontend/lead: raised views at Z 8 ft (man on a box, as R110) and mid-bay Y (e.g. W09 at Y 171.5). Girder depth 18 in (15-24 est.) unchanged; the W03 "girder at eye height" follows from the camera height.

## Half-done / not started
- Re-run build_background.py after the beam fix (not yet re-run).
- `world/tools/pack_background.ts` (new, not written): model on pack_env.ts; pack my ids only, manifest entries with simulated:false, layer "background", sockets_m, lightmapUV2, lodNote; keep other entries, sort by id.
- `world/tools/make_background.ts` (new, not written) to generate `world/layout/background_se.json` (schema "background/0.1", header describing fields; assets[], placements[], men[] all with simulated:false, photo id, confidence; ids "bg.*"; no station ids). Planned placements (plant feet):
  - machines under the dressing's d14 belt ends on shaft rows Y 181.5 and 201.5 (end = belt X, row +/-2 ft, Z 4; rotZ 180 if end north of row), socket "belt" on the belt end, collision checks vs columns, other belts, other machines; operators at ~40 % (work.generic.h35, man rotZ = machine rotZ + 180).
  - north bench row Y 167 at X 532.6, 552.5, 572.3 (AB), men N side facing S (rotZ 0) and S side (rotZ 180).
  - State A line-2 men at Y 157.5, X 512/520, rotZ 180.
  - south piston benches Y 131.5 at X 532.6/552.5/572.3/592.2, 3 men per side (Y 128.25 rotZ 180, Y 134.75 rotZ 0); motor benches Y 111.5 at X 532.6/552.5 with 3 cylinder blocks each.
  - R006 (state B, flagged post-B): pipe line prop.line.pipe_bench_20ft at X 571, Y 101 rotZ 90; elevator foot (577, 109.5) rising +Y, set ELEV top_z 11.9 and chute_len 18 (clears girder row 121.5 and frame chords); man at (573.5, ~111) rotZ -90 near the pedal; pile at (573.8, 104.5) rotZ 90.
  - R004 (B): rack_flywheel at (583.5, 159.0), (590.5, 159.0), (597, 165.5).
  - stock racks (512.8, 126), (592.2, 124); totes, barrels, hand trucks near benches.
  - idle-safe clips only: idle.stand, work.generic.h35, fasten.wrench.h35, place.small_part.h35 (loop, flowDependent false). Man asset faces plant -Y at rotZ 0.
  - per-camera frustum counts of objects and men printed by the generator.
- `world/test/background.test.ts`: every entry simulated:false, photo id in photo_index, no station/sim link, assets in manifest, no overlap with the line envelope X 518-606 Y 147-157.
- Render: `world/blender/render_background.py` using build_env (build_assets, place_instances, place_dressing, place_line, Eevee) + layer + men (char glb imports with actions work in Blender 5.3; hide pieces by TEXCOORD_1) into `renders/dev/env/`, side by side with photos; light not judged. Needs `npx tsx world/tools/expand_instances.ts` first.
- Note for machinery builder: 1913 rail pipe-leg bays 3.5 to 4.7 ft (D015, low-medium); do not edit their assets.
- Change requests (frontend): load background_se.json, inspector "not yet simulated", exclude from heatmap/utilisation, draw background men by placement (body override, clip). Lighting: new static assets need baking; beam winding fix in env.
- Then: npm test, npm run typecheck, commits with Co-Authored-By line.
