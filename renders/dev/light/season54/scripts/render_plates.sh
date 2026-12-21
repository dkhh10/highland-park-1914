#!/bin/sh
# light-season54 (copied from rebake53): the eight plates (photo1914, 1600 px, t 1800, seed 1, tier high) of a tree.
# usage: render_plates.sh <tree> <outdir>   (only while build/d171/LOCK names light-season54)
cd "$1" || exit 1
OUT="$2"; mkdir -p "$OUT"
uptime > "$OUT/uptime.txt"
npm run build:ui > "$OUT/build.log" 2>&1 || { echo build failed; exit 1; }
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  c=${cs%:*}; s=${cs#*:}
  uptime >> "$OUT/uptime.txt"
  npm run render -- --skip-build --camera $c --state $s --t 1800 --seed 1 --width 1600 --mode photo1914 --tier high --out "$OUT/" > "$OUT/log_$c.txt" 2>&1 || echo "fail $c"
  [ -f "$OUT/${c}_${s}_t1800_photo1914.png" ] && mv "$OUT/${c}_${s}_t1800_photo1914.png" "$OUT/${c}_${s}.png"
done
echo done
