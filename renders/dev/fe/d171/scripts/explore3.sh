# D171 a, exploration on the B1 build (half-rate AO): AO cadence, render scale, AO off, interleaved. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RES="$WT/renders/dev/fe/d171/results/explore3"
mkdir -p "$RES"
echo "explore3 start $(date -u +%FT%TZ) pid=$$"
( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/B1" --port 5491 --strictPort --host 127.0.0.1 > "$RES/serve.log" 2>&1 ) &
SP=$!; echo "server pid $SP"; /bin/sleep 4
cool() { i=0; while [ $i -lt 12 ]; do l=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}'); [ "$l" = "0" ] && break; /bin/sleep 5; i=$((i+1)); done; echo "cool wait ${i}x5s level $l"; }
rc=0; n=0
for c in 1 2; do
for X in ae1 ae2 ae3 ae2pr90 off; do
  n=$((n+1)); cool
  J=""; EX="&diag=perf"
  case $X in
    ae1) EX="&diag=perf&aoevery=1";;
    ae3) EX="&diag=perf&aoevery=3";;
    ae2pr90) J="window.__hpDiagRenderer.setPixelRatio(0.9)";;
    off) EX="&diag=perf&gtao=0";;
  esac
  "$TSX" "$WT/renders/dev/fe/d171/scripts/uncapped.ts" "http://127.0.0.1:5491/" "$RES/r${n}_$X.json" high webgpu 12 "$EX" "$J" > "$RES/r${n}_$X.out" 2>&1; r=$?
  echo "run $n $X rc=$r $(tail -1 "$RES/r${n}_$X.out" | grep -o '"start":{[^}]*}\|"meanMs":[0-9.]*,"meanUnder40Ms":[0-9.]*' | tr '\n' ' ')"; [ $r -ne 0 ] && rc=$r
done; done
kill $SP 2>/dev/null; wait $SP 2>/dev/null
echo "exit $rc"
