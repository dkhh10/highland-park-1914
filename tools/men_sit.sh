#!/bin/sh
# Seated cloth for the cuts named, then hidden cloth out, pack and test. Usage: sh tools/men_sit.sh jumper_b sack_b bib_d
cd "$(dirname "$0")/../world/blender/stage/men" || exit 1
export OMP_NUM_THREADS=4; P=../../../../build/men/venv/bin/python
for o in "$@"; do $P wardrobe.py "$o" sit && $P -u crew.py outfit "$o" && $P crew.py maps "$o" && echo "OK $o" || { echo "FAIL $o"; exit 1; }; done
$P -u crew.py hide && $P crew.py bodies && $P crew.py list && $P crew.py pictures && cd ../../../.. && npx tsx world/blender/stage/men/packcrew.ts && npx vitest run --maxWorkers=2 world/stage/men
