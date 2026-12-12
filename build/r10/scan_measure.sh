#!/bin/bash
# usage: bash build/r10/scan_measure.sh <bodies> "<tag>=<HP_PUSH_EXP value>" ...   (full check_workers measure per setting)
cd "$(dirname "$0")/../.."
export HP_MAKEHUMAN_DIR="/Users/dk/Projects/First Ford Factory 3D/build/vendor/makehuman"
B="$1"; shift
for kv in "$@"; do
  tag="${kv%%=*}"; val="${kv#*=}"
  HP_PUSH_EXP="$val" PEN_ALL_ROWS=1 blender -b --factory-startup -P world/blender/check_workers.py -- --measure "$tag" --bodies "$B" --no-foot > "build/r10/logs/measure_$tag.txt" 2>&1
  echo "== $tag ($val)"; grep -E "^penetration:|Error" "build/r10/logs/measure_$tag.txt" | cut -c1-900
done
