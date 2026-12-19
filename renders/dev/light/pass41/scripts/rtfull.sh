#!/bin/sh
# Light pass 41: rt37.ts full captures (men, flash, picks) of the given matched views from a built dist.
# sh rtfull.sh <tag> <absDist> <port> <outDir> <views comma>   (RT_URLX passes extra URL parameters)
set -u
W="$(cd "$(dirname "$0")/../../../../.." && pwd)"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4; VIEWS=$5
L=build/p41/$TAG.log; echo "start $(date)" > $L
while pgrep -f "^sh renders/dev/fe/d171/scripts/uncapped" >/dev/null; do sleep 30; done
( exec "/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/"vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p41/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"
rc=0
T="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/"tsx; S=renders/dev/light/pass41/scripts/rt37.ts
for c in $(echo $VIEWS | tr , ' '); do "$T" $S --cam $c --no-dbg ${RT_EXTRA:-} --fs ${RT_FS:-0.1} --out "$OUT" >> $L 2>&1 || { echo "FAIL $c" >> $L; rc=1; }; done
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
