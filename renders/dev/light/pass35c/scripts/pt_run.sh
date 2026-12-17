#!/bin/sh
# Light pass 35c: pass 34's pt34.py (unchanged) on this tree, with D178 (flash lamp 0.30 m clear of the static scene) and the corrected flash (near-plane
# mirror, white). sh pt_run.sh <tag> <cams> <samples> <width> [pt34 args]. Output build/p35c/pt.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35c"
cd "$W" || exit 1
TAG=$1; CAMS=$2; SPP=$3; WID=$4; shift 4
L=build/p35c/$TAG.log
echo $$ > build/p35c/$TAG.pid
echo "start $(date) cams $CAMS spp $SPP width $WID args $*" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
export P34_PT=${P34_PT:-build/p35c/pt}
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass34/scripts/pt34.py -- --p34cams $CAMS --samples $SPP --p34width $WID "$@" > build/p35c/$TAG.blender.log 2>&1
rc=$?
grep -E "p34 render|near-plane|peak memory footprint" build/p35c/$TAG.blender.log >> $L
echo "exit $rc" >> $L
