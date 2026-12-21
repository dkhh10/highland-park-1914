#!/bin/sh
# light-cleanse50 step 2: 8 plates for three trees, the round-19 way (print48 render_plates.sh), one browser at a time.
for nt in main:/private/tmp/claude-501/s/702063390616/scratchpad/main51 depth49:/private/tmp/claude-501/s/702063390616/scratchpad/t_depth49 cleanse:/private/tmp/claude-501/s/702063390616/scratchpad/t_cleanse; do
  n=${nt%%:*}; t=${nt#*:}
  sh "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-abafe77ce44fb29a8/renders/dev/light/print48/scripts/render_plates.sh" "$t" "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-abafe77ce44fb29a8/renders/dev/light/cleanse50/$n" > /private/tmp/claude-501/s/702063390616/scratchpad/c50/plates_$n.log 2>&1
done
echo ALLDONE > /private/tmp/claude-501/s/702063390616/scratchpad/c50/plates_done
