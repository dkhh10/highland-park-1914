#!/bin/sh
# light pass 28: render the eight scored plates (photo1914), W02/W10 colour and the who dumps into build/lp28/<side>/
# usage: sh build/lp28/render_set.sh <side>     (run from the worktree root)
SIDE="$1"
OUT="build/lp28/$SIDE"
mkdir -p "$OUT/who"
SKIP=""
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  c=${cs%%:*}; s=${cs##*:}
  npx tsx scorer/ui/render.ts --camera $c --state $s --t 1800 --seed 1 --mode photo1914 --width 1600 --tier high --out "$OUT" $SKIP || echo "FAIL render $c"
  SKIP="--skip-build"
  npx tsx tools/who.ts --camera $c --state $s --t 1800 --seed 1 --out "$OUT/who" --skip-build || echo "FAIL who $c"
done
for w in W02 W10; do
  npx tsx scorer/ui/render.ts --waypoint $w --t 1800 --seed 1 --mode colour --tier high --out "$OUT" --skip-build || echo "FAIL render $w"
  npx tsx tools/who.ts --waypoint $w --t 1800 --seed 1 --out "$OUT/who" --skip-build || echo "FAIL who $w"
done
echo "exit 0"
