# Worker costume census, Ford Highland Park, 1913-1915 (historian, hist-costume)

Historian, 2026-12-21, branch `hist-costume` from `main` 3e65fc94. Task: D215 ruling 2 item 1 (people
are the largest single CG tell in the ceiling test, `docs/qa/ceiling_test.md`). The crowd builder's
next round needs a sourced target mix for headwear and costume before it rebuilds them.

**Outputs.** This note; the target table `world/crowd/costume_mix.json` (read by no code yet); the
per-man count `docs/research/costume_census_men.tsv` (218 rows). Source id **S379** (this count) and
**S380** (not consulted) in `docs/sources.md`. No crowd code, palette or asset was changed.

## 0. Answer in short

- **The current outfit mix is close to the non-scored evidence; the headwear kinds and the printed
  tones are not.** The largest gaps are: no soft felt hat (9 % of heads; the model gives the bowler
  9 %, the evidence about 1 %); too many light torsos (model 53 %, census 38 %) and no mid tones
  (model 0 %, census 8 %); no belt (about a third of the men whose waist reads); long aprons only
  over shirts (29 % of long aprons are worn over a jacket); overalls only in dark denim (a quarter
  pale, a quarter hickory stripe).
- **The census does not support three items of the D215 wish list as written** (section 8):
  knitted caps (1 % of 195 heads, seen on a winter plate), "fewer aprons" (the model's 35 % matches
  the census's 30-35 %), and "no pale outfits on near men" (near men in light shirts are common on
  the non-scored S001 plates). These wishes come from the eight matched plates, which this census
  must not fit.
- Moustache 21 % (89 faces; range with earlier counts 15-35 %); beards none; spectacles about 9 % of
  readable faces; every hourly man wore a metal Ford badge (S001 p.44).

## 1. Scope, exclusions, holdout

- **Matched check-4 plates excluded and not opened.** R001 (`NARA_1633486_magneto-line-1913.jpg`),
  R002 (`S001_leaf132`), R003 and R004 (`S001_leaf133`), R108 (`S001_leaf040`), R110 (`S001_leaf128`),
  R111 and R112 (`S001_leaf130`), photoFile values read from `world/cameras/R00{1-4}.json`,
  `R108.json`, `R110-R112.json`. Their S001 leaves 40, 128, 130, 132 and 133 were not rendered.
  The earlier counts of those plates (`hist_r18.md`, `clothing_mix_plates.md`) are not used.
  The critic's descriptions of them in `docs/qa/ceiling_test.md` were read for the task brief only
  and are not used as numbers.
- **Not read:** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`,
  `docs/research/d001_evidence.md`. No grep over `docs/research/` was run. No KPI value appears here.
- **Population.** Men on working floors (machine shop, motor and transmission lines and benches,
  chassis and body lines, John R track). Women, offices, exteriors other than the body drop and the
  street plates are left out.

## 2. Method

- **Images.** S001 PDF page images (`docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`,
  git-ignored, 150 ppi halftones; leaf = PDF page), each photograph cropped by a row-darkness
  detector and re-rendered at 200 ppi in grey in the session scratchpad. S303 Ford print 197
  (`docs/reference/photos/LOC_cph3a21293_chassis-runoff-test-197.jpg`, 1536 px) and S304 Ford print
  917 (`NARA_ptc_body-drop-john-r-917.jpg`, 1824 px). Nothing was downloaded; no image was added to
  the repository.
- **Coding** (one row per man, `costume_census_men.tsv`): head (cap, bare, soft felt hat, knitted
  cap, bowler, boater, unknown); outermost upper garment (light / mid / dark shirt, check shirt,
  waistcoat over shirt, jacket or coat, sweater, light coat, overalls); sleeves; apron (none, long
  light / mid / dark, waist); trouser support (braces, belt, overall straps); trouser tone; face
  (moustache, clean, beard); age by eye (under 25, 25-45, over 45). "?" where it cannot be read;
  a "?" after a code marks a doubtful call, counted as the call.
- **Departments.** bench_sub = motor, transmission and front-axle sub-lines and flat benches (the
  class nearest the magneto line, which has no non-scored photograph); machine = machine shop,
  presses, brazing, die and tool rooms; chassis = chassis line, body line, run-off, John R track.
- **Date classes.** B = spring 1914 (motor and chassis chapters); B? = 1914, place in the year not
  fixed; postB = chapters dated by text to October 1914 or later; A/B = winter 1913/14.
- **Relation to earlier counts.** The photograph pool overlaps the 2026-12-19 headwear count
  (`caps_posture_count.md`, 52 photographs) and the crowd r34 garment count (64 photographs) almost
  entirely. This is a **second reading of the same pool**, not an independent sample, plus 16
  photographs the headwear count did not use (leaves 26, 45, 59, 61, 101b, 102, 110, 114, 115, 180,
  212, 284, 300, 308, R018 and R023; r34 used leaf 26 and R018, and its full list is not in the
  repository). The recommended shares therefore average the readers; they do not
  add the sample sizes.
- **Reader error.** Head kind differs between readers on a few men: leaf 134's two left men read
  here as soft felt hats (earlier: unknown), leaf 28's near man as a crushed felt hat (earlier: cap).
  Garment class at 150 ppi: about one man in ten could go either way between "dark shirt" and
  "jacket".

## 3. Sample

54 photographs, 218 men: bench_sub 17 photographs / 88 men, machine 24 / 71, chassis 13 / 59.
Spring-1914 core (date B): 27 photographs, 131 men. One man (leaf 101b) is probably the same
operator as leaf 26 (same moustache and cap); both rows are kept.

### 3.1 Photographs counted

Photo id: L = S001 PDF leaf (printed page = leaf - 23 in the body text, per the S001 entry),
a/b/c = photograph on the page; R018 = S303 Ford print 197; R023 = S304 Ford print 917.
Rights: S001, S303, S304 public domain (recorded); viewing only, nothing shipped.

| Photo | Dept | Date | Men | Head | Upper garment | Apron |
|---|---|---|---|---|---|---|
| L136a | sub | B | 4 | bare 3, cap 1 | jacket 2, dark shirt 1, light shirt 1 | none 2, ? 2 |
| L141 | sub | B | 8 | bare 3, cap 3, ? 1, felt 1 | jacket 5, light shirt 2, mid shirt 1 | ? 5, long light 2, long mid 1 |
| L142 | sub | B | 3 | bare 1, felt 1, ? 1 | waistcoat 1, ? 1, jacket 1 | ? 2, none 1 |
| L143b | sub | B | 6 | cap 5, bare 1 | dark shirt 2, sweater 2, ? 1, jacket 1 | none 3, ? 3 |
| L144 | sub | B | 4 | felt 3, cap 1 | light shirt 2, waistcoat 1, jacket 1 | none 2, ? 2 |
| L308a | mag | postB | 1 | bare 1 | light shirt 1 | long dark 1 |
| L145a | sub | B | 4 | bare 2, cap 2 | jacket 2, light shirt 1, waistcoat 1 | long dark 1, none 1, long light 1, ? 1 |
| L145b | sub | B | 6 | cap 5, ? 1 | jacket 2, light shirt 1, ? 1, light coat 1, waistcoat 1 | ? 3, none 2, waist 1 |
| L146 | sub | B | 5 | bare 4, cap 1 | light shirt 3, dark shirt 1, waistcoat 1 | ? 4, none 1 |
| L148b | sub | B | 7 | cap 3, ? 2, bare 2 | light shirt 3, jacket 2, dark shirt 1, ? 1 | ? 5, none 2 |
| L148a | sub | B | 7 | bare 3, ? 2, cap 2 | light shirt 3, jacket 3, sweater 1 | ? 3, none 2, long dark 2 |
| L147 | sub | B | 7 | bare 3, cap 2, ? 2 | dark shirt 3, jacket 2, light shirt 1, ? 1 | ? 4, long dark 3 |
| L134 | bench | B | 5 | felt 2, bare 2, cap 1 | jacket 2, waistcoat 1, mid shirt 1, light shirt 1 | ? 3, none 2 |
| L143a | bench | B | 4 | bare 2, cap 1, ? 1 | jacket 2, sweater 1, light shirt 1 | ? 3, none 1 |
| L214a | sub | B? | 10 | bare 9, knit 1 | light shirt 6, dark shirt 2, jacket 2 | ? 5, none 4, long light 1 |
| L215a | bench | B? | 2 | cap 2 | light coat 1, jacket 1 | none 1, ? 1 |
| L028c | sub | B | 5 | felt 2, cap 2, bare 1 | waistcoat 1, light shirt 1, light coat 1, jacket 1, ? 1 | none 3, ? 2 |
| L164a | chassis | B | 6 | cap 2, bare 2, felt 1, ? 1 | mid shirt 2, waistcoat 1, ? 1, jacket 1, light shirt 1 | ? 4, long light 2 |
| L164b | chassis | B | 3 | felt 2, cap 1 | light shirt 1, mid shirt 1, jacket 1 | long light 1, none 1, ? 1 |
| L165 | chassis | B | 7 | ? 3, cap 3, bare 1 | mid shirt 3, jacket 2, dark shirt 1, light shirt 1 | ? 5, none 2 |
| L167 | chassis | B | 2 | cap 2 | overalls 2 | none 2 |
| L169b | chassis | B | 6 | cap 3, bare 2, ? 1 | jacket 2, mid shirt 1, light shirt 1, ? 1, waistcoat 1 | ? 5, none 1 |
| L171b | chassis | B | 6 | bare 4, cap 1, felt 1 | light shirt 4, dark shirt 1, mid shirt 1 | none 4, ? 2 |
| L170 | chassis | B | 3 | bare 2, cap 1 | dark shirt 1, jacket 1, light shirt 1 | ? 2, none 1 |
| L168 | chassis | B | 3 | ? 2, cap 1 | mid shirt 2, dark shirt 1 | ? 3 |
| L176b | chassis | B | 2 | cap 2 | jacket 1, waistcoat 1 | long light 1, none 1 |
| L026 | machine | A/B | 1 | cap 1 | jacket 1 | long dark 1 |
| L027 | machine | B | 3 | bare 3 | waistcoat 2, jacket 1 | ? 2, none 1 |
| L048 | machine | B | 3 | cap 2, felt 1 | check shirt 2, jacket 1 | none 2, ? 1 |
| L062 | machine | B? | 5 | cap 5 | jacket 2, waistcoat 2, light shirt 1 | ? 3, none 2 |
| L112 | machine | B? | 3 | cap 2, bare 1 | dark shirt 1, jacket 1, light shirt 1 | ? 2, long light 1 |
| L149 | machine | B? | 4 | cap 3, bare 1 | ? 2, light coat 1, overalls 1 | none 2, ? 2 |
| L223 | machine | B? | 6 | cap 5, bare 1 | jacket 3, waistcoat 1, dark shirt 1, light shirt 1 | ? 3, none 3 |
| L296 | machine | postB | 6 | bare 4, felt 1, ? 1 | jacket 3, waistcoat 1, dark shirt 1, mid shirt 1 | ? 3, long light 2, none 1 |
| L281a | machine | B? | 5 | cap 3, ? 1, bare 1 | jacket 2, dark shirt 1, light shirt 1, light coat 1 | ? 4, long light 1 |
| L281b | machine | B? | 4 | cap 3, bare 1 | jacket 3, waistcoat 1 | ? 3, long light 1 |
| L108 | machine | B? | 2 | bare 2 | jacket 1, light shirt 1 | long dark 1, ? 1 |
| L045 | machine | B? | 2 | cap 2 | jacket 2 | none 1, ? 1 |
| L059 | machine | B? | 1 | cap 1 | jacket 1 | ? 1 |
| L061 | machine | B? | 4 | cap 3, bare 1 | jacket 3, light shirt 1 | ? 3, none 1 |
| L101b | machine | B? | 1 | cap 1 | jacket 1 | long dark 1 |
| L102 | machine | B? | 1 | cap 1 | jacket 1 | long light 1 |
| L110 | machine | B? | 2 | ? 1, cap 1 | light shirt 1, mid shirt 1 | ? 1, long dark 1 |
| L114 | machine | B? | 1 | cap 1 | jacket 1 | none 1 |
| L115 | machine | B? | 1 | cap 1 | dark shirt 1 | none 1 |
| L180 | chassis | B? | 6 | ? 3, cap 2, bare 1 | light shirt 4, waistcoat 2 | none 4, ? 2 |
| L212 | machine | B? | 1 | bare 1 | light shirt 1 | none 1 |
| L284 | machine | B? | 5 | bare 5 | light shirt 4, waistcoat 1 | none 3, long light 2 |
| L300 | machine | postB | 3 | cap 2, bare 1 | waistcoat 1, jacket 1, light shirt 1 | long light 1, none 1, ? 1 |
| L298 | machine | postB | 6 | bare 3, cap 2, felt 1 | light shirt 4, waistcoat 1, jacket 1 | ? 3, none 2, long light 1 |
| L174b | chassis | B | 1 | cap 1 | waistcoat 1 | ? 1 |
| L211b | machine | B? | 1 | boater 1 | light coat 1 | none 1 |
| R018 | chassis | A/B | 3 | cap 2, knit 1 | jacket 3 | none 2, ? 1 |
| R023 | chassis | B | 11 | cap 7, bare 2, felt 1, bowler 1 | light shirt 5, jacket 3, waistcoat 2, sweater 1 | none 6, ? 5 |

## 4. Counts

Shares are of the men readable in that category ("read"). bench_sub / machine / chassis / all.

### 4.1 Headwear

| Dept | Read | Flat cap | Bare | Soft felt | Knitted | Bowler | Boater |
|---|---|---|---|---|---|---|---|
| bench_sub | 78 | 31 (40 %) | 37 (47 %) | 9 (12 %) | 1 (1 %) | 0 | 0 |
| machine | 68 | 39 (57 %) | 25 (37 %) | 3 (4 %) | 0 | 0 | 1 (1 %) |
| chassis | 49 | 28 (57 %) | 14 (29 %) | 5 (10 %) | 1 (2 %) | 1 (2 %) | 0 |
| **all** | **195** | **98 (50 %)** | **76 (39 %)** | **17 (9 %)** | **2 (1 %)** | **1 (1 %)** | **1 (1 %)** |

Earlier reading of the same pool (`caps_posture_count.md`, 140 heads): cap 54 %, bare 35 %, soft
felt 9 %, bowler 1 %, boater 1 %, skullcap 1 %. The two readers agree within 4 points on every
class. How caps sit (earlier count, 71 caps): level 85 %, pulled down 15 %, pushed back 0 %.
Knitted caps: one clear knitted watch cap on the winter plate R018 (1 of 3 men there) and one close
dark cap on leaf 214 that may be knitted or a skullcap. The bowler is a foreman in a dark suit (R023);
the boater an older man in a pale duster (leaf 211b).

### 4.2 Upper garment

| Dept | Read | Shirt | Jacket or coat | Waistcoat | Overalls | Sweater | Light coat |
|---|---|---|---|---|---|---|---|
| bench_sub | 82 | 37 (45 %) | 29 (35 %) | 7 (9 %) | 2 (2 %) | 4 (5 %) | 3 (4 %) |
| machine | 69 | 26 (38 %) | 29 (42 %) | 10 (14 %) | 1 (1 %) | 0 | 3 (4 %) |
| chassis | 57 | 28 (49 %) | 14 (25 %) | 8 (14 %) | 6 (11 %) | 1 (2 %) | 0 |
| **all** | **208** | **91 (44 %)** | **72 (35 %)** | **25 (12 %)** | **9 (4 %)** | **5 (2 %)** | **6 (3 %)** |

Crowd r34 reading (144 torsos, no department split): shirt sleeves 56 %, jacket 28 %, waistcoat 8 %,
overalls 6 %, light coat 1 %. This reader finds more jackets and fewer shirt sleeves (7-12 points);
the 16 added photographs are mostly machine shop, where jackets are commoner.

**Shirt tone** (97 shirts, including the shirts of overall wearers): light 62 (64 %), mid 14 (14 %),
dark 19 (20 %), small check 2 (2 %), stripe 0. Crowd r34 (81): near-white 7 %, light 63 %, mid 7 %,
dark 22 %. Near-white shirts here are mostly foremen, inspectors and posed groups (leaves 212, 214,
284; R023 in sun). No striped shirt in either count.

**Printed tone of the outermost upper garment** (208 men, waistcoat counted dark): light 71 (34 %),
mid 16 (8 %), dark 121 (58 %). r34: light 42 % with waistcoats dark.

**Sleeves** (113 arms readable): down 94 (83 %), rolled 19 (17 %). Earlier: rolled 22 % of 73.

### 4.3 Aprons

| Dept | Read | None | Long light | Long mid | Long dark | Waist |
|---|---|---|---|---|---|---|
| bench_sub | 40 | 27 (68 %) | 4 (10 %) | 1 (2 %) | 7 (18 %) | 1 (2 %) |
| machine | 37 | 23 (62 %) | 10 (27 %) | 0 | 4 (11 %) | 0 |
| chassis | 28 | 24 (86 %) | 4 (14 %) | 0 | 0 | 0 |
| **all** | **105** | **74 (70 %)** | **18 (17 %)** | **1 (1 %)** | **11 (10 %)** | **1 (1 %)** |

Crowd r34 (107): apron 35 % (long light 15, mid 8, dark 11, waist 3 men). Long aprons are mostly bib
aprons reaching the shin; strings show on the back (leaves 141, 164a, 214). **9 of the 31 long
aprons are worn over a jacket or coat** (leaves 26, 101b, 102, 108, 141, 145a, 148a, 176b, 281b).
Dark long aprons cluster at hot or oily work: brazing (leaf 108), the motor line's op 84 (leaf 147),
cylinder machining (leaves 26, 101b), the magneto and transmission line (leaf 308, October 1914).

### 4.4 Trouser support, lower body, shoes

- **Support** (32 men whose waist or back reads): braces 15, belt 8, overall straps 9. Without the
  overall wearers: braces 65 %, belt 35 % (n = 23; low). Belts show on young men in shirt sleeves
  (leaves 48, 61, 143b, 212, 223).
- **Trousers** (63 legs readable): dark 52 (83 %), mid 5 (8 %), light 3 (5 %, pale overalls),
  hickory stripe 3 (5 %, overalls).
- **Overalls** (9 wearers): pale overall suit or bib overalls 3 (leaf 148b; leaf 167, both men,
  jumper and overalls in pale cloth, soiled), hickory-stripe overalls 3 (leaf 148b; leaf 149, a
  striped overall suit with a badge; R023), dark 1 (leaf 171b), mid 2.
- **Shoes** (about 7 men with feet visible: leaves 164b, 167, 214, R023): dark leather laced boots
  or low shoes. No other kind seen.

### 4.5 Grooming, age, accessories

- **Face** (89 readable): clean-shaven 70 (79 %), moustache 19 (21 %), beard 0. Earlier: S001 near
  faces 9 of 24 (38 %), S302 street plates 1915-17 5 of 55 (9 %).
- **Spectacles:** 8 men (leaves 134 two, 141, 148a, 164b, 223, 308, 149), 9 % of readable faces;
  a lower bound at this resolution.
- **Age by eye** (103 men): under 25 44 (43 %), 25-45 44 (43 %), over 45 15 (15 %). Teenage boys
  appear at benches and machines (leaves 48, 136a, 143a, 143b). Low: from face and hair at 150 ppi.
  No text source gives an age distribution (S001 OCR searched for "years of age", "average age",
  "years old"; it gives only the age 22 threshold of the $5 rate, S001 leaf 82).
- **Neckwear:** ties 6 (foremen, inspectors, posed groups), neckerchiefs 2 (leaf 112), scarf 1.
- **Gloves:** 3 (dark glove at the motor line, leaf 136a; leather gloves at brazing, leaf 108;
  wrist strap, leaf 143b).
- **Badge (text, high):** S001 p.44 (leaf 67, page image read): the Ford badge "is a piece of sheet
  German-silver stamping, with a spring safety pin and catch fixed on its back" and "All Ford
  employees paid from the time-keeper's office must wear this badge". Where on the body is not
  stated; one is seen on the chest of an overall suit (leaf 149). Date: the employment chapter
  describes 1914 practice.
- **Soiling.** Not coded per man. Visible stains on 8 men whose cloth surface reads: a long canvas
  apron "heavily stained" (leaf 112), a pale chore jacket (leaf 149), both pale overall suits (leaf
  167), overall legs (leaf 148b), oily trouser legs (leaf 180), dark aprons and coats at cylinder
  machining (leaves 26, 101b). Only the two posed groups (leaves 212, 284) look clean and pressed.
  Floors around near men carry chips and swarf (leaves 112, 136a, 296).

### 4.6 Street dress, for contrast only (not used for shares)

S302 det.4a25685 (R053, shift change on Manchester Avenue, summer 1915-17) at reduced size: many
straw boaters and soft felt hats beside caps, dark sack coats, white shirts with ties. This is the
dress men wore to and from the plant in summer, a year or more after State B. It shows that boaters
and felt hats were in the men's wardrobe; on the floor they are rare (section 4.1).

## 5. Comparison with the current crowd system

Current realised shares, computed with `decodeWorker` from `world/src/workerVariant.ts` on
`assets/char/char.worker.variants.json`, 20,000 synthetic ids per state (State B; A is within 1 point):

| Item | Crowd now (B) | Census target (`costume_mix.json`, all) | Gap |
|---|---|---|---|
| Flat cap (level / low / back) | 45.7 / 7.9 / 1.8 % | 44 / 8 / 0 % | `cap_flat_back` to 0 |
| Bare head | 34.7 % | 37 % | ok |
| Bowler (`hat_bowler`) | 9.1 % | 1 % | far too many; it stands in for the missing soft felt hat |
| Soft felt hat | none (no piece) | 9 % (chassis 12 %, bench_sub 11 %, machine 3 %) | **new piece needed** |
| Knitted cap | 0.8 % | 1 % (B), 0 % (A, September) | ok |
| Straw boater | none | 0 % (B), about 1 % (A) | optional |
| Shirt / jacket / waistcoat / overalls | 58 / 28 / 8 / 6 % | 51 / 31 / 10 / 5 % (+ sweater 1, light coat 2) | small; sweater and light coat missing |
| Torso printed light / mid / dark | 53 / 0 / 47 % | 38 / 8 / 54 % | **light too high, no mid** |
| Stripe shirts | 3.8 % | 0 % (no non-scored evidence); check shirts 2 % | stripe belongs on overalls |
| Long apron / waist apron | 32.0 / 3.1 % | 30 / 2 % | ok in share |
| Long apron over a jacket | 0 (jackets get only `apron_half`) | 29 % of long aprons | **combination missing** |
| Braces / belt | braces on 58 % of all men, no belt | braces 65 %, belt 35 % of non-overall men | **belt missing** |
| Overalls colour | denim, dark only | dark 35, mid 15, pale 25, hickory stripe 25 % | **pale and stripe missing** |
| Moustache | 29.6 % | 25 % (15-35 %) | inside range |
| Spectacles | none | about 9 % of faces | new piece |
| Badge | none | every hourly man (S001 p.44) | new small piece |
| Tie or neckerchief | none | about 4 % (foremen, inspectors) | new piece |

The torso tone line uses plate tone > 0.25 (linear, weights of `photo1914.params.json`
`orthochromaticResponse`) as "light"; the census tone is the printed class read by eye. The two
scales are only roughly comparable, but the absence of any mid-tone torso in the crowd is clear.

**What the crowd system lacks**, in order of frame impact (my estimate):
1. a soft felt hat piece (brim all round, soft crushed crown), replacing most bowlers;
2. mid printed tones for shirts and jackets, and fewer light torsos;
3. a long bib apron over a jacket (outfit like `jacket` + `apron_long`), and long dark aprons on
   bench and motor-line men;
4. a belt as an alternative to braces;
5. pale and hickory-stripe overalls (palette entries; stripe as a texture);
6. small pieces: spectacles, badge, tie or neckerchief, gloves; a sweater (knitted jersey) and a pale
   chore coat as outfit options.

## 6. State A (September 1913)

No non-scored photograph of September 1913 with men exists in the local material (this run and
`caps_posture_count.md` section 1). The A/B boundary plate R018 (winter 1913/14) shows 3 men, all in
coats, one in a knitted cap; it is a cold month and says nothing about September. Recommendation, as
D203 ruling 2: State A takes the State B shares, `estimate`, with two season changes (estimate):
knitted caps 0, straw boaters about 1 %.

## 7. Orthochromatic tone (how the targets map to albedo)

The plates saw mostly blue (S161 via `photo1914.params.json`: weights 0, 0.024, 0.976 on linear
R, G, B; S325, S321 in `flash_practice_r18.md` W6). For costume colour this means:
- reds, browns, tans, khaki and unbleached (yellowish) canvas print dark to mid: a tan duck apron
  prints mid, a brown leather apron or brown jacket prints near-black;
- blues print light: light blue chambray or a blue-and-white stripe prints as a "light shirt"; navy
  wool prints a little lighter than black wool;
- so a "light" printed apron or shirt is bleached white or blue-tinted cloth, not beige.
The census targets are **printed** classes. The crowd builder should choose albedo colours (and the
lighting agent the print) so that the printed classes come out at the target shares; the census does
not fix any albedo.

## 8. Conflicts for the chief architect

- **K1, knitted caps.** D215 asks for "soft and knitted caps". Non-scored census: knitted 1 % (2 of
  195 heads, one on a winter plate), soft felt hats 9 %. Reading: "soft caps" in the critic's notes
  may be soft felt hats or full eight-panel caps. My resolution: knitted 1 % (B), 0 % (A); soft felt
  9 %. The matched plates may show more knitted caps; the target must not be fitted to them.
- **K2, aprons.** D215 asks for "fewer white shirts and aprons". Census: aprons 30-35 % (model 35 %,
  in range); light torsos 34-42 % (model 53 %). Resolution: lower the light torsos, keep the apron
  share, shift long aprons a little from light to mid and dark (census of long aprons: light 53 %,
  mid 13 %, dark 33 %; r36 realised light 67 %, mid 1 %, dark 32 %).
- **K3, "no pale outfits on near men".** Near men in light shirts are common on non-scored plates
  (leaves 141, 144, 164b, 171b, 212, 214). The census gives no basis for removing pale outfits from
  near positions; a placement rule like that would be a fit to particular views. Resolution: keep the
  near men drawn from the same mix.
- **K4, two readers.** This reading finds 35 % jackets and 44 % shirt sleeves; crowd r34 found 28 %
  and 56 % on almost the same photographs. Resolution: the mean (31 / 51 %); the difference is a
  reader effect plus 16 added, mostly machine-shop photographs.
- **K5, moustache.** 21 % here (89 faces), 38 % (S001, 24 faces), 9 % (street, 55 faces). Resolution:
  25 %, range 15-35 %; the current 30 % is inside.

## 9. Text sources searched

- S001 OCR, all leaves, for overall(s), apron(s), glove(s), goggles, clothing, clothes, garment,
  shoes, boots, hat(s), wash, locker, badge, dress, shirt, sleeve, dirty, grime. Found: the badge
  rule (p.44, leaf 67, page image); goggles and leather leggings supplied in the foundry (leaf 353,
  OCR; foundry is out of scope); goggles at an emery wheel (p.435, leaf 449, OCR); clothing as an
  accident cause and "A flowing tie, an open jacket, or torn sleeve" (p.438, leaf 462, already
  in the ledger as W5); a clothes rack in the women's wash room (women, out of scope). No statement
  of work dress, colour, fabric or a dress rule for men.
- Web: one search for Ford's 1915 pamphlet "Helpful Hints and Advice to Ford Employes" (The Henry
  Ford, artifacts 367411 and 255638). Catalogue pages describe conduct and home advice; the text
  was not read and no clothing passage was found. Logged as S380, not consulted. No Firecrawl call.
- Not searched: Ford Times 1913-15, other Detroit plants' photographs. The Ford sample was large
  enough for the classes asked; comparable plants would add a population that is not Ford's.

## 10. Rights

S001 (1915), S303 (LoC, no known restrictions), S304 (NARA exhibit; same negative printed in S001),
S302 (LoC Detroit Publishing): public domain, recorded. Used for viewing only; no image copied into
the repository or `docs/reference/**/raw/`. The Henry Ford pamphlet (S380): reference only, not viewed.
