# D171 a, exploration on the A build: render scale and AO resolution by diag hooks, interleaved. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RES="$WT/renders/dev/fe/d171/results/explore2"
mkdir -p "$RES"
echo "explore2 start $(date -u +%FT%TZ) pid=$$"
( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/A" --port 5490 --strictPort --host 127.0.0.1 > "$RES/serve.log" 2>&1 ) &
SP=$!; echo "server pid $SP"; /bin/sleep 4
cool() { i=0; while [ $i -lt 24 ]; do l=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}'); [ "$l" = "0" ] && break; /bin/sleep 5; i=$((i+1)); done; echo "cool wait ${i}x5s level $l"; }
rc=0; n=0
for c in 1 2 3; do
for X in base pr90 pr93 aoq; do
  n=$((n+1)); cool
  case $X in
    base) J="";;
    pr90) J="window.__hpDiagRenderer.setPixelRatio(0.9)";;
    pr93) J="window.__hpDiagRenderer.setPixelRatio(0.93)";;
    aoq) J="window.__hpDiag({ gtaoScale: 0.25 })";;
  esac
  "$TSX" "$WT/renders/dev/fe/d171/scripts/uncapped.ts" "http://127.0.0.1:5490/" "$RES/r${n}_$X.json" high webgpu 12 "&diag=perf" "$J" > "$RES/r${n}_$X.out" 2>&1; r=$?
  echo "run $n $X rc=$r $(tail -1 "$RES/r${n}_$X.out" | grep -o '"meanMs":[0-9.]*,"meanUnder40Ms":[0-9.]*')"; [ $r -ne 0 ] && rc=$r
done; done
kill $SP 2>/dev/null; wait $SP 2>/dev/null
echo "exit $rc"
