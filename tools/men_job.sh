mkdir -p build/men/v12
sh build/men/vid5.sh v12
sh build/men/close.sh g7
npx tsx tools/stage_shot.ts --size 1600x900 --set scale=0.55 --from core=../stage-core --tour --silent --from-s 0 --until 26 --fps 30 --out build/men/v12/open.mp4
npx tsx tools/stage_shot.ts --size 1600x900 --set scale=0.55 --renderer webgl2 --year both --t 60 --cam start --out build/men/v12/
