#!/bin/sh
# Light pass 33 step D: Blender baked-preview references on the lamps-off bake, committed command
# (light_pass.py -- --preview --only <id>), one process per camera, one after the other; then check:photo.
# usage: sh build/p33/refs_D.sh   (log build/p33/refs_D.log, pid build/p33/refs_D.pid; ends "exit N")
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a"
cd "$W" || exit 1
L=build/p33/refs_D.log
echo $$ > build/p33/refs_D.pid
echo "start $(date)" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
for id in R001 R003 R004 R108; do
  /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/blender/light_pass.py -- --preview --only $id > build/p33/refs_D_$id.log 2>&1 || { echo "preview $id FAILED" >> $L; echo "exit 21" >> $L; exit 21; }
  echo "preview $id done $(date) $(grep -E 'peak memory footprint' build/p33/refs_D_$id.log)" >> $L
done
npm run check:photo > build/p33/refs_D.photo.log 2>&1
echo "check:photo exit $?" >> $L
echo "exit 0" >> $L
