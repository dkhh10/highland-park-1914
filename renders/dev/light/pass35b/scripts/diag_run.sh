#!/bin/sh
# Light pass 35b: one detached flash-diagnosis job. sh diag_run.sh <tag> <args to flashdiag.py...>
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35b"
cd "$W" || exit 1
TAG=$1; shift
L=build/p35b/$TAG.log
echo $$ > build/p35b/$TAG.pid
echo "start $(date) $*" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
export P35B_OUT=build/p35b/$TAG
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass35b/scripts/flashdiag.py -- "$@" > build/p35b/$TAG.blender.log 2>&1
rc=$?
grep -E "diag |peak memory footprint|Error|Traceback" build/p35b/$TAG.blender.log >> $L
echo "exit $rc" >> $L
