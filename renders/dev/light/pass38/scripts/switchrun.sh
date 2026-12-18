#!/bin/sh
# Light pass 35e: serve a dist and run switch35e.ts.  sh switchrun.sh <tag> <absDist> <port> <outDir>  Log build/p38/<tag>.log, "exit N".
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4
L=build/p38/$TAG.log; echo $$ > build/p38/$TAG.pid; echo "start $(date)" > $L
( exec ./node_modules/.bin/vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p38/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
HP_URL="http://127.0.0.1:$PORT/" ./node_modules/.bin/tsx renders/dev/light/pass38/scripts/switch35e.ts --out "$OUT" >> $L 2>&1; rc=$?
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
