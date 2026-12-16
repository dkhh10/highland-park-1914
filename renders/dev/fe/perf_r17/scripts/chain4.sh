# Uncapped GPU-cost chain (diagnosis only): high/webgpu and medium/webgl2 per build, interleaved,
# one fresh Chrome per probe, cool-down to thermal pressure 0 before each. Log ends with "exit N".
set -u
HERE="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a53109bae242815f0/build/perf_r17"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RES="$HERE/results"
echo "chain4 start $(date -u +%FT%TZ) pid=$$"
cool() { c=0; while [ "$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}')" != "0" ] && [ $c -lt 120 ]; do /bin/sleep 2; c=$((c+1)); done; echo "cooled after $((c*2)) s"; }
port() { case "$1" in A) echo 5481;; B) echo 5482;; m4) echo 5484;; m5) echo 5485;; esac; }
PIDS=""
for X in m4 m5; do
  ( cd "$HERE/$X" && exec "$V" preview --config ui/vite.config.ts --port $(port $X) --strictPort --host 127.0.0.1 > "$HERE/serve_$X.log" 2>&1 ) &
  PIDS="$PIDS $!"; echo "serving $X pid $!"
done
/bin/sleep 4
rc=0; n=0
for spec in "A high webgpu" "m4 high webgpu" "m5 high webgpu" "B high webgpu" "B high webgpu" "m5 high webgpu" "m4 high webgpu" "A high webgpu" "A medium webgl2" "m4 medium webgl2" "m5 medium webgl2" "B medium webgl2" "B medium webgl2" "m5 medium webgl2" "m4 medium webgl2" "A medium webgl2"; do
  set -- $spec; n=$((n+1)); cool
  "$TSX" "$HERE/uncapped_probe.ts" "http://127.0.0.1:$(port $1)/" "$RES/unc${n}_$1_$2_$3.json" $2 $3 12 > "$RES/unc${n}.out" 2>&1; r=$?
  echo "unc $n $spec rc=$r $(tail -1 "$RES/unc${n}.out" | cut -c1-260)"; [ $r -ne 0 ] && rc=$r
done
for p in $PIDS; do kill $p 2>/dev/null; done
echo "exit $rc"
