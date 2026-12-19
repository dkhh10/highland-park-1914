#!/bin/sh
# Light pass 38: pano38.py on this tree. sh pano_run.sh <tag> <panos> <samples> <width>   (env P38_PANO, P38_PROBESCENE, P36_NOFLOW)
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a81ebdd3ac003070f"
cd "$W" || exit 1
TAG=$1; PANOS=$2; SPP=$3; WID=$4
L=build/p42/$TAG.log
echo $$ > build/p42/$TAG.pid
echo "start $(date) panos $PANOS spp $SPP width $WID" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass42/scripts/pano38.py -- --samples $SPP --pano "$PANOS" --panow $WID > build/p42/$TAG.blender.log 2>&1
rc=$?
grep -E "p38 pano|peak memory footprint|Error|Traceback" build/p42/$TAG.blender.log >> $L
echo "exit $rc" >> $L
