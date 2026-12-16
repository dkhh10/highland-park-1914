# D171 D: uncapped high-tier GPU frame, interleaved, for two or more git refs. One command:
#   sh renders/dev/fe/d171/scripts/uncapped_abc.sh [ROUNDS] NAME=REF [NAME=REF ...]
#   e.g.  sh renders/dev/fe/d171/scripts/uncapped_abc.sh 3 A=main C=fe-pass-d171
# Each ref is built (build_ref.sh: git archive, so the working tree is untouched) into build/d171/<NAME>,
# unless SKIP_BUILD=1 and the folder exists. Then each build is served on its own port (5490 + i) and
# uncapped.ts (fresh Chrome, --disable-gpu-vsync --disable-frame-rate-limit, 2560x1440, check_perf tour at
# 60x, 2 s warm-up, 12 s of rAF intervals, high tier, WebGPU) runs in the order A C A C ... for ROUNDS
# rounds (default 3). Before each probe it waits at most 60 s for thermal pressure 0. The machine state
# (thermal, free MB, swap MB, load, other Chrome GPU processes, Blender processes) is read at the start
# and end of each reading. Results: renders/dev/fe/d171/results/<RESNAME, default abc_<time>>/; the table
# is printed at the end. Prints "exit N".
set -u
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"
ROUNDS=3
case "${1:-}" in *=*) ;; "") ;; *) ROUNDS=$1; shift;; esac
[ $# -ge 2 ] || { echo "usage: sh uncapped_abc.sh [ROUNDS] NAME=REF NAME=REF [...]"; exit 2; }
RES="$WT/renders/dev/fe/d171/results/${RESNAME:-abc_$(date +%Y%m%d_%H%M%S)}"; mkdir -p "$RES"
echo "uncapped_abc start $(date -u +%FT%TZ) pid=$$ rounds=$ROUNDS builds=$* res=$RES"
NAMES=""; PIDS=""; i=0; rc=0
for NR in "$@"; do
  N=${NR%%=*}; R=${NR#*=}; NAMES="$NAMES $N"
  if [ "${SKIP_BUILD:-0}" = 1 ] && [ -f "$WT/build/d171/$N/index.html" ]; then echo "build $N: kept"; else
    sh "$SC/build_ref.sh" "$R" "$N" > "$RES/build_$N.log" 2>&1 || { echo "build $N ($R) failed: $RES/build_$N.log"; exit 1; }
    echo "build $N = $R ($(git -C "$WT" rev-parse --short=8 "$R"))"
  fi
done
for N in $NAMES; do
  ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port $((5490 + i)) --strictPort --bypass-lock --host 127.0.0.1 > "$RES/serve_$N.log" 2>&1 ) &
  PIDS="$PIDS $!"; echo "$N on port $((5490 + i))"; i=$((i + 1))
done
/bin/sleep 5
cool() { k=0; while [ $k -lt 12 ]; do l=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}'); [ "$l" = "0" ] && break; /bin/sleep 5; k=$((k+1)); done; echo "  cool wait ${k}x5s level $l"; }
r=1
while [ $r -le $ROUNDS ]; do
  i=0
  for N in $NAMES; do
    cool
    "$TSX" "$SC/uncapped.ts" "http://127.0.0.1:$((5490 + i))/" "$RES/a${r}_$N.json" high webgpu 12 "" > "$RES/a${r}_$N.out" 2>&1; e=$?
    echo "round $r $N rc=$e"; [ $e -ne 0 ] && rc=$e
    i=$((i + 1))
  done
  r=$((r + 1))
done
kill $PIDS 2>/dev/null; wait $PIDS 2>/dev/null
echo "round | build | mean ms | mean <40 ms | median | p99 | frames | start therm/freeMB/swapMB/load/otherChromeGPU | end"
node "$SC/table.mjs" "$RES" | sed 's/^a | //'
echo "exit $rc"
