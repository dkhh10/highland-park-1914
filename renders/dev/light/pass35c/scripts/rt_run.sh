#!/bin/sh
# Light pass 35c: pass 34's rt34.ts (unchanged) on this tree, four views. Log build/p35c/rt.log, last "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35c"
cd "$W" || exit 1
L=build/p35c/rt.log; echo "start $(date)" > $L
rc=0
./node_modules/.bin/tsx renders/dev/light/pass34/scripts/rt34.ts --cam R111 --out build/p35c/rt >> $L 2>&1 || { echo "FAIL R111" >> $L; rc=1; }
./node_modules/.bin/tsx renders/dev/light/pass34/scripts/rt34.ts --cam R004 --skip-build --out build/p35c/rt >> $L 2>&1 || { echo "FAIL R004" >> $L; rc=1; }
./node_modules/.bin/tsx renders/dev/light/pass34/scripts/rt34.ts --cam R001 --skip-build --out build/p35c/rt >> $L 2>&1 || { echo "FAIL R001" >> $L; rc=1; }
./node_modules/.bin/tsx renders/dev/light/pass34/scripts/rt34.ts --waypoint W02 --skip-build --out build/p35c/rt >> $L 2>&1 || { echo "FAIL W02" >> $L; rc=1; }
echo "exit $rc" >> $L
