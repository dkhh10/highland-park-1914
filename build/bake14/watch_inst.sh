#!/bin/zsh
# Light bake 14: watchdog for the bake parts started by world/blender/bake_all.sh in THIS worktree.
# Every 1 s it samples the physical footprint (footprint -p) of this worktree's light_pass.py
# Blender process, logs the running maximum per part to build/bake14/watch.log, and stops that
# Blender process (by its pid) if the footprint exceeds the 8 GB limit (D057 item 2).
# Exits when the bake shell (pid $1) has exited.
# Usage: zsh build/bake14/watch_inst.sh <pid of the bake_all.sh shell>
cd "${0:A:h}/../.."
ROOT=$PWD
LOG=build/bake14/watch.log
LIMIT=8000000000
typeset -A peak
while kill -0 $1 2>/dev/null; do
  for pid in $(pgrep -f "light_pass.py -- --bake-part"); do
    [[ $(ps -o comm= -p $pid) == *[Bb]lender* ]] || continue
    cwd=$(lsof -a -p $pid -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')
    [[ $cwd == $ROOT ]] || continue
    part=$(ps -o command= -p $pid | sed -n 's/.*--bake-part \([a-z]*\).*/\1/p')
    b=$(footprint -p $pid 2>/dev/null | sed -n 's/.*Footprint: *\([0-9.]*\) *\([KMG]B\).*/\1 \2/p' | head -1)
    [[ -z $b ]] && continue
    v=${b% *}; u=${b#* }
    case $u in KB) n=$(( v * 1024 ));; MB) n=$(( v * 1048576 ));; GB) n=$(( v * 1073741824 ));; esac
    n=${n%.*}
    (( n > ${peak[$part]:-0} )) && { peak[$part]=$n; echo "$(date +%T) part $part pid $pid footprint $b (new max)" >> $LOG; }
    if (( n > LIMIT )); then
      echo "$(date +%T) part $part pid $pid footprint $b OVER 8 GB: stopping this Blender process" >> $LOG
      kill $pid
    fi
  done
  sleep 1
done
echo "$(date +%T) bake shell $1 gone; watchdog ends" >> $LOG
