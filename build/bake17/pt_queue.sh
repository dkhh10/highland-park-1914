#!/bin/sh
# Light pass 14: path traces one after another (one Blender at a time). Usage:
#   sh build/bake17/pt_queue.sh TAG "CAM VARIANTS [extra args]" ...
# Writes build/bake17/log_pt_<CAM>_<TAG>.txt and, at the end, build/bake17/done_<TAG>.txt
TAG=$1
shift
for job in "$@"; do
  set -- $job
  CAM=$1
  VARS=$2
  shift 2
  blender -b --factory-startup --python-exit-code 1 -P build/bake17/pt.py -- --cam "$CAM" --samples 256 --variants "$VARS" "$@" > "build/bake17/log_pt_${CAM}_${TAG}.txt" 2>&1
  echo "$CAM $?" >> "build/bake17/done_${TAG}.txt"
done
echo end >> "build/bake17/done_${TAG}.txt"
