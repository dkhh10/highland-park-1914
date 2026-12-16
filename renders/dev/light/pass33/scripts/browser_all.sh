#!/bin/zsh
# Light pass 33: every browser measurement of one tree state, one browser run at a time.
# usage: zsh build/p33/browser_all.sh <abs out dir>   (log <out>.log, pid <out>.pid; log ends "exit N")
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a"
cd "$W" || exit 1
OUT=$1
L=$OUT.log
echo $$ > $OUT.pid
mkdir -p $OUT
echo "start $(date) $(git rev-parse --short HEAD) dirty=$(git status --porcelain | grep -v '^??' | wc -l)" > $L
zsh build/p33/render_set.sh "$W" $OUT/renders >> $L 2>&1; echo "render_set done $(date)" >> $L
zsh build/p33/rt_batch.sh "$W" $OUT/rtb >> $L 2>&1; echo "rt_batch done $(date)" >> $L
npx tsx build/p33/dumpcode.ts $OUT/dumpcode.json --skip-build > $OUT/dumpcode.log 2>&1; echo "dumpcode exit $?" >> $L
npm run check:photo > $OUT/photo.log 2>&1; echo "check:photo exit $?" >> $L
cat $OUT/renders/fail.txt $OUT/rtb/fail.txt >> $L 2>/dev/null
echo "exit 0" >> $L
