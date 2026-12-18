#!/bin/sh
# Light pass 37: wait for bake queue bq1 to finish, then the pier path trace (no haze, 128 spp), so at most two Cycles
# processes run. Log build/p37/ptP.log.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a9cee7a777b7d8b16"
cd "$W" || exit 1
while ! grep -q "^exit" build/p37/bq1.log 2>/dev/null; do sleep 30; done
HP_DIAG_NO_HAZE=1 P36_NOFLOW=1 P34_PT=build/p37/pt_pier sh renders/dev/light/pass37/scripts/pt_run.sh ptP pier_e,pier_s 128 480
