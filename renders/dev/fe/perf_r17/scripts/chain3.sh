# Bisect chain (diagnosis only): WebGL2 medium probe, one cold load per fresh browser, after a
# cool-down to thermal pressure 0, interleaved with A. Order given as arg 1 (names = worktrees here).
# Each build is served by its own vite preview on 127.0.0.1:<port> started and stopped by this script.
# Log ends with "exit N".
set -u
HERE="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a53109bae242815f0/build/perf_r17"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RES="$HERE/results"; ORDER="$1"; TAG="$2"
echo "chain3 start $(date -u +%FT%TZ) order=[$ORDER] tag=$TAG pid=$$"
cool() { c=0; while [ "$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}')" != "0" ] && [ $c -lt 120 ]; do /bin/sleep 2; c=$((c+1)); done; echo "cooled after $((c*2)) s"; }
port() { case "$1" in A) echo 5481;; B) echo 5482;; m4) echo 5484;; m5) echo 5485;; m6) echo 5486;; m7) echo 5487;; m2) echo 5488;; m3) echo 5489;; *) echo 5490;; esac; }
PIDS=""
for X in $(echo $ORDER | tr ' ' '\n' | sort -u); do
  P=$(port $X)
  if ! curl -s -o /dev/null "http://127.0.0.1:$P/"; then
    ( cd "$HERE/$X" && exec "$V" preview --config ui/vite.config.ts --port $P --strictPort --host 127.0.0.1 > "$HERE/serve_$X.log" 2>&1 ) &
    PIDS="$PIDS $!"; echo "serving $X on $P pid $!"
  fi
done
/bin/sleep 4
rc=0; n=0
for X in $ORDER; do
  n=$((n+1)); cool; echo "probe $n $X start $(date -u +%T)"
  "$TSX" "$HERE/gl_probe.ts" "http://127.0.0.1:$(port $X)/" "$RES/${TAG}${n}_$X.json" webgl2 1 20 > "$RES/${TAG}${n}_$X.out" 2>&1; r=$?
  echo "probe $n $X end $(date -u +%T) rc=$r"; [ $r -ne 0 ] && rc=$r
done
for p in $PIDS; do kill $p 2>/dev/null; done
echo "exit $rc"
