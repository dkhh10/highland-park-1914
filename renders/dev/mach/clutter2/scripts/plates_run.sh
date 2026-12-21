#!/bin/zsh
set -u
OUT=/private/tmp/claude-501/s/702063390616/scratchpad/clutter2
VIEWS=(R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B)
for side in main branch; do
  if [[ $side == main ]]; then D="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/tmp-main-94d34801"; else D="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a7db60d125f81b36f"; fi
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
