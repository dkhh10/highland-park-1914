#!/bin/sh
# The two films of the magneto room, with dense sheets of six pictures a second.   tools/magneto_film.sh <out dir> [1913|1914]
# A path of `beside` places: seconds : man : along,across : look along,across,height : eye height : field of view (tools/magneto_room.ts).
# At the hands head and hands of the man stay in the picture together (D418).
cd "$(dirname "$0")/.." || exit 1
S="${SIZE:-1600x900}"; O="$1"; Y="${2:-1913 1914}"
for y in $Y; do
  if [ "$y" = 1913 ]; then F='1913:24:5:1.5,3.2:-4,0,1 > 5:3:0.6,1.5:-0.6,0,0.9 > 11:3:0.6,1.5:-0.6,0,0.9 > 13:2:0.5,1.5:0,-0.1,0.95:1.5:46 > 20:2:0.5,1.5:0,-0.1,0.95:1.5:46 > 23:1:-0.6,1.9:2.5,0,0.95 > 27:1:-0.6,1.9:2.5,0,0.95 > 27:7:0.7,1.35:0,-0.1,0.95:1.45:50 > 34:7:0.5,1.2:0,-0.1,0.95:1.45:50'
  else F='1914:131:3:0,3.2:-2.4,0,1 > 5:2:0.6,1.7:-0.3,-0.1,1.15:1.6:50 > 13:2:0.45,1.6:0,-0.2,1.15:1.55:48 > 20:2:0.45,1.6:0,-0.2,1.15:1.55:48 > 27:2:-0.5,1.5:0,-0.2,1.15:1.55:48 > 27:5:0.75,1.45:0,-0.15,1.2:1.55:50 > 33:5:0.6,1.35:0,-0.15,1.2:1.55:50 > 33:7:0.8,1.7:-1.4,0,0.95 > 39:7:0.5,1.5:-1.4,0,0.95'; fi
  tools/gpu_lock.sh room npx tsx tools/magneto_room.ts --out "$O" --size "$S" --sound --name "magneto_$y" --film "$F" || exit 1
  ffmpeg -y -loglevel error -i "$O/magneto_$y.mp4" -vf "fps=6,scale=400:-1,tile=6x8" "$O/dense_${y}_%02d.png"
done
