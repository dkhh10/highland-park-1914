#!/bin/sh
# Two clean partial finalizes of the probes part from main's committed lightmap json; compare.
cd "$(dirname "$0")/../.."
BPY=/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13
for r in 1 2; do
  cp build/p32/lightmap_mainref.json assets/light/shop_se.lightmap.json
  $BPY world/blender/light_finalize.py --parts probes > build/p32/finalize_run$r.log 2>&1
  echo "exit $?" >> build/p32/finalize_run$r.log
  cp assets/light/shop_se.lightmap.json build/p32/lightmap_run$r.json
  cp assets/light/shop_se.probes.json build/p32/probes_run$r.json
done
tail -1 build/p32/finalize_run1.log build/p32/finalize_run2.log
cmp build/p32/lightmap_run1.json build/p32/lightmap_run2.json && echo lightmap-identical
cmp build/p32/probes_run1.json build/p32/probes_run2.json && echo probes-identical
