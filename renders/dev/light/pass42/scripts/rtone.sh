#!/bin/sh
# Light pass 42 (waypoints W*): rt37.ts captures of the given views from a built dist. sh rtone.sh <tag> <absDist> <port> <outDir> <views comma> [RT37_DIAG json]
set -u
W="$(cd "$(dirname "$0")/../../../../.." && pwd)"
cd "$W" || exit 1
TAG=$1; BD=$2; PORT=$3; OUT=$4; VIEWS=$5; DIAG=${6:-}
L=build/p42/$TAG.log; echo "start $(date)" > $L
while pgrep -f "^sh renders/dev/fe/d171/scripts/uncapped" >/dev/null; do sleep 30; done
while pgrep -f "^sh renders/dev/fe/d171/scripts/uncapped" >/dev/null; do sleep 30; done
( exec "/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/"vite preview --config ui/vite.config.ts --outDir "$BD" --port $PORT --strictPort --bypass-lock --host 127.0.0.1 > build/p42/serve_$TAG.log 2>&1 ) & SA=$!
/bin/sleep 5
export HP_URL="http://127.0.0.1:$PORT/"
[ -n "$DIAG" ] && export RT37_DIAG="$DIAG"
rc=0
T="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/"tsx; S=renders/dev/light/pass42/scripts/rt37.ts
for c in $(echo $VIEWS | tr , ' '); do
  case "$c" in W*) WP=1;; *) WP=0;; esac; if [ $WP = 1 ]; then "$T" $S --waypoint $c --bare-only --no-dbg --fs ${RT_FS:-0.1} --out "$OUT" >> $L 2>&1 || { echo "FAIL $c" >> $L; rc=1; }
  else "$T" $S --cam $c --bare-only --no-dbg --fs ${RT_FS:-0.1} --out "$OUT" >> $L 2>&1 || { echo "FAIL $c" >> $L; rc=1; }; fi
done
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc" >> $L
