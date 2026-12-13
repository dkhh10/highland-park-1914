#!/bin/sh
# Bake 17: per-man tables, runtime / path trace, before (main as it is: "pre") and after (final
# code and bake, furniture spheres off: "fin+nostatic"; haze rows "fin+haze" still had them on).
T=build/bake17/tables
mkdir -p $T
run() { npx tsx build/bake17/analyse.ts --cam $1 --rt $2 --pt $3 --dmax $4 2>&1 | grep -v "^npm" > $T/$1_$2_vs_$3.txt; }
for v in pre fin+nostatic; do
  run R001 $v nohaze 7; run R112 $v nohaze 7; run R004 $v nohaze 15; run W02 $v nohaze 7
done
run R001 pre+haze haze 7; run R001 fin+haze haze 7
run R112 pre+haze haze 7; run R112 fin+haze haze 7
run R004 pre+haze haze 15; run R004 fin+haze haze 15
run W02 pre+haze haze 7; run W02 fin+haze haze 7
run R112 pre+noflash nohaze-noflash 7; run R112 fin+noflash nohaze-noflash 7
run R112 fin+shellns nohaze 7
run R001 pre+nolamps nohaze 7
for c in R001 R112 W02; do npx tsx build/bake17/normal_bins.ts --cam $c --rt fin+nostatic --pt nohaze 2>&1 | grep -v "^npm" > $T/${c}_normal_bins.txt; done
npx tsx build/bake17/normal_bins.ts --cam R004 --rt fin+nostatic --pt nohaze --dmax 15 2>&1 | grep -v "^npm" > $T/R004_normal_bins.txt
echo end > $T/done.txt
