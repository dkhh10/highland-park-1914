#!/bin/sh
# Light pass 38: floor reflection panoramas, one Blender process per state (after an optional pid exits).
#   sh frefl_run.sh <tag> <samples> <width> <state> [state ...]     env WAITPID
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
TAG=$1; SPP=$2; WID=$3; shift 3
L=build/p38/$TAG.log; echo $$ > build/p38/$TAG.pid; echo "start $(date) states $* spp $SPP width $WID" > $L
if [ -n "$WAITPID" ]; then while kill -0 $WAITPID 2>/dev/null; do sleep 10; done; echo "waited for $WAITPID $(date)" >> $L; fi
export CYCLES_CONCURRENT_STATES_MAX=2097152 P36_NOFLOW=1 P38_PANO=build/p38/freflps P38_PROBESCENE=1
rc=0
for st in "$@"; do
  /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass38/scripts/floorrefl38.py -- --samples $SPP --state $st --panow $WID > build/p38/${TAG}_$st.blender.log 2>&1 || rc=1
  grep -E "p38 frefl|peak memory footprint|Error|Traceback" build/p38/${TAG}_$st.blender.log >> $L
done
echo "exit $rc" >> $L
