#!/bin/bash
# usage: bash build/r10/scan_apron.sh <bodies> <tag>=<max,all> ...   (one Blender process at a time)
cd "$(dirname "$0")/../.."
export HP_MAKEHUMAN_DIR="/Users/dk/Projects/First Ford Factory 3D/build/vendor/makehuman"
B="$1"; shift
for kv in "$@"; do
  tag="${kv%%=*}"; val="${kv#*=}"
  HP_APRON_EXP="$val" blender -b --factory-startup -P build/r10/apron_pen.py -- "$tag" "$B" > "build/r10/logs/apron_$tag.txt" 2>&1
  grep -E "^APRON|Error" "build/r10/logs/apron_$tag.txt"
done
