# Development comparison: main vs candidate on the same 8 views (blind X/Y), crowd r38

This is a development test. It is not a numbered QA round and changes no scored result.
Written by the independent QA critic (Opus 5.5) on 2026-12-21. I built none of what is scored here.

## Result in one line

**The two plate sets differ a lot in the people, and only in the people. Neither set wins: 1.99 (X) against 2.00 (Y), and the preferences split 4 to 4.** Each set carries a fault the other does not have, and the fault is large enough to decide the view where it shows:
- **X-side plates:** hands missing or replaced by pale, flat, jagged shards in R001, R108, R110, R111 and R112.
- **Y-side plates:** a swollen, cone-shaped cap on the vise man in R111 and R112, sawtooth white edges where waistcoat meets shirt, and the pale centre man in R003.

The control pair C1 (the R111 camera) shows no difference.

## How this was made

- **Inputs:** 18 plates, `<view>_X.png` and `<view>_Y.png`, in the lead's scratchpad (`crblind/plates/`):
  - the 8 matched views R001_A, R002_B, R003_B, R004_B, R108_A, R110_B, R111_B and R112_B;
  - one control pair, C1.

  One plate of each matched pair is main and the other is the candidate, assigned at random per view.
- **Blindness:**
  - I did not open `crkey/`, any `renders/dev/crowd/` folder or any `.claude/worktrees/` path.
  - I read no decisions.md entry newer than D216.
  - I ran no file metadata, size or pixel statistics and computed no X−Y difference. The one technical read was ffprobe's frame size, which I needed to place crops.
  - I judged by eye only.
  - From `docs/status.md` (a grep for "r38") I know the candidate concerns census costumes, soiling and plate-free shirt whites. Nothing below depends on which plate is which.
- **Disclosure:** reading `docs/qa/dev_light_print48.md` in full printed its lead's addendum (the unblinding of that test). I was told to ignore the addenda. That addendum concerns a different test, and nothing below relies on it.
- **Method (D222):**
  - I viewed X and Y as separate single images, one at a time: each full frame on its own, then 1:1 crops of the same region (640 × 460, ffmpeg crop only, no scaling, no composite).
  - I made no side-by-side or stacked image.
  - Order within a pair was usually X then Y. I reversed it for the C1 vise crop.

  The 1:1 regions checked:

  | View | Regions |
  |---|---|
  | R001 | faces/caps, hands, middle row, floor and bins |
  | R002 | centre, left |
  | R003 | centre, left |
  | R004 | centre, left, right |
  | R108 | near, middle, far |
  | R110 | near man, right row, lower right, left |
  | R111 | near man, vise, background |
  | R112 | middle, vise, right |
  | C1 | vise, background, aisle |

  That makes 27 region pairs in total.
- **References:**
  - I found the matched period photo for each view through `photoFile` and `photoCrop` in `world/cameras/<view>.json`, as round 19 did.
  - I cropped them in my scratchpad (`cr38/ref/`). They are reference only.
  - I identified C1 by eye as the **R111 camera**.
- **Scale:** round 19's (`docs/qa/round-19.md`, N2, photo mean 1.98), as used in `ceiling_test.md`, `dev_mat_scanned.md`, `dev_mach_clutter.md` and `dev_light_print48.md`.
  - Half steps only.
  - Lines other than People start from the latest dev test's values (`dev_light_print48.md`). In those regions I saw no X/Y difference.
- **Not read:** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`, `docs/research/d001_evidence.md`.
- **D217 ruling 2:** the notes below describe faults. They set no targets taken from the matched photos.
- **Machine:** no browser, Blender, scorer, vitest or rendering. I only viewed images and made crops.

## Per-view scores

Lines: Geo = geometry and proportions, Mat = materials and wear, Light = lighting and atmosphere, People,
Props = props and clutter, Period = period correctness.

| View | X: Geo | Mat | Light | People | Props | Period | **X mean** | Y: Geo | Mat | Light | People | Props | Period | **Y mean** | More like a real photo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | **2.00** | 2 | 2 | 1.5 | 1.5 | 2 | 3 | **2.00** | **Y, clear** (same half step) |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | **2** | 2 | 3 | **2.08** | **Y, clear** |
| R003 | 1.5 | 1.5 | 2 | **2.5** | 1.5 | 3 | **2.00** | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | **X, clear** |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | X, slight (below rubric resolution) |
| R108 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | **2** | 2 | 3 | **2.08** | **Y, clear** |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | Y, slight (below rubric resolution) |
| R111 | 1.5 | 2 | 1.5 | 1.5 | 1.5 | 3 | **1.83** | 1.5 | 2 | 1.5 | 1.5 | 1.5 | 3 | **1.83** | X, slight (below rubric resolution) |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | X, slight (below rubric resolution) |

**Preference count: X 4, Y 4, none 0.**

| Strength | Views |
|---|---|
| Clear | 4: R001 Y, R002 Y, R003 X, R108 Y |
| Slight, below rubric resolution | 4: R004 X, R110 Y, R111 X, R112 X |
| Large | 0 |

R001 is "clear" without a score move. Both plates sit in the same half step, for different reasons:
- X has more varied dress, but the two nearest men have no hands.
- Y has legible hands but the old white-shirt sameness.

My eye prefers Y there without hesitation.

In no view does either plate come near to passing for the period photo. Against either plate, I would pick the real photo in all 8 views at about 0.9 confidence or more, as in round 19 and the four earlier dev tests.

## Summary

Means over the 8 matched views (each view weighted equally; C1 excluded):

| Line | X-set | Y-set | Y − X | Round 19 (for reference) |
|---|---|---|---|---|
| Geometry | 1.88 | 1.88 | 0 | 1.88 |
| Materials | 1.69 | 1.69 | 0 | 1.63 |
| Lighting | 1.81 | 1.81 | 0 | 1.81 |
| People | 1.63 | 1.69 | +0.06 | 1.63 |
| Props | 1.94 | 1.94 | 0 | 1.94 |
| Period | 3.00 | 3.00 | 0 | 3.00 |
| **Overall (mean of view means)** | **1.99** (95.5/48) | **2.00** (96/48) | **+0.01** | 1.98 |

Per-view gap (Y − X): R001 0, R002 +0.08, R003 −0.08, R004 0, R108 +0.08, R110 0, R111 0, R112 0.

**Reading.** The gap is 0.01, far inside my estimated repeatability. **Neither set wins.**
- Only the People line moves, by half steps in three views, two for Y and one for X.
- Every other region I checked is the same in X and Y as far as I can see: floors, bins, roof, stacks and benches.

**Repeatability:**
- About ±0.2 on a set mean (estimated, not measured; round 19 N11).
- The People calls here are trade-offs (more varied dress against broken hands; legible hands against cone caps and white uniformity). They are the least repeatable calls I have made in these dev tests. Another critic could reasonably swap R001 or R003, or hold R002 equal.
- The direction of each named fault is not in doubt. Each one is plain at 1:1.

## C1 (control, R111 camera)

| | Geo | Mat | Light | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|
| C1 X | 1.5 | 2 | 1.5 | 1.5 | 1.5 | 3 | 1.83 |
| C1 Y | 1.5 | 2 | 1.5 | 1.5 | 1.5 | 3 | 1.83 |

**Preference: none. I see no difference** in the full frames or in 1:1 crops of the vise man, the background row and the aisle. In both C1 plates:
- the vise man wears a dark waistcoat over white sleeves, under the cone-shaped cap;
- the near man has crossed braces and a white apron.

By eye, both C1 plates show the same people as R111_Y.

## What separates X and Y (per view, region by region)

**The pattern.** Across the views the differences fall into two consistent families. This describes appearance only and is not a guess at the key.

| | Family A | Family B |
|---|---|---|
| Hands | missing on several near men, replaced by pale, flat, jagged shards or paper-like flaps | legible, with fingers |
| Headwear | flat caps, plus bowlers (R001, R004, R108) and round skull caps (R111, R112) | flat caps, plus a swollen cone-shaped cap (R111, R112) |
| Dress | more dark coats and grey (not white) shirts | more white shirts with braces and aprons, and dark waistcoats over bright white sleeves |
| Edge faults | pale V-shaped collar band on near men from behind (R110, R111, R112) | sawtooth white edges where the waistcoat meets the shirt |
| Plate side | X in R001, R003, R004 (bowler), R108, R110, R111 and R112 | Y in those views |

R002 does not sort clearly into either family.

**Common to both families:**
- The faces are the same where the same man appears in both plates (R001: identical faces and caps on the first four men).
- The near man's oversized plate-like flat cap in R111 and R112 is the same in both.
- **Shirt whites:** where the same white garment appears in both plates, the white looks the same to me (R110 near man, R111 near man).
- **Soiling:** I saw no visible stains, sweat or grime on any shirt in either set at 1:1. The grey shirts of family A are evenly grey, not soiled.

- **R001 (Y, clear).**
  - Hands (frame centre, 1:1): X's two nearest men have **no hands**. Grey, jagged, shard-like sleeve flaps end where the hands should be, over the flywheel discs. Y shows hands with fingers, rolled cuffs and a darker skin tone.
  - Clothing: X's nearest man wears a dark shirt with one brace, and the fifth man a dark coat. Two bowlers show in the back row. Y's nearest man is in a white shirt, braces and apron. The fourth man wears a dark waistcoat over a white shirt, and the fifth a white shirt with braces and apron. The back row is all flat caps.
  - X's tone mix is closer in kind to a working crowd. Y repeats the white-shirt-and-braces costume that round 19 named.
  - Faces, caps of the first four men, discs, bins, floor and belts: the same.
- **R002 (Y, clear).**
  - Near man (about 15 % of the frame): X is a pale shirt with white collar, braces and apron, the brightest shape in the frame. Y is a mid-grey shirt or jersey with a dark neck band and no apron.
  - Centre-left man: X is dark and sleeveless with a bare pale arm. Y has a pale shirt with sleeves.
  - Left background: X's men are in pale shirts. Y's are mostly dark.
  - Both: smooth, clinging cloth that shows the torso's modelling. The print step's heavy blur.
- **R003 (X, clear).**
  - Centre hammering man: X wears a dark jacket. Y wears a white shirt and apron, and is again the brightest shape in the centre (round 19's tell).
  - Right near man: X's shirt is a dull grey with braces and apron. Y's is bright white with braces.
  - Left near man: X is a white shirt. Y is a dark waistcoat. Behind him in Y, a pale hand seems to sit against the side of his head.
  - Background men: Y has more braces-on-white figures.
  - Faces: the same.
- **R004 (X, slight, below resolution).** People are small here.
  - Right man at the line: X wears a bowler. Y wears a flat cap.
  - Left man at the line: X is a dark coat. Y shows a pale bare-looking torso, which reads as shirtless or a singlet.
  - Left bench man: X is a white shirt. Y is a dark coat.
  - Stacks, roof, posts and floor: the same.
- **R108 (Y, clear).**
  - Hands (near five men): in X they are **pale paper-like flaps or rolled tubes with no fingers**, visible at full frame as a row of white shards over the flywheels. In Y the hands have fingers.
  - Nearest man: X has a pale, mask-like face under a dark cap and a dark buttoned shirt. Y has a cap, a darker-shaded face and a dark waistcoat with a sawtooth white edge at the armhole and neckline.
  - Headwear: X has two bowlers. Y has flat caps.
  - Clothing: X's dark coats sit closer in tone to the plate's dark-coated men. Y has more white sleeves.
  - Far row: X's white-shirted man has a flap for a hand. Y's has a hand.
- **R110 (Y, slight, below resolution).**
  - Lower right, the man in the dark coat: X shows a **flat white jagged shard** in place of his hand. It is bright and catches the eye at full frame. Y shows a hand with fingers.
  - Near man from behind (the largest figure): both wear a white shirt and braces under the egg-smooth cap. X's collar forms a pointed V band like a hood. Y's braces run straight. The white is the same.
  - Right row: X's far man is a white shirt with braces. Y's is a dark jacket.
  - Left background: X's man wears a pale sweater. Y's wears a white shirt with crossed braces, an apron and a small pale tag at the waist.
  - Bench, pistons and the crate top: the same.
- **R111 (X, slight, below resolution).**
  - Vise man (frame centre): X is a grey shirt with braces under a round skull cap, with one pale flap at the vise hand. Y is a dark waistcoat over bright white sleeves with sawtooth edges, under a **swollen, cone-shaped cap** that reads as a mitre. It is the strongest single CG tell in the view.
  - Near man: in both, a white shirt and the oversized plate-like cap. X has the V collar band. Y has crossed braces and a ragged white patch with a dark streak on the neck and ear.
  - Background: Y has more dark figures, and one dark waistcoat at far left. X has a checked dark shirt there.
- **R112 (X, slight, below resolution).**
  - Vise man: the same contrast as R111. X has the skull cap and grey shirt with braces. Y has the cone cap and the sawtooth white sleeves.
  - The man behind the near man: X **reads as shirtless** (a pale bare chest). Y wears a white shirt and braces.
  - Right side: X's dark-coat man has a white shard for a hand, and X's far-right man wears a white sweater. Y's hands are small but read as hands, and Y's right-side men wear dark coats.
  - Near man: X has the V band and an apron string. Y has crossed braces and a bright white apron.

## Faults neither set fixes (unchanged from round 19 and the dev tests)

- **People:**
  - smooth, mask-like faces;
  - cloth with no weight, creases or soil;
  - the oversized flat cap on the near men in R111 and R112;
  - the pale near man from behind in R110, R111 and R112;
  - no motion blur on working hands.
- **Benches:** tidy and sparse (R110, R111, R112).
- **Far field:** deep vistas that are bright and evenly lit (R004, R110, R111).
- **R001:** plaster-white flywheel discs.

## Highest-value fixes (ranked, per role; from this test only)

**Chief architect**
1. **Do not merge either set on this score.** The means are equal, and each family carries a fault that decides the views where it shows:
   - family A: missing or shard hands in 5 of 8 views;
   - family B: the cone cap and sawtooth sleeves in R111 and R112, and the white centre man in R003.

   Find out which family is the candidate (the key, not me). Then require the matching fix before a merge.
2. If the candidate is the family with the dress variety (dark coats, bowlers, grey shirts), keep that variety. It is the first change in these dev tests that moves the people tell round 19 ranked first. But it cannot merge with the hands broken.
3. Keep the C1 control in future tests. Here it showed no difference, which supports the single-image method (D222).

**Crowd builder**
1. **Hands:** in family A, the hands of several near men are replaced by pale, flat, jagged flaps or tubes.
   - Seen in R001 (two nearest men), R108 (five near men), R110 (lower right), R111 (vise) and R112 (right).
   - They read as cuff or sleeve geometry covering or replacing the hand.
2. **The cone-shaped cap** on the vise man in R111 and R112 (family B). The cap mesh is swollen into a point.
3. **Sawtooth white edges** where the waistcoat meets the shirt (family B: R108 nearest man, R111 and R112 vise man), and the ragged white patch on the R111 near man's neck.
4. **Bare-looking torsos:** R112 X (behind the near man), R004 Y (at the line) and R002 X (sleeveless, bare arm). In a 1914 shop these read as shirtless men.
5. **The pointed V collar band** on near men seen from behind (family A: R110, R111, R112).
6. Soiling did not show at 1:1 in either set. If it is in the candidate, it is below what a viewer sees at plate scale.

**Lighting and materials:** nothing from this test. No non-people region differs.

## What is uncertain or not done

- **Repeatability:** estimated (about ±0.2), not measured. The People trade-off calls are the softest in this file.
- **Below my visual threshold:** I cannot exclude small changes in regions I saw only at full frame. Examples: R004's roof and far hall, R002's corners, R003's floor, R108's roof, and the shirt whites of distant men. I made a 1:1 crop of the R004 roof but did not view it.
- **Which plate is main:** not known to me and not needed. The two families are an observation.
- **C1's build:** not known. It matches R111_Y by eye.
- **Not run:** the blind "which is real" test (checklist 4b) and the tour (4c).
- **Rough token use:** about 120k (Opus 5.5), most of it on images.

## Lead's addendum: unblinding (by the chief architect, after the report)

**Key:** the branch is X in 7 views (R001, R003, R004, R108, R110, R111, R112) and Y in R002. C1 was two identical main plates; the critic saw no difference, so the control held. **Family A, with broken hands and the dress variety, is the candidate.**

**Scores, per view then averaged:**

| | Mean | Views won (preference) |
|---|---|---|
| Branch | 2.00 | R001, R002, R108, R110 |
| Main | 1.99 | R003, R004, R111, R112 |

**What drives it.** The dress variety is the first change in these tests to touch the top-ranked people tell, and it gains on the people line (R002, R108). New faults cancel that gain:
- shard or paper-flap hands on near men;
- a V collar band;
- round skull caps;
- men reading as shirtless or bare-armed. That is the risk D221 named: a mid-tone shirt merging with skin.

Ruling: D226.
