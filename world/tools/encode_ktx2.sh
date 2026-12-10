#!/usr/bin/env bash
# KTX2 / Basis Universal encoding of the material textures and lightmaps (world_scene.md §6).
# Not run yet: no encoder is installed on the build machine (checked 2026-12-09: `which toktx
# basisu ktx` found nothing) and the lighting pass does not install tools. Until it runs, the
# runtime loads the temporary WebP files next to the sources (assets/tex/*.webp,
# assets/light/*.webp).
#
# Inputs:  build/tex/<slot>.{albedo,normal,orm}.png   (world/materials/gen_textures.py)
#          build/light/shop_se.<atlas>.lm.png               (world/blender/light_pass.py --bake-part)
# Outputs: assets/tex/<slot>.<map>.ktx2, assets/light/shop_se.<atlas>.lm.ktx2
# Policy:  normal maps UASTC (+RDO) linear; near-camera albedo (floors) UASTC sRGB; other
#          albedo ETC1S sRGB; ORM ETC1S linear; lightmaps UASTC linear (smooth gradients band
#          badly in ETC1S). Mipmaps for everything; lightmap atlases are mipmapped too because
#          the per-instance rects have a 2-texel gutter only (sample with LOD clamp <= 1).
#
# Usage: world/tools/encode_ktx2.sh [--dry-run]
set -euo pipefail
cd "$(dirname "$0")/../.."
DRY=0; [[ "${1:-}" == "--dry-run" ]] && DRY=1
TOKTX=$(command -v toktx || true)
if [[ -z "$TOKTX" && $DRY -eq 0 ]]; then
  echo "toktx (KTX-Software >= 4.3) not found; install it, or run with --dry-run to list the commands" >&2
  exit 1
fi
run() { if [[ $DRY -eq 1 ]]; then echo "$*"; else "$@"; fi; }
NEAR="mat.env.wood_block mat.env.wood_plank"
for f in build/tex/mat.*.png; do
  b=$(basename "$f" .png)            # <slot>.<map>
  slot=${b%.*}; map=${b##*.}
  out="assets/tex/$b.ktx2"
  case "$map" in
    normal) run toktx --t2 --encode uastc --uastc_quality 2 --uastc_rdo_l 1.0 --zcmp 18 --assign_oetf linear --normal_mode --genmipmap "$out" "$f" ;;
    orm)    run toktx --t2 --encode etc1s --clevel 4 --qlevel 192 --assign_oetf linear --genmipmap "$out" "$f" ;;
    albedo)
      if [[ " $NEAR " == *" $slot "* ]]; then
        run toktx --t2 --encode uastc --uastc_quality 2 --uastc_rdo_l 1.5 --zcmp 18 --assign_oetf srgb --genmipmap "$out" "$f"
      else
        run toktx --t2 --encode etc1s --clevel 4 --qlevel 192 --assign_oetf srgb --genmipmap "$out" "$f"
      fi ;;
  esac
done
run toktx --t2 --encode etc1s --clevel 4 --qlevel 192 --assign_oetf linear --genmipmap assets/tex/tex.macro.noise.ktx2 build/tex/tex.macro.noise.png
for f in build/light/shop_se.*.lm.png; do
  b=$(basename "$f" .png)
  run toktx --t2 --encode uastc --uastc_quality 2 --uastc_rdo_l 0.5 --zcmp 18 --assign_oetf linear --genmipmap "assets/light/$b.ktx2" "$f"
done
# floor mask: UASTC, not ETC1S (pass 4: a lossy codec that shares chroma leaks the oil channel into the wear channel)
run toktx --t2 --encode uastc --uastc_quality 3 --zcmp 18 --assign_oetf linear --genmipmap assets/light/shop_se.floor_mask.ktx2 build/light/shop_se.floor_mask.png
