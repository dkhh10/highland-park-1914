# crowd r39 (from r38): the eight scored plates the round-19 way (scorer/ui/render.ts, photo1914, t 1800, high tier,
# 1600 px, seed 1) and the who records (tools/who.ts, D142), for one checkout. Run once in the clean export of
# main and once in the branch worktree:
#   sh plates_who.sh <checkout root> <main|branch>
# Plates go to <worktree>/renders/dev/crowd/r39/<main|branch>/<view>.png (sidecars in raw/), who records to
# <worktree>/build/r39/who_<main|branch>/. The first render builds the checkout's dist; the rest reuse it.
# Each tsx process opens and closes its own headless Chrome. Log ends "exit N".
# r39b: optional 3rd argument, the views (default all 8, e.g. "R110:B R111:B"); NOWHO=1 skips the who records;
# HP_RENDER_QUERY (render.ts on crowd-r39 only) adds page switches for the bisect.
set -u
CO="$1"; NAME="$2"; VIEWS="${3:-R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B}"
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a1cfd51bc1f936df4"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
OUT="$WT/renders/dev/crowd/r39/$NAME"; RAW="$OUT/raw"; WHO="$WT/build/r39/who_$NAME"
mkdir -p "$RAW" "$WHO"
rc=0; SKIP=""
echo "plates_who $NAME start $(date -u +%FT%TZ) checkout=$CO commit=$(git -C "$CO" rev-parse --short=8 HEAD 2>/dev/null || cat "$CO.commit") query=${HP_RENDER_QUERY:-}"
for CS in $VIEWS; do
  C=${CS%%:*}; S=${CS#*:}
  ( cd "$CO" && "$TSX" scorer/ui/render.ts --camera $C --state $S --t 1800 --mode photo1914 --tier high --out "$RAW/" $SKIP ) \
    > "$RAW/${C}_$S.log" 2>&1; e=$?
  echo "render $C $S rc=$e $(date -u +%T)"; [ $e -ne 0 ] && rc=$e
  [ -f "$RAW/${C}_${S}_t1800_photo1914.png" ] && mv "$RAW/${C}_${S}_t1800_photo1914.png" "$OUT/${C}_$S.png"
  SKIP="--skip-build"
  [ "${NOWHO:-0}" = "1" ] && continue
  ( cd "$CO" && "$TSX" tools/who.ts --camera $C --state $S --t 1800 --out "$WHO" --skip-build ) > "$WHO/${C}_$S.log" 2>&1; e=$?
  echo "who $C $S rc=$e $(date -u +%T)"; [ $e -ne 0 ] && rc=$e
done
# r39 GPU phase: a TSL node error leaves the men drawn black with rc 0 and an unchanged who record; report the sidecars'
# page errors so it cannot pass unseen
for CS in $VIEWS; do J="$RAW/${CS%%:*}_${CS#*:}_t1800_photo1914.json"
  n=$(node -e 'const d=require(process.argv[1]); console.log((d.pageErrors||[]).length)' "$J"); echo "pageErrors $(basename "$J") $n"; [ "$n" != "0" ] && rc=9
done
pgrep -fl "Google Chrome for Testing|chrome-headless|--headless" | head -3
echo "exit $rc"
