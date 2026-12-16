# Parts 2 and 4 chain (diagnosis only): WebGL2 probe A B A B, static counts A B, thermal probe.
# Servers: A on 127.0.0.1:5481, B on 127.0.0.1:5482 (started separately). Log ends with "exit N".
set -u
HERE="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a53109bae242815f0/build/perf_r17"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
RES="$HERE/results"; cd "$HERE"
echo "chain2 start $(date -u +%FT%TZ) pid=$$"
STOP="$RES/p2_sampler.stop"; MARK="$RES/p2_marker"; rm -f "$STOP"; echo "idle" > "$MARK"
node "$HERE/sampler.mjs" "$RES/p2_sampler.jsonl" "$STOP" "$MARK" &
SPID=$!
cool() { c=0; while [ "$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}')" != "0" ] && [ $c -lt 120 ]; do /bin/sleep 2; c=$((c+1)); done; echo "cooled after $((c*2)) s"; }
url() { [ "$1" = A ] && echo "http://127.0.0.1:5481/" || echo "http://127.0.0.1:5482/"; }
rc=0; n=0
for X in A B A B; do
  n=$((n+1)); cool; echo "gl $n $X start $(date -u +%T) free=$(vm_stat | awk '/Pages free/ {gsub("\\.","",$3); print int($3*16384/1048576)}')MB swap=[$(sysctl -n vm.swapusage)]"
  echo "gl${n}_$X" > "$MARK"
  "$TSX" gl_probe.ts "$(url $X)" "$RES/gl${n}_$X.json" webgl2 2 20 > "$RES/gl${n}_$X.out" 2>&1; r=$?; echo "gl $n $X end $(date -u +%T) rc=$r"; [ $r -ne 0 ] && rc=$r
done
for X in A B; do
  cool; echo "static $X start $(date -u +%T)"; echo "static_$X" > "$MARK"
  "$TSX" static_counts.ts "$(url $X)" "$RES/static_$X.json" 20 > "$RES/static_$X.out" 2>&1; r=$?; echo "static $X end $(date -u +%T) rc=$r"; [ $r -ne 0 ] && rc=$r
done
echo "thermal start $(date -u +%T)"; echo "thermal" > "$MARK"
"$TSX" thermal_probe.ts "http://127.0.0.1:5481/" "http://127.0.0.1:5482/" "$RES/thermal.json" "A B A B A B" "B A B A B A" 20 > "$RES/thermal.out" 2>&1; r=$?; echo "thermal end $(date -u +%T) rc=$r"; [ $r -ne 0 ] && rc=$r
echo "idle" > "$MARK"; touch "$STOP"; wait $SPID
echo "exit $rc"
