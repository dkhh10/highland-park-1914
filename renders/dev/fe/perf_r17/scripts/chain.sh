# A/B interleaved check:perf chain (diagnosis only). Usage: sh chain.sh "A B A B A B" <tag>
# Each entry is a worktree name under this folder. Writes results/<tag>_runN_<X>.json, a state
# record before each run in results/<tag>_state.jsonl, the Part 4 sampler log, and ends the log with "exit N".
set -u
HERE="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a53109bae242815f0/build/perf_r17"
NM="/Users/dk/Projects/First Ford Factory 3D/node_modules"
ORDER="$1"; TAG="$2"
RES="$HERE/results"; mkdir -p "$RES"
echo "chain start $(date -u +%FT%TZ) order=[$ORDER] tag=$TAG pid=$$"
STOP="$RES/${TAG}_sampler.stop"; MARK="$RES/${TAG}_marker"; rm -f "$STOP"; echo "idle" > "$MARK"
node "$HERE/sampler.mjs" "$RES/${TAG}_sampler.jsonl" "$STOP" "$MARK" &
SPID=$!
echo "sampler pid $SPID"
rc=0; n=0
for X in $ORDER; do
  n=$((n+1))
  FREE=$(vm_stat | awk '/Pages free/ {gsub("\\.","",$3); print $3*16384/1048576}')
  SWAP=$(sysctl -n vm.swapusage)
  LOAD=$(sysctl -n vm.loadavg)
  BATT=$(pmset -g batt | tr '\n\t' '  ')
  THERM=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}')
  printf '{"run":%d,"build":"%s","iso":"%s","freeMB":%s,"swap":"%s","load":"%s","batt":"%s","thermalPressure":"%s"}\n' "$n" "$X" "$(date -u +%FT%TZ)" "$FREE" "$SWAP" "$LOAD" "$BATT" "$THERM" >> "$RES/${TAG}_state.jsonl"
  echo "run $n $X start $(date -u +%T) free=${FREE}MB swap=[$SWAP] load=[$LOAD]"
  echo "run${n}_$X" > "$MARK"
  ( cd "$HERE/$X" && "$NM/.bin/tsx" scorer/ui/check_perf.ts --skip-build --json "$RES/${TAG}_run${n}_$X.json" > "$RES/${TAG}_run${n}_$X.out" 2>&1 )
  r=$?
  echo "run $n $X end $(date -u +%T) rc=$r"
  [ $r -ne 0 ] && rc=$r
  echo "idle" > "$MARK"
done
touch "$STOP"; wait $SPID
echo "exit $rc"
