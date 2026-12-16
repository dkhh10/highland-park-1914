#!/bin/sh
# Light pass 34: one detached path-trace job (one Blender process). Run from anywhere:
#   sh renders/dev/light/pass34/scripts/pt_run.sh <tag> <cams> <samples> <width> [prep] [--man X,Y,Z,yaw --man-albedo A]
# Log build/p34/<tag>.log (first line "start ..", last line "exit N"), pid build/p34/<tag>.pid.
# "prep" first runs expand_instances.ts and gen_textures.py (the bake scene's inputs, git-ignored).
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad7301019ee019eb9"
cd "$W" || exit 1
TAG=$1; CAMS=$2; SPP=$3; WID=$4; shift 4
L=build/p34/$TAG.log
mkdir -p build/p34
echo $$ > build/p34/$TAG.pid
echo "start $(date) cams $CAMS spp $SPP width $WID args $*" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
export P34_PT=build/p34/pt
if [ "$1" = "prep" ]; then
  shift
  npx tsx world/tools/expand_instances.ts >> $L 2>&1 || { echo "exit 11" >> $L; exit 11; }
  /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/materials/gen_textures.py > build/p34/$TAG.gentex.log 2>&1 || { echo "exit 12" >> $L; exit 12; }
  grep -E "peak memory footprint" build/p34/$TAG.gentex.log >> $L
fi
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass34/scripts/pt34.py -- --p34cams $CAMS --samples $SPP --p34width $WID "$@" > build/p34/$TAG.blender.log 2>&1
rc=$?
grep -E "p34 render|peak memory footprint|maximum resident" build/p34/$TAG.blender.log >> $L
echo "exit $rc" >> $L
