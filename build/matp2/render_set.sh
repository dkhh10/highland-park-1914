#!/bin/zsh
# Materials pass 2: render the five delivery views (colour and photo1914) into $1.
# Usage: zsh build/matp2/render_set.sh <outdir> [--skip-build]
set -e
cd "${0:A:h}/../.."
OUT=$1
SKIP=$2
mkdir -p "$OUT"
first=1
for spec in "R001 A" "R003 B" "R108 A" "R112 B"; do
  set -- ${=spec}
  for mode in colour photo1914; do
    if [[ $first == 1 && "$SKIP" != "--skip-build" ]]; then sb=""; else sb="--skip-build"; fi
    first=0
    npx tsx scorer/ui/render.ts --camera $1 --state $2 --t 1800 --mode $mode --out "$OUT" $sb
  done
done
for mode in colour photo1914; do
  npx tsx scorer/ui/render.ts --waypoint W01 --t 1800 --mode $mode --width 1600 --out "$OUT" --skip-build
done
