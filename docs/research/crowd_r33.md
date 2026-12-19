# Crowd pass r33: boots, the pale near man at R111/R112, the forearm across the face at R003 (QA round 18)

Branch `crowd-r33` from `main` 11e3f81c. Renders: `build/r33/main` and `build/r33/branch` (git-ignored);
committed pairs and crops under `renders/dev/crowd/r33/` (left `main`, right branch). Plates in photo1914, tour
views W02 and W07 in colour at 3840 px, t 1800 s, seed 1, high tier, `npm run render`. The `main` renders are
byte-identical to round 18 (W02 PNG sha 6ec2360b…, R003 2c9d8bdb…). Nothing under `sim/` or `scorer/` changed.

## 1. Shoes shaped like bare feet (W02, W07)

**Cause, measured on the shipped glbs** (`renders/dev/crowd/r33/feet/b1_lod*_view*.png`, left main, right branch;
headless Blender Workbench import of `char.worker.b1.glb`): the "boot" was the MakeHuman foot itself with the
region painted dark. `char_mh_build._clothe` wraps each 5 mm slice of the foot onto a superellipse, but only in the
slice's own (x, z) plane; the toes keep their own lengths along the foot, so the clefts between the toe tips, the
toe pads, the bare instep and the ankle relief survive the wrap and the decimation (lod0 and lod1), and the thin
`_soles` welt ring round the foot reads as a sandal sole under a bare foot. No outfit lacked a shoe; every man had
the same bare-foot form.

**Fix** (`world/blender/char_boots.py`, wired in `char_mh_build.py`): the two foot components of the clipped skin
(below the trouser hem) are no longer drawn, and `_soles` is not added. Each foot gets a boot built from the bare
foot's own measurements:
- a *last*: a loft along the sole's principal axis from 6 mm behind the heel to 12 mm in front of the longest toe.
  Sections are superellipses, flat at the sole (exponent 6) and round over the top (2.6). Width and height are the
  foot's envelope (running maximum over neighbouring slices, then smoothed), so no toe relief can survive. 6 mm of
  leather is added, with a toe cap at least 40 mm high, a round toe in plan, a 6 mm toe spring and a rounded heel.
  Fans close both ends.
- a *shaft*: elliptic rings round the leg from the ankle joint to 80 mm above it (above the trouser hem at
  ankle + 0.045 H), 7 mm ease. This is an ankle boot of 5 to 6 in.

All shape values are estimates (a visual rule, scaled with stature; reference only: R001 to R004, R053/R054 show
dark laced ankle boots under the trouser break). Skinning: inverse-distance mean of the dense weights of the 6
nearest bare-body vertices of the same leg, restricted to thigh, shin, foot and toe joints. The boot keeps region
`boots`, so the cloth atlas boot chart (toe cap seam, laces, welt, heel seam) and the boot colour apply as before.
No new source data: only the MakeHuman base mesh already in use; no pack asset (the shoes01 `toigo_ankle_boots_male`
was not needed). `HP_CHAR_BOOTS_R32=1` builds the old feet.

**Seen in the runtime:** `W02_A_pair.jpg`, `W02_feet_crop.jpg`, `W07_B_pair.jpg`, `W07_lower_crop.jpg`: rounded,
capped boots with soles; no toes. Pixel diff at W02: 23.2 % of pixels changed, 1.6 % by more than 10 grey; the
>10 changes are at the feet. The floor does not change. There are low-level changes on the garments, which came
from rebuilding the garments and AO.

**Triangles per man (packed glbs, main → branch):**

| body | lod0 | lod1 | lod2 = far |
|---|---|---|---|
| b1 | 13,265 → 13,332 (+67) | 4,484 → 4,524 (+40) | 1,474 → 1,484 (+10) |
| b2 | 13,294 → 13,382 (+88) | 4,480 → 4,522 (+42) | 1,452 → 1,466 (+14) |
| b3 | 13,293 → 13,368 (+75) | 4,478 → 4,520 (+42) | 1,446 → 1,460 (+14) |
| b4 | 13,232 → 13,311 (+79) | 4,475 → 4,517 (+42) | 1,444 → 1,458 (+14) |
| b5 | 13,255 → 13,342 (+87) | 4,476 → 4,512 (+36) | 1,448 → 1,461 (+13) |

All are within the lod budgets (13,500, 4,600, 1,490; branch lod2 max 1,484).
A first version with finer boots gave lod1 +100 and lod2 +50; it was coarsened before the shipped build. Bone
textures (`vat/*.bones.bin`) are unchanged. Packed glb bytes, near files: b1 +180, b2 +852, b3 +1,004, b4 +1,016, b5 −364; far files −36 to +224.

## 2. The pale near man at R111 and R112: lighting and print, not the asset; left

The man is `bg.man.north_piston_bench.01` (drawn b4, outfit shirt_apron), seen from behind. The plate's caption
calls him "inspector at the left front".
- **Albedo is in range.** His shirt is `#bcc1c7`, washed white from the light quarter of `SHIRT_LIGHT`. His apron
  is `#c9c6bc`. Both are under the clothing clamp. His skin `#bb9887` (plate tone 0.244) lets the shirt-skin rule
  keep only dark, khaki or white entries for him: the two mid shirts print within 1.35 of his skin. Every shirt is
  a global hash pick, not chosen for the view.
- **Flash geometry.** He is 1.75 m from the camera at R111 (1.55 m at R112). The next men are 3.33 and 3.41 m away
  (3.01 and 3.23 m at R112). With the flash 0.35 m beside the lens, he gets about (3.33/1.75)² ≈ 3.6 times the
  flash irradiance of the next man.
- **Print ceiling.** In the main render his shirt box (x 0.07 to 0.25, y 0.52 to 0.78) has a grey median of 122
  and p90 of 122. The frame's p99 is 122 at R111 and R112, which is the print stage's white. His back is clipped
  flat at paper white, so the folds and soil in the cloth atlas cannot show.

That is exposure and print response to a near-flash subject, which belongs to lighting. The plate's man prints
light but keeps fold shading, so the tell is the hard shoulder at white, not the albedo. No crowd change made.
Changing his shirt for this view would be tuning to a plate (D082).

## 3. The forearm across the face at R003

The man is `w6` (simulated, b5, 1.65 m, the shortest body) playing `fasten.geared_driver.bolt.h35.v2` at clip time
0.47 s, from `who`. At the 35-in line the geared driver's T-handle stands at about his face height, 11 to 15 cm to
his right and 16 to 27 cm in front of the face. His **left** palm is on the handle, so his left forearm rose from
under his chin across his mouth. The crank hand (right) stays 30 to 50 cm to his right. The face-cover rule behind
`clip_exclusions.json` (`diag_face_cover.py`) tests only hand and tool points, so it passed this pose.

**The first pass's fix was withdrawn.** That pass excluded the pair and gave w6 and w11 a wrench. That contradicts
D046 item 2 (R003 shows geared drivers), and its forearm table was wrong. It had been run without
`HP_MAKEHUMAN_DIR`, so `char_rig.Skeleton` used the procedural joints, not the MakeHuman joints the shipped bodies
use. On the MakeHuman joints, the old box (z −4 to +10 cm) measured b5 `bolt.h35.v2` at 0 %, although the render
shows the forearm over the mouth.

**Measure** (`world/blender/diag_forearm_face.py`, rewritten):
- 9 points along each forearm (elbow to wrist), seen from in front (x-z).
- A point counts when it is less than the forearm's sleeved radius (3.5 cm) from a face rectangle in front of the
  face point: ±7 cm wide, from 9 cm below to 7 cm above it.
- The face point is head bone + 2 cm, about mouth level: b5 at rest 1.528 m, head top 1.653 m.
- Every body, clip and named variant at 10 fps. The script now refuses to run without the MakeHuman joints.
- All of these values are estimates (a visual rule).

**Fix, the geared driver kept** (`world/blender/char_clips.py` `GD_BODY`): for b1 and b5, bolt at the 35-in line
only, three set-up values of the clip are replaced:

| value | before | b1, b5 |
|---|---|---|
| elbow pole of the head hand (man's frame) | (0.6, 0.3, −1.0) | (0.0, 0.3, −1.0): elbow in under the handle |
| trunk side lean | −22° | −30°: further to his left, away from the handle |
| gaze offset (`BRACE_LOOK`) | (0.30, 0.15) | (0.5, 0.15): he looks past the handle on its left |

- Hand targets, tool, crank, fastener path and feet are unchanged.
- b5's own posture v1 (set back 0.12 m) keeps the old set-up. With the new one his left hand fell 2.9 cm short of
  the handle (hand-to-target limit 2 cm). That pair stays excluded, as on main (tool head before the face, r27).
- b1 is included because on the MakeHuman joints its `bolt.h35.v2` measured 51 % and w12 (b1) plays it in R002,
  R004 and R110 to R112. With the b1 change, w12 keeps a geared driver.
- Scan (`build/r33/scan`, git-ignored, b5 v2 at 10 fps): the elbow pole alone took v2 from 55 % to 23 % at best;
  side lean −40° alone gave 0 %; −30° with the gaze (0.5, 0.15) gave 0 % at a smaller lean. The same set-up gives
  b1 0 % in every variant.

**Measured after the change** (b1 and b5, `geared_driver.bolt.h35`, all variants):

| measure | result |
|---|---|
| forearm before the face (`renders/dev/crowd/r33/forearm_face.json`) | 0 % in every variant but b5's v1 (100 %, excluded, unchanged) |
| hand and tool before the face (`diag_face_cover.py`, `renders/dev/crowd/r33/face_cover_b1b5_bolt_h35.json`) | 0 % hand, 0 % tool head, every variant |
| hand-to-target (`check_workers.py --reach-only` and `build/r33/scan/grip.py` per variant) | 0.0000 m for both hands in every variant |
| face-registration | unchanged |
| brace chin | does not apply (geared driver) |

The r27 face-cover table that `clip_exclusions` reads is kept as its input. The new b1/b5 rows would un-exclude six
pairs (b1 base, v1, v4; b5 v0, v4; b5 base stays excluded by the forearm). That would change more men's clips, so
it is left for a ruling.

**Exclusions** (r27 inputs plus the new forearm table, 148 pairs; main 144):
- b1 and b5 are identical to main.
- New: b2 `bolt.h35.v0` (28 %), b3 `bolt.h35.v3` and `screw.h35.v3`, b5 `screw.h35.v3`. No man in the 10 views plays
  any of them.

**Who check, main against branch** (all 10 views): no man moved, no man missing, no body changed, and every man
plays the same clip at the same time as on main. w6 and w11 (b5) and w12 (b1) play
`geared_driver.bolt.h35.v2` with the re-posed arm. The wrench substitutes of the first pass are gone.

`renders/dev/crowd/r33/R003_centre_crop.jpg` (left main, right branch): w6's face is clear. Eyes, nose and mouth
show, and his left forearm passes under the chin to the handle. His head is tilted a little to his left. In R111
and R112, w11 and w12 are seen from behind, and the arm at the handle reads as on main
(`R111_gd_crop.jpg`, `R112_gd_crop.jpg`).

## Boots against trousers and man against man (follow-up)

**Penetration** (`check_workers.py --measure r33_boots --no-foot`; the JSONs are ~0.9 MB each and stay out of git, in `build/r33/`): the same garments
measured twice, with the boots and with the old feet (`HP_CHAR_BOOTS_R32=1`, `measure_r33_noboots`), over the
same 1,342 posed frames.

| piece | old feet | boots |
|---|---|---|
| trousers | 5,496 (shin 965) | 5,749 (shin 1,217) |
| overalls | 6,103 (shin 976) | 6,541 (shin 1,389) |
| apron_long/trousers | 7,769 | 7,782 |
| all pieces, per frame | 66.1 | 66.6 |

- The boots add about 690 garment vertex-frames at the shin: trouser and overall hems that dip into the boot shaft
  in working poses.
- That is 0.5 per posed frame. The measure is over its 32-per-frame budget on main already (r27: 88,598 over
  1,343).
- Not fixed. The fix would be a lower shaft (SHAFT_TOP 0.08 m) or a hem pushed out over the shaft by
  `char_resolve`.

**Man against man** (`check_workers.py --crowding r33`, `renders/dev/char/crowding_r33.json`, final assets):

| run | pairs | overlapping | vertices | deepest | arm vertices | arm pairs |
|---|---|---|---|---|---|---|
| r27 (`crowding_r27_st.json`) | 2,506 | 356 | 1,145 | 0.091 m | 190 | 149 |
| r33 | 2,506 | 360 | 1,130 | 0.091 m | 199 | 154 |

**Arms in the own torso** (`--arms r33`, `renders/dev/char/arms_r33.json`; run before the b5 v1 skip): the four
`geared_driver.bolt.h35` rows (base, v0, v1, v2) have 0 vertices in the trunk. Over all clips it is 20,255
vertices in 3,481 frames (5.8 per frame). There is no recent baseline to compare with.

## Checks (branch, final)

- `npm run typecheck`: 0.
- `npm test`: 1065 passed, 6 skipped. Two derived files were stale and were rewritten:
  - `renders/dev/crowd/r21/face_registration.json`, by `check_face_registration.py` for the new glbs; worst error
    unchanged at 3.49 mm per face.
  - `world/src/crowdStandInPoses.ts`, by `gen_standin_poses.ts`, for the changed geared-driver clips.
- `tour:hash`: 5e1760b2…5d557e04, unchanged.
- `check_men_work`: 0 of 70 near and 0 of 60 far failing; `--varied`: the same.
- `check_worker_variant`: OK. `check_cap_shape`: OK.
- `check_workers.py --reach-only`: hand-to-target worst 0.0199 m (`place.small_part.h27`) after the b5 v1 skip. With
  it, `geared_driver.bolt.h35` L read 0.0287 m and failed.
- Mesh check: passes in the build.
- Peak Blender memory: 1.7 GB (build), 0.7 GB (measure), 1.1 GB (face check).
- Triangles per man as in section 1. The geared-driver re-pose changes only the bones (b1 and b5 `bones.bin`).
- Renderer draw calls: −1 or 0 per view against main. Camera-pass draw calls: equal to main in all 10 views.
- Camera-pass triangles: +0.23 to +0.33 %.
- Who check: as in section 3.
- `npm run check:ui`: 13/13 pass. `npm run score -- --skip-ui`: checks 1 = 82.4, 3 = 99.7, 7 = 100; leakage 0 hits,
  2 allowlisted.
- Not run: any perf measure (D171 is run by the lead). First-view bytes were not measured; `manifest.json` is the
  only first-view file that changes.
- Final packed near glb bytes against main: b1 +264, b5 −1,416.
