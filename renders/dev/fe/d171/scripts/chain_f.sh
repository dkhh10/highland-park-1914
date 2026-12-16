# D171 F: checks after the merge of main. (1) uncapped_abc.sh smoke test (builds A = main and C = this branch,
# 3 rounds each, R110 counts); (2) the eight plates A vs C with A twice (noise floor) and pixel differences;
# (3) first-view bytes A and C; (4) typecheck, vitest, check:ui, check:warm-hidden, tour:hash.
# Logs in renders/dev/fe/d171/checks_f/. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
SC="$WT/renders/dev/fe/d171/scripts"
L="$WT/renders/dev/fe/d171/checks_f"; mkdir -p "$L"
echo "chain_f start $(date -u +%FT%TZ) pid=$$ head=$(git -C "$WT" rev-parse --short=8 HEAD) main=$(git -C "$WT" rev-parse --short=8 main)"
rc=0
step() { n=$1; shift; echo "$n start $(date -u +%T)"; "$@" > "$L/$n.log" 2>&1; r=$?; echo "$n end $(date -u +%T) rc=$r | $(tail -1 "$L/$n.log")"; [ $r -ne 0 ] && rc=$r; }
step abc env RESNAME=abc_smoke sh "$SC/uncapped_abc.sh" 3 A=main C=fe-pass-d171
step plates env ADIR=A BDIR=C OUTSUF=_f sh "$SC/chain_plates.sh"
step bytes env NAMES="A C" RESNAME=bytes_f sh "$SC/chain_bytes.sh"
cd "$WT"
step typecheck npm run typecheck
step vitest npm test
step check_ui npm run check:ui
step warm_hidden npm run check:warm-hidden
step tour_hash npm run tour:hash
echo "exit $rc"
