#!/bin/sh
# Light pass 35e: a queue of bake parts, one Blender process each, as world/blender/bake_all.sh runs them (states and
# tile per part), raw results kept for the texel-noise study (HP_KEEP_RAW). Two queues may run at once (the machine's
# limit of two Cycles bakes). No finalize here.   sh bakeq.sh <tag> <part> [part ...]
# Log build/p37/<tag>.log, last line "exit N". Battery: refuses to start below 20 % on battery.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a9cee7a777b7d8b16"
cd "$W" || exit 1
TAG=$1; shift
L=build/p37/$TAG.log; echo $$ > build/p37/$TAG.pid; echo "start $(date) parts $*" > $L
rc=0
for p in "$@"; do
  if pmset -g batt | grep -q "Battery Power"; then
    pct=$(pmset -g batt | grep -o "[0-9]*%" | tr -d %); [ "${pct:-0}" -lt 20 ] && { echo "STOP battery $pct" >> $L; rc=2; break; }
  fi
  STATES=2097152; TILE=""
  case "$p" in inst|inst@*) STATES=524288; TILE=256;; esac
  echo "=== $p $(date)" >> $L
  HP_KEEP_RAW=1 CYCLES_CONCURRENT_STATES_MAX=$STATES HP_BAKE_TILE_PX=$TILE /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 \
    -P world/blender/light_pass.py -- --bake-part "$p" > "build/light/log_$p.txt" 2> "build/light/time_$p.txt" || { rc=1; echo "FAIL $p" >> $L; tail -5 "build/light/time_$p.txt" >> $L; break; }
  grep -E "peak memory footprint" "build/light/time_$p.txt" | sed "s/^/$p /" >> $L
  grep -E "bake .* spp|done in|island footprints|island-aware" "build/light/log_$p.txt" | tail -8 >> $L
  if [ "$p" = "inst" ]; then
    mkdir -p build/p37/raw_inst && cp build/light/inst_AB_DIFFUSE.npy build/light/inst_AB_POSITION.npy build/light/inst_AB_NORMAL.npy build/light/part_inst.json build/p37/raw_inst/ 2>/dev/null
  fi
done
echo "exit $rc" >> $L
