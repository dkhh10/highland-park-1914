#!/bin/sh
# Slice 2 lighting (light-johnr): bake of the John R Final Assembly room, with the conventions of
# bake_all.sh: one Blender process per part, run one after the other (one Cycles bake at a time;
# machine limit two project-wide), the Metal path-state pool capped, peak memory per process
# recorded by /usr/bin/time -l in build/light_johnr/time_<part>.txt and copied into
# assets/light/johnr_fa.lightmap.json (peakMemory_GB) by the finalize step. Run from the
# repository root:
#
#     sh world/blender/bake_johnr.sh [part ...]        (default: floor shell inst probes)
#
# Settings: world/lighting/johnr_fa.json. The slot textures are read from the shipped assets/tex.
set -e
export CYCLES_CONCURRENT_STATES_MAX=2097152
PARTS="${*:-floor shell inst probes}"
mkdir -p build/light_johnr
# light-glazing55 (D238 addendum): the material inputs these parts read; the finalize records them (materialInputs)
npx tsx world/tools/check_bake_inputs.ts --material-digest > build/light_johnr/material_inputs.json
npx tsx world/tools/prep_johnr_bake.ts
for p in $PARTS; do
  echo "=== bake part $p"
  HP_BAKE_TILE_PX=512 /usr/bin/time -l blender -b --factory-startup -t "${HP_BLENDER_THREADS:-4}" --python-exit-code 1 -P world/blender/light_johnr.py -- --part "$p" \
    > "build/light_johnr/log_$p.txt" 2> "build/light_johnr/time_$p.txt" || { tail -40 "build/light_johnr/log_$p.txt"; tail -40 "build/light_johnr/time_$p.txt"; exit 1; }
  grep -E "bake part|peak memory footprint|real" "build/light_johnr/log_$p.txt" "build/light_johnr/time_$p.txt" | tail -4
done
# finalize: no scene, no Cycles; a Python with numpy and Pillow, as light_finalize.py in bake_all.sh
# (Blender's own Python, found as bake_all.sh finds it: the system python3 may lack numpy; light-rebake53)
BPY="${BPY:-$(ls -d /Applications/Blender.app/Contents/Resources/*/python/bin/python3* 2>/dev/null | head -1)}"
"${BPY:-python3}" world/blender/light_johnr.py --finalize
