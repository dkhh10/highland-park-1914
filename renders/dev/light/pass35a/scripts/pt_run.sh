#!/bin/sh
# Light pass 35a: one detached path-trace job (one Blender process), pass 34's pt34.py unchanged.
#   sh build/p35a/pt_run.sh <tag> <cams> <samples> <width> [prep]
# Log build/p35a/<tag>.log (first line "start", last "exit N"), pid build/p35a/<tag>.pid. Output build/p35a/pt.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35a"
cd "$W" || exit 1
TAG=$1; CAMS=$2; SPP=$3; WID=$4; shift 4
L=build/p35a/$TAG.log
echo $$ > build/p35a/$TAG.pid
echo "start $(date) cams $CAMS spp $SPP width $WID args $*" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
export P34_PT=${P34_PT:-build/p35a/pt}
if [ "$1" = "prep" ]; then
  shift
  npx tsx world/tools/expand_instances.ts >> $L 2>&1 || { echo "exit 11" >> $L; exit 11; }
  /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/materials/gen_textures.py > build/p35a/$TAG.gentex.log 2>&1 || { echo "exit 12" >> $L; exit 12; }
  grep -E "peak memory footprint" build/p35a/$TAG.gentex.log >> $L
fi
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass34/scripts/pt34.py -- --p34cams $CAMS --samples $SPP --p34width $WID "$@" > build/p35a/$TAG.blender.log 2>&1
rc=$?
grep -E "p34 render|peak memory footprint|maximum resident" build/p35a/$TAG.blender.log >> $L
echo "exit $rc" >> $L
