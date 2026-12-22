#!/bin/sh
# light-glazing55: the eight plates (photo1914, 1600 px, t 1800, seed 1, tier high) of a tree, the rebake53 way.
#   render_plates.sh <ref-or-dir> <outdir>
# D240 r3: <ref-or-dir> may be a git ref (e.g. main). Then the plates are rendered from a DETACHED GIT WORKTREE of that
# ref (build/plates_<sha>), not from a `git archive` copy, so scorer/ui/render.ts records the ref's own commit and a
# true treeClean in every sidecar (an archive copy inside a worktree recorded the worktree's commit). The worktree is
# removed afterwards. A directory is rendered as it is; HP_COMMIT_LABEL=<label> then stamps commitLabel into its
# sidecars (an extra field; render.ts itself is not changed: scorer/ is outside the lighting agent's files).
# Only while build/d171/LOCK names this agent.
set -e
REPO=$(git rev-parse --show-toplevel)
OUT="$2"; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
WT=""
if [ -d "$1" ]; then TREE=$(cd "$1" && pwd)
else
  SHA=$(git rev-parse --verify "$1^{commit}")
  WT="$REPO/build/plates_$SHA"
  git worktree add --detach "$WT" "$SHA" > "$OUT/worktree.log" 2>&1
  TREE="$WT"
fi
cleanup() { [ -n "$WT" ] && git -C "$REPO" worktree remove --force "$WT" >> "$OUT/worktree.log" 2>&1 || true; }
trap cleanup EXIT
cd "$TREE"
uptime > "$OUT/uptime.txt"
npm run build:ui > "$OUT/build.log" 2>&1 || { echo build failed; exit 1; }
for cs in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  c=${cs%:*}; s=${cs#*:}
  uptime >> "$OUT/uptime.txt"
  npm run render -- --skip-build --camera $c --state $s --t 1800 --seed 1 --width 1600 --mode photo1914 --tier high --out "$OUT/" > "$OUT/log_$c.txt" 2>&1 || echo "fail $c"
  [ -f "$OUT/${c}_${s}_t1800_photo1914.png" ] && mv "$OUT/${c}_${s}_t1800_photo1914.png" "$OUT/${c}_${s}.png"
  J="$OUT/${c}_${s}_t1800_photo1914.json"
  if [ -n "${HP_COMMIT_LABEL:-}" ] && [ -f "$J" ]; then
    node -e 'const f=process.argv[1],j=JSON.parse(require("fs").readFileSync(f));j.commitLabel=process.argv[2];require("fs").writeFileSync(f,JSON.stringify(j,null,2))' "$J" "$HP_COMMIT_LABEL"
  fi
done
# fail the run if any sidecar reports page errors
node -e 'const fs=require("fs"),d=process.argv[1];let bad=0;for(const f of fs.readdirSync(d).filter(x=>x.endsWith("_photo1914.json"))){const j=JSON.parse(fs.readFileSync(d+"/"+f));const n=(j.pageErrors||[]).length;if(n){bad+=n;console.log("PAGE ERRORS",f,n)}console.log(f,"commit",j.commit,"treeClean",j.treeClean)}process.exit(bad?1:0)' "$OUT"
echo done
