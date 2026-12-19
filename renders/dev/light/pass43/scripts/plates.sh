#!/bin/sh
# Light pass 35d (from 35c): serve a built tree and render the eight scored plates (and optional extra args).
#   sh plates.sh <tag> <outDir-of-build> <port> <out>   Log build/p43/<tag>.log, last line "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-adbb77cd80a5beef2"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"; V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
cd "$WT" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4
L=build/p43/$TAG.log
echo $$ > build/p43/$TAG.pid
echo "start $(date)" > $L
while pgrep -f "^sh renders/dev/fe/d171/scripts/uncapped" >/dev/null; do sleep 30; done
( exec "$V" preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p43/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
HP_URL="http://127.0.0.1:$PORT/" "$TSX" renders/dev/fe/d171/scripts/plates.ts --cameras "R001:A,R002:B,R003:B,R004:B,R108:A,R110:B,R111:B,R112:B" --t 1800 --mode photo1914 --tier high --out "$OUT" >> $L 2>&1; rc=$?
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
