#!/bin/sh
# Makes assets/stage/table/ anew: pictures in Cycles on this Mac (`render run --here`, no cost), then webp. Uses the CC0 files fetched by get.py into WORK/dl.
#   world/stage/table/blender/bake.sh WORK [width height samples]        about TIME minutes at 2640 1584 112
set -eu
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../../../.." && pwd); work=$1; w=${2:-2640}; h=${3:-1584}; n=${4:-112}; out="$repo/assets/stage/table"; mkdir -p "$work/bake" "$out"; cd "$work/bake"
cp "$here"/*.py "$here/jacket.npz" .; [ -e dl ] || cp -Rc ../dl dl; [ -e empty.blend ] || blender -b --factory-startup --python-expr "import bpy; bpy.ops.wm.save_as_mainfile(filepath='$PWD/empty.blend')" > /dev/null
for s in hot cold; do rm -rf "out_$s"; (cd "$repo" && tools/gpu_lock.sh table sh -c "cd '$work/bake' && render run --again --here --time 60m --out 'out_$s/*' -- blender -b empty.blend -t 4 -P build.py -- dl jacket.npz out_$s --state $s --final --exp 3.0 --w $w --h $h --spp $n"); done
blender -b empty.blend -t 4 -P build.py -- dl jacket.npz out_shapes --final --shapes | grep shapes
# the pictures are kept as shown to the power 0.62 (LIFT in index.ts); of the chair and of the things on the table only what they cover, and a little round it
lift="format=rgb48le,lutrgb=r='65535*pow(val/65535\,0.62)':g='65535*pow(val/65535\,0.62)':b='65535*pow(val/65535\,0.62)'"
grow="dilation,dilation,dilation,dilation,dilation,dilation,dilation,dilation,lutyuv=y='if(gt(val\,8)\,255\,0)'"
layer() { ffmpeg -v error -y -i "out_$1/$2.png" -i "out_$1/mask_$3.png" -filter_complex "[0]$lift,format=gbrp[a];[1]alphaextract,format=gray,negate,scale=iw*$5:ih*$5,$grow,format=gbrp[m];[a][m]blend=all_mode=multiply,format=rgb24" -frames:v 1 "$4_$3.png"; }
pack() { ffmpeg -v error -y -i "out_$1/$2_room.png" -vf "$lift,format=rgb24" "$3_room.png"; layer "$1" "$2_chair" chair "$3" "$5"; layer "$1" "$2_all" things "$3" "$5"; for k in room chair things; do cwebp -quiet -q "$4" -m 6 -sharp_yuv "$3_$k.png" -o "$out/$3_$k.webp"; done; }
glass() { ffmpeg -v error -y -i "out_$1/lamp_glass.png" -i "out_$1/lamp_all.png" -filter_complex "[0]format=gbrp16le[a];[1]format=gbrp16le[b];[a][b]blend=all_expr='65535*pow(max(0,pow(A/65535,2.2)-pow(B/65535,2.2)-0.002),0.62/2.2)',format=rgb24" -frames:v 1 "$2_glass.png"; cwebp -quiet -q 90 -m 6 -sharp_yuv "$2_glass.png" -o "$out/$2_glass.webp"; }
glass hot opening; glass cold end; pack hot lamp opening 93 2; pack cold lamp end 93 2; pack cold night night 88 1
cp out_shapes/table.bin out_shapes/table.json "$out/"; ls -l "$out"
