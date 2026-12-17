# fe-load-race: race_probe.ts RUNS times per build, interleaved, builds in build/d171/<NAME>.
#   sh race_run.sh RUNS MBIT RESNAME NAME [NAME ...]    (ports 5600+i; never 5391/7265)
set -u
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"; V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
RUNS=$1; MBIT=$2; RES="$WT/renders/dev/fe/load_race/results/$3"; shift 3; mkdir -p "$RES"
PIDS=""; trap '[ -n "$PIDS" ] && kill $PIDS 2>/dev/null' EXIT
i=0; for N in "$@"; do ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$N" --port $((5600+i)) --strictPort --bypass-lock --host 127.0.0.1 > "$RES/serve_$N.log" 2>&1 ) & PIDS="$PIDS $!"; i=$((i+1)); done
sleep 5
r=1; while [ $r -le $RUNS ]; do i=0; for N in "$@"; do
  "$TSX" "$WT/renders/dev/fe/load_race/scripts/race_probe.ts" "http://127.0.0.1:$((5600+i))/?state=B&slice=magneto&seed=1" "$RES/r${r}_$N.json" "$MBIT" > "$RES/r${r}_$N.out" 2>&1 || echo "run $r $N rc=$?"
  node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const b=j.bodyResources.filter(x=>/b1.*glb/.test(x.file))[0]||{};console.log(process.argv[2],process.argv[3],"bytes",j.transferredBytesAtBuilt,"req",j.requestsAtBuilt,"bodiesInList",j.bodiesInListAtBuilt.map(x=>x.url.split("/").pop()).join("+")||"-","gate",j.gateOpenedMs,"ready",j.readyMs,"first",j.firstFrameMs,"built",j.builtMs,"snap",j.snapPageMs,"b1",b.startMs+"-"+b.endMs)' "$RES/r${r}_$N.json" $r $N
  i=$((i+1)); done; r=$((r+1)); done
