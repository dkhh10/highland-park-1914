#!/bin/zsh
# Scratch (machinery pass 29): headless Blender build of the two new background assets, then pack.
cd "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a1698cb6d3d43715f"
blender -b --factory-startup -P world/blender/build_background.py -- --only mach.bg.pipe_r112_
rc=$?
if [ $rc -eq 0 ]; then
  npx tsx world/tools/pack_background.ts --only mach.bg.pipe_r112_
  rc=$?
fi
echo "exit $rc"
