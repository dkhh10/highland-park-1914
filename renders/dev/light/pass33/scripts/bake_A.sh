#!/bin/sh
# Light pass 33 step A: full bake with lamps off, with the project's bake tool (world/blender/bake_all.sh:
# one Blender process per part, one at a time, then light_finalize.py writes the bake record).
# Runs in a clone of the tree (build/p33/baketree) so the main-state browser batch is untouched.
# Log build/p33/bake_A.log ends "exit N"; pid in build/p33/bake_A.pid.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a"
L="$W/build/p33/bake_A.log"
echo $$ > "$W/build/p33/bake_A.pid"
echo "start $(date) battery: $(pmset -g batt | grep -o '[0-9]*%; [a-z ]*')" > "$L"
cd "$W/build/p33/baketree" || { echo "exit 2" >> "$L"; exit 2; }
sh world/blender/bake_all.sh >> "$L" 2>&1
rc=$?
echo "exit $rc" >> "$L"
exit $rc
