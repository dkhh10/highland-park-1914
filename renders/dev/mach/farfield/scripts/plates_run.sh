#!/bin/zsh
# mach-farfield: 8 photo1914 plates (t 1800, seed 1, high, 1600 px) and who.ts per view, main bf5a79c2 then branch.
# Usage: zsh plates_run.sh <outdir> [branch only: 1]
set -u
OUT=$1
ONLY_BRANCH=${2:-0}
VIEWS=(R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B)
SIDES=(main branch); [[ $ONLY_BRANCH == 1 ]] && SIDES=(branch)
for side in $SIDES; do
  if [[ $side == main ]]; then D="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/tmp-main-bf5a79c2"; else D="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a8597dfadd03079e6"; fi
  cd "$D" || exit 1
  SB=""
  for v in $VIEWS; do
    c=${v%%:*}; s=${v##*:}
    echo "== $side render $c $s $(uptime | sed 's/.*load averages: //')"
    npx tsx scorer/ui/render.ts --camera $c --state $s --t 1800 --mode photo1914 --seed 1 --width 1600 --tier high --out $OUT/$side/ $=SB 2>&1 | tail -3
    SB="--skip-build"
    echo "== $side who $c $s"
    npx tsx tools/who.ts --camera $c --state $s --t 1800 --seed 1 --out $OUT/$side/who --skip-build 2>&1 | tail -2
  done
done
echo "== chrome left:"; pgrep -fl "headless" | head
echo DONE
