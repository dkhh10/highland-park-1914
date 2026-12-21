#!/bin/sh
# Light print 48: photo-mode cost. The D171 uncapped probe (uncapped.ts: high tier, WebGPU, 2560x1440, tour at 60x)
# with &photo=1, on the M and P builds that uncapped_abc.sh left in build/d171/, order M P M P M P.
#   sh renders/dev/light/print48/scripts/photo_probe.sh <resdir>
set -u
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
ROOT="/Users/dk/Projects/First Ford Factory 3D"
TSX="$ROOT/node_modules/.bin/tsx"; V="$ROOT/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"; RES="$1"; mkdir -p "$RES"
PIDS=""
trap '[ -n "$PIDS" ] && kill $PIDS 2>/dev/null' EXIT
i=0
for N in M P; do
  ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port $((5590 + i)) --strictPort --bypass-lock --host 127.0.0.1 > "$RES/serve_$N.log" 2>&1 ) &
  PIDS="$PIDS $!"; i=$((i + 1))
done
for P in 5590 5591; do k=0; until curl -s -o /dev/null "http://127.0.0.1:$P/"; do k=$((k+1)); [ $k -gt 30 ] && exit 1; sleep 1; done; done
for r in 1 2 3; do
  for N in M P; do
    [ $N = M ] && P=5590 || P=5591
    echo "round $r $N $(date -u +%T) load $(sysctl -n vm.loadavg | awk '{print $2}') therm $(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}')"
    "$TSX" "$SC/uncapped.ts" "http://127.0.0.1:$P/" "$RES/p${r}_$N.json" high webgpu 12 "&photo=1" > "$RES/p${r}_$N.out" 2>&1 || echo "rc fail $N"
    tail -2 "$RES/p${r}_$N.out"
  done
done
echo done
