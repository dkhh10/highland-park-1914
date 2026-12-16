# D171 second part: (1) the eight plates, base 6b4fbb40 (A0) against the render-scale fix 29250211 (Bpre);
# (2) the eight plates, B done (Cb2, c81cf7c8) against C (ab7e83fa, no key shadow for late dressing);
# (3) R110 on medium and low for Cb2 and C (draw calls and triangles from the sidecars). Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"
echo "chain_part2 start $(date -u +%FT%TZ) pid=$$"
rc=0
ADIR=A0 BDIR=Bpre OUTSUF=_scale sh "$SC/chain_plates.sh" > "$WT/build/d171_plates_scale.log" 2>&1; r=$?; echo "plates scale rc=$r $(tail -1 "$WT/build/d171_plates_scale.log")"; [ $r -ne 0 ] && rc=$r
ADIR=Cb2 BDIR=C OUTSUF=_shadow sh "$SC/chain_plates.sh" > "$WT/build/d171_plates_shadow.log" 2>&1; r=$?; echo "plates shadow rc=$r $(tail -1 "$WT/build/d171_plates_shadow.log")"; [ $r -ne 0 ] && rc=$r
OUT="$WT/renders/dev/fe/d171/plates_tiers"; mkdir -p "$OUT"
for N in Cb2 C; do
  ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port 5495 --strictPort --bypass-lock --host 127.0.0.1 > "$OUT/serve_$N.log" 2>&1 ) &
  S=$!; /bin/sleep 4
  for T in high medium low; do
    HP_URL="http://127.0.0.1:5495/" "$TSX" "$SC/plates.ts" --cameras "R110:B" --t 1800 --mode photo1914 --tier $T --out "$OUT/${N}_$T" > "$OUT/render_${N}_$T.log" 2>&1; r=$?
    echo "tiers $N $T rc=$r"; [ $r -ne 0 ] && rc=$r
  done
  kill $S 2>/dev/null; wait $S 2>/dev/null
done
echo "exit $rc"
