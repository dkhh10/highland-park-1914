#!/bin/sh
# light-cleanse50 step 4: D171 interleaved, main vs cleanse with a main control, both orders, 3 rounds each.
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-abafe77ce44fb29a8"
S=/private/tmp/claude-501/s/702063390616/scratchpad
cd "$WT"
OWNLOCK=1 sh $S/quiet.sh > $S/c50/d171_quiet1.log 2>&1
BASEPORT=5860 RESNAME=cleanse50_fwd sh renders/dev/fe/d171/scripts/uncapped_abc.sh 3 M=4a964f27 C=25ec299b N=4a964f27 > $S/c50/d171_fwd.log 2>&1
OWNLOCK=1 sh $S/quiet.sh > $S/c50/d171_quiet2.log 2>&1
SKIP_BUILD=1 BASEPORT=5860 RESNAME=cleanse50_rev sh renders/dev/fe/d171/scripts/uncapped_abc.sh 3 C=25ec299b M=4a964f27 N=4a964f27 > $S/c50/d171_rev.log 2>&1
echo D171DONE $(date +%T) > $S/c50/d171_done
