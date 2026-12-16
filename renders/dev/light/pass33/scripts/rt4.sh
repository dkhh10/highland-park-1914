#!/bin/zsh
# Light pass 33: the four path-trace comparison views (rt.ts), dist as built; copies to <out>/rt. Log <out>.log ends "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a"
cd "$W" || exit 1
OUT=$1
mkdir -p $OUT/rt
echo $$ > $OUT.pid
echo "start $(date)" > $OUT.log
for v in "--cam R004" "--waypoint W04" "--cam R111" "--waypoint W02"; do
  npx tsx build/p33/rt.ts ${=v} --skip-build >> $OUT.log 2>&1 || echo "FAIL rt $v" >> $OUT.log
done
cp build/p33/rt/R004* build/p33/rt/W04* build/p33/rt/R111* build/p33/rt/W02* $OUT/rt/
echo "exit 0" >> $OUT.log
