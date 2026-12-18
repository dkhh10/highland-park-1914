#!/bin/sh
# Light pass 35d: vite preview of a built tree on a port of mine. sh serve.sh <absDistDir> <port> <tag>; pid in build/p38/serve_<tag>.pid
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
"$W/node_modules/.bin/vite" preview --config ui/vite.config.ts --outDir "$1" --port $2 --strictPort --bypass-lock --host 127.0.0.1 > build/p38/serve_$3.log 2>&1 &
echo $! > build/p38/serve_$3.pid
