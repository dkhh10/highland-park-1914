#!/bin/sh
# Light pass 32: the CPU-only must-hold checks on the branch, each with its exit code.
cd "$(dirname "$0")/../.."
L=build/p32/checks_cpu.log
: > $L
run() { echo "=== $1" >> $L; shift; "$@" >> $L 2>&1; echo "exit $?" >> $L; }
run typecheck npm run typecheck
run vitest npx vitest run --exclude "build/**"
run score npm run score -- --no-write --skip-ui
run tourhash npm run tour:hash
run lod_uv2 npx tsx world/tools/check_lod_uv2.ts --all
run camera_clearance npx tsx world/tools/check_camera_clearance.ts
echo "=== end" >> $L
echo "exit 0" >> $L
