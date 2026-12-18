#!/bin/sh
# Light pass 36 item 4: lmdiag35d.ts captures (decoded baked L) at the dedicated pier views pier_s and pier_e (cams/pier_*.json).
#   sh pierset.sh <tag> <absDist> <port> <outDir>   Log build/p38/<tag>.log, last line "exit N". Stops its own server.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4
L=build/p38/$TAG.log; echo "start $(date)" > $L
( exec ./node_modules/.bin/vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p38/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"
T=./node_modules/.bin/tsx; S=renders/dev/light/pass38/scripts/lmdiag35d.ts; rc=0
$T $S --pose 82.5950,2.1031,-13.2588,-3.14159,0,18 --size 384x1280 --state B --tag pier_s --out "$OUT" >> $L 2>&1 || { echo "FAIL pier_s" >> $L; rc=1; }
$T $S --pose 222.8698,2.1031,-15.8496,-1.57080,0,30 --size 512x1280 --state B --tag pier_e --out "$OUT" >> $L 2>&1 || { echo "FAIL pier_e" >> $L; rc=1; }
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
