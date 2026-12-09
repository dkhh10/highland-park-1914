#!/bin/sh
# Meshopt + quantisation pass for the slice 1 machinery, prop and part assets
# (world_scene.md sec.6). Rewrites assets/{mach,prop,part}/*.glb in place.
#
# Needs gltfpack (meshoptimizer) on PATH. It was NOT available on the build machine
# when the first assets were generated, so the committed .glb files are uncompressed;
# run this once gltfpack is installed and re-commit.
#
#   -cc   EXT_meshopt_compression, higher compression
#   -kn   keep named nodes (sockets, LODs, pick proxies, child parts)
#   -km   keep named materials (mat.* names are shared across assets)
#   -ke   keep extras (state tags, spin and fill hints)
#   -noq  is NOT used: quantisation (KHR_mesh_quantization) is wanted
set -eu
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
if ! command -v gltfpack >/dev/null 2>&1; then
  echo "gltfpack not found; install meshoptimizer's gltfpack and re-run" >&2
  exit 1
fi
for f in "$REPO"/assets/mach/*.glb "$REPO"/assets/prop/*.glb "$REPO"/assets/part/*.glb; do
  tmp="$f.tmp.glb"
  gltfpack -i "$f" -o "$tmp" -cc -kn -km -ke
  mv "$tmp" "$f"
  echo "packed $(basename "$f")"
done
