#!/bin/sh
# Light pass 35e: start a bake queue (bakeq.sh) once the queue whose pid file is given has exited (at most 3 h).
#   sh after.sh <pidfile> <tag> <part> [part ...]
W="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-ac564ea1321a7b471"
cd "$W" || exit 1
PF=$1; shift
P=$(cat "$PF"); n=0
while kill -0 "$P" 2>/dev/null; do n=$((n+1)); [ $n -gt 1080 ] && { echo "after.sh: timeout waiting for $P" > build/p38/$1.log; echo "exit 3" >> build/p38/$1.log; exit 3; }; sleep 10; done
exec sh renders/dev/light/pass38/scripts/bakeq.sh "$@"
