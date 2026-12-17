#!/bin/sh
# Light pass 35e: R001 runtime capture with --bare-only (cmp34 bands use bare_* only), then first-view bytes twice.
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-acf3519c6d0355f5d"; cd "$W" || exit 1
BD="$W/build/p36/dist_e3"; L=build/p36/EC.log; echo $$ > build/p36/EC.pid; echo "start $(date)" > $L
( exec ./node_modules/.bin/vite preview --config ui/vite.config.ts --outDir "$BD" --port 5488 --strictPort --bypass-lock --host 127.0.0.1 > build/p36/serve_EC.log 2>&1 ) & SA=$!
/bin/sleep 5
HP_URL="http://127.0.0.1:5488/" ./node_modules/.bin/tsx renders/dev/light/pass36/scripts/rt35d.ts --cam R001 --bare-only --out "$W/build/p36/rt_e35" >> $L 2>&1; echo "rt rc $?" >> $L
kill $SA 2>/dev/null; wait $SA 2>/dev/null
sh renders/dev/light/pass36/scripts/bytes.sh EC_b1 "$BD" 5488 "$W/build/p36/fv_e35_b1.json"; tail -1 build/p36/EC_b1.log >> $L
sh renders/dev/light/pass36/scripts/bytes.sh EC_b2 "$BD" 5488 "$W/build/p36/fv_e35_b2.json"; tail -1 build/p36/EC_b2.log >> $L
echo "exit 0" >> $L
