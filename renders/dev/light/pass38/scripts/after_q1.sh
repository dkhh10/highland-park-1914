#!/bin/sh
# Light pass 37: wait for bake queue bq1 to finish, then the pier path trace (no haze, 128 spp), so at most two Cycles
# processes run. Log build/p38/ptP.log.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
while ! grep -q "^exit" build/p38/bq1.log 2>/dev/null; do sleep 30; done
HP_DIAG_NO_HAZE=1 P36_NOFLOW=1 P34_PT=build/p38/pt_pier sh renders/dev/light/pass38/scripts/pt_run.sh ptP pier_e,pier_s 128 480
