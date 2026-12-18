#!/bin/sh
# Light pass 35e: lmdiag35d.ts captures (decoded baked L, rect codes) at the sash poses and R004, R001, R111, W02.
#   sh lmset.sh <tag> <absDist> <port> <outDir>   Log build/p38/<tag>.log, last line "exit N". Stops its own server.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4
L=build/p38/$TAG.log; echo $$ > build/p38/$TAG.pid; echo "start $(date)" > $L
( exec ./node_modules/.bin/vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p38/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"
T=./node_modules/.bin/tsx; S=renders/dev/light/pass38/scripts/lmdiag35d.ts; rc=0
$T $S --pose 220.9800,1.6002,-15.8496,-1.57080,0.05000,55 --state B --tag sash_walk --out "$OUT" >> $L 2>&1 || { echo "FAIL sash_walk" >> $L; rc=1; }
$T $S --pose 82.5950,1.6002,-14.0208,3.14159,0.05000,55 --state B --tag sash_walk_s --out "$OUT" >> $L 2>&1 || { echo "FAIL sash_walk_s" >> $L; rc=1; }
for c in R004 R001 R111; do $T $S --cam $c --out "$OUT" >> $L 2>&1 || { echo "FAIL $c" >> $L; rc=1; }; done
$T $S --waypoint W02 --out "$OUT" >> $L 2>&1 || { echo "FAIL W02" >> $L; rc=1; }
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
