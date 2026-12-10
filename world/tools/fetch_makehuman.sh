#!/bin/sh
# Fetch the MakeHuman CC0 data files the worker bodies are built on (data only: no MakeHuman
# code, nothing executed). Licence: CC0 1.0 for the bundled assets (base mesh, targets), see
# LICENSE.md section C and LICENSE.ASSETS.md of github.com/makehumancommunity/makehuman; each
# file also states "explicitly released as CC0 in september 2020" in its header.
# Output: build/assets/char/makehuman/ (git-ignored; world/blender/build_paths.py MAKEHUMAN_DIR; an
# existing copy at the legacy assets/char/src/makehuman/ or at $HP_MAKEHUMAN_DIR is read in place). Usage: sh world/tools/fetch_makehuman.sh
set -e
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
OUT="$ROOT/build/assets/char/makehuman"
mkdir -p "$OUT"
B="https://raw.githubusercontent.com/makehumancommunity/makehuman/master"
curl -sSfL -A "generic-client" -o "$OUT/LICENSE.ASSETS.md" "$B/LICENSE.ASSETS.md"
for f in 3dobjs/base.obj \
  targets/macrodetails/caucasian-male-young.target \
  targets/macrodetails/caucasian-male-old.target \
  targets/macrodetails/universal-male-young-averagemuscle-maxweight.target \
  targets/macrodetails/universal-male-young-averagemuscle-minweight.target \
  targets/macrodetails/universal-male-young-maxmuscle-averageweight.target \
  targets/macrodetails/universal-male-young-minmuscle-averageweight.target \
  targets/macrodetails/universal-male-old-averagemuscle-maxweight.target \
  targets/macrodetails/universal-male-old-averagemuscle-minweight.target \
  targets/macrodetails/height/male-young-averagemuscle-averageweight-maxheight.target \
  targets/macrodetails/height/male-young-averagemuscle-averageweight-minheight.target; do
  curl -sSfL -A "generic-client" -o "$OUT/$(basename "$f")" "$B/makehuman/data/$f"
done
# face shape targets for the face variants (char_mh.py FACE); same source and licence; the
# builder refuses any target whose header does not state CC0 (char_mh.load_target)
mkdir -p "$OUT/face"
for f in nose/nose-scale-horiz-incr nose/nose-hump-incr nose/nose-scale-vert-incr \
  chin/chin-prominent-incr chin/chin-width-incr head/head-square head/head-oval \
  eyebrows/eyebrows-trans-down cheek/l-cheek-bones-incr cheek/r-cheek-bones-incr \
  mouth/mouth-scale-horiz-incr; do
  curl -sSfL -A "generic-client" -o "$OUT/face/$(basename "$f").target" "$B/makehuman/data/targets/$f.target" \
    || echo "missing: $f"
done
ls -l "$OUT" "$OUT/face"
