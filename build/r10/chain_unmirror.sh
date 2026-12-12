#!/bin/bash
# crowd r10 ruling: rebuild with BRACE_HEAD_HAND "L" (tip fix kept) and re-measure; one Blender process at a time
cd "$(dirname "$0")/../.."
export HP_MAKEHUMAN_DIR="/Users/dk/Projects/First Ford Factory 3D/build/vendor/makehuman"
L=build/r10/logs
B="blender -b --factory-startup -P"
step() { echo "== $1 $(date +%H:%M:%S)"; }
step build;   $B world/blender/build_workers.py > $L/build_l.txt 2>&1; echo "exit $?"
step pack;    npx tsx world/tools/pack_char.ts > $L/pack_l.txt 2>&1; echo "exit $?"; tail -1 $L/pack_l.txt
step tip;     $B build/r10/brace_tip.py > $L/tip_l.txt 2>&1; echo "exit $?"; grep "^TIP b1" $L/tip_l.txt
step brace;   $B world/blender/diag_brace_r08.py -- --lines h27 --json renders/dev/crowd/r10/brace_chin.json > $L/brace_l.txt 2>&1; echo "exit $?"; grep SUMMARY $L/brace_l.txt
step face;    $B world/blender/diag_face_cover.py -- --match brace --out build/r10/face_cover_brace.json > $L/face_l.txt 2>&1; echo "exit $?"; grep -c "^COVER" $L/face_l.txt
step pairs;   $B world/blender/diag_arms_r09.py -- --pairs --json renders/dev/crowd/r10/neighbour_pairs.json > $L/pairs_l.txt 2>&1; echo "exit $?"; grep SUMMARY $L/pairs_l.txt
step mixed;   $B build/r10/neighbours_mixed.py -- build/r10/neighbours_mixed.json > $L/mixed_l.txt 2>&1; echo "exit $?"; grep "^MIXED" $L/mixed_l.txt
step measure; PEN_ALL_ROWS=1 $B world/blender/check_workers.py -- --measure r10_after > $L/measure_l.txt 2>&1; echo "exit $?"; grep "^penetration:" $L/measure_l.txt | cut -c1-200
step apron;   $B build/r10/apron_pen.py -- after_l > $L/apron_l.txt 2>&1; echo "exit $?"
step done
