#!/bin/sh
# Light pass 14: runtime renders of the eight reference cameras.
#   sh build/bake17/render_set.sh OUTDIR "photo1914 colour"
out=$1; modes=$2
first=1
for c in R001:A R002:B R003:B R004:B R108:A R110:B R111:B R112:B; do
  cam=${c%:*}; st=${c#*:}
  for m in $modes; do
    if [ $first = 1 ]; then sb=""; first=0; else sb="--skip-build"; fi
    npx tsx scorer/ui/render.ts --camera $cam --state $st --t 1800 --mode $m --out $out $sb > $out/log_${cam}_$m.txt 2>&1 || echo "FAILED $cam $m"
  done
done
echo done > $out/done.txt
