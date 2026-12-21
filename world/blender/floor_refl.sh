#!/bin/sh
# Light pass 47 (D206 ruling 2): regenerate the floor reflection table (assets/light/shop_se.floorRefl.bin and its
# record floorRefl in assets/light/shop_se.lightmap.json) with light pass 38's method as light pass 46 ran it. The table
# is a derived output of the bake: its record names the probes' SH, the SH window, the floor mask, the layout and the
# bake's asset hashes, and the runtime and world/tools/check_bake_inputs.ts switch it off when any of them changed. So it
# must follow every probes re-bake (and any mask, layout or asset change). bake_all.sh calls this script; by hand:
#
#     sh world/blender/floor_refl.sh          (repository root, AFTER light_finalize.py: it reads the new record)
#
# Steps, one Cycles process at a time (machine limit: two Cycles bakes project-wide; this is one):
#   1. floorrefl_pano.py, the coarse probe bake's scene (P38_PROBESCENE=1), state A: 324 panoramas
#      (light pass 46: 819 s, peak 3.06 GB)
#   2. floorrefl_pano.py, the reference scene with state A's line (pass 46: 1,441 s, peak 3.57 GB)
#   3. the same with state B's line (pass 46: about 1,450 s, peak 3.24 GB)
#      => about 62 min of Cycles on this Mac (pass 46: 3,710 s for the three runs)
#   4. floorrefl_table.py on ps/ and ref/ (numpy, no Cycles; T and M per probe)
#   5. floorrefl_hybrid.py: writes the table and the record with its inputs
#   6. check_bake_inputs.ts --only floorRefl: the new record must match (exit 1 otherwise)
# Outputs under $HP_FREFL_DIR (default build/light/frefl): panorama npz files, logs, hybrid_stats.json.
set -e
D=${HP_FREFL_DIR:-build/light/frefl}
BPY=$(ls -d /Applications/Blender.app/Contents/Resources/*/python/bin/python3* 2>/dev/null | head -1)
rm -rf "$D"
mkdir -p "$D/ps" "$D/ref"
pano() {   # pano <dir> <probescene 0|1> <state>
  echo "=== floor reflection panoramas: $1 state $3 ($(date))"
  CYCLES_CONCURRENT_STATES_MAX=2097152 P36_NOFLOW=1 P38_PANO="$D/$1" P38_PROBESCENE="$2" \
  /usr/bin/time -l blender -b --factory-startup -t "${HP_BLENDER_THREADS:-4}" --python-exit-code 1 -P world/blender/floorrefl_pano.py -- --samples 256 --state "$3" --panow 128 \
    > "$D/log_$1_$3.txt" 2> "$D/time_$1_$3.txt" || { tail -30 "$D/log_$1_$3.txt"; tail -30 "$D/time_$1_$3.txt"; exit 1; }
  grep -E "p38 frefl .* done" "$D/log_$1_$3.txt" || true
  grep -E "peak memory footprint" "$D/time_$1_$3.txt" || true
}
pano ps 1 A
pano ref 0 A
pano ref 0 B
"${BPY:-python3}" world/blender/floorrefl_table.py "$D/ps"
"${BPY:-python3}" world/blender/floorrefl_table.py "$D/ref"
HP_FREFL_DIR="$D" "${BPY:-python3}" world/blender/floorrefl_hybrid.py
npx tsx world/tools/check_bake_inputs.ts --only floorRefl
