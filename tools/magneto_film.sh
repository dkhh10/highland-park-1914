#!/bin/sh
# The two films of the magneto room, with dense sheets of six pictures a second.   tools/magneto_film.sh <out dir> [1913|1914]
# A path of `beside` places: seconds : man : along,across : look along,across,height : eye height : field of view (tools/magneto_room.ts).
# At the hands head and hands of the man stay in the picture together (D418).
cd "$(dirname "$0")/.." || exit 1
S="${SIZE:-1600x900}"; O="$1"; Y="${2:-1913 1914}"
for y in $Y; do
  # 1913: the row moves on at 30 s and 47 s of the plant; 1914: from the first sprocket along the whole chain to the last one (D433)
  if [ "$y" = 1913 ]; then F='1913:24:5:1.5,3.2:-4,0,1 > 4:3:0.9,1.7:-0.5,0,0.85:1.6:52 > 9:3:0.7,1.5:-0.4,0,0.85:1.55:50 > 12:2:0.5,1.5:0,-0.1,0.95:1.5:46 > 19:2:0.5,1.5:0,-0.1,0.95:1.5:46 > 19:6:1.3,1.9:-0.9,0,0.85:1.55:52 > 26:6:1,1.7:-0.9,0,0.85:1.55:52 > 29:7:0.7,1.35:0,-0.1,0.95:1.45:50 > 36:7:0.5,1.2:0,-0.1,0.95:1.45:50'
  else F='1914:131:0:-1.7,1.25:-0.3,0,0.8:1.3:52 > 4:0:-0.9,1.35:0.6,0,0.85:1.4:52 > 8:3:0.2,1.75:0.9,-0.1,1.05:1.55:50 > 11:5:0.65,1.45:0,-0.15,1.2:1.55:48 > 15:5:0.5,1.35:0,-0.15,1.2:1.55:48 > 22:7:0.6,1.5:0,-0.15,1.05:1.55:48 > 28:7:0.4,1.4:0,-0.15,1.05:1.55:48 > 36:13:0.6,1.6:1.6,0,0.85:1.45:50 > 41:13:1,1.3:1.75,0,0.8:1.35:48'; fi
  tools/gpu_lock.sh room npx tsx tools/magneto_room.ts --out "$O" --size "$S" --sound --name "magneto_$y" --film "$F" || exit 1
  ffmpeg -y -loglevel error -i "$O/magneto_$y.mp4" -vf "fps=6,scale=400:-1,tile=6x8" "$O/dense_${y}_%02d.png"
done
