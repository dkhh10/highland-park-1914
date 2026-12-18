#!/bin/sh
# Light pass 35d (from 35c): Blender baked-preview references (fixed points of check:photo) re-rendered on this bake,
# one process per camera, the committed command (as light pass 33 step D). Log build/p38/preview.log.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
L=build/p38/preview.log; echo $$ > build/p38/preview.pid; echo "start $(date)" > $L; rc=0
for id in R001 R003 R004 R108; do
  echo "=== $id $(date)" >> $L
  /usr/bin/time -l /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P world/blender/light_pass.py -- --preview --only $id >> build/p38/preview_$id.log 2>&1 || { echo "FAIL $id" >> $L; rc=1; }
  grep -E "peak memory footprint" build/p38/preview_$id.log | tail -1 >> $L
done
echo "end $(date)" >> $L; echo "exit $rc" >> $L
