#!/bin/sh
# Light pass 35e: lmdiag35d.ts at the given cameras.  sh lmfew.sh <tag> <absDist> <port> <outDir> <cam> [cam ...]
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4; shift 4
L=build/p38/$TAG.log; echo $$ > build/p38/$TAG.pid; echo "start $(date)" > $L
( exec ./node_modules/.bin/vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p38/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"; rc=0
for c in "$@"; do ./node_modules/.bin/tsx renders/dev/light/pass38/scripts/lmdiag35d.ts --cam $c --out "$OUT" >> $L 2>&1 || { echo "FAIL $c" >> $L; rc=1; }; done
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
