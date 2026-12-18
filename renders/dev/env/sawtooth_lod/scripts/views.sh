#!/bin/sh
# usage: MAIN_GLB=<main tile glb> sh views.sh <outdir> (raycast summary of 8 views, lod0 / branch tier / main tier)
W="$(cd "$(dirname "$0")/../../../../.." && pwd)"
MAIN_GLB=${MAIN_GLB:?main tile glb}
O=$1; mkdir -p $O; cd "$W"
run() { # name glb mode lod [pose]
  if [ -n "$5" ]; then POSE=$5 npx tsx renders/dev/env/sawtooth_lod/scripts/glazing_rays.ts $2 320 X $O/$1.json $3 $4 2>&1 | grep -v "npm notice\|^cam\|^cand" | sed "s/^/$1 /"; 
  else npx tsx renders/dev/env/sawtooth_lod/scripts/glazing_rays.ts $2 320 $6 $O/$1.json $3 $4 2>&1 | grep -v "npm notice\|^cam\|^cand" | sed "s/^/$1 /"; fi; }
NEW=assets/env/env.shop.sawtooth_tile.glb; MAIN=$MAIN_GLB
for v in R004 R111 R001 R108 W02; do
  run ${v}_l0 $NEW fixed 0 "" $v; run ${v}_new $NEW tier 0 "" $v; run ${v}_main $MAIN tier 0 "" $v
done
for p in "north:560,120,5.5,560,320,16,60" "west:640,150,5.5,300,150,16,60" "fly:450,-150,160,560,200,20,60"; do
  n=${p%%:*}; q=${p#*:}
  run ${n}_l0 $NEW fixed 0 $q; run ${n}_new $NEW tier 0 $q; run ${n}_main $MAIN tier 0 $q
done
echo done
