# D171 E: the same build (build/d171/C) over http on a non-loopback address, over https (self-signed, https_preview.sh)
# on it, and over http on 127.0.0.1; secure_probe.ts on each. Log ends "exit N".
set -u
WT="/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-aa4be91ebf8c96cd8"
TSX="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/tsx"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
SC="$WT/renders/dev/fe/d171/scripts"
RES="$WT/renders/dev/fe/d171/results/secure"; mkdir -p "$RES"
IP="${IP:?IP required}"
echo "chain_secure start $(date -u +%FT%TZ) pid=$$ ip=$IP"
( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/C" --host "$IP" --port 5497 --strictPort --bypass-lock > "$RES/serve_http_ip.log" 2>&1 ) & S1=$!
( cd "$WT" && exec "$V" preview --config ui/vite.config.ts --outDir "$WT/build/d171/C" --host 127.0.0.1 --port 5499 --strictPort --bypass-lock > "$RES/serve_http_lo.log" 2>&1 ) & S2=$!
( OUTDIR="$WT/build/d171/C" exec sh "$SC/https_preview.sh" "$IP" 5498 > "$RES/serve_https_ip.log" 2>&1 ) & S3=$!
/bin/sleep 6
"$TSX" "$SC/secure_probe.ts" "$RES/secure.json" "http://$IP:5497/" "https://$IP:5498/" "http://127.0.0.1:5499/" > "$RES/probe.log" 2>&1; rc=$?
cat "$RES/probe.log"
kill $S1 $S2 $S3 2>/dev/null; wait $S1 $S2 $S3 2>/dev/null
pkill -P $S3 2>/dev/null
echo "exit $rc"
