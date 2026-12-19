#!/bin/sh
# Light pass 38: pano38.py on this tree. sh pano_run.sh <tag> <panos> <samples> <width>   (env P38_PANO, P38_PROBESCENE, P36_NOFLOW)
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a867aff26813d1b02"
cd "$W" || exit 1
TAG=$1; PANOS=$2; SPP=$3; WID=$4
L=build/p40/$TAG.log
echo $$ > build/p40/$TAG.pid
echo "start $(date) panos $PANOS spp $SPP width $WID" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass40/scripts/pano38.py -- --samples $SPP --pano "$PANOS" --panow $WID > build/p40/$TAG.blender.log 2>&1
rc=$?
grep -E "p38 pano|peak memory footprint|Error|Traceback" build/p40/$TAG.blender.log >> $L
echo "exit $rc" >> $L
