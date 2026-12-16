# D171 a, exploration: cost of GTAO on the high tier (A build, gtao on / off interleaved). Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RES="$WT/renders/dev/fe/d171/results/explore1"
mkdir -p "$RES"
echo "explore1 start $(date -u +%FT%TZ) pid=$$"
( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/A" --port 5490 --strictPort --host 127.0.0.1 > "$RES/serve.log" 2>&1 ) &
SP=$!; echo "server pid $SP"; /bin/sleep 4
cool() { i=0; while [ $i -lt 24 ]; do l=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}'); [ "$l" = "0" ] && break; /bin/sleep 5; i=$((i+1)); done; echo "cool wait ${i}x5s level $l"; }
rc=0; n=0
for X in on off on off on off; do
  n=$((n+1)); cool
  EX=""; [ $X = off ] && EX="&diag=perf&gtao=0"
  "$TSX" "$WT/renders/dev/fe/d171/scripts/uncapped.ts" "http://127.0.0.1:5490/" "$RES/r${n}_$X.json" high webgpu 12 "$EX" > "$RES/r${n}_$X.out" 2>&1; r=$?
  echo "run $n $X rc=$r $(cat "$RES/r${n}_$X.out" | tail -1 | cut -c1-400)"; [ $r -ne 0 ] && rc=$r
done
kill $SP 2>/dev/null; wait $SP 2>/dev/null
echo "exit $rc"
