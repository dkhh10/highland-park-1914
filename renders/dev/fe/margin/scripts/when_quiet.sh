# fe-margin: waits for a quiet window (D171 protocol: 1-min load < 4, no Blender, no other D171 run, no other
# agent's headless Chrome), checked every 20 s; quiet must hold for 3 checks in a row, then runs "$@".
# Usage: sh when_quiet.sh <command...>     Gives up after MAXWAIT s (default 14400).
MAXWAIT=${MAXWAIT:-14400}; t0=$(date +%s); ok=0
while :; do
  l=$(sysctl -n vm.loadavg | awk '{print $2}')
  b=$(pgrep -x Blender | wc -l | tr -d ' ')
  u=$(pgrep -f "^sh renders/dev/fe/d171/scripts/uncapped" | wc -l | tr -d ' ')
  c=$(pgrep -f "Google Chrome Helper \(Aperitif GPU\)" | wc -l | tr -d ' ')
  if awk "BEGIN{exit !($l < 4)}" && [ "$b" = 0 ] && [ "$u" = 0 ] && [ "$c" = 0 ]; then ok=$((ok+1)); else ok=0; fi
  echo "$(date +%T) load=$l blender=$b d171=$u chromeGPU=$c ok=$ok"
  [ $ok -ge 3 ] && break
  [ $(( $(date +%s) - t0 )) -gt $MAXWAIT ] && { echo "gave up"; exit 3; }
  /bin/sleep 20
done
echo "quiet at $(date +%T); running: $*"
"$@"
