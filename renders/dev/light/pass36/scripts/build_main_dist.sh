#!/bin/sh
# Light pass 35d: a dist of main's runtime files (assets, world/src, ui, sim at <ref>) built from this tree into <outDir>,
# for main-side captures without a second checkout. Saves this tree's modified assets first, restores them after.
#   sh build_main_dist.sh <ref> <absOutDir>    (no Blender or bake may run meanwhile: they read assets/manifest.json)
set -eu
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-acf3519c6d0355f5d"
cd "$W"
REF=$1; OUT=$2
SAVE=build/p36/wip_save; rm -rf $SAVE; mkdir -p $SAVE
git diff --name-only HEAD -- assets world/src ui sim > $SAVE/modified.txt
while read f; do mkdir -p "$SAVE/$(dirname "$f")"; cp "$f" "$SAVE/$f"; done < $SAVE/modified.txt
FILES=$(git diff --name-only --diff-filter=M "$REF" HEAD -- assets world/src ui sim)
GONE=$(git diff --name-only --diff-filter=D "$REF" HEAD -- assets world/src ui sim)
NEW=$(git diff --name-only --diff-filter=A "$REF" HEAD -- assets world/src ui sim)
echo "modified: $(echo $FILES | wc -w) deleted on this branch: $(echo $GONE | wc -w) added on this branch (kept): $NEW" > build/p36/build_main_dist.files
git checkout "$REF" -- $FILES $GONE
rc=0
./node_modules/.bin/vite build --config ui/vite.config.ts --outDir "$OUT" --emptyOutDir > build/p36/build_main_dist.log 2>&1 || rc=$?
git checkout HEAD -- $FILES
[ -n "$GONE" ] && git rm -q --cached $GONE && rm -f $GONE
while read f; do cp "$SAVE/$f" "$f"; done < $SAVE/modified.txt
git status --short >> build/p36/build_main_dist.log
echo "exit $rc" >> build/p36/build_main_dist.log
