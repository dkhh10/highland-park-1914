#!/bin/zsh
# Scratch (machinery pass 31): renders (photo1914, t 1800, seed 1, as renders/round-16/*.json) of the eight scored
# plates, W04 and W08 in colour at 3840, plus tools/who.ts dumps.
# Usage: render_set.sh <tree dir> <label>   (writes to the branch worktree's build/pass31/<label>)
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a7f890c4ca60f26fc"
cd "$1"
O="$W/build/pass31/$2"
mkdir -p "$O/who"
rc=0
skip=""
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  c=${cs%%:*}; s=${cs##*:}
  npx tsx scorer/ui/render.ts --camera $c --state $s --t 1800 --seed 1 --mode photo1914 --out "$O/" $skip || rc=1
  skip="--skip-build"
done
for w in W04 W08; do
  npx tsx scorer/ui/render.ts --waypoint $w --t 1800 --seed 1 --mode colour --width 3840 --out "$O/" --skip-build || rc=1
done
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  c=${cs%%:*}; s=${cs##*:}
  npx tsx tools/who.ts --camera $c --state $s --t 1800 --out "$O/who" --skip-build || rc=1
done
for w in W04 W08; do
  npx tsx tools/who.ts --waypoint $w --t 1800 --out "$O/who" --skip-build || rc=1
done
echo "exit $rc"
