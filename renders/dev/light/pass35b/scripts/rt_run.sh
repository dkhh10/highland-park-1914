#!/bin/sh
# Light pass 35b: pass 34's rt34.ts (unchanged) on this tree, four views. Log build/p35b/rt.log, last "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35b"
cd "$W" || exit 1
L=build/p35b/rt.log; echo $$ > build/p35b/rt.pid; echo "start $(date)" > $L
SB=""; rc=0
for v in "--cam R111" "--cam R004" "--cam R001" "--waypoint W02"; do
  ./node_modules/.bin/tsx renders/dev/light/pass34/scripts/rt34.ts $v $SB --out build/p35b/rt >> $L 2>&1 || { echo "FAIL $v" >> $L; rc=1; }
  SB="--skip-build"
done
echo "exit $rc" >> $L
