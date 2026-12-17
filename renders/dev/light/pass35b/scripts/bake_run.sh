#!/bin/sh
# Light pass 35b: one bake chain, detached. sh bake_run.sh <tag> shop|johnr [parts...]
# Log build/p35b/<tag>.log (first line "start", last line "exit N"), pid in build/p35b/<tag>.pid.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35b"
cd "$W" || exit 1
TAG=$1; WHICH=$2; shift 2
L=build/p35b/$TAG.log
echo $$ > build/p35b/$TAG.pid
echo "start $(date) $WHICH $*" > $L
export BPY=/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13
if [ "$WHICH" = shop ]; then
  sh world/blender/bake_all.sh "$@" >> $L 2>&1; rc=$?
else
  sh world/blender/bake_johnr.sh "$@" >> $L 2>&1; rc=$?
fi
echo "end $(date)" >> $L
echo "exit $rc" >> $L
