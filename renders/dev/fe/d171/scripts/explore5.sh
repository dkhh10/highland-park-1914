# D171 a, exploration (not the reported A/B): variants alternated in one uncapped page on B2, repeated in
# fresh browsers. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RES="$WT/renders/dev/fe/d171/results/explore5"
mkdir -p "$RES"
echo "explore5 start $(date -u +%FT%TZ) pid=$$"
( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/B2" --port 5491 --strictPort --host 127.0.0.1 > "$RES/serve.log" 2>&1 ) &
SP=$!; echo "server pid $SP"; /bin/sleep 4
ON="window.__hpDiag({ gtao: true });"
rc=0
for n in 1 2 3; do
  echo "browser $n start $(date -u +%T) therm=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}') load=$(sysctl -n vm.loadavg | awk '{print $2}') chromeGpu=$(ps -Ao comm | grep -c 'Chrome Helper (.*GPU)')"
  "$TSX" "$WT/renders/dev/fe/d171/scripts/phases.ts" "http://127.0.0.1:5491/" "$RES/b$n.json" 6 2 \
    "ae1=$ON window.__hpAoEvery(1); window.__hpDiagRenderer.setPixelRatio(1)" \
    "ae2=$ON window.__hpAoEvery(null); window.__hpDiagRenderer.setPixelRatio(1)" \
    "ae2pr90=$ON window.__hpAoEvery(null); window.__hpDiagRenderer.setPixelRatio(0.9)" \
    "ae2pr85=$ON window.__hpAoEvery(null); window.__hpDiagRenderer.setPixelRatio(0.85)" \
    "ae2pr80=$ON window.__hpAoEvery(null); window.__hpDiagRenderer.setPixelRatio(0.8)" \
    "off=window.__hpDiag({ gtao: false }); window.__hpDiagRenderer.setPixelRatio(1)" > "$RES/b$n.out" 2>&1; r=$?
  echo "browser $n rc=$r $(tail -1 "$RES/b$n.out")"; [ $r -ne 0 ] && rc=$r
done
kill $SP 2>/dev/null; wait $SP 2>/dev/null
echo "exit $rc"
