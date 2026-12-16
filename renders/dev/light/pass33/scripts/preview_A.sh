#!/bin/sh
# Light pass 33 step A, information only: Blender baked preview (lamps-off bake) of R001, R003, R004
# inside build/p33/baketree, then check:photo there against it. The worktree's committed references
# (renders/dev/light/*_baked_color.png) are not touched.
# usage: sh build/p33/preview_A.sh    (log build/p33/preview_A.log, pid build/p33/preview_A.pid; ends "exit N")
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a"
L="$W/build/p33/preview_A.log"
echo $$ > "$W/build/p33/preview_A.pid"
cd "$W/build/p33/baketree" || exit 1
echo "start $(date)" > "$L"
export CYCLES_CONCURRENT_STATES_MAX=2097152
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/blender/light_pass.py -- --render --preview --only R001 >> "$L" 2>&1 || { echo "exit 21" >> "$L"; exit 21; }
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/blender/light_pass.py -- --render --preview --only R003,R004 >> "$L" 2>&1 || { echo "exit 22" >> "$L"; exit 22; }
npm run check:photo > "$W/build/p33/preview_A.photo.log" 2>&1
echo "check:photo exit $?" >> "$L"
echo "exit 0" >> "$L"
