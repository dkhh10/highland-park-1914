#!/bin/sh
# Ceiling diagnosis: one Cycles job (pt_render.py) when the machine has a Blender slot (at most 4 Blender processes,
# at most 2 Cycles jobs project-wide, no d171 LOCK, not on battery below 20 %). sh run_pt.sh <tag> <views> <samples> <width> [args]
# Log build/ceiling/<tag>.log; Blender's own output build/ceiling/<tag>.blender.log; peak memory from /usr/bin/time -l.
W="$(cd "$(dirname "$0")/../../../.." && pwd)"
cd "$W" || exit 1
TAG=$1; VIEWS=$2; SPP=$3; WID=$4; shift 4
L=build/ceiling/$TAG.log
LOCK="/Users/dk/Projects/First Ford Factory 3D/build/d171/LOCK"
echo "queued $(date)" > $L
while :; do
  nb=$(pgrep -x Blender | wc -l | tr -d ' ')
  nc=$(pgrep -fl "Blender" | grep -cE "light_pass.py|bake_all|pt_render.py|pt37.py|pt34.py|light_johnr|--bake-part|--render")
  bat=$(pmset -g batt | grep -o '[0-9]*%' | tr -d '%'); src=$(pmset -g batt | head -1)
  okbat=1; case "$src" in *Battery*) [ "${bat:-100}" -lt 20 ] && okbat=0;; esac
  if [ "$nb" -lt 4 ] && [ "$nc" -lt 2 ] && { [ ! -e "$LOCK" ] || [ "$CEIL_IGNORE_LOCK" = 1 ]; } && [ $okbat = 1 ]; then break; fi
  sleep 30
done
echo "start $(date) views $VIEWS spp $SPP width $WID args $* (blender procs before: $nb, cycles jobs: $nc)" >> $L
export CYCLES_CONCURRENT_STATES_MAX=${CEIL_STATES:-262144}
/usr/bin/time -l blender -b --factory-startup -t ${CEIL_THREADS:-4} --python-exit-code 1 -P renders/dev/ceiling/scripts/pt_render.py -- --views $VIEWS --samples $SPP --width $WID "$@" > build/ceiling/$TAG.blender.log 2>&1
rc=$?
grep -E "ceil render|ceil:|peak memory footprint|maximum resident|Error|error:" build/ceiling/$TAG.blender.log | head -40 >> $L
echo "exit $rc $(date)" >> $L
