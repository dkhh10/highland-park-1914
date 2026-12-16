# D171 E: serve the built bundle (dist/ui, or OUTDIR) over HTTPS on the LAN, with a self-signed certificate
# made by macOS's own /usr/bin/openssl (no download, no account). Usage, from anywhere:
#   sh https_preview.sh [lan-ip] [port]        (defaults: ipconfig getifaddr en0, 4443)
# Then open https://<lan-ip>:<port>/?perf=1 on the phone. The certificate is written once to
# build/tls/<ip>/ (key.pem, cert.pem, and cert.cer for the phone). Stop with Ctrl-C.
set -eu
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
V="$WT/node_modules/.bin/vite"; [ -x "$V" ] || V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
IP="${1:-$(ipconfig getifaddr en0)}"; PORT="${2:-4443}"
DIR="$WT/build/tls/$IP"; mkdir -p "$DIR"
if [ ! -f "$DIR/cert.pem" ]; then
  # LibreSSL has no -addext: the SAN goes in through a small config file. iOS wants serverAuth and <= 825 days.
  printf '[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=Highland Park preview %s\n[ext]\nsubjectAltName=IP:%s\nextendedKeyUsage=serverAuth\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,digitalSignature,keyEncipherment,keyCertSign\n' "$IP" "$IP" > "$DIR/req.cnf"
  /usr/bin/openssl req -x509 -newkey rsa:2048 -nodes -days 800 -keyout "$DIR/key.pem" -out "$DIR/cert.pem" -config "$DIR/req.cnf"
  /usr/bin/openssl x509 -in "$DIR/cert.pem" -outform der -out "$DIR/cert.cer"
fi
echo "https://$IP:$PORT/?perf=1   (certificate for the phone: $DIR/cert.cer)"
cd "$WT" && HP_TLS_DIR="$DIR" exec "$V" preview --config renders/dev/fe/d171/scripts/vite.https.config.ts --outDir "${OUTDIR:-$WT/dist/ui}" --host "$IP" --port "$PORT" --strictPort --bypass-lock
