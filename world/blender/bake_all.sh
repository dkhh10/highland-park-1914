#!/bin/sh
# Lighting bake, pass 4: one Blender process per bake part, run one after the other (memory: the
# pass-3 single-process bake peaked at 15.1 GB against the 8 GB instruction, D017 item 4). Each
# part holds only its own targets as real per-instance geometry; everything else is linked
# (shared mesh data). Peak memory per process is recorded by /usr/bin/time -l in
# build/light/time_<part>.txt and copied into shop_se.lightmap.json (peakMemory_GB) by
# light_finalize.py. Run from the repository root:
#
#     sh world/blender/bake_all.sh [part ...]        (default: every part)
#
# Named parts are a partial bake: light_finalize.py --parts replaces only those parts' records
# (light pass 24). inst@<state>, inst and instenc must be named together (they are one part).
#
# Machine limit: at most two Cycles bakes project-wide; this script runs one at a time.
# light-rebake53: every Blender process runs with -t 4 (HP_BLENDER_THREADS; machine load rule, 2026-12-21).
# Light pass 47: after the parts and the finalize, the floor reflection table is regenerated when needed
# (world/blender/floor_refl.sh, about 62 min; see the end of this script).
set -e
# Cycles (Metal) grows its pool of integrator states to fill the free unified memory: 5.3 GB of
# path states on this 24 GB Mac, a process footprint of 8.6-10.3 GB per part even with the split.
# Capped at 2M states the shell part's footprint is 2.7 GB at the same speed (measured 2026-12-10).
export CYCLES_CONCURRENT_STATES_MAX=2097152
# bake 15 (D062 item 1): the inst part is three kinds of process: inst@A and inst@B (the rects of the
# env instances of one state each), inst (the AB rects, raw result to build/light) and instenc (no
# scene, no Cycles: adds the state crops in and encodes the atlas). Bake 14 did all of it in one
# process and peaked at 7.93 GB. The state tags are those of plant.json (Instance.state); instenc
# refuses to encode if a state that has tagged instances was not baked.
# bake 17 (D077 item 2): probes@A and probes@B are the per-state line probes (dense grid over the
# magneto line, baked with the state's line, furniture and proxy men present; light_pass.py
# bake_line_probes), one process each.
# light-season54 (D237 ruling 5): floorline@A and floorline@B (the per-state floor inside the line rect, light pass 35e)
# are default parts: a full finalize built without their fragments dropped the floorLine record (light_finalize.py now
# also refuses that, see its merge()).
PARTS="${*:-floor shell inst@A inst@B inst instenc bg probes lineao probes@A probes@B floorline@A floorline@B}"
mkdir -p build/light
# light-glazing55 (D238 addendum): the material inputs this bake reads (library.json without prose, gen_textures.py);
# a full light_finalize.py copies them into the bake record (materialInputs), check_bake_inputs.ts compares them
npx tsx world/tools/check_bake_inputs.ts --material-digest > build/light/material_inputs.json
npx tsx world/tools/expand_instances.ts
# pass 5: the bake reads the slot textures from build/tex (gen_textures.py); a fresh tree has none,
# so they are generated first (deterministic: the shipped assets/tex files come out unchanged
# unless world/materials/library.json changed)
/usr/bin/time -l blender -b --factory-startup -t "${HP_BLENDER_THREADS:-4}" --python-exit-code 1 -P world/materials/gen_textures.py \
  > build/light/log_textures.txt 2> build/light/time_textures.txt || { tail -30 build/light/log_textures.txt; tail -30 build/light/time_textures.txt; exit 1; }
grep -E "peak memory footprint" build/light/time_textures.txt
for p in $PARTS; do
  echo "=== bake part $p"
  # bake 14 (D057 item 2): the inst part (4096^2 atlas, every baked env instance as real geometry,
  # plus two per-state passes) peaked at 8.66 GB footprint in bake 13 against the 8 GB limit.
  # First try: 1M states and a 256 px tile: 8.39 GB, peak during the per-state passes (light_pass.py
  # now spills the AB result to disk during those). Now 512k states and the 256 px tile;
  # the other parts keep 2M states and the 512 px tile of shop_se.json.
  STATES=2097152; TILE=""
  case "$p" in inst|inst@*) STATES=524288; TILE=256;; esac
  CYCLES_CONCURRENT_STATES_MAX=$STATES HP_BAKE_TILE_PX=$TILE \
  /usr/bin/time -l blender -b --factory-startup -t "${HP_BLENDER_THREADS:-4}" --python-exit-code 1 -P world/blender/light_pass.py -- --bake-part "$p" \
    > "build/light/log_$p.txt" 2> "build/light/time_$p.txt" || { tail -30 "build/light/log_$p.txt"; tail -30 "build/light/time_$p.txt"; exit 1; }
  grep -E "memory .*peak so far" "build/light/log_$p.txt" | tail -12 || true
  grep -E "maximum resident set size|peak memory footprint" "build/light/time_$p.txt"
  grep -E "bake part .* done" "build/light/log_$p.txt" || true
done
BPY=$(ls -d /Applications/Blender.app/Contents/Resources/*/python/bin/python3* 2>/dev/null | head -1)
if [ $# -gt 0 ]; then
  # light pass 24 (D122 ruling 1a): a partial bake writes only the records of the parts it baked
  "${BPY:-python3}" world/blender/light_finalize.py --parts "$(echo $PARTS | tr ' ' ',')"
else
  "${BPY:-python3}" world/blender/light_finalize.py
fi
# light pass 47 (D206 ruling 2): the floor reflection table (assets/light/shop_se.floorRefl.bin) is a derived output of
# the coarse probes, the floor mask, the layout and the baked assets; the runtime switches it off when any of them no
# longer matches its record, and a full finalize drops its record. So it is regenerated here, never by hand:
#  - whenever the coarse probes part was baked (its SH is the table's M term), and
#  - whenever its recorded inputs no longer match after this run (a floor, bg, shell or inst re-bake, a full finalize).
# The per-state line probes (probes@A, probes@B) are not an input (the panoramas are path traced, M reads the coarse SH
# only), so they alone do not trigger it. Cost: about 62 min of one Cycles process (three panorama runs, peak 3.6 GB;
# light pass 46: 819 + 1,441 + about 1,450 s) plus a minute or two of numpy (world/blender/floor_refl.sh).
# HP_SKIP_FLOORREFL=1 skips it and FAILS this script (exit 3) after the bake is written, so a skip is never silent.
FREFL=""
for p in $PARTS; do
  case "$p" in probes) FREFL="the probes part was baked";; esac
done
if [ -z "$FREFL" ] && ! npx tsx world/tools/check_bake_inputs.ts --only floorRefl > build/light/floorrefl_check.txt 2>&1; then
  FREFL="its recorded inputs no longer match (build/light/floorrefl_check.txt)"
fi
if [ -n "$FREFL" ]; then
  if [ "${HP_SKIP_FLOORREFL:-}" = 1 ]; then
    echo "!!! FLOOR REFLECTION TABLE NOT REGENERATED (HP_SKIP_FLOORREFL=1): $FREFL." >&2
    echo "!!! The runtime leaves the table off (plain SH floor specular) and check_bake_inputs fails until" >&2
    echo "!!! sh world/blender/floor_refl.sh has run (about 62 min of one Cycles process)." >&2
    exit 3
  fi
  echo "=== floor reflection table: $FREFL; regenerating (about 62 min of one Cycles process)"
  sh world/blender/floor_refl.sh
fi
# expand_instances.ts and build_env.py (run inside every part) write their intermediates (instance
# lists, raw .glb exports, tris.json, uv2_report.json) under build/ (world/tools/build_paths.ts,
# world/blender/build_paths.py), outside the trees the leakage scan reads (D017 item 5): nothing
# to clean up here.
