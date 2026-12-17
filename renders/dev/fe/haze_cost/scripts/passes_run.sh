# fe-haze-cost: GPU pass profile (gpu_passes.ts) for builds already in build/d171/<NAME>, interleaved.
#   sh passes_run.sh ROUNDS RESNAME NAME [NAME ...]   (ports 5590+i; never 5391/7265)
set -u
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
ROOT="/Users/dk/Projects/First Ford Factory 3D"
TSX="$ROOT/node_modules/.bin/tsx"; V="$ROOT/node_modules/.bin/vite"
ROUNDS=$1; RES="$WT/renders/dev/fe/haze_cost/results/$2"; shift 2; mkdir -p "$RES"
PIDS=""; trap '[ -n "$PIDS" ] && kill $PIDS 2>/dev/null' EXIT
i=0; for N in "$@"; do P=$((5590+i)); ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port $P --strictPort --bypass-lock --host 127.0.0.1 > "$RES/serve_$N.log" 2>&1 ) & PIDS="$PIDS $!"; i=$((i+1)); done
sleep 4
r=1; while [ $r -le $ROUNDS ]; do i=0; for N in "$@"; do P=$((5590+i))
  k=0; while [ $k -lt 12 ]; do [ "$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}')" = 0 ] && break; sleep 5; k=$((k+1)); done
  echo "round $r $N $(date +%T) load=$(sysctl -n vm.loadavg | awk '{print $2}')"
  "$TSX" "$WT/renders/dev/fe/haze_cost/scripts/gpu_passes.ts" "http://127.0.0.1:$P/" "$RES/p${r}_$N.json" 12 6 "${POSES:-}" > "$RES/p${r}_$N.out" 2>&1 || echo "  rc=$?"
  i=$((i+1)); done; r=$((r+1)); done
echo done
