#!/bin/sh
# Light pass 46: floor reflection panoramas (pass 38's floorrefl38.py, unchanged method) for one scene and state.
#   sh frefl_run.sh <outdir under build/p46> <probescene 0|1> <state>        run from the worktree root
TAG=$1; PS=$2; ST=$3
L=build/p46/${TAG}_$ST.log; echo "start $(date) state $ST probescene $PS" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152 P36_NOFLOW=1 P38_PANO=build/p46/$TAG
[ "$PS" = 1 ] && export P38_PROBESCENE=1
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass46/scripts/floorrefl46.py -- --samples 256 --state $ST --panow 128 > build/p46/${TAG}_$ST.blender.log 2>&1; rc=$?
grep -E "p38 frefl|peak memory footprint|Error|Traceback" build/p46/${TAG}_$ST.blender.log >> $L
echo "exit $rc $(date)" >> $L
