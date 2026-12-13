#!/bin/sh
# Light pass 14: aggregate runtime / path-trace ratios (near men within DMAX) for one camera.
#   sh build/bake17/agg.sh CAM PTVARIANT MENSUFFIX RTVARIANT...
cam=$1; pt=$2; men=$3; shift 3
for v in "$@"; do
  printf "%s %-16s " "$cam" "$v"
  npx tsx build/bake17/analyse.ts --cam "$cam" --rt "$v" --pt "$pt" --men "$men" --dmax "${DMAX:-7}" 2>&1 | grep aggregate | python3 -c "
import sys,json
l=sys.stdin.read()
if not l.strip(): print('FAILED'); sys.exit()
d=json.loads(l.split(':',1)[1]); print(' '.join('%s %.2f'%(k,v['ratio']) for k,v in d.items()))"
done
