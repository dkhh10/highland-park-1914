# Static counts for the merge before and the guilty merge (diagnosis only). Log ends with "exit N".
set -u
HERE="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a53109bae242815f0/build/perf_r17"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RES="$HERE/results"
echo "chain5 start $(date -u +%FT%TZ) pid=$$"
rc=0
for X in m4 m5; do
  P=548${X#m}
  ( cd "$HERE/$X" && exec "$V" preview --config ui/vite.config.ts --port $P --strictPort --host 127.0.0.1 > "$HERE/serve_$X.log" 2>&1 ) &
  SP=$!; /bin/sleep 4
  "$TSX" "$HERE/static_counts.ts" "http://127.0.0.1:$P/" "$RES/static_$X.json" 20 > "$RES/static_$X.out" 2>&1; r=$?
  echo "static $X rc=$r"; [ $r -ne 0 ] && rc=$r
  kill $SP 2>/dev/null; wait $SP 2>/dev/null
done
echo "exit $rc"
