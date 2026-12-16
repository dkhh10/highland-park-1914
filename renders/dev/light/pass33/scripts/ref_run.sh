#!/bin/sh
# Light pass 33: one Cycles reference job (detached). Usage: sh build/p33/ref_run.sh <refdir> <cams> <seeds> <samples> <width>
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a" || exit 1
export P33_REF=$1
mkdir -p $1
LOG=$1/run.log
echo "start $(date) cams $2 seeds $3 samples $4 width $5" > $LOG
echo $$ > $1/run.pid
/usr/bin/time -l blender -b --factory-startup -P build/p33/ref_render.py -- --p31cams $2 --p31seeds $3 --samples $4 --p31width $5 >> $LOG 2>&1
echo "exit $?" >> $LOG
