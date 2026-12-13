#!/bin/sh
# Bake 17: the final-commit checks, one after the other (each builds and serves the bundle itself).
O=build/bake17/checks
mkdir -p $O
npx tsx build/bake17/first_view.ts --tag after > $O/first_view.txt 2>&1; echo "first_view $?" >> $O/status.txt
npm run tour:hash > $O/tour_hash.txt 2>&1; echo "tour:hash $?" >> $O/status.txt
npm run check:photo > $O/check_photo.txt 2>&1; echo "check:photo $?" >> $O/status.txt
npm run check:ui > $O/check_ui.txt 2>&1; echo "check:ui $?" >> $O/status.txt
npm run check:warm-hidden > $O/warm_hidden.txt 2>&1; echo "check:warm-hidden $?" >> $O/status.txt
echo end >> $O/status.txt
