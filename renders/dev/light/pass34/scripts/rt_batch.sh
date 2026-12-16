#!/bin/zsh
# Light pass 34: runtime captures for the path-trace comparison (rt34.ts, four views) and the eight
# scored plates in photo mode plus W02 (npm run render), one build.
#   zsh renders/dev/light/pass34/scripts/rt_batch.sh <tag> [skipbuild] [norecap]
# Log build/p34/<tag>.log (first line "start", last "exit N"), pid build/p34/<tag>.pid; photo renders in build/p34/<tag>/
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ad7301019ee019eb9"
cd "$W" || exit 1
TAG=$1
L=build/p34/$TAG.log
O=build/p34/$TAG
mkdir -p $O
echo $$ > build/p34/$TAG.pid
echo "start $(date)" > $L
SB=""
[[ "$2" == "skipbuild" ]] && SB="--skip-build"
if [[ "$3" != "norecap" ]]; then
  for v in "--cam R111" "--cam R004" "--cam R001" "--waypoint W02"; do
    npx tsx renders/dev/light/pass34/scripts/rt34.ts ${=v} $SB >> $L 2>&1 || echo "FAIL rt $v" >> $L
    SB="--skip-build"
  done
  mkdir -p $O/rt && cp build/p34/rt/* $O/rt/
fi
for c in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  id=${c%%:*}; st=${c##*:}
  npm run render -- --camera $id --state $st --t 1800 --mode photo1914 --out $O/ $SB > $O/render_$id.log 2>&1 || echo "FAIL render $id" >> $L
  SB="--skip-build"
done
npm run render -- --waypoint W02 --t 1800 --mode photo1914 --width 1600 --out $O/ --skip-build > $O/render_W02.log 2>&1 || echo "FAIL render W02" >> $L
echo "exit 0" >> $L
