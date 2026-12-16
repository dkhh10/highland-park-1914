#!/bin/zsh
# Light pass 32: the branch's whole browser batch, one run at a time. Log ends "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a0725651b0ed73a6f"
cd "$W"
LOG=build/p32/branch_all.log
rm -rf build/p32/branch build/p32/branchrt
zsh build/p32/render_set.sh "$W" "$W/build/p32/branch" > $LOG 2>&1
zsh build/p32/rt_batch.sh "$W" "$W/build/p32/branchrt" >> $LOG 2>&1
for v in "--cam R004" "--waypoint W04" "--cam R111" "--cam R108" "--waypoint W02"; do
  npx tsx build/p32/clamp.ts ${=v} --skip-build >> build/p32/clamp.log 2>&1 || echo "FAIL clamp $v" >> $LOG
done
echo "exit 0" >> $LOG
