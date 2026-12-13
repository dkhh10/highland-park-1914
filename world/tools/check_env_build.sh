#!/bin/sh
# Reproducibility check of the environment build (bake 17, D077 item 6). Rebuilds the environment
# (`npm run build:env`: expand_instances.ts, build_env.py --no-render in Blender, pack_env.ts) and
# fails when any committed output under assets/env/ or assets/manifest.json changes, i.e. when the
# committed files are not what the sources produce. With --twice it rebuilds a second time and also
# fails when the two rebuilds differ (unseeded randomness, unordered iteration). Overwrites the
# outputs in the working tree: run on a clean tree. The Blender-free part of the same check is
# world/test/envBuildDrift.test.ts. Run from the repository root:
#
#     sh world/tools/check_env_build.sh [--twice]
set -e
npm run build:env > build/check_env_build_1.log 2>&1 || { tail -30 build/check_env_build_1.log; exit 1; }
if [ "$1" = "--twice" ]; then
  shasum assets/env/*.glb assets/manifest.json > build/check_env_build_1.sha
  npm run build:env > build/check_env_build_2.log 2>&1 || { tail -30 build/check_env_build_2.log; exit 1; }
  shasum assets/env/*.glb assets/manifest.json > build/check_env_build_2.sha
  if ! diff build/check_env_build_1.sha build/check_env_build_2.sha; then echo "FAIL: two consecutive rebuilds differ"; exit 1; fi
  echo "two consecutive rebuilds byte-identical"
fi
if ! git diff --quiet -- assets/env assets/manifest.json || [ -n "$(git ls-files --others --exclude-standard -- assets/env)" ]; then
  git status --short -- assets/env assets/manifest.json
  echo "FAIL: the committed environment build differs from a fresh rebuild"
  exit 1
fi
echo "OK: committed environment build equals a fresh rebuild"
