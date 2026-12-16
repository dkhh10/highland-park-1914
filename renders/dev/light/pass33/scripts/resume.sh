#!/bin/zsh
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a" || exit 1
O=build/p33/resume
mkdir -p $O
echo $$ > $O.pid
echo "start $(date) $(git rev-parse --short HEAD)" > $O.log
npm run check:ui > $O/check_ui_1.log 2>&1; echo "check_ui run1 exit $?" >> $O.log
if [ "$(grep -c "^FAIL" $O/check_ui_1.log)" != "0" ]; then npm run check:ui > $O/check_ui_2.log 2>&1; echo "check_ui run2 exit $?" >> $O.log; fi
npm run check:photo > $O/check_photo.log 2>&1; echo "check_photo exit $?" >> $O.log
echo "exit 0" >> $O.log
