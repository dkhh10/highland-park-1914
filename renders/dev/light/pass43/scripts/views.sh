#!/bin/sh
# Light pass 43: serve a built dist, render the eight plates (photo1914, t 1800, high, 1600 px) and the waypoints
# W02, W03, W07 (colour, t 1800, high, 3840 px, as the critic's tour). sh views.sh <tag> <absDist> <port> <outDir>
# Log build/p43/<tag>.log, last line "exit N". Stops only its own server.
set -u
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-adbb77cd80a5beef2"
cd "$W" || exit 1
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"; V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
TAG=$1; BD=$2; PORT=$3; OUT=$4
L=build/p43/$TAG.log; echo "start $(date)" > $L
while pgrep -f "^sh renders/dev/fe/d171/scripts/uncapped" >/dev/null; do sleep 30; done
( exec "$V" preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p43/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"
rc=0
"$TSX" renders/dev/fe/d171/scripts/plates.ts --cameras "R001:A,R002:B,R003:B,R004:B,R108:A,R110:B,R111:B,R112:B" --t 1800 --mode photo1914 --tier high --out "$OUT/plates" >> $L 2>&1 || { echo "FAIL plates" >> $L; rc=1; }
for w in ${WPS:-W02 W03 W07}; do
  "$TSX" renders/dev/fe/d171/scripts/plates.ts --waypoint $w --t 1800 --mode colour --tier high --out "$OUT/tour" >> $L 2>&1 || { echo "FAIL $w" >> $L; rc=1; }
done
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
