#!/bin/sh
# sh bytes.sh <tag> <absBuildDir> <port> <out.json> : first-view bytes by fv_bytes.ts (scorer method, 50 Mbit)
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a81ebdd3ac003070f"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"; V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
cd "$WT" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4
L=build/p42/$TAG.log; echo $$ > build/p42/$TAG.pid; echo "start $(date)" > $L
( exec "$V" preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p42/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
"$TSX" renders/dev/fe/d171/scripts/fv_bytes.ts "http://127.0.0.1:$PORT/" "$OUT" 50 >> $L 2>&1; rc=$?
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
