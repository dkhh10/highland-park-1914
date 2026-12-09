# Crowd work block (QA round 05 people defects): handoff at suspension

Branch contains main 6e98b3d. Nothing below has been built, run or checked yet: the edited
scripts have NOT been executed once (expect small bugs). Assets in assets/char are unchanged.

## Done (code written, untested)
- `world/tools/fetch_makehuman.sh`: also fetches 11 MakeHuman face targets (same approved
  source, raw.githubusercontent makehumancommunity/makehuman master) into
  assets/char/src/makehuman/face/ (git-ignored). Fetched 2026-12-09: chin-prominent-incr 2338 B,
  chin-width-incr 3706, eyebrows-trans-down 6641, head-oval 36452, head-square 12618,
  l-cheek-bones-incr 1519, r-cheek-bones-incr 1514, mouth-scale-horiz-incr 15657,
  nose-hump-incr 6836, nose-scale-horiz-incr 7568, nose-scale-vert-incr 6648. Every header:
  "This asset was explicitly released as CC0 in september 2020". (Directory listing via the
  GitHub API was refused by the permission classifier; names were tried directly.)
- `char_mh.py`: load_target refuses a target without the CC0 header line; FACE mixes per body
  (five distinct faces).
- `char_mh_build.py`: hair_field() (smooth hairline, receding for b4/b3, ears excluded); scalp
  coloured hair only deep inside; _hair_shell() clips the decimated head at the field's zero
  line and feathers a 4 mm shell (fixes jagged hair); iris discs (hair colour) on the eye
  helpers; upper lash lines (MH eyelash helper); _brows() ridges; Taubin smoothing of the feet
  (toes gone) + _soles() welt and heel (fixes "men in socks"); face-protecting decimation
  (vertex group keep_face, FACE_KEEP factors, untested whether Blender honours it as intended);
  cloth clearance at face centres/edge midpoints in _pieces (waistcoat back / strap patches);
  headwear clearance 8.5 mm over the hair shell; _wear() grime factor per vertex;
  EXTRA_RESERVE triangle budget; build log prints triangles per lod.
- `char_bake.py`: COLOR_0.a = wear factor (RGB = default outfit x wear). `char_render.py`:
  dev renders show wear.
- `char_rig.py`: apron neck strap loops behind the neck (was a white flap on the back);
  MOUSTACHE shapes per body.
- `render_workers.py`: `--only heads` sheet (head front/back, full back, feet per worker).
  Baseline sheet before the changes: renders/dev/char/heads.png.

## Not started
1. `char_style.py` palettes: every clothing colour to linear luminance <= 0.55 (white shirts
   and aprons are about 0.75 now; runtime clamps them); EYES -> muted sclera (about #a39686);
   more outfits (dark jacket weight up, jacket+apron, knit cap weight up; R108 all dark jackets).
   Data only: workerVariant.ts reads the tables (keep the rules; run
   `node world/tools/check_worker_variant.mjs`).
2. `char_clips.py` idle.stand and wait.*: remove the dead-hanging-arm segments (idle 0-3 s and
   9.5-12 s, wait 10.6-12.4 s); use rail, one hand on hip, wiping on the apron, looking up the
   line, leaning far over the rail (D015).
3. Stagger data: new `world/layout/crowd_stagger.json` (per station index: offset from the line
   and body yaw, alternating, D015; State B men following units can be 18 in apart).
   Neighbour interpenetration check in check_workers.py at 22 in (A) and 18/36 in (B) with the
   stagger; report worst clip pairs.
4. Brace clips (W07 hands at face height): limit trunk lean so the head stays above the brace head.
5. Clip variants `.v0`-`.v2` (variant_of override per generation in build_workers.py); measure
   size first (bones.bin is 1.3 MB per body now).
6. Run: `blender -b --factory-startup -P world/blender/render_workers.py -- --only heads`,
   fix bugs, then build_workers.py, check_workers.py, `npx tsx world/tools/pack_char.ts`,
   manifest for char ids only, runtime renders R001 A, R003 B, R108 A
   (`npm run render -- --camera R001 --state A --t 1800 --mode photo1914 --out renders/dev/char/runtime`),
   npm test, npm run typecheck.
7. Change requests for the frontend (to list in the report): multiply region colour by COLOR_0.a
   (near and far); apply crowd_stagger.json; pick clip variant by worker hash; minimum
   neighbour separation when men follow units.
