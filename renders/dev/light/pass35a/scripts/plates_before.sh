# Light pass 35a: the eight scored plates from build A (main's code), twice (before, before2 = noise floor). Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35a"
TSX="$WT/node_modules/.bin/tsx"; V="$WT/node_modules/.bin/vite"
cd "$WT" || exit 1
echo $$ > build/p35a/plates_before.pid
echo "start $(date)"
( exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/p35a/A" --port 5497 --strictPort --bypass-lock --host 127.0.0.1 > build/p35a/serveA.log 2>&1 ) & SA=$!
/bin/sleep 5
rc=0
OUT="$WT/renders/dev/light/pass35a/plates"
for R in before before2; do
  echo "plates $R start $(date +%T)"
  HP_URL="http://127.0.0.1:5497/" "$TSX" renders/dev/fe/d171/scripts/plates.ts --cameras "R001:A,R002:B,R003:B,R004:B,R108:A,R110:B,R111:B,R112:B" --t 1800 --mode photo1914 --tier high --out "$OUT/$R" > "build/p35a/plates_$R.log" 2>&1 || { echo "FAIL plates $R"; rc=1; }
done
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit $rc"
