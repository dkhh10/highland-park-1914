#!/bin/sh
# Light pass 33 step G1: is the floor-mask change at X 552-622, Y 128-161 ft the layout? light_pass.py
# --mask-only on the current tree, then with background_se.json as at e22aec51 (the last committed
# mask on main). Both masks kept in build/p33/mask_test/; the shipped mask and the layout file restored.
# usage: sh build/p33/mask_test.sh   (log build/p33/mask_test.log, pid build/p33/mask_test.pid; ends "exit N")
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a"
cd "$W" || exit 1
L=build/p33/mask_test.log
O=build/p33/mask_test
mkdir -p $O
echo $$ > build/p33/mask_test.pid
echo "start $(date)" > $L
cp assets/light/shop_se.floor_mask.webp $O/shipped.webp
cp world/layout/background_se.json $O/background_se.now.json
blender -b --factory-startup --python-exit-code 1 -P world/blender/light_pass.py -- --mask-only > $O/now.log 2>&1
echo "mask now exit $?" >> $L
cp assets/light/shop_se.floor_mask.webp $O/mask_now.webp
cp build/p33/bg_e22.json world/layout/background_se.json
blender -b --factory-startup --python-exit-code 1 -P world/blender/light_pass.py -- --mask-only > $O/old.log 2>&1
echo "mask old-layout exit $?" >> $L
cp assets/light/shop_se.floor_mask.webp $O/mask_oldlayout.webp
cp $O/background_se.now.json world/layout/background_se.json
cp $O/shipped.webp assets/light/shop_se.floor_mask.webp
cmp -s $O/shipped.webp assets/light/shop_se.floor_mask.webp && echo "shipped mask restored" >> $L
cmp -s $O/background_se.now.json world/layout/background_se.json && echo "layout restored" >> $L
echo "exit 0" >> $L
