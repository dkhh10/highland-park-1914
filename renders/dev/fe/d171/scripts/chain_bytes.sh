# D171 second part B: first-view bytes (scorer method, fv_bytes.ts) for each built dist folder named in
# NAMES (build/d171/<name>), served one at a time on 5490. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"
RES="$WT/renders/dev/fe/d171/results/${RESNAME:-bytes2}"
mkdir -p "$RES"
echo "chain_bytes start $(date -u +%FT%TZ) pid=$$"
rc=0
for N in ${NAMES:-A Bpre M Cb}; do
  ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port 5490 --strictPort --bypass-lock --host 127.0.0.1 > "$RES/serve_$N.log" 2>&1 ) &
  S=$!; /bin/sleep 4
  "$TSX" "$SC/fv_bytes.ts" "http://127.0.0.1:5490/" "$RES/fv_$N.json" > "$RES/fv_$N.log" 2>&1; r=$?
  echo "$N rc=$r $(tail -1 "$RES/fv_$N.log")"; [ $r -ne 0 ] && rc=$r
  kill $S 2>/dev/null; wait $S 2>/dev/null
done
echo "exit $rc"
