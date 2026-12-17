#!/bin/sh
# Light pass 35e: bytes, plates, crops, lmdiag of a dist (one browser at a time).  sh eset_a.sh <tag> <absDist> <port> <outSuffix>
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35e"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; O=$4; S=renders/dev/light/pass35e/scripts
L=build/p35e/$TAG.log; echo $$ > build/p35e/$TAG.pid; echo "start $(date)" > $L
sh $S/bytes.sh ${TAG}_bytes "$BD" $PORT "$W/build/p35e/fv_$O.json"; tail -1 build/p35e/${TAG}_bytes.log >> $L
sh $S/plates.sh ${TAG}_plates "$BD" $PORT "$W/build/p35e/plates_$O"; tail -1 build/p35e/${TAG}_plates.log >> $L
sh $S/crops.sh ${TAG}_crops "$BD" $PORT "$W/build/p35e/crops_$O"; tail -1 build/p35e/${TAG}_crops.log >> $L
sh $S/lmset.sh ${TAG}_lm "$BD" $PORT "$W/build/p35e/lm_$O"; tail -1 build/p35e/${TAG}_lm.log >> $L
sh $S/switchrun.sh ${TAG}_sw "$BD" $PORT "$W/build/p35e/switch_$O"; tail -1 build/p35e/${TAG}_sw.log >> $L
echo "exit 0" >> $L
