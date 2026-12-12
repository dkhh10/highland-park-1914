#!/bin/zsh
# Light bake 14: render/plate ratios (frame / top third / bottom third, 1914 mode) per reference camera.
# Usage: zsh build/bake14/ratios.sh <dir holding <cam>_<state>_t1800_photo1914.png>
cd "${0:A:h}/../.."
for c in R001 R002 R003 R004 R108 R110 R111 R112; do
  f=$(ls $1/${c}_?_t1800_photo1914.png 2>/dev/null | head -1)
  [[ -n $f ]] && npx tsx tools/flash_fit.ts $c $f | grep -v '^plate'
done
