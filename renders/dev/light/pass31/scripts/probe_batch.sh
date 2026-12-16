#!/bin/zsh
# usage: build/p31/probe_batch.sh <tag> then lines "cam state mode diag tex" from build/p31/batch_<tag>.txt
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a0725651b0ed73a6f"
T=$1
rm -f build/p31/batch_$T.done
while read cam st mode diag tex extra; do
  [[ -z "$cam" ]] && continue
  timeout 2400 npx tsx build/p31/probe.ts --cam $cam --state $st --mode $mode --out build/p31/probe/${T}_${cam}_${mode} --diag $diag --tex $tex --seams ${=extra} --skip-build > build/p31/probe/${T}_${cam}_${mode}.full.log 2>&1
  grep -E "^==|seams |profile|seam row" build/p31/probe/${T}_${cam}_${mode}.full.log > build/p31/probe/${T}_${cam}_${mode}.log
done < build/p31/batch_$T.txt
echo done > build/p31/batch_$T.done
