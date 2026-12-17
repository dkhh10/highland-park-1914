# Light pass 35a: browser checks on this branch, one after another. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/light-pass35a"
cd "$WT" || exit 1
echo $$ > build/p35a/chain_checks.pid
C=renders/dev/light/pass35a/checks
rc=0
for J in "check_ui:check:ui" "check_photo:check:photo" "check_warm_hidden:check:warm-hidden" "tour_hash:tour:hash"; do
  n=${J%%:*}; s=${J#*:}
  echo "$n start $(date +%T)"
  npm run $s > $C/$n.log 2>&1; r=$?
  echo "$n exit $r $(date +%T)"; echo "exit $r" >> $C/$n.log
done
echo "exit 0"
