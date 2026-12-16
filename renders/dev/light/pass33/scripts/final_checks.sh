#!/bin/zsh
# Light pass 33: the must-hold checks on the final branch, one at a time; each output in build/p33/final/.
# usage: zsh build/p33/final_checks.sh   (log build/p33/final.log, pid build/p33/final.pid; ends "exit 0")
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad297f5afe706a25a"
cd "$W" || exit 1
O=build/p33/final
L=build/p33/final.log
mkdir -p $O
echo $$ > build/p33/final.pid
echo "start $(date) $(git rev-parse --short HEAD) dirty=$(git status --porcelain | grep -v '^??' | wc -l)" > $L
run() { n=$1; shift; "$@" > $O/$n.log 2>&1; echo "$n exit $?" >> $L; }
run typecheck npm run typecheck
run vitest npx vitest run --exclude "build/**"
run score npm run score -- --skip-ui --no-write
run tourhash npm run tour:hash
run lod_uv2 npx tsx world/tools/check_lod_uv2.ts --all
run clearance npx tsx world/tools/check_camera_clearance.ts
run worker_variant node world/tools/check_worker_variant.mjs
run check_ui npm run check:ui
run warm_hidden npm run check:warm-hidden
run check_photo npm run check:photo
echo "exit 0" >> $L
