#!/bin/zsh
# Scratch (machinery pass 29): the same renders and who dumps as render_set.sh, from a detached checkout of main
# (e4520385) in build/pass29/mainwt, written to build/pass29/main.
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a1698cb6d3d43715f/build/pass29/mainwt"
O="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a1698cb6d3d43715f/build/pass29/main"
mkdir -p "$O/who"
rc=0
skip=""
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  c=${cs%%:*}; s=${cs##*:}
  npx tsx scorer/ui/render.ts --camera $c --state $s --t 1800 --seed 1 --mode photo1914 --out "$O/" $skip || rc=1
  skip="--skip-build"
done
npx tsx scorer/ui/render.ts --waypoint W06 --t 1800 --seed 1 --mode colour --width 3840 --out "$O/" --skip-build || rc=1
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  c=${cs%%:*}; s=${cs##*:}
  npx tsx tools/who.ts --camera $c --state $s --t 1800 --out "$O/who" --skip-build || rc=1
done
npx tsx tools/who.ts --waypoint W06 --t 1800 --out "$O/who" --skip-build || rc=1
echo "exit $rc"
