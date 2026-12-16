#!/bin/sh
# Light pass 33: textures for the bake scene, then the path-trace reference of the scene in this tree.
# usage: sh build/p33/pt_main.sh <refdir>     (log <refdir>.log, pid <refdir>.pid; log ends "exit N")
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a" || exit 1
R=$1
L=$R.log
echo $$ > $R.pid
echo "start $(date)" > $L
export CYCLES_CONCURRENT_STATES_MAX=2097152
npx tsx world/tools/expand_instances.ts >> $L 2>&1 || { echo "exit 11" >> $L; exit 11; }
/usr/bin/time -l blender -b --factory-startup --python-exit-code 1 -P world/materials/gen_textures.py > $R.gentex.log 2>&1 || { echo "exit 12" >> $L; exit 12; }
grep -E "peak memory footprint" $R.gentex.log >> $L
sh build/p33/ref_run.sh $R R004,W04,R111,W02 1,2 256 800
tail -1 $R/run.log >> $L
grep -E "peak memory footprint" $R/run.log >> $L
echo "exit 0" >> $L
