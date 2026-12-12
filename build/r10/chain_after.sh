#!/bin/bash
# crowd r10: full rebuild and every after-measure, one Blender process at a time
cd "$(dirname "$0")/../.."
export HP_MAKEHUMAN_DIR="/Users/dk/Projects/First Ford Factory 3D/build/vendor/makehuman"
L=build/r10/logs
B="blender -b --factory-startup -P"
mkdir -p renders/dev/crowd/r10
step() { echo "== $1 $(date +%H:%M:%S)"; }
step build;   $B world/blender/build_workers.py > $L/build_after.txt 2>&1; echo "exit $?"; tail -3 $L/build_after.txt
step pack;    npx tsx world/tools/pack_char.ts > $L/pack_after.txt 2>&1; echo "exit $?"
step brace;   $B world/blender/diag_brace_r08.py -- --lines h27 --json renders/dev/crowd/r10/brace_chin.json > $L/brace_after.txt 2>&1; echo "exit $?"; grep SUMMARY $L/brace_after.txt
step face;    $B world/blender/diag_face_cover.py -- --match brace --out build/r10/face_cover_brace.json > $L/face_after.txt 2>&1; echo "exit $?"; tail -6 $L/face_after.txt
step pairs;   $B world/blender/diag_arms_r09.py -- --pairs --json renders/dev/crowd/r10/neighbour_pairs.json > $L/pairs_after.txt 2>&1; echo "exit $?"; grep SUMMARY $L/pairs_after.txt
step mixed;   $B build/r10/neighbours_mixed.py -- renders/dev/crowd/r10/neighbours_mixed.json > $L/mixed_after.txt 2>&1; echo "exit $?"; tail -4 $L/mixed_after.txt
step measure; PEN_ALL_ROWS=1 $B world/blender/check_workers.py -- --measure r10_after > $L/measure_after.txt 2>&1; echo "exit $?"; grep -E "^penetration:|FAIL|PASS" $L/measure_after.txt | cut -c1-600
step apron;   $B build/r10/apron_pen.py -- after > $L/apron_after.txt 2>&1; echo "exit $?"; tail -3 $L/apron_after.txt
step done
