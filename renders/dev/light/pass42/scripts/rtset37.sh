#!/bin/sh
# Light pass 35d: serve a built dist on <port> and capture rt37.ts runtime colour captures (cmp34 input) at R111, R004,
# R001, W02 and the two walk-distance sash poses.  sh rtset.sh <tag> <absDist> <port> <outDir>
# Log build/p42/<tag>.log, last line "exit N". Stops its own server.
set -u
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a81ebdd3ac003070f"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4
L=build/p42/$TAG.log; echo $$ > build/p42/$TAG.pid; echo "start $(date)" > $L
( exec "/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/"vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p42/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"
rc=0
T="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/"tsx; S=renders/dev/light/pass42/scripts/rt37.ts
for c in R111 R004 R001; do "$T" $S --cam $c --bare-only --out "$OUT" >> $L 2>&1 || { echo "FAIL $c" >> $L; rc=1; }; done
"$T" $S --waypoint W02 --bare-only --out "$OUT" >> $L 2>&1 || { echo "FAIL W02" >> $L; rc=1; }
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
