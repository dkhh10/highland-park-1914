#!/bin/sh
# The film for showing: the story as captured, then two cards of credits; a small file for passing on, and the licence texts beside it.
#   tools/gpu_lock.sh finish tools/release/finish.sh <story.mp4> <out folder>
set -eu
in=$1; out=$2; here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d); mkdir -p "$out"
node --input-type=module -e "
import { chromium } from '$here/../../node_modules/playwright-core/index.mjs';
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
for (const c of ['c1', 'c2']) { await p.goto('about:blank'); await p.goto('file://$here/credits.html#' + c); await p.screenshot({ path: '$tmp/' + c + '.png' }); } await b.close();"
card="fps=30,format=yuv420p,fade=t=in:d=0.6,fade=t=out:st=10.4:d=0.6"
ffmpeg -v error -y -i "$in" -loop 1 -t 11 -i "$tmp/c1.png" -loop 1 -t 11 -i "$tmp/c2.png" -f lavfi -t 22 -i anullsrc=r=48000:cl=stereo \
  -filter_complex "[0:v]fps=30,format=yuv420p,setsar=1[a];[1:v]$card,setsar=1[b];[2:v]$card,setsar=1[c];[a][b][c]concat=n=3:v=1[v];[0:a]aresample=48000[s];[s][3:a]concat=n=2:v=0:a=1[t]" \
  -map "[v]" -map "[t]" -c:v libx264 -preset slow -crf "${CRF:-23}" -threads 4 -c:a aac -b:a 192k -movflags +faststart "$out/highland_park_1914.mp4"
cp "$here/../../docs/showpiece/credits.md" "$out/CREDITS.txt"; cp "$tmp"/c?.png "$out/"; ls -l "$out"
