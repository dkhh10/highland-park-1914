# Builds a git ref of this repo into its own dist folder, without touching the working tree:
#   sh build_ref.sh <ref> <name>    ->  <worktree>/build/flash_clear/<name>/ (served with vite preview --outDir)
# The ref's tree is exported with `git archive` to build/flash_clear/src_<name>/ and built there with the
# repo's node_modules (resolved upwards). ?perf=1 result codes from such a build carry the worktree's
# HEAD commit (vite.config.ts asks git from the export folder), not the ref's.
set -eu
WT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
V="/Users/dk/Projects/First Ford Factory 3D/node_modules/.bin/vite"
REF="$1"; NAME="$2"
SRC="$WT/build/flash_clear/src_$NAME"; OUT="$WT/build/flash_clear/$NAME"
rm -rf "$SRC"; mkdir -p "$SRC"
git -C "$WT" archive "$REF" | tar -x -C "$SRC"
echo "build_ref $REF ($(git -C "$WT" rev-parse --short=8 "$REF")) -> $OUT"
( cd "$SRC" && "$V" build --config ui/vite.config.ts --outDir "$OUT" --emptyOutDir --logLevel warn )
rm -rf "$SRC"
echo "build_ref done $NAME"
