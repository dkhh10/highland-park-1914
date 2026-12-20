#!/bin/sh
cd "$1" || exit 1
OUT="$2"; mkdir -p "$OUT"
L="/Users/dk/Projects/First Ford Factory 3D/build/d171/LOCK"
for p in "S:168.554,3.353,-37.948,0.0000,-1.1442,60" "N:174.955,3.353,-41.300,0.0000,-1.1442,60"; do
  for s in A B; do
    while [ -e "$L" ]; do sleep 60; done
    n=${p%%:*}; q=${p#*:}
    npm run render -- --skip-build --pose $q --state $s --t 1800 --mode colour --tier high --out "$OUT/crop_${n}_${s}/" > "$OUT/log_crop_${n}_${s}.txt" 2>&1 || echo "fail crop $n $s"
  done
done
echo done
