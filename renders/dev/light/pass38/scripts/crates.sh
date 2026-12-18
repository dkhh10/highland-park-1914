#!/bin/sh
# Light pass 35e (crate check): build this tree, lmdiag at R004 R001 R111, rt35d bare-only at R004 R001 R111.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"; cd "$W" || exit 1
L=build/p38/CR.log; echo $$ > build/p38/CR.pid; echo "start $(date)" > $L
BD="$W/build/p38/dist_e4"
timeout 900 ./node_modules/.bin/vite build --config ui/vite.config.ts --outDir "$BD" --emptyOutDir --logLevel warn >> $L 2>&1; echo "build rc $?" >> $L
sh renders/dev/light/pass38/scripts/lmfew.sh CR_lm "$BD" 5489 "$W/build/p38/lm_e35" R004 R001 R111; tail -1 build/p38/CR_lm.log >> $L
( exec ./node_modules/.bin/vite preview --config ui/vite.config.ts --outDir "$BD" --port 5489 --strictPort --bypass-lock --host 127.0.0.1 > build/p38/serve_CR.log 2>&1 ) & SA=$!
/bin/sleep 5
for c in R004 R001 R111; do HP_URL="http://127.0.0.1:5489/" timeout 2400 ./node_modules/.bin/tsx renders/dev/light/pass38/scripts/rt35d.ts --cam $c --bare-only --out "$W/build/p38/rt_e35" >> $L 2>&1; echo "rt $c rc $?" >> $L; done
kill $SA 2>/dev/null; wait $SA 2>/dev/null
echo "exit 0" >> $L
