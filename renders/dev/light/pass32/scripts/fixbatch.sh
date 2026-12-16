#!/bin/zsh
# Light pass 32 vertex fix: renders (fixed branch, and pre-fix HEAD for R004), runtime captures, who,
# fetch counts with renderer.info on fixed branch and current main. One browser run at a time.
W=/Users/dk/Projects/First\ Ford\ Factory\ 3D/.claude/worktrees/agent-a0725651b0ed73a6f
P=$W/build/p32
F=$P/fix
mkdir -p $F/tour $F/colour $P/branch2/colour
rm -f $F/fail.txt
cd "$W" || exit 1
npm run render -- --waypoint W02 --t 1800 --mode colour --out $F/tour/ > $F/render_W02.log 2>&1 || echo "FAIL W02" >> $F/fail.txt
npm run render -- --camera R108 --state A --t 1800 --mode colour --out $F/colour/ --skip-build > $F/render_R108.log 2>&1 || echo "FAIL R108" >> $F/fail.txt
npm run render -- --camera R004 --state B --t 1800 --mode colour --out $F/colour/ --skip-build > $F/render_R004.log 2>&1 || echo "FAIL R004" >> $F/fail.txt
zsh $P/rt_batch.sh "$W" $P/fixrt
npx tsx build/p32/fetch2.ts $P/fetch2_fix.json --skip-build > $P/fetch2_fix.log 2>&1 || echo "FAIL fetch2 fix" >> $F/fail.txt
cd "$P/headsrc" || exit 1
npm run render -- --camera R004 --state B --t 1800 --mode colour --out $P/branch2/colour/ > $P/branch2/render_R004.log 2>&1 || echo "FAIL R004 head" >> $F/fail.txt
cd "$P/mainsrc2" || exit 1
npx tsx build/p32/fetch2.ts $P/fetch2_main.json --skip-build > $P/fetch2_main.log 2>&1 || echo "FAIL fetch2 main" >> $F/fail.txt
echo "exit 0"
