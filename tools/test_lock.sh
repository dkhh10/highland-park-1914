#!/bin/sh
# One long test or check run (vitest, tsx) at a time across all worktrees: memory is short. Same as gpu_lock.sh, other lock.
# Usage: tools/test_lock.sh <label> <command> [args...]
# Waits for the lock, runs the command, always releases. A lock whose process is gone is taken over.
set -u
common=$(cd "$(git rev-parse --git-common-dir)" && pwd)
lock="$common/hp_test_lock"
label=$1; shift
while ! mkdir "$lock" 2>/dev/null; do
  pid=$(cat "$lock/pid" 2>/dev/null || true)
  if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
    # rename is atomic, so only one waiter clears a stale lock
    mv "$lock" "$lock.stale.$$" 2>/dev/null && rm -r "$lock.stale.$$"
    continue
  fi
  sleep 5
done
echo $$ > "$lock/pid"; echo "$label" > "$lock/label"
trap 'rm -r "$lock" 2>/dev/null' EXIT
trap 'exit 130' INT TERM
"$@"
