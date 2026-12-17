#!/bin/sh
# Light pass 35d: the shop instance atlas only (inst@A, inst@B, inst, then instenc), as bake_all.sh runs those
# parts, with the raw results copied to build/p35d/raw_<tag> before instenc deletes them (noise analysis).
#   sh bake_inst.sh <tag> [extra light_pass.py args]   Log build/p35d/<tag>.log, last line "exit N".
# No finalize here (run light_finalize.py --parts inst@A,inst@B,inst,instenc separately).
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35d"
cd "$W" || exit 1
TAG=$1; shift
L=build/p35d/$TAG.log; echo $$ > build/p35d/$TAG.pid; echo "start $(date) args $*" > $L
rc=0
for p in inst@A inst@B inst; do
  CYCLES_CONCURRENT_STATES_MAX=524288 HP_BAKE_TILE_PX=256 /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 \
    -P world/blender/light_pass.py -- --bake-part "$p" "$@" > "build/light/log_$p.txt" 2> "build/light/time_$p.txt" || { rc=1; echo "FAIL $p" >> $L; break; }
  grep -E "peak memory footprint" "build/light/time_$p.txt" | sed "s/^/$p /" >> $L
  grep -E "bake part .* done|bake .* DIFFUSE|samples" "build/light/log_$p.txt" | tail -3 >> $L
done
if [ $rc = 0 ]; then
  mkdir -p build/p35d/raw_$TAG && cp build/light/inst_AB_*.npy build/light/inst_state_*.npz build/light/part_inst.json build/p35d/raw_$TAG/
  /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/blender/light_pass.py -- --bake-part instenc > build/light/log_instenc.txt 2> build/light/time_instenc.txt || { rc=1; echo "FAIL instenc" >> $L; }
  grep -E "peak memory footprint" build/light/time_instenc.txt | sed "s/^/instenc /" >> $L
fi
echo "exit $rc" >> $L
