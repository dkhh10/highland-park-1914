#!/bin/sh
# One long test or check run (vitest, tsx) at a time across all worktrees, first come first served: memory is short.
# Usage: tools/test_lock.sh <label> <command> [args...]
# A lock or a place in the queue whose process is gone is taken over.
set -u
common=$(cd "$(git rev-parse --git-common-dir)" && pwd)
lock="$common/hp_test_lock"; queue="$common/hp_test_queue"
label=$1; shift
mkdir -p "$queue"; place="$queue/$(date +%s)-$$"; echo "$label" > "$place"
trap 'rm -f "$place"' EXIT
trap 'exit 130' INT TERM
first() { # am I the oldest still waiting?
  for q in $(ls "$queue"); do
    kill -0 "${q##*-}" 2>/dev/null || { rm -f "$queue/$q"; continue; }
    [ "$q" = "${place##*/}" ]; return
  done
}
while ! { first && mkdir "$lock" 2>/dev/null; }; do
  pid=$(cat "$lock/pid" 2>/dev/null || true)
  if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
    # rename is atomic, so only one waiter clears a stale lock
    mv "$lock" "$lock.stale.$$" 2>/dev/null && rm -r "$lock.stale.$$"
    continue
  fi
  sleep 3
done
trap 'rm -f "$place"; rm -r "$lock" 2>/dev/null' EXIT
echo $$ > "$lock/pid"; echo "$label" > "$lock/label"; rm -f "$place"
"$@"
