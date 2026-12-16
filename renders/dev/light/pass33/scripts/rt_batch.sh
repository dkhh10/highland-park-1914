#!/bin/zsh
# Light pass 32: runtime captures (path-trace comparison), fetch counts, who.ts for one tree.
# usage: zsh build/p33/rt_batch.sh <repo root> <absolute out dir>   (the root's dist must be built)
cd "$1" || exit 1
OUT=$2
mkdir -p $OUT
rm -f $OUT/done.txt
for v in "--cam R004" "--waypoint W04" "--cam R111" "--waypoint W02"; do
  npx tsx build/p33/rt.ts ${=v} --skip-build >> $OUT/rt.log 2>&1 || echo "FAIL rt $v" >> $OUT/fail.txt
done
mkdir -p $OUT/rt && cp build/p33/rt/R004* build/p33/rt/W04* build/p33/rt/R111* build/p33/rt/W02* $OUT/rt/
npx tsx build/p33/fetch2.ts $OUT/fetch.json --skip-build > $OUT/fetch.log 2>&1 || echo "FAIL fetch" >> $OUT/fail.txt
for c in "--camera R001 --state A" "--camera R002 --state B" "--camera R003 --state B" "--camera R004 --state B" "--camera R108 --state A" "--camera R110 --state B" "--camera R111 --state B" "--camera R112 --state B" "--waypoint W02" "--waypoint W04" "--waypoint W05" "--waypoint W08"; do
  npx tsx tools/who.ts ${=c} --t 1800 --out $OUT/who --skip-build >> $OUT/who.log 2>&1 || echo "FAIL who $c" >> $OUT/fail.txt
done
echo ALLDONE > $OUT/done.txt
