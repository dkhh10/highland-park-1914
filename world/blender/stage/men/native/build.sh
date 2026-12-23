#!/bin/sh
# Builds the native helper library into build/men/ (git-ignored).
set -e
R=$(cd "$(dirname "$0")/../../../../.." && pwd); mkdir -p "$R/build/men"
clang++ -O3 -ffast-math -fno-finite-math-only -march=native -std=c++17 -shared -fPIC -o "$R/build/men/libmen.dylib" "$R/world/blender/stage/men/native/men.cpp"
