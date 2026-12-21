# light-rebake53 D171 (D200/D204): uncapped high-tier WebGPU frame, interleaved, 3 rounds per order (the script minimum),
# M = main 33d2b0c2, N = main again (control), F = light-rebake53 HEAD. Forward M F N, reverse N F M.
# Gate before each order: 1-min load < 6.0 for 2 minutes (12 samples, 10 s apart), no Blender process.
# Usage: sh d171_pair.sh <tag>   (results renders/dev/fe/d171/results/rebake53_<tag>_{fwd,rev})
set -u
W="$(cd "$(dirname "$0")/../../../../.." && pwd)"
ABC="$W/renders/dev/fe/d171/scripts/uncapped_abc.sh"
F=$(git -C "$W" rev-parse --short=8 HEAD)
T=${1:-l0}
gate() { ok=0; while [ $ok -lt 12 ]; do l=$(sysctl -n vm.loadavg | awk '{print $2}'); b=$(pgrep -f "Blender.app/Contents/MacOS/Blender|blender -b|bake_all" | wc -l | tr -d ' ');
  if [ "$(echo "$l < 6.0" | bc)" = 1 ] && [ "$b" = 0 ]; then ok=$((ok+1)); else ok=0; echo "gate: load $l blender $b, waiting"; fi; /bin/sleep 10; done; echo "gate ok $(date -u +%T) load $l"; }
gate; RESNAME=rebake53_${T}_fwd sh "$ABC" 3 M=33d2b0c2 F=$F N=33d2b0c2
gate; SKIP_BUILD=1 RESNAME=rebake53_${T}_rev sh "$ABC" 3 N=33d2b0c2 F=$F M=33d2b0c2
echo "chrome left: $(pgrep -f 'headless' | wc -l | tr -d ' ')"
echo ALLDONE
