# D171 main A/B chain (A = main 6b4fbb40 in build/d171/A, B = branch fe-pass-d171 in build/d171/B,
# Bnosh = B with the coarse SH probe path off, test only, never committed). Each probe is a fresh Chrome.
#   a: uncapped GPU frame, high/WebGPU, A B A B A B
#   b: WebGL2 medium GL probe (sync GL time, long frames), A B A B A B
#   c: WebGL2 medium GL probe with the old readback cadence (rbevery=32) on Bc (CDIR, default B2: the branch
#      code Bnosh was built from) and Bnosh, on off on off on off
#   d: first-view bytes at 50 Mbit (scorer's method) and late-file timing, A B A B
# Log ends "exit N". Ports 5492 (A), 5493 (B = BDIR), 5494 (Bnosh), 5497 (Bc = CDIR).
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"
RES="$WT/renders/dev/fe/d171/results/${RESNAME:-main}"
PARTS="${PARTS:-a b c d}"
mkdir -p "$RES"
echo "chain_main start $(date -u +%FT%TZ) pid=$$ parts=$PARTS B=${BDIR:-B}"
serve() { ( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/$1" --port $2 --strictPort --bypass-lock --host 127.0.0.1 > "$RES/serve_$1.log" 2>&1 ) & echo $!; }
SA=$(serve A 5492); SB=$(serve ${BDIR:-B} 5493); SN=""
SC2=""
case " $PARTS " in *" c "*) SN=$(serve Bnosh 5494); SC2=$(serve ${CDIR:-B2} 5497);; esac
echo "servers A=$SA B=$SB Bnosh=$SN Bc=$SC2"; /bin/sleep 5
port() { case $1 in A) echo 5492;; B) echo 5493;; Bnosh) echo 5494;; Bc) echo 5497;; esac; }
cool() { i=0; while [ $i -lt 12 ]; do l=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}'); [ "$l" = "0" ] && break; /bin/sleep 5; i=$((i+1)); done; echo "  cool wait ${i}x5s level $l"; }
mach() { f=$(vm_stat | awk '/Pages free/ {f=$3} /Pages speculative/ {s=$3} END {print int((f+s)*16384/1048576)}'); s=$(sysctl -n vm.swapusage | sed 's/.*used = \([0-9.]*\)M.*/\1/'); t=$(notifyutil -g com.apple.system.thermalpressurelevel | awk '{print $2}'); g=$(ps -Ao comm | grep -c 'Chrome Helper (.*GPU)'); b=$(ps -Ao comm | grep -c 'Blender.app/Contents/MacOS/Blender$'); echo "therm=$t freeMB=$f swapMB=$s load=$(sysctl -n vm.loadavg | awk '{print $2}') chromeGpu=$g blender=$b"; }
rc=0
for P in $PARTS; do
  n=0
  case $P in
    a) SEQ="A B A B A B";;
    b) SEQ="A B A B A B";;
    c) SEQ="Bc Bnosh Bc Bnosh Bc Bnosh";;
    d) SEQ="A B A B";;
  esac
  for X in $SEQ; do
    n=$((n+1)); cool
    U="http://127.0.0.1:$(port $X)/"
    O="$RES/${P}${n}_$X"
    echo "$P$n $X start $(date -u +%T) $(mach)"
    case $P in
      a) "$TSX" "$SC/uncapped.ts" "$U" "$O.json" high webgpu 12 "" > "$O.out" 2>&1; r=$?;;
      b) "$TSX" "$SC/gl_probe.ts" "$U" "$O.json" webgl2 1 20 "" > "$O.out" 2>&1; r=$?;;
      c) "$TSX" "$SC/gl_probe.ts" "$U" "$O.json" webgl2 1 20 "&diag=perf&rbevery=32" > "$O.out" 2>&1; r=$?;;
      d) "$TSX" "$SC/fv_bytes.ts" "$U" "$O.json" 50 > "$O.out" 2>&1; r=$?;;
    esac
    echo "$P$n $X end $(date -u +%T) rc=$r $(mach)"; [ $r -ne 0 ] && rc=$r
  done
done
kill $SA $SB $SN $SC2 2>/dev/null; wait $SA $SB $SN $SC2 2>/dev/null
echo "exit $rc"
