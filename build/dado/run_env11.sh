#!/bin/sh
# Resume pass: environment builder only, after the instance-atlas span normalisation (only env assets are in the shop instance atlas).
#   sh build/dado/run_env11.sh   -> build/dado/env11.pid, build/dado/env11.log (last line "exit N")
cd "$(dirname "$0")/../.." || exit 1
( echo "start $(date)"; npm run build:env; echo "exit $?" ) > build/dado/env11.log 2>&1 &
echo $! > build/dado/env11.pid
