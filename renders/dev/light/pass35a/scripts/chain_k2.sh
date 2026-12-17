# Light pass 35a K2: build this tree to build/p35a/K, serve it on 5498, run rt35k2.ts. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35a"
TSX="$WT/node_modules/.bin/tsx"; V="$WT/node_modules/.bin/vite"
cd "$WT" || exit 1
echo $$ > build/p35a/chain_k2.pid
echo "start $(date)"
[ "${SKIPB:-0}" = 1 ] || "$V" build --config ui/vite.config.ts --outDir "$WT/build/p35a/K" --emptyOutDir --logLevel warn > build/p35a/buildK.log 2>&1 || { echo "exit 21"; exit 21; }
( exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/p35a/K" --port 5498 --strictPort --bypass-lock --host 127.0.0.1 > build/p35a/serveK.log 2>&1 ) & SK=$!
/bin/sleep 5
HP_URL="http://127.0.0.1:5498/" "$TSX" build/p35a/rt35k2.ts; rc=$?
kill $SK 2>/dev/null; wait $SK 2>/dev/null
echo "exit $rc"
