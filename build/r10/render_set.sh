#!/bin/bash
# usage: bash build/r10/render_set.sh <outdir> [--skip-build]   (from the worktree root)
OUT="$1"; SKIP="$2"
mkdir -p "$OUT"
for m in colour photo1914; do
  for cam in "R001 A" "R003 B" "R112 B"; do
    set -- $cam
    npx tsx scorer/ui/render.ts --camera $1 --state $2 --t 1800 --mode $m --out "$OUT" $SKIP || echo "FAILED $1 $m"
    SKIP="--skip-build"
  done
  npx tsx scorer/ui/render.ts --waypoint W02 --t 1800 --mode $m --out "$OUT" --width 1600 $SKIP || echo "FAILED W02 $m"
done
