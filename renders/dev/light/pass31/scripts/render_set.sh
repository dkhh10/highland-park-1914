#!/bin/zsh
# Light pass 31: the eight scored plates (photo1914) and W02, W04, W08 (colour), t 1800, seed 1.
# usage: build/p31/render_set.sh <outdir under build/p31> [skipbuild]
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a0725651b0ed73a6f"
OUT=build/p31/$1
mkdir -p $OUT
rm -f $OUT/done.txt
SB=""
[[ "$2" == "skipbuild" ]] && SB="--skip-build"
npm run render -- --camera R001 --state A --t 1800 --mode photo1914 --out $OUT/ $SB > $OUT/render_R001.log 2>&1 || echo "FAIL R001" >> $OUT/fail.txt
for c in R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  id=${c%%:*}; st=${c##*:}
  npm run render -- --camera $id --state $st --t 1800 --mode photo1914 --out $OUT/ --skip-build > $OUT/render_$id.log 2>&1 || echo "FAIL $id" >> $OUT/fail.txt
done
for c in R004:B R112:B; do
  id=${c%%:*}; st=${c##*:}
  npm run render -- --camera $id --state $st --t 1800 --mode colour --out $OUT/colour/ --skip-build > $OUT/render_${id}_colour.log 2>&1 || echo "FAIL ${id} colour" >> $OUT/fail.txt
done
for w in W02 W04 W05 W08; do
  npm run render -- --waypoint $w --t 1800 --mode colour --out $OUT/tour/ --skip-build > $OUT/render_$w.log 2>&1 || echo "FAIL $w" >> $OUT/fail.txt
done
echo ALLDONE > $OUT/done.txt
