#!/bin/sh
# Light pass 44: pt37.py on this tree. sh pt_run.sh <tag> <cams> <samples> <width> [args]
# Output $P34_PT (default build/p44/pt); log build/p44/<tag>.log, last line "exit N".
W="$(cd "$(dirname "$0")/../../../../.." && pwd)"
cd "$W" || exit 1
TAG=$1; CAMS=$2; SPP=$3; WID=$4; shift 4
L=build/p44/$TAG.log
echo $$ > build/p44/$TAG.pid
echo "start $(date) cams $CAMS spp $SPP width $WID args $*" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
export P34_PT=${P34_PT:-build/p44/pt}
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P renders/dev/light/pass44/scripts/pt37.py -- --p34cams $CAMS --samples $SPP --p34width $WID "$@" > build/p44/$TAG.blender.log 2>&1
rc=$?
grep -E "p34 render|near-plane|peak memory footprint" build/p44/$TAG.blender.log >> $L
echo "exit $rc" >> $L
