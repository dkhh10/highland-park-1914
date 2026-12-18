#!/bin/sh
# Light pass 35e: bytes, plates, crops, lmdiag of a dist (one browser at a time).  sh eset_a.sh <tag> <absDist> <port> <outSuffix>
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; O=$4; S=renders/dev/light/pass38/scripts
L=build/p38/$TAG.log; echo $$ > build/p38/$TAG.pid; echo "start $(date)" > $L
sh $S/bytes.sh ${TAG}_bytes "$BD" $PORT "$W/build/p38/fv_$O.json"; tail -1 build/p38/${TAG}_bytes.log >> $L
sh $S/plates.sh ${TAG}_plates "$BD" $PORT "$W/build/p38/plates_$O"; tail -1 build/p38/${TAG}_plates.log >> $L
sh $S/crops.sh ${TAG}_crops "$BD" $PORT "$W/build/p38/crops_$O"; tail -1 build/p38/${TAG}_crops.log >> $L
sh $S/lmset.sh ${TAG}_lm "$BD" $PORT "$W/build/p38/lm_$O"; tail -1 build/p38/${TAG}_lm.log >> $L
sh $S/switchrun.sh ${TAG}_sw "$BD" $PORT "$W/build/p38/switch_$O"; tail -1 build/p38/${TAG}_sw.log >> $L
echo "exit 0" >> $L
