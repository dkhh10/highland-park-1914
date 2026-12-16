# D171 D: uncapped high-tier GPU frame, interleaved, for two or more git refs. One command (from anywhere):
#   sh renders/dev/fe/d171/scripts/uncapped_abc.sh [ROUNDS] NAME=REF NAME=REF [...]
#   e.g.  sh renders/dev/fe/d171/scripts/uncapped_abc.sh 3 A=main C=fe-pass-d171
# 1. Each ref is built (build_ref.sh: git archive of the COMMITTED ref, the working tree is untouched) into
#    build/d171/<NAME>, unless SKIP_BUILD=1 and that folder exists.
# 2. Each build is served by vite preview on 127.0.0.1:<BASEPORT + i> (BASEPORT default 5490; never 5391/7265).
# 3. uncapped.ts (fresh headless Chrome, --disable-gpu-vsync --disable-frame-rate-limit, 2560x1440, high tier,
#    WebGPU, check_perf tour at 60x, 2 s warm-up, SECS (default 12) s of rAF intervals) runs in the order
#    A C A C ... for ROUNDS rounds (default 3, minimum 3). Before each probe it waits at most 60 s for thermal
#    pressure 0. Before and after each probe the log gets thermal pressure, free MB, swap MB, load and
#    `pmset -g therm`; uncapped.ts also stores them in its JSON (start/end of the reading).
# 4. One frozen R110 render per build (plates.ts, photo1914, t 1800, high, 1600 px): draw calls and triangles
#    per frame (all passes) and of the camera pass, from the sidecar.
# 5. Table (abc_table.mjs): per run, then per build the median of the per-run median frame ms.
# Servers are stopped on exit, Ctrl-C or kill (trap). Results in renders/dev/fe/d171/results/<RESNAME,
# default abc_<time>>/ ; the whole output also goes to <res>/run.log. Last line "exit N".
set -u
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
ROOT="/Users/dk/Projects/First Ford Factory 3D"
TSX="$ROOT/node_modules/.bin/tsx"
V="$ROOT/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"
ROUNDS=3
case "${1:-}" in *=*) ;; "") ;; *) ROUNDS=$1; shift;; esac
[ "$ROUNDS" -ge 3 ] 2>/dev/null || { echo "ROUNDS must be a number >= 3"; exit 2; }
[ $# -ge 2 ] || { echo "usage: sh uncapped_abc.sh [ROUNDS] NAME=REF NAME=REF [...]"; exit 2; }
BASEPORT=${BASEPORT:-5490}
SECS=${SECS:-12}
RESNAME=${RESNAME:-abc_$(date +%Y%m%d_%H%M%S)}
RES="$WT/renders/dev/fe/d171/results/$RESNAME"; mkdir -p "$RES"
if [ -z "${ABC_TEED:-}" ]; then  # run once more with the output copied to <res>/run.log; keep the exit code
  ABC_TEED=1 RESNAME=$RESNAME sh "$0" "$ROUNDS" "$@" 2>&1 | tee "$RES/run.log"
  exit "$(tail -1 "$RES/run.log" | sed -n 's/^exit \([0-9]*\)$/\1/p' | grep . || echo 1)"
fi
PIDS=""
cleanup() { [ -n "$PIDS" ] && { kill $PIDS 2>/dev/null; wait $PIDS 2>/dev/null; }; PIDS=""; }
trap 'cleanup' EXIT
trap 'cleanup; echo "interrupted"; echo "exit 130"; exit 130' INT TERM
mach() {
  f=$(vm_stat | awk '/Pages free/ {f=$3} /Pages speculative/ {s=$3} END {print int((f+s)*16384/1048576)}')
  s=$(sysctl -n vm.swapusage | sed 's/.*used = \([0-9.]*\)M.*/\1/')
  t=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}')
  p=$(pmset -g therm 2>&1 | sed 's/^Note: //' | tr '\n' ';' | sed 's/;$//')
  echo "therm=$t freeMB=$f swapMB=$s load=$(sysctl -n vm.loadavg | awk '{print $2}') pmset=[$p]"
}
cool() { k=0; while [ $k -lt 12 ]; do l=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}'); [ "$l" = "0" ] && break; /bin/sleep 5; k=$((k+1)); done; echo "  cool wait ${k}x5s level $l"; }
port_of() { j=0; for M in $NAMES; do [ "$M" = "$1" ] && { echo $((BASEPORT + j)); return; }; j=$((j + 1)); done; }

echo "uncapped_abc start $(date -u +%FT%TZ) pid=$$ rounds=$ROUNDS secs=$SECS builds=$* res=$RES"
echo "machine at start: $(mach)"
NAMES=""; rc=0
for NR in "$@"; do
  N=${NR%%=*}; R=${NR#*=}; NAMES="$NAMES $N"
  if [ "${SKIP_BUILD:-0}" = 1 ] && [ -f "$WT/build/d171/$N/index.html" ]; then echo "build $N: kept (SKIP_BUILD=1)"; else
    sh "$SC/build_ref.sh" "$R" "$N" > "$RES/build_$N.log" 2>&1 || { echo "build $N ($R) failed: $RES/build_$N.log"; echo "exit 1"; exit 1; }
  fi
  echo "build $N = $R ($(git -C "$WT" rev-parse --short=8 "$R" 2>/dev/null || echo '?'))" | tee -a "$RES/refs.txt"
done
for N in $NAMES; do
  P=$(port_of $N)
  ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port $P --strictPort --bypass-lock --host 127.0.0.1 > "$RES/serve_$N.log" 2>&1 ) &
  PIDS="$PIDS $!"; echo "$N on port $P (pid $!)"
done
for N in $NAMES; do  # wait for each server, at most 30 s
  P=$(port_of $N); k=0
  until curl -s -o /dev/null "http://127.0.0.1:$P/"; do k=$((k + 1)); [ $k -gt 30 ] && { echo "server $N did not come up: $RES/serve_$N.log"; echo "exit 1"; exit 1; }; /bin/sleep 1; done
done
r=1
while [ $r -le $ROUNDS ]; do
  for N in $NAMES; do
    cool
    echo "round $r $N start $(date -u +%T) $(mach)"
    "$TSX" "$SC/uncapped.ts" "http://127.0.0.1:$(port_of $N)/" "$RES/a${r}_$N.json" high webgpu "$SECS" "" > "$RES/a${r}_$N.out" 2>&1; e=$?
    echo "round $r $N end   $(date -u +%T) rc=$e $(mach)"; [ $e -ne 0 ] && rc=$e
  done
  r=$((r + 1))
done
for N in $NAMES; do
  echo "R110 counts $N start $(date -u +%T)"
  HP_URL="http://127.0.0.1:$(port_of $N)/" "$TSX" "$SC/plates.ts" --cameras "R110:B" --t 1800 --mode photo1914 --tier high --out "$RES/r110_$N" > "$RES/r110_$N.log" 2>&1; e=$?
  echo "R110 counts $N rc=$e"; [ $e -ne 0 ] && rc=$e
done
cleanup
echo "machine at end: $(mach)"
node "$SC/abc_table.mjs" "$RES" $NAMES; e=$?; [ $e -ne 0 ] && rc=$e
echo "exit $rc"
