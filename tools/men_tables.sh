#!/bin/zsh
# all grip tables for the clips, always together: a table that is left out keeps its old grips without a word
set -e; cd "$(dirname "$0")/.."
for t in handle fetch crew hoist board; do npx tsx tools/men_$t.ts > /dev/null; done
