#!/bin/bash
# usage: bash build/r10/watch.sh <done-file> <log>   (prints resolve-cache changes; exits when done-file exists or the log shows an error)
cd "$(dirname "$0")/../.."
prev=""
while true; do
  cur=$(ls build/assets/char/resolve 2>/dev/null | tr '\n' ' ')
  [ "$cur" != "$prev" ] && echo "resolve: $cur"
  prev=$cur
  [ -f "$1" ] && { echo "done: $1"; break; }
  grep -q -E "Traceback|Error:" "$2" && { echo "error in $2"; break; }
  sleep 20
done
