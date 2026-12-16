# D171 a: the eight scored plates (photo1914, t 1800, high, 1600 px) from A (main) and B (branch), and A a
# second time for the render-to-render noise floor; then pairs and pixel differences. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"
OUT="$WT/renders/dev/fe/d171/plates${OUTSUF:-}"
mkdir -p "$OUT"
echo "chain_plates start $(date -u +%FT%TZ) pid=$$"
serve() { ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$1" --port $2 --strictPort --bypass-lock --host 127.0.0.1 > "$OUT/serve_$1.log" 2>&1 ) & echo $!; }
SA=$(serve ${ADIR:-A} 5495); SB=$(serve ${BDIR:-B} 5496); /bin/sleep 5
CAMS="R001:A,R002:B,R003:B,R004:B,R108:A,R110:B,R111:B,R112:B"
rc=0
for J in "A 5495 before" "B 5496 after" "A 5495 before2"; do
  set -- $J
  echo "render $1 -> $3 start $(date -u +%T)"
  HP_URL="http://127.0.0.1:$2/" "$TSX" "$SC/plates.ts" --cameras "$CAMS" --t 1800 --mode photo1914 --tier high --out "$OUT/$3" > "$OUT/render_$3.log" 2>&1; r=$?
  echo "render $1 -> $3 end $(date -u +%T) rc=$r"; [ $r -ne 0 ] && rc=$r
done
kill $SA $SB 2>/dev/null; wait $SA $SB 2>/dev/null
node "$SC/pairdiff.mjs" "$OUT/before" "$OUT/after" "$WT/renders/dev/fe/d171/pairs${OUTSUF:-}" "$OUT/before2" > "$OUT/pairdiff.log" 2>&1; r=$?
echo "pairdiff rc=$r"; [ $r -ne 0 ] && rc=$r
echo "exit $rc"
