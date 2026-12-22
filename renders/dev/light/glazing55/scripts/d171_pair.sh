# light-glazing55 D171 (copied from rebake53) (D200/D204): uncapped high-tier WebGPU frame, interleaved, 3 rounds per order (the script minimum),
# M = main (MAIN_SHA, default the current main), N = main again (control), F = this branch HEAD. Forward M F N, reverse N F M.
# Gate before each order: 1-min load < 6.0 for 2 minutes (12 samples, 10 s apart), no Blender process.
# Usage: sh d171_pair.sh <tag>   (results renders/dev/fe/d171/results/glazing55_<tag>_{fwd,rev})
set -u
W="$(cd "$(dirname "$0")/../../../../.." && pwd)"
ABC="$W/renders/dev/fe/d171/scripts/uncapped_abc.sh"
F=$(git -C "$W" rev-parse --short=8 HEAD)
T=${1:-l0}
MS=${MAIN_SHA:-$(git -C "$W" rev-parse --short=8 main)}
gate() { ok=0; while [ $ok -lt 12 ]; do l=$(sysctl -n vm.loadavg | awk '{print $2}'); b=$(pgrep -f "Blender.app/Contents/MacOS/Blender|blender -b|bake_all" | wc -l | tr -d ' ');
  if [ "$(echo "$l < 6.0" | bc)" = 1 ] && [ "$b" = 0 ]; then ok=$((ok+1)); else ok=0; echo "gate: load $l blender $b, waiting"; fi; /bin/sleep 10; done; echo "gate ok $(date -u +%T) load $l"; }
gate; RESNAME=glazing55_${T}_fwd sh "$ABC" 3 M=$MS F=$F N=$MS
gate; SKIP_BUILD=1 RESNAME=glazing55_${T}_rev sh "$ABC" 3 N=$MS F=$F M=$MS
echo "chrome left: $(pgrep -f 'headless' | wc -l | tr -d ' ')"
echo ALLDONE
