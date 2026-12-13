#!/bin/sh
# Bake 17: runtime captures after the bake (new lightmaps, line probes, no runtime lamps, floor flash
# shadow), with the sphere-set variants of step 3. One Chrome at a time.
U=http://127.0.0.1:5495/
rm -f build/bake17/done_cap_fin.txt
npx tsx build/bake17/capture.ts --url $U --camera R001 --state A --t 1800 --variants fin,fin+haze,fin+nostatic,fin+nomenocc,fin+noocc > build/bake17/log_cap_fin_R001.txt 2>&1; echo "R001 $?" >> build/bake17/done_cap_fin.txt
npx tsx build/bake17/capture.ts --url $U --camera R112 --state B --t 1800 --variants fin,fin+haze,fin+noflash,fin+nostatic,fin+nomenocc,fin+noocc,fin+shellns > build/bake17/log_cap_fin_R112.txt 2>&1; echo "R112 $?" >> build/bake17/done_cap_fin.txt
npx tsx build/bake17/capture.ts --url $U --camera R004 --state B --t 1800 --variants fin,fin+haze,fin+nostatic,fin+nomenocc,fin+noocc > build/bake17/log_cap_fin_R004.txt 2>&1; echo "R004 $?" >> build/bake17/done_cap_fin.txt
npx tsx build/bake17/capture.ts --url $U --camera W02 --state A --t 1800 --variants fin,fin+haze,fin+nostatic,fin+nomenocc,fin+noocc > build/bake17/log_cap_fin_W02.txt 2>&1; echo "W02 $?" >> build/bake17/done_cap_fin.txt
echo end >> build/bake17/done_cap_fin.txt
