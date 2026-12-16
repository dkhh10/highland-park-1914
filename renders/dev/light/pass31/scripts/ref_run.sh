#!/bin/sh
# Light pass 31 part 3: one Cycles reference job (detached). Usage: sh build/p31/ref_run.sh <tag> <cams> <seeds> <samples> <width>
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a0725651b0ed73a6f" || exit 1
LOG=build/p31/ref/run_$1.log
mkdir -p build/p31/ref
echo "start $(date) cams $2 seeds $3 samples $4 width $5" > $LOG
/usr/bin/time -l blender -b --factory-startup -P build/p31/ref_render.py -- --p31cams $2 --p31seeds $3 --samples $4 --p31width $5 >> $LOG 2>&1
echo "exit $?" >> $LOG
