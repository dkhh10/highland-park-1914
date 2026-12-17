# Light pass 35a: static texture-call counts per compiled program, build A (main's code) and B (branch). Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35a"
TSX="$WT/node_modules/.bin/tsx"; V="$WT/node_modules/.bin/vite"
cd "$WT" || exit 1
echo $$ > build/p35a/chain_fetch.pid
rc=0
for J in "A 5497" "B 5499"; do
  set -- $J
  ( exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/p35a/$1" --port $2 --strictPort --bypass-lock --host 127.0.0.1 > build/p35a/serve_f$1.log 2>&1 ) & S=$!
  /bin/sleep 5
  HP_URL="http://127.0.0.1:$2/" "$TSX" build/p35a/fetch35.ts build/p35a/fetch$1.json > build/p35a/fetch$1.log 2>&1 || { echo "FAIL fetch $1"; rc=1; }
  kill $S 2>/dev/null; wait $S 2>/dev/null
  echo "fetch $1 done $(date +%T)"
done
echo "exit $rc"
