#!/bin/sh
# Light pass 37: plates and crops of one dist, one browser at a time.  sh platecrop.sh <tag> <absDist> <port> <suffix>
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a9cee7a777b7d8b16"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; O=$4; S=renders/dev/light/pass37/scripts
L=build/p37/$TAG.log; echo "start $(date)" > $L
sh $S/plates.sh ${TAG}_plates "$BD" $PORT "$W/build/p37/plates_$O"; tail -1 build/p37/${TAG}_plates.log >> $L
sh $S/crops.sh ${TAG}_crops "$BD" $PORT "$W/build/p37/crops_$O"; tail -1 build/p37/${TAG}_crops.log >> $L
echo "exit 0" >> $L
