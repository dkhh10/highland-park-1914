# Light pass 35a: "after" runtime side on this branch: build B (outDir build/p35a/B), serve on 5499, rt35 bare captures
# (R111, R004, R001, W02) and the eight scored plates. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35a"
TSX="$WT/node_modules/.bin/tsx"; V="$WT/node_modules/.bin/vite"
cd "$WT" || exit 1
echo $$ > build/p35a/chain_after.pid
echo "start $(date) $(git rev-parse --short HEAD) dirty=$(git status --porcelain world/src | wc -l)"
rc=0
[ "${SKIPB:-0}" = 1 ] || "$V" build --config ui/vite.config.ts --outDir "$WT/build/p35a/B" --emptyOutDir --logLevel warn > build/p35a/buildB.log 2>&1 || { echo "exit 21"; exit 21; }
( exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/p35a/B" --port 5499 --strictPort --bypass-lock --host 127.0.0.1 > build/p35a/serveB.log 2>&1 ) & SB=$!
/bin/sleep 5
for v in "--cam R111" "--cam R004" "--cam R001" "--waypoint W02"; do
  HP_URL="http://127.0.0.1:5499/" "$TSX" build/p35a/rt35.ts ${v} --bare-only --out build/p35a/rtB || { echo "FAIL rt $v"; rc=1; }
done
if [ "${NOPLATES:-0}" != 1 ]; then
  echo "plates after start $(date +%T)"
  HP_URL="http://127.0.0.1:5499/" "$TSX" renders/dev/fe/d171/scripts/plates.ts --cameras "R001:A,R002:B,R003:B,R004:B,R108:A,R110:B,R111:B,R112:B" --t 1800 --mode photo1914 --tier high --out "$WT/renders/dev/light/pass35a/plates/after" > build/p35a/plates_after.log 2>&1 || { echo "FAIL plates after"; rc=1; }
fi
kill $SB 2>/dev/null; wait $SB 2>/dev/null
echo "exit $rc"
