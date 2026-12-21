# mach-clutter D171 (D200/D204): uncapped high-tier WebGPU frame, interleaved, 3 rounds per order (the script minimum),
# M = main 94d34801, N = main again (control), C = mach-clutter HEAD. Forward M C N, reverse N C M.
# Gate before each order: 1-min load < 6.0 for 2 minutes (12 samples, 10 s apart), no Blender process.
set -u
W="$(cd "$(dirname "$0")/../../../../.." && pwd)"
ABC="$W/renders/dev/fe/d171/scripts/uncapped_abc.sh"
C=$(git -C "$W" rev-parse --short=8 HEAD)
gate() { ok=0; while [ $ok -lt 12 ]; do l=$(sysctl -n vm.loadavg | awk '{print $2}'); b=$(pgrep -f "Blender.app/Contents/MacOS/Blender|blender -b|bake_all" | wc -l | tr -d ' ');
  if [ "$(echo "$l < 6.0" | bc)" = 1 ] && [ "$b" = 0 ]; then ok=$((ok+1)); else ok=0; echo "gate: load $l blender $b, waiting"; fi; /bin/sleep 10; done; echo "gate ok $(date -u +%T) load $l"; }
gate; RESNAME=clutter2_fwd sh "$ABC" 3 M=94d34801 C=$C N=94d34801
gate; SKIP_BUILD=1 RESNAME=clutter2_rev sh "$ABC" 3 N=94d34801 C=$C M=94d34801
echo "chrome left: $(pgrep -f 'headless' | wc -l | tr -d ' ')"
echo ALLDONE
