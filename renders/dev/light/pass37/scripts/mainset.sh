#!/bin/sh
# Light pass 35e: every main-side capture, one browser at a time: first-view bytes, plates, crops, cmp34 runtime set,
# lmdiag (baked L, rect codes) at the cmp34 and sash views.  sh mainset.sh <tag> <absDist> <port> <outPrefix>
# Log build/p37/<tag>.log, last line "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a9cee7a777b7d8b16"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; O=$4; S=renders/dev/light/pass37/scripts
L=build/p37/$TAG.log; echo $$ > build/p37/$TAG.pid; echo "start $(date)" > $L
rc=0
sh $S/bytes.sh ${TAG}_bytes "$BD" $PORT "$W/build/p37/fv_$O.json"; tail -1 build/p37/${TAG}_bytes.log >> $L
sh $S/plates.sh ${TAG}_plates "$BD" $PORT "$W/build/p37/plates_$O"; tail -1 build/p37/${TAG}_plates.log >> $L
sh $S/crops.sh ${TAG}_crops "$BD" $PORT "$W/build/p37/crops_$O"; tail -1 build/p37/${TAG}_crops.log >> $L
sh $S/rtset.sh ${TAG}_rt "$BD" $PORT "$W/build/p37/rt_$O"; tail -1 build/p37/${TAG}_rt.log >> $L
sh $S/lmset.sh ${TAG}_lm "$BD" $PORT "$W/build/p37/lm_$O"; tail -1 build/p37/${TAG}_lm.log >> $L
echo "exit $rc" >> $L
