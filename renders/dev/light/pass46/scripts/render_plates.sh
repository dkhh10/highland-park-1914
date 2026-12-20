#!/bin/sh
# Light pass 46: the eight plates (photo1914, t 1800, high) of a tree.   usage: render_plates.sh <tree> <outdir>
cd "$1" || exit 1
OUT="$2"; mkdir -p "$OUT"
L="/Users/dk/Projects/First Ford Factory 3D/build/d171/LOCK"
wait_lock() { while [ -e "$L" ]; do sleep 60; done; }
wait_lock
npm run build:ui > "$OUT/build.log" 2>&1 || { echo build failed; exit 1; }
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  wait_lock
  c=${cs%:*}; s=${cs#*:}
  npm run render -- --skip-build --camera $c --state $s --t 1800 --mode photo1914 --tier high --out "$OUT/" > "$OUT/log_$c.txt" 2>&1 || echo "fail $c"
done
echo done
