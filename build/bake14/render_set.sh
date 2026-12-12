#!/bin/zsh
# Light bake 14: render the eight reference cameras (and with --full the colour views and W01, W02,
# W03, W09) through the committed runtime path (scorer/ui/render.ts) into $1.
# Usage: zsh build/bake14/render_set.sh <outdir> [--full] [--skip-build]
set -e
cd "${0:A:h}/../.."
OUT=$1; shift
FULL=0; SKIP=0
for a in "$@"; do [[ $a == --full ]] && FULL=1; [[ $a == --skip-build ]] && SKIP=1; done
mkdir -p "$OUT"
modes=(photo1914); (( FULL )) && modes=(photo1914 colour)
first=1
for spec in "R001 A" "R002 B" "R003 B" "R004 B" "R108 A" "R110 B" "R111 B" "R112 B"; do
  set -- ${=spec}
  for mode in $modes; do
    sb="--skip-build"; (( first && ! SKIP )) && sb=""
    first=0
    npx tsx scorer/ui/render.ts --camera $1 --state $2 --t 1800 --mode $mode --out "$OUT" ${=sb}
  done
done
if (( FULL )); then
  for w in W01 W02 W03 W09; do
    for mode in photo1914 colour; do
      npx tsx scorer/ui/render.ts --waypoint $w --t 1800 --mode $mode --width 1600 --out "$OUT" --skip-build
    done
  done
fi
