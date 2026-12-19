#!/bin/sh
# sh crops.sh <tag> <absBuildDir> <port> <outDir> [mode]   Log build/p42/<tag>.log, last line "exit N"
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a81ebdd3ac003070f"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"; V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
cd "$WT" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4; MODE=${5:-colour}
L=build/p42/$TAG.log; echo $$ > build/p42/$TAG.pid; echo "start $(date)" > $L
( exec "$V" preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p42/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
rc=0
while read n s p; do
  mkdir -p "$OUT/$n"
  HP_URL="http://127.0.0.1:$PORT/" "$TSX" renders/dev/fe/d171/scripts/plates.ts --pose "$p" --state $s --t 1800 --mode $MODE --tier high --width 1600 --out "$OUT/$n" >> $L 2>&1 || { echo "FAIL $n" >> $L; rc=1; }
done < renders/dev/light/pass42/scripts/${POSES:-poses.txt}
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
