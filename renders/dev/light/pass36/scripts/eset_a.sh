#!/bin/sh
# Light pass 35e: bytes, plates, crops, lmdiag of a dist (one browser at a time).  sh eset_a.sh <tag> <absDist> <port> <outSuffix>
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-acf3519c6d0355f5d"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; O=$4; S=renders/dev/light/pass36/scripts
L=build/p36/$TAG.log; echo $$ > build/p36/$TAG.pid; echo "start $(date)" > $L
sh $S/bytes.sh ${TAG}_bytes "$BD" $PORT "$W/build/p36/fv_$O.json"; tail -1 build/p36/${TAG}_bytes.log >> $L
sh $S/plates.sh ${TAG}_plates "$BD" $PORT "$W/build/p36/plates_$O"; tail -1 build/p36/${TAG}_plates.log >> $L
sh $S/crops.sh ${TAG}_crops "$BD" $PORT "$W/build/p36/crops_$O"; tail -1 build/p36/${TAG}_crops.log >> $L
sh $S/lmset.sh ${TAG}_lm "$BD" $PORT "$W/build/p36/lm_$O"; tail -1 build/p36/${TAG}_lm.log >> $L
sh $S/switchrun.sh ${TAG}_sw "$BD" $PORT "$W/build/p36/switch_$O"; tail -1 build/p36/${TAG}_sw.log >> $L
echo "exit 0" >> $L
