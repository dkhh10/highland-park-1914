#!/bin/sh
# light-glazing55 runbook (D238, D240 r2): the glazing / deck re-bake and what is measured after it.
# Run only while build/d171/LOCK names light-glazing55. Never more than 2 Cycles processes at once (this runs 2).
# Expected times from the rebake53 record (assets/light/*.lightmap.json timings_s, -t 4 per process):
#   shop_se, bake_all.sh default parts, one process at a time, in this order:
#     gen_textures ~1 min; floor 25.6 min; shell 1.3; inst@A 46.7; inst@B 39.4; inst 40.2; instenc 1.4; bg 67.6;
#     probes 4.0; lineao 0.2; probes@A 5.9; probes@B 6.1; floorline@A 4.4; floorline@B 4.4   = 4.1 h of parts
#     then light_finalize.py (full; writes materialInputs from build/light/material_inputs.json) ~2 min,
#     then floor_refl.sh (probes were baked) ~62 min                                          => shop about 5.2 h
#   John R (bake_johnr.sh: floor 1.9, shell 6.8, inst 53.4, probes 2.7 min) in parallel     => about 1.1 h
#   rebake53 took 5.9 h wall for the same set on a loaded machine; plan 5.5-6.5 h.
# Why every part: the deck, wall-band and glass slots and the regenerated textures are seen by every bounce, so no
# part's record stays valid (check_bake_inputs marks the whole bake stale through the material lines).
# Peak footprints in rebake53: inst@A 6.3 GB, inst 6.5 GB, bg 5.7 GB; with John R inst in parallel stay under ~13 GB.
set -e
W=$(git rev-parse --show-toplevel); cd "$W"
G=renders/dev/light/glazing55; mkdir -p "$G"
uptime | tee "$G/uptime_bake.txt"
# 0. guard: the patch is applied and the record is stale (expected: material 0 of 2)
npx tsx world/tools/check_bake_inputs.ts | tail -4 || true
# 1. bakes: shop (all default parts incl. floorline@A/B, then finalize and floor_refl.sh) || John R
( sh world/blender/bake_all.sh > build/light/glazing55_bake_all.log 2>&1; echo "shop exit $?" >> "$G/bake_status.txt" ) &
( sh world/blender/bake_johnr.sh > build/light/glazing55_bake_johnr.log 2>&1; echo "johnr exit $?" >> "$G/bake_status.txt" ) &
wait
cat "$G/bake_status.txt"
# 2. bake inputs: must be all match again (material 2 of 2)
npx tsx world/tools/check_bake_inputs.ts | tee "$G/check_bake_inputs.txt"
# 3. after the bake, by hand in this order (each needs the LOCK; one GPU job at a time):
#   a. build:env if any glb was rebuilt (none expected), tests: npm run -s typecheck; npx vitest run --maxWorkers=2
#   b. plates main vs branch:  sh $G/scripts/render_plates.sh main $G/main ; sh $G/scripts/render_plates.sh "$W" $G/branch
#      pairs and per-view mean print level, % pixels > 10 levels:  npx tsx $G/scripts/pairs.ts main branch
#      far field (> 15 m), main vs branch:  OUT=$G/farfield_mean.json npx tsx $G/scripts/farfield_mean.ts $G/main $G/branch
#   c. daylight factor, a TYPE CHECK only (period 2-10 % roof-lit, 1.5 % at the work; nothing adjusted afterwards):
#      <blender python> $G/scripts/daylight_factor.py   (reads the shipped probes; no render)
#   d. check:photo references re-rendered on the new bake (D225): npx tsx $G/scripts/refs_from_webp.ts, then
#      blender -b --factory-startup -P world/blender/light_pass.py -- --render --preview --only R001,R003,R004, then
#      npm run -s check:photo (R108 stays stale until Dennis re-picks)
#   e. npm run -s check:ui
#   f. D171 with a control, valid only if the M/N control means agree within +-0.15 ms (D239 r4): sh $G/scripts/d171_pair.sh l0
#   g. floor terms re-measured (texture means changed for deck and glass only; the floor's must be unchanged):
#      npx tsx world/tools/tex_means.ts ; npx tsx world/tools/floor_albedo.ts
echo "bake step done; continue with step 3 by hand"
