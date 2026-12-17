#!/bin/sh
# Light pass 35e: diagnostic bake of the AB instance atlas (part inst) at low samples, raw results (DIFFUSE incl.
# coverage alpha, AO, POSITION, NORMAL) kept in build/p35e/raw_<tag>. Does not touch assets/ (part inst writes only
# build/light); build/light/part_inst.json is saved and restored.  sh diag_inst.sh <tag> [light_pass.py args]
# Log build/p35e/<tag>.log, last line "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35e"
cd "$W" || exit 1
TAG=$1; shift
L=build/p35e/$TAG.log; echo $$ > build/p35e/$TAG.pid; echo "start $(date) args $*" > $L
cp build/light/part_inst.json build/p35e/part_inst.saved.json
rc=0
CYCLES_CONCURRENT_STATES_MAX=524288 HP_BAKE_TILE_PX=256 /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 \
  -P world/blender/light_pass.py -- --bake-part inst "$@" > build/p35e/$TAG.blender.log 2> build/p35e/$TAG.time.txt || rc=1
grep -E "peak memory footprint" build/p35e/$TAG.time.txt >> $L
grep -E "bake .* (DIFFUSE|AO|POSITION|NORMAL)|done" build/p35e/$TAG.blender.log >> $L
mkdir -p build/p35e/raw_$TAG && mv build/light/inst_AB_*.npy build/p35e/raw_$TAG/ 2>/dev/null
cp build/light/part_inst.json build/p35e/raw_$TAG/ 2>/dev/null
cp build/p35e/part_inst.saved.json build/light/part_inst.json
echo "exit $rc" >> $L
