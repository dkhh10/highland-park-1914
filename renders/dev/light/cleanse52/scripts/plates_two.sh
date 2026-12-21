#!/bin/sh
# light-cleanse52: 8 plates of main cb30f8eb and of light-cleanse52 (git archive trees), the round-19 way, one browser at a time.
for nt in main:/private/tmp/claude-501/s/702063390616/scratchpad/t52main branch:/private/tmp/claude-501/s/702063390616/scratchpad/t52br; do
  n=${nt%%:*}; t=${nt#*:}
  sh "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-abafe77ce44fb29a8/renders/dev/light/cleanse52/scripts/render_plates.sh" "$t" "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-abafe77ce44fb29a8/renders/dev/light/cleanse52/$n" > /private/tmp/claude-501/s/702063390616/scratchpad/c52log/plates_$n.log 2>&1
done
echo ALLDONE > /private/tmp/claude-501/s/702063390616/scratchpad/c52log/plates_done
