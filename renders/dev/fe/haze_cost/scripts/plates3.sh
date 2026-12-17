# fe-haze-cost: the eight scored plates (photo1914, t 1800, high, 1600 px) from A (main), C (light-pass35a),
# E (fe-haze-cost) and C again (noise floor); pairs E vs C, E vs A, C vs A. Builds in build/d171/<NAME>.
set -u
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"; V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"; OUT="$WT/renders/dev/fe/haze_cost/plates"; mkdir -p "$OUT"
PIDS=""; trap '[ -n "$PIDS" ] && kill $PIDS 2>/dev/null' EXIT
i=0; for N in A C E; do ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port $((5595+i)) --strictPort --bypass-lock --host 127.0.0.1 > "$OUT/serve_$N.log" 2>&1 ) & PIDS="$PIDS $!"; i=$((i+1)); done
sleep 5
CAMS="R001:A,R002:B,R003:B,R004:B,R108:A,R110:B,R111:B,R112:B"
for J in "A 5595 A" "C 5596 C" "E 5597 E" "C 5596 C2"; do set -- $J
  HP_URL="http://127.0.0.1:$2/" "$TSX" "$SC/plates.ts" --cameras "$CAMS" --t 1800 --mode photo1914 --tier high --out "$OUT/$3" > "$OUT/render_$3.log" 2>&1; echo "render $3 rc=$?"; done
node "$SC/pairdiff.mjs" "$OUT/C" "$OUT/E" "$WT/renders/dev/fe/haze_cost/pairs_C_E" "$OUT/C2" > "$OUT/pairdiff_C_E.log" 2>&1; echo "pairdiff C E rc=$?"
node "$SC/pairdiff.mjs" "$OUT/A" "$OUT/E" "$WT/renders/dev/fe/haze_cost/pairs_A_E" > "$OUT/pairdiff_A_E.log" 2>&1; echo "pairdiff A E rc=$?"
node "$SC/pairdiff.mjs" "$OUT/A" "$OUT/C" "$WT/renders/dev/fe/haze_cost/pairs_A_C" > "$OUT/pairdiff_A_C.log" 2>&1; echo "pairdiff A C rc=$?"
