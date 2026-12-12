#!/bin/sh
# Blender baked-preview references (light_pass.py --preview), bake 16 (D070 item 1): one Blender
# process per camera group instead of all nine cameras in one, as the inst bake part was split in
# bake 15. Bake 15's single process peaked at 7.95 GB footprint; bake 16 measured the stages of that
# single process (build/b16 log): the scene before the first render holds 0.6 GB, the peaks come
# from the Cycles renders and grow from camera to camera (4.84 GB after R001, 7.89 GB at R002, the
# sixth camera), i.e. a single process carries every earlier render's allocations. A fresh
# process per group and the path-state pool capped at 512k (as the inst part; the pool size
# schedules the work, the per-pixel samples do not depend on it) keep each process low. Groups of
# at most three cameras of one plant state (R001, R108 are State A; the rest B), so no process
# switches state. Peak memory per process: build/light/time_preview_<group>.txt. Run from the repository root:
#
#     sh world/blender/preview_all.sh            (after a bake; writes renders/dev/light/*_baked_*.png)
#
# One Blender process at a time.
set -e
mkdir -p build/light
for g in "R001,R108" "R003,R004" "R006,R002" "R110,R111,R112"; do
  n=$(echo "$g" | tr ',' '_')
  CYCLES_CONCURRENT_STATES_MAX=524288 \
  /usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/blender/light_pass.py -- --preview --only "$g" \
    > "build/light/log_preview_$n.txt" 2> "build/light/time_preview_$n.txt" || { tail -30 "build/light/log_preview_$n.txt"; tail -30 "build/light/time_preview_$n.txt"; exit 1; }
  echo "=== preview $g"
  grep -E "memory .*peak so far" "build/light/log_preview_$n.txt" | tail -4 || true
  grep -E "maximum resident set size|peak memory footprint" "build/light/time_preview_$n.txt"
done
