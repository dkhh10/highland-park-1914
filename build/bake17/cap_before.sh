#!/bin/sh
# Bake 17: runtime captures of main as it is (main's lit.ts and assets/light), with the export of
# the posed men for the path traces. One Chrome at a time.
U=http://127.0.0.1:5495/
rm -f build/bake17/done_cap_pre.txt
npx tsx build/bake17/capture.ts --url $U --camera R001 --state A --t 1800 --export --variants pre,pre+haze,pre+nolamps > build/bake17/log_cap_pre_R001.txt 2>&1; echo "R001 $?" >> build/bake17/done_cap_pre.txt
npx tsx build/bake17/capture.ts --url $U --camera R112 --state B --t 1800 --export --variants pre,pre+haze,pre+noflash > build/bake17/log_cap_pre_R112.txt 2>&1; echo "R112 $?" >> build/bake17/done_cap_pre.txt
npx tsx build/bake17/capture.ts --url $U --camera R004 --state B --t 1800 --export --variants pre,pre+haze > build/bake17/log_cap_pre_R004.txt 2>&1; echo "R004 $?" >> build/bake17/done_cap_pre.txt
npx tsx build/bake17/capture.ts --url $U --camera W02 --state A --t 1800 --export --variants pre,pre+haze > build/bake17/log_cap_pre_W02.txt 2>&1; echo "W02 $?" >> build/bake17/done_cap_pre.txt
echo end >> build/bake17/done_cap_pre.txt
