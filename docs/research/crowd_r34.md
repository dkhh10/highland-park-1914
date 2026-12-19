# Crowd pass r34: boots with sole, heel and lacing; the hem on the boot; shirt tones as a distribution (QA round 19, D194)

Branch `crowd-r34` from `main` be305fc2. Renders: `build/r34/main` and `build/r34/branch` (git-ignored); committed pairs
and crops in `renders/dev/crowd/r34/` (left `main`, right branch, JPG about 1600 px wide). Plates in photo1914, tour
views W02 and W07 in colour at 3840 px; t 1800 s, seed 1, high tier, `npm run render`. MakeHuman joints in every
Blender run (`HP_MAKEHUMAN_DIR` = `build/vendor/makehuman` of the main checkout). Nothing under `sim/` or `scorer/`
changed. Task 3 (cap and lean variety) was not done; see the end.

## 1. Boots at close range (QA round 19 N1: "soleless slippers"; "a bare, narrowed shaft between hem and boot")

**Cause.** The r33 last was one superellipse loft standing on the floor: no sole edge, no heel, no arch. The trouser
hem sat at ankle + 0.045 H (b1 13.7 cm over the floor, front 12.1 cm) and the last's top at the ankle is 7 to 8 cm:
between them 5 to 6 cm of the shaft showed. The shaft is an ellipse 6.6 x 9 cm round the ankle, the hem ring 9 x 12 cm,
so the leg read as narrowing to a bare stalk (measured on b1 lod0 arrays, `feetview.py` probe in the scratchpad).

**Fix** (`world/blender/char_boots.py`, `_last34`, `_profile`; `char_garments.HEM_OVER_ANKLE_H`). All values are
estimates at H 1.70 m, scaled with stature; `docs/sources.md` "Added by crowd r34".
- Each section of the last is an upper arc standing on a sole: the outline steps out by a 5 mm welt at the welt line
  and runs down to the tread, so a ledge and a sole edge show all round.
- Forefoot welt line 11 mm over the tread. Heel (rear 26 % of the length): a heel block, welt line 30 mm, 3 mm ledge.
- Waist: the tread lifts 16 mm at the heel breast and falls to 0 at the ball (62 %), so a shadowed arch shows and the
  heel breast stands as a step. The two breast rows are placed 2 % of the length apart from the existing row count;
  no rows were added.
- Lacing at lod0: the facing gap (14 mm wide, 4 mm deep) runs up the instep from the throat (at the ball row, in front
  of the hem) to the ankle front. Its edges are two extra arc points. Outside the lacing zone they lie on the arc.
  Most of the lacing is under the trouser break, so only the lower end shows. There is no eyelet geometry: at 360
  px/m (shipped atlas) and with only the normal map bound at runtime, texture eyelets would not read, and a light
  eyelet speck was judged a risk after the W07 speck fault.
- Shaft lowered from 80 to 55 mm over the ankle joint; at lod0 2 rings instead of 3.
- **The hem:** trouser and overall hem at ankle + 0.012 H (was 0.045 H); b1 back of the hem 8.1 cm over the floor
  (top of the heel counter), the front (break, 1.4 cm, unchanged) on the instep. A first try at 0.022 H left 1.5 to
  2.5 cm of shaft showing. The loose-leg hem girth is unchanged in rule (leg girth at the level + 24 cm; b1 43.8 cm).
- lod2 (far) keeps the r33 boot shape; its trousers are lowered with the rest.
- `HP_CHAR_BOOTS_R33=1` builds the r33 boot, `HP_CHAR_HEM_R33=1` the r33 hem (comparison only).

**Seen.** `W07_boots_crop.jpg`: heel block and arch under the right man's heels; the hem meets the boot, no stalk.
`W02_boots_crop.jpg`: trousers break on the boots along the row. `feet_b1_lod0_workbench.jpg` (Blender Workbench, b1
lod0 rest pose): sole ledge, heel, arch, hem on the boot. The toe stays blunt and a little square in plan (5-point
arc at lod0); the lacing gap is hard to see at W07's scale.

**Triangles per man (built arrays, `build/r34/build.log`; main = r33's branch column):**

| body | lod0 | lod1 | lod2 = far |
|---|---|---|---|
| b1 | 13,332 -> 13,394 (+62) | 4,524 -> 4,540 (+16) | 1,484 -> 1,484 (0) |
| b2 | 13,382 -> 13,390 (+8) | 4,522 -> 4,539 (+17) | 1,466 -> 1,462 (-4) |
| b3 | 13,368 -> 13,388 (+20) | 4,520 -> 4,547 (+27) | 1,460 -> 1,467 (+7) |
| b4 | 13,311 -> 13,354 (+43) | 4,517 -> 4,532 (+15) | 1,458 -> 1,462 (+4) |
| b5 | 13,342 -> 13,382 (+40) | 4,512 -> 4,529 (+17) | 1,461 -> 1,459 (-2) |

All within the budgets (13,500, 4,600, 1,490). The boots alone (both feet, shaft included): lod0 428 (measured on b1;
r33 424), lod1 184 (r33 164) and lod2 56 (unchanged), the last three counted from the rows and points per section. The rest of the change is the longer trouser legs and the skin decimation that absorbs them.
Packed near glbs +608 to +3,376 B; far glbs -184 to +252 B. Bone textures unchanged (clips not touched).

## 2. Penetration, same method as r33

`check_workers.py --measure <tag> --no-foot`, all five bodies, 1,343 posed frames, main re-measured in this pass from
an archive of be305fc2 (`measure_r34_main`), branch `measure_r34_branch` (JSONs in `build/r34/`, not committed).

| piece | main | branch |
|---|---|---|
| trousers | 5,749 (shin 1,217) | 4,507 (shin below the log's top-30 parts list; at most 331) |
| overalls | 6,541 (shin 1,389) | 5,106 (shin at most 438) |
| apron_long/trousers | 7,781 (shin 1,387) | 8,851 (shin 1,998) |
| all pieces | 89,268 = **66.5 per frame** | 86,511 = **64.4 per frame** |

- The hem-into-boot share (trousers and overalls at the shin) falls from 2,606 to at most 769 vertex-frames.
- The long apron now meets more trouser leg at the shin (+611): the trousers reach further down under it.
- The measure stays over its budget of 32 per frame, as on main. Main's r33 figure (66.6 over 1,342 frames)
  reproduces as 66.5 over 1,343.

**Man against man** (`--crowding r34`, `renders/dev/char/crowding_r34.json`, lod2): pairs 2,506; overlapping 360 ->
371; vertices 1,130 -> 1,202; deepest 0.091 -> 0.088 m; arm vertices 199 -> 148. The added contacts are the lower
trouser legs of neighbouring men.

## 3. Shirt tones (D194 ruling 3): the pale share was right, the paper-white share was not

**Count** (historian r34, whole photographs, no man matched to a view; full entry in `docs/sources.md` "Added by crowd
r34"). Shirt-sleeved men's printed shirt tone, S001 non-scored 1914 plates, 81 men: near-white 6 (7 %), light 51
(63 %), mid 6 (7 %), dark 18 (22 %). With Ford Factory Facts (S147, prints lighter): 88 men, 11 / 61 / 7 / 20 %. The
eight scored plates are counted apart (20 men: 3 / 13 / 2 / 2) and not used.

**Crowd on main**, same classes in plate tone (near-white: at or above the lightest apron canvas, 0.50; light: at least
1.5x the man's skin; mid: within 1.5x; dark: at most 1/1.5), all 141 State B men of the magneto shop (127 background +
14 simulated): 78 shirt-sleeved, near-white 27 (35 %), light 24 (31 %), mid 0, dark 27 (35 %). The pale share (66 %)
matched the photos (70 %), but within it the paper-white shirts were four to five times too common. The skin
contrast rule (SHIRT_SKIN 1.8) leaves only whites and darks to the lighter skins.

**Correction** (`char_style.SHIRT_LIGHT`, weights only, plus one appended entry): washed whites 1.0 -> 0.25 each,
dingy cream 0.5 -> 1.8 (prints light, 0.447), chambray 1.6 -> 2.0, darks 1.2/1.2/1.1 -> 1.0/1.0/0.9, faded light
chambray `#8e9cb0` (plate 0.43, luminance 0.33) appended at 2.5. SHIRT_LIGHT_WHITES stays the same three entries
(`[6:9]`). Realised State B: near-white 10 (13 %), light 45 (58 %), mid 0, dark 23 (29 %); shirt sleeves of all men
unchanged. Weights chosen on the realised shares of all 141 men, never on a man or a view; `estimate`, low-medium.
Mid stays 0 by the skin rule, which is kept. State A has no count outside the scored plates; same palette (its 17
shirt-sleeved men are mostly the R001 stripe outfits, which have their own palette).
`check_worker_variant.mjs`: shirt-skin, cover-skin and bare-scalp checks OK.

**Side effects in the scored views (`tools/who.ts` ids, decode before/after; not chosen):** shirts changed for 4 men in
R001, 21 in R002, 15 in R003, 25 in R004, 3 in R108, 21 in R110, 17 in R111, 12 in R112, 4 in W02, 11 in W07 (most of
them far). The ones that matter at plate scale:
- R111/R112 near man `bg.man.north_piston_bench.01`: washed white `#bcc1c7` -> cream `#c4bfb2` (plate 0.57 -> 0.45). He
  still prints near paper white in R111 (`R111_B_pair.jpg`): his flash dose is the cause (D192), not the albedo.
- R111/R112 `bg.man.far_piston_bench_north.01` (3.2-3.4 m): khaki -> cream, now lighter.
- R003 `w7` (3.5 m): dark red-brown -> cream, now lighter. R003's pale centre man `w6` is unchanged.
- R001 `w1` (2.7 m): white -> light chambray. R108 `w15` (4.9 m): white -> cream.
- W07 `bg.man.r003_bench.07` (2.4 m): cream -> light chambray.

## 4. Who check (D142)

All 10 views, main against branch, per-man record (`build/r34/{main,branch}/who`): the same men in every view (55,
61, 36, 61, 46, 57, 44, 40, 50, 31); for every man body, clip, clip time, near/far, mirror, position and yaw are
identical, and feet, pelvis and head screen points agree to 1e-4. **No man moved.**

## 5. Checks (branch)

- `npm run typecheck`: 0.
- `npm test`: 1074 passed, 6 skipped, after `renders/dev/crowd/r21/face_registration.json` was rewritten for the new
  glbs (`check_face_registration.py`; worst 3.49 mm, unchanged; 0 failures).
- `check_workers.py --reach-only`: hand-to-target worst 0.0199 m, OK.
- `check_men_work`: near 0 of 70, far 0 of 60 failing; `--varied` the same.
- `npm run check:ui`: 13/13 pass.
- `tour:hash`: 5e1760b2…5d557e04, unchanged.
- `npm run score -- --skip-ui`: check 1 82.4, 3 99.7, 7 100; leakage 0 hits, 2 allowlisted.
- Mesh check: passes in the build. Peak Blender memory: 2.1 GB (build), 0.46 GB (measure), 1.1 GB (face check).
- Not run: any frame-time measure (D171 is the lead's).

## 6. Not done

**Cap and lean variety (task 3).** The historian's count recorded headwear only where cheap, and it has no tally of
how caps sit or how men lean. The existing per-man cap shape draws (r31, r32) are not distribution weights. Changing
posture variants would change the men's clips and positions, and the who check (no man moves) forbids that in this
pass. Without a sourced count, no weight was changed. A historian count of cap kinds and cap set across the non-scored
plates is the next step.

The lacing is a geometric gap without eyelets. The toe stays blunt and square in plan at lod0.

## 7. Follow-up (D196): headwear, posture by department, sleeves, bench height, audit

Main 501b3f18 merged into the branch first (fab33e33; the `docs/sources.md` conflict kept both added sections whole).

### 7.1 Headwear (D196 ruling 1)

`char_style.HEADWEAR_BY_STATE` A and B and the pooled `HEADWEAR`: `cap_flat` 0.45, `cap_flat_low` 0.08,
`cap_flat_back` 0.02, `cap_knit` 0.01, `hat_bowler` 0.09, `none` 0.35 (S001 non-scored count; State A `estimate`).
Realised over 20000 ids: 0.446 / 0.080 / 0.021 / 0.009 / 0.092 / 0.351. Over the men in the views: State B 128 men,
bare 0.33, flat caps (all sets) 0.61, felt hat 0.06; State A 86 men, bare 0.31. Was State B bare 0.62, State A 0.07.
A man whose headwear changes between bare and covered can also change hair colour (the bare-head hair rule).

### 7.2 Posture by department (D196 ruling 2)

`world/src/crowdPosture.ts`: each man draws upright / shallow / deep from his department's shares (benches 0.50 /
0.41 / 0.08, machine shop 0.68 / 0.30 / 0.02, chassis line 0.57 / 0.27 / 0.10) and plays the variant of that rank
among v0 to v2 of his clip, ranked by measured trunk lean (`world/tools/posture_lean.ts` ->
`assets/char/char.worker.posture.json`, from the shipped bone textures; a test holds the file to them). Applied to the
background men (both states) and the State B line men (the D015 pattern of `crowd_stagger.json`, read off R001 and
R108, no longer used in State B). State A line men keep their own variants and the measured neighbour rule
(crowd.ts `spreadNeighbourVariants`, `BRACE_ROW`): D196 ruling 4 leaves their stoop to the sourced 27 in rail.

Realised in the 10 views (unique men; rank 0 / 1 / 2 = least / middle / most lean of the clip's variants):

| Department, state | Men | Before (rank 0/1/2) | After (rank 0/1/2) | Target | Mean trunk lean before -> after |
|---|---|---|---|---|---|
| benches (background), B | 61 | 0.38 / 0.31 / 0.31 | 0.49 / 0.46 / 0.05 | 0.50 / 0.41 / 0.08 | 15.2 -> 14.3 deg |
| benches (background), A | 24 | 0.38 / 0.29 / 0.33 | 0.42 / 0.58 / 0.00 | same | 15.7 -> 14.9 deg |
| machine shop (background), B | 53 | 0.38 / 0.23 / 0.40 | 0.72 / 0.23 / 0.06 | 0.68 / 0.30 / 0.02 | 14.7 -> 13.0 deg |
| machine shop (background), A | 33 | 0.33 / 0.33 / 0.33 | 0.79 / 0.15 / 0.06 | same | 14.5 -> 13.0 deg |
| magneto line, B | 14 | 0.14 / 0.43 / 0.43 | 0.50 / 0.29 / 0.21 | 0.50 / 0.41 / 0.08 | 19.8 -> 18.8 deg |
| magneto line, A (unchanged) | 28 | 0.29 / 0.32 / 0.25 (+v3/v4) | same | - | 31.6 deg |

**Gap: the variants do not span the count's classes.** By the count's own angles (upright under about 10 deg, shallow
10 to 30, deep over 30), every variant of every h35 clip but 3 of 180 is shallow (median 16.8 deg; 10 over 30, all
geared-driver bolts), and the h27 clips are shallow to deep (median 31.8). Absolute classes in the views, before and
after: upright 0 % in every department, shallow 100 % at the benches and machines, line A 36 % shallow / 64 % deep.
The rank rule moves the mix toward the least-bent variant (mean lean down 1 to 2 deg), but an upright working man at
a 35 in bench or a machine needs clips that are not in the set: a work clip with the trunk within 10 deg (standing at
a machine, hands at chest height) for each family. Elbow on bench (count 0), crouch, seated and in-pit (1 each, chassis
line) have no clip; no chassis line man is drawn yet. Not authored in this step, as asked.

### 7.3 Sleeves (D196 ruling 3)

Supported: `shirt_rolled` and `shirt_long` are separate pieces in every body's glb, so a new appended decode field
`sleeves` swaps them for a share of the men (`char_style.SLEEVES_DOWN`, p = 0.83, outfits shirt_braces, shirt_apron,
waistcoat_rolled, stripe_rolled; overalls stay rolled; the outfit weights are unchanged). Rolled share of the men in
shirt sleeves: State B 0.908 -> 0.220 (20000 ids), 0.209 over the 86 shirt-sleeved State B men in the views; State A
0.357 -> 0.108 (estimate). TS parity (`check_worker_variant.mjs`) OK on 500 ids x 3. Every resulting piece set is
worn by an existing outfit except shirt_long + braces without an apron, which `check_workers.py` now includes
(`char_style.outfit_variants()`). Penetration, r33 method: 64.40 -> 64.42 per frame over 1343 frames (shirt_long
6679 -> 6694 vertex-frames). **Visible defect:** the R111 near man (`bg.man.north_piston_bench.01`, b4,
work.generic.h35) now wears his sleeves down and a dark speck shows through the back of `shirt_long`
(`renders/dev/crowd/r34/followup/R111_nearman_back_crop.jpg`); the measure has 52 vertex-frames of body through
shirt_long on that body and clip. It is the same shirt the waistcoat and striped outfits already wore; the fix is a
drape or inflate of b4's shirt_long at the upper back, not a change for this man (D082).
Conflict noted: the count reads "down" as "cuff at the wrist, or a jacket", so its 22 % may be of all men whose arms
read; D196 says "of men in shirt sleeves", which is applied.

### 7.4 State A magneto bench height (D196 ruling 4; no change)

`sim/params/magneto_A.json` `magneto.A.line.height` = 27 in, `derived` from S001 p.111 (leaf 134): "built 8 inches lower
than it should have been. The correct height ... is 35 inches", 35 - 8 = 27, confidence medium. The rig's
`lineHeights.h27.rail_m` = 0.6858 m reads it; State B `magneto.B.line.height` = 35 in (sourced, same page) gives h35.
It matches p.111. At 27 in the clips lean median 31.8 deg, at 35 in 16.8 deg: the stoop follows from the geometry.

### 7.5 Audit (D196 ruling 5)

Listed in `docs/sources.md`, section "Added by crowd r34 follow-up": re-sourced are headwear, shirt tones (r34) and the
State B line posture mix; marked "scored-plate derived, pending" are the outfit weights (A, B and pooled),
`OUTFIT_RANGES_B`, `PLATE_COUNT`, `MOUSTACHE_P`, the skin tones (lighting's fit to R001/R108 faces), `COAT_TONE_MAX`,
and `crowd_stagger.json` `postureRule.h27`. The State B outfit weights are partly covered by the r34 non-scored count
(shirt sleeves 81 of 144, aprons 37 of 107) but were not changed: this step may change posture variant and headwear
only.

### 7.6 Who check (D142), all 10 views, against d8edbc9a (`build/r34/branch/who` -> `build/r34/f1/who`)

Same men in every view; **no man changed position, yaw or body**; clip time unchanged; every clip change is a posture
variant of the same clip.

| View | Men | Clip changed (posture variant) | Headwear changed | Sleeves changed (same headwear) |
|---|---|---|---|---|
| R001 A | 55 | 14 | 16 | 3 |
| R002 B | 61 | 39 | 32 | 13 |
| R003 B | 36 | 27 | 15 | 12 |
| R004 B | 61 | 43 | 27 | 14 |
| R108 A | 46 | 14 | 14 | 2 |
| R110 B | 57 | 36 | 28 | 12 |
| R111 B | 44 | 25 | 21 | 11 |
| R112 B | 40 | 21 | 21 | 9 |
| W02 A | 50 | 22 | 23 | 1 |
| W07 B | 31 | 22 | 13 | 6 |

Pairs (d8edbc9a left, follow-up right): `renders/dev/crowd/r34/followup/`.

### 7.7 Checks

- typecheck 0; `npm test` 1080 passed, 6 skipped (new `world/test/crowdPosture.test.ts`, 6 tests).
- `check_workers.py --reach-only`: worst 0.0199 m, OK. `check_men_work`: near 0 of 70, far 0 of 60 failing; `--varied`
  the same (it checks the base clip's work point; the variants keep the hand contacts by construction, D015).
- `check_worker_variant.mjs`: parity, bare-scalp, shirt-skin and cover-skin checks OK.
- `check:ui` 13/13; tour hash 5e1760b2…5d557e04, unchanged; `score --skip-ui`: check 1 82.4, 3 99.7, 7 100; leakage 0
  hits, 2 allowlisted.
- Not run: the man-against-man crowding measure (`--crowding`) poses fixed own-variant pairs and does not see this
  change; no neighbour measure of the State B line under the new variant mix (36 in zones). No frame-time measure.
