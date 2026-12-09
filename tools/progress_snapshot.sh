#!/bin/sh
# Progress snapshot: renders fixed views of the twin at the current commit and appends one
# record to docs/progress/timeline.jsonl. Usage: tools/progress_snapshot.sh "<label>" ["<note>"]
# Views are fixed so that snapshots are comparable over time. Never edits anything else.
set -e
cd "$(dirname "$0")/.."
LABEL="$1"; NOTE="${2:-}"
[ -n "$LABEL" ] || { echo "usage: $0 <label> [note]"; exit 2; }
COMMIT=$(git rev-parse --short HEAD)
N=$(printf "%02d" $(( $(ls renders/progress 2>/dev/null | wc -l) + 1 )))
SLUG=$(echo "$LABEL" | tr 'A-Z ' 'a-z_' | tr -cd 'a-z0-9_')
OUT="renders/progress/${N}_${SLUG}_${COMMIT}"
mkdir -p "$OUT"
for SPEC in "R001 A" "R108 A" "R003 B" "R004 B"; do
  set -- $SPEC
  for MODE in colour photo1914; do
    npm run --silent render -- --camera "$1" --state "$2" --t 1800 --mode "$MODE" --out "$OUT" || echo "render failed: $1 $2 $MODE" >> "$OUT/FAILED.txt"
  done
done
SCORES=$(ls docs/qa/round-*.scores.json 2>/dev/null | sort | tail -1)
node -e '
const fs=require("fs");const [label,note,commit,out,scores]=process.argv.slice(1);
const rec={date:new Date().toISOString(),commit,label,note,images:fs.readdirSync(out).filter(f=>f.endsWith(".png")).map(f=>out+"/"+f),latestScores:scores||null,
  counts:{commits:+require("child_process").execSync("git rev-list --count HEAD"),assets:(()=>{try{return JSON.parse(fs.readFileSync("assets/manifest.json")).assets.length}catch{return null}})()}};
fs.appendFileSync("docs/progress/timeline.jsonl",JSON.stringify(rec)+"\n");console.log(JSON.stringify(rec,null,1));' "$LABEL" "$NOTE" "$COMMIT" "$OUT" "$SCORES"
