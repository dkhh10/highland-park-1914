#!/bin/zsh
# Light pass 32: after photo_both (waits on its pid, at most 2 h): main then branch runtime batches,
# then the clamp shares at R108 and W02 on the branch. One browser run at a time. Log ends "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a0725651b0ed73a6f"
L="$W/build/p32/next_all.log"
: > "$L"
P=$(cat "$W/build/p32/photo_both.pid")
i=0; while kill -0 $P 2>/dev/null && [ $i -lt 7200 ]; do sleep 5; i=$((i+5)); done
echo "photo_both ended after wait ${i}s" >> "$L"
rm -rf "$W/build/p32/mainrt" "$W/build/p32/branchrt2"
# the main export's dist was built by its check:photo run; the branch's by its own
zsh "$W/build/p32/rt_batch.sh" "$W/build/p32/mainsrc" "$W/build/p32/mainrt" >> "$L" 2>&1; echo "main batch done" >> "$L"
zsh "$W/build/p32/rt_batch.sh" "$W" "$W/build/p32/branchrt2" >> "$L" 2>&1; echo "branch batch done" >> "$L"
cd "$W"
for v in "--cam R108" "--waypoint W02"; do
  npx tsx build/p32/clamp.ts ${=v} --skip-build >> build/p32/clamp2.log 2>&1 || echo "FAIL clamp $v" >> "$L"
done
echo "exit 0" >> "$L"
