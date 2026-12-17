#!/bin/sh
# Resume pass, final code (fold limit 28 deg, borrow limit 14.5 deg): chassis first, then environment, John R, background, magneto; one Blender at a time, detached.
#   sh build/dado/run_all10.sh   -> build/dado/all10.pid, build/dado/all10.log (last line "exit N")
cd "$(dirname "$0")/../.." || exit 1
LOG=build/dado/all10.log
(
  echo "start $(date)"
  echo "== chassis $(date)" && /usr/bin/time -l blender -b --factory-startup -P world/blender/build_chassis.py && npx tsx world/tools/pack_mach.ts --generator build_chassis.py \
    && echo "== env $(date)" && npm run build:env && npx tsx world/tools/expand_johnr.ts && blender -b --factory-startup -P world/blender/build_johnr.py -- --no-render && npx tsx world/tools/pack_johnr.ts \
    && echo "== bg $(date)" && /usr/bin/time -l blender -b --factory-startup -P world/blender/build_background.py && npx tsx world/tools/pack_background.ts \
    && echo "== magneto $(date)" && /usr/bin/time -l blender -b --factory-startup -P world/blender/build_magneto.py && npx tsx world/tools/pack_mach.ts --generator build_magneto.py
  echo "exit $?"
) > "$LOG" 2>&1 &
echo $! > build/dado/all10.pid
