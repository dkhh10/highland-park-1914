#!/bin/sh
# Light pass 36: rt36diag.ts at R111, R004, R001, W02 from a built dist.  sh diagset.sh <tag> <absDist> <port> <outDir> [extra args]
# Log build/p36/<tag>.log, last line "exit N". Stops its own server.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-acf3519c6d0355f5d"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4; shift 4
L=build/p36/$TAG.log; echo "start $(date)" > $L
( exec ./node_modules/.bin/vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p36/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"
T=./node_modules/.bin/tsx; S=renders/dev/light/pass36/scripts/rt36diag.ts; rc=0
for c in R111 R004 R001; do $T $S --cam $c --out "$OUT" "$@" >> $L 2>&1 || { echo "FAIL $c" >> $L; rc=1; }; done
$T $S --waypoint W02 --out "$OUT" "$@" >> $L 2>&1 || { echo "FAIL W02" >> $L; rc=1; }
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
