#!/bin/zsh
# Light pass 32, after merging crowd pass 30: re-render the views whose crop pairs show a near man's head
# (W02 colour, R108 colour) on current main (mainsrc2 = 75b24302) and on the merged branch, one after the other.
W=/Users/dk/Projects/First\ Ford\ Factory\ 3D/.claude/worktrees/agent-a0725651b0ed73a6f
for pair in "$W/build/p32/mainsrc2:$W/build/p32/main2" "$W:$W/build/p32/branch2"; do
  root=${pair%%:*}; out=${pair##*:}
  mkdir -p $out/tour $out/colour
  cd "$root" || exit 1
  npm run render -- --waypoint W02 --t 1800 --mode colour --out $out/tour/ > $out/render_W02.log 2>&1 || echo "FAIL W02 $root" >> $out/fail.txt
  npm run render -- --camera R108 --state A --t 1800 --mode colour --out $out/colour/ --skip-build > $out/render_R108.log 2>&1 || echo "FAIL R108 $root" >> $out/fail.txt
done
echo "exit 0"
