# Development comparison: main vs candidate on the same 8 views (blind X/Y), light-print48

This is a development test under D215 ruling 3. It is not a numbered QA round and changes no scored result.
Written by the independent QA critic (Opus 5.5) on 2026-12-21. I built none of what is scored here.

## Result in one line

**I see no difference between X and Y in any of the 8 views.** I scored both sets the same, 1.99, and the preference
is "none" in all 8 views. An early impression that Y was softer was a viewing artefact. A control showed the same
effect when I compared X with itself (see "Method warning" below).

## How this was made

- **Inputs:** 16 plates, `<view>_X.png` and `<view>_Y.png` (1600 × 1154), for R001_A, R002_B, R003_B, R004_B,
  R108_A, R110_B, R111_B and R112_B, in the lead's scratchpad (`prblind/plates/`). Each pair shows the same camera,
  people, poses and "1914 photo" print step. One plate of each pair is current main and the other is the candidate.
  X and Y were assigned at random per view.
- **Blindness:**
  - I did not open the key folder (`prkey/`), any `renders/dev/light/` folder or any worktree.
  - I read no decisions.md entry newer than D215. I did not read D215 itself either: the tool that would have
    printed it was blocked, so I used the summary of D215 ruling 3 given in the earlier dev files.
  - I ran no file metadata, size or pixel statistics on the plates and computed no X−Y difference. The one
    technical read was ffprobe's frame size, which I needed to place crops.
  - I judged by eye only. I made crops with ffmpeg (crop, scale and stack, no statistics) in my scratchpad
    (`lp48/`).
  - From the branch name and `docs/status.md`, I know the candidate is a lighting or print pass. Nothing in my
    scoring depends on which plate is which.
- **Disclosure:** reading `docs/qa/dev_mat_scanned.md` in full printed its lead's addendum, which carries that test's
  key. I was told to ignore the addenda. That key concerns a different test, and nothing below relies on it.
- **References:** I found the matched period photo for each view through `photoFile` and `photoCrop` in
  `world/cameras/<view>.json`, as round 19 did. R003 and R004 share leaf 133, and R111 and R112 share leaf 130.
- **Not read:** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`,
  `docs/research/d001_evidence.md`.
- **Scale:** round 19's (`docs/qa/round-19.md`, N2, photo mean 1.98), as used in `docs/qa/ceiling_test.md`,
  `docs/qa/dev_mat_scanned.md` and `docs/qa/dev_mach_clutter.md`. I used half steps only. I move a line only where
  a difference is visible at the view's scale.
- **D217 ruling 2:** the notes below say what is wrong. They set no targets taken from the matched photos.
- **Machine:** no browser, Blender, scorer, vitest or rendering. I only viewed images and made crops.

### What I looked at

1. **Full frames:** X stacked above Y at 900 px wide, for all 8 views.
2. **Side-by-side quadrants:** X | Y at native resolution, four quadrants per view, for all 8 views.
3. **Enlarged side-by-side crops:** X | Y at 2× nearest-neighbour, with an 8 px separator, for faces, floors, lamps,
   hands, stacks, near men and vises in R001, R003, R004, R108, R111 and R112.
4. **Controls for side bias:**
   - three crops with Y on the left (R004, R110, R112);
   - the R001 face with Y on the left;
   - one X | X crop (the R001 floor).
5. **Single crops:** X and Y each viewed alone at 1:1 (640 × 460, no scaling, one image at a time), as follows:

   | View | Regions | Count |
   |---|---|---|
   | R001 | top left, centre, bottom right | 3 |
   | R002 | centre | 1 |
   | R003 | top left, centre | 2 |
   | R004 | top left, centre, bottom right | 3 |
   | R108 | top left, centre | 2 |
   | R110 | top left, centre, bottom right | 3 |
   | R111 | top left, bottom right | 2 |
   | R112 | centre, bottom right | 2 |

   That makes 18 region pairs in total.

## Method warning: a right-hand panel looks softer, even when both panels are the same image

In the X | Y side-by-side crops (steps 2 and 3), Y looked a little softer and flatter in 7 of 8 views. Faces, plank
joints, lamp rims and shirt folds all seemed slightly blurred, with a touch less local contrast. The controls show
that this came from the layout, not from the plates:

- **R001 face with Y on the left:** Y now looked sharp and X looked soft.
- **X | X control (the R001 floor, the same plate twice):** the right copy looked softer than the left copy.
- **Y on the left (R004, R110, R112):** I could not see the "Y softer" effect.
- **Single 1:1 crops:** X and Y look identical in all 18 region pairs.

My best explanation is resampling. The side-by-side image is shrunk for display, and the right panel lands at a
different sub-pixel phase than the left. That softens it, especially behind a separator of a few pixels. I have not
verified this.

**This bears on the earlier dev comparisons.** `dev_mat_scanned.md`, `dev_mach_clutter.md` and `ceiling_test.md`
all used X-left | Y-right crops. Their preference counts lean to Y:

| Test | Y preferred | X preferred |
|---|---|---|
| ceiling test | 7 | 1 |
| materials | 5 | 1 |
| clutter | 4 | 1 |

- **Not affected:** the differences of content named in those files, such as plank joints, added rods and
  contact shadows.
- **Suspect:** the "slight, below rubric resolution" preferences, especially any that rest on softness or
  "reads more matte". None of those moved a score in their files.

I recommend the protocol fixes listed under "Highest-value fixes".

## Per-view scores

Lines: Geo = geometry and proportions, Mat = materials and wear, Light = lighting and atmosphere, People,
Props = props and clutter, Period = period correctness.

| View | X: Geo | Mat | Light | People | Props | Period | **X mean** | Y: Geo | Mat | Light | People | Props | Period | **Y mean** | More like a real photo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 2 | 1.5 | 1.5 | 2 | 3 | **2.00** | 2 | 2 | 1.5 | 1.5 | 2 | 3 | **2.00** | none |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | none |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | none |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | none |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | **2.08** | 2 | 1.5 | 2 | 2 | 2 | 3 | **2.08** | none |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | none |
| R111 | 1.5 | 2 | 1.5 | 1.5 | 1.5 | 3 | **1.83** | 1.5 | 2 | 1.5 | 1.5 | 1.5 | 3 | **1.83** | none |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | none |

**Preference count: X 0, Y 0, none 8.** Strength: no large, clear or slight preferences.

The scores are round 19's, with two changes. Both appear in both plates of a pair, so they come from main, not from
the candidate:

- **R001 materials, 1.5 → 2:** the near floor is matte, with short boards and staggered butt joints. The long
  glossy streaks are gone.
- **R111 materials, 1.5 → 2:** the aisle floor shows abraded, scuffed patches along the boards.

I did not see the granite-speckled vise that `dev_mat_scanned.md` named in R111 and R112. In both views the vise
prints as a smooth, dark block.

In no view does either plate come near to passing for the period photo. Against either plate, I would pick the real
photo in all 8 views at about 0.9 confidence or more, as in round 19 and the three earlier dev tests.

## Summary

Means over the 8 views (each view weighted equally):

| Line | X-set | Y-set | Y − X | Round 19 (for reference) |
|---|---|---|---|---|
| Geometry | 1.88 | 1.88 | 0 | 1.88 |
| Materials | 1.69 | 1.69 | 0 | 1.63 |
| Lighting | 1.81 | 1.81 | 0 | 1.81 |
| People | 1.63 | 1.63 | 0 | 1.63 |
| Props | 1.94 | 1.94 | 0 | 1.94 |
| Period | 3.00 | 3.00 | 0 | 3.00 |
| **Overall (mean of view means)** | **1.99** (95.5/48) | **1.99** (95.5/48) | **0** | 1.98 |

**Reading under D215 ruling 3.** The gap is 0. My estimated repeatability is about ±0.2 (estimated, not measured).
**Neither set wins.** As far as I can see by eye at 1:1, the candidate makes no visible change to any of the 8
matched plates.

## What separates X and Y (per view, region by region)

Nothing that I can see. Under each view I list the regions checked and what they show in both plates.

- **R001 (none).** Checked as single 1:1 crops:
  - top left: hung boards, the near man's face, the background bench man;
  - centre: hands, the flywheel discs with magnets;
  - bottom right: parts bins, the plank floor.

  The grain, tone and edges are the same. In both plates the floor is now matte and jointed, the discs are still
  plaster-white, and every man has the same cap and white shirt.
- **R002 (none).** Centre (stand, table, column) checked at 1:1, with quadrants side by side. The plate is
  dominated by the print step's heavy defocus. Any lighting or print change would have to be large to show here.
- **R003 (none).** Top left (the row of men, the curtain wall) and centre (the hammering man, the parts trays)
  checked at 1:1. The near floor is near-black in both, with the same faint plank lines.
- **R004 (none).** Checked at 1:1:
  - top left: roof, belts, pulleys;
  - centre: the deep aisle, the far wall, the lamp row;
  - bottom right: the bench with posts, the flywheel stacks.

  Round 19's tells are unchanged in both: the open, evenly lit aisle, the regular lamp row and the plank floor in
  perfect perspective.
- **R108 (none).** Top left (roof glazing, pulleys) and centre (faces, hands, flywheels) checked at 1:1. Faces,
  bins and the far aisle are the same.
- **R110 (none).** Checked at 1:1:
  - top left: the far hall, the shelving;
  - centre: the bench with pistons;
  - bottom right: the bench top, the right man's hand.

  The bench is sparse in both. The near crate top at lower left is speckled in both.
- **R111 (none).** Top left (stacks, lamps, men) and bottom right (the aisle floor) checked at 1:1. The pale near
  man from behind is the same in both, and he still decides the blind pick.
- **R112 (none).** Centre (the vise, the leaning man) and bottom right checked at 1:1. The pale near man is the same
  in both.

## Faults neither set fixes (unchanged from round 19 and the dev tests)

- **People:** one cap family, white shirts with braces, smooth mask faces, and the pale near man from behind in
  R111 and R112.
- **Benches:** tidy and sparse (R110, R111, R112).
- **Far field:** deep vistas that are bright and evenly lit (R004, R110, R111).
- **R001 discs:** plaster-white, speckled flywheel discs.
- **Print:** clean, with no halation and no motion blur on working hands.

## Highest-value fixes (ranked, per role; from this test only)

**Chief architect**
1. Before merging on a visual claim, find out why this candidate does not show at plate scale in these 8 views. It
   may be a no-op in the photo1914 path, it may act only outside these cameras, or its effect may be below what a
   viewer can see. The blind test cannot tell these apart. A render-side check can: a diff by the builder or the lead
   (not by me, since I am blind here) of the candidate against main on the same plates.
2. Fix the protocol of the blind dev comparisons. Show X and Y as single images, or stacked vertically, never as a
   left | right pair with a separator. Randomise the side per crop and include one X | X control per test. Then
   re-read the "slight, below resolution" preferences of `ceiling_test.md`, `dev_mat_scanned.md` and
   `dev_mach_clutter.md` with this bias in mind. Their scored differences do not depend on it.
3. The check-4 levers are unchanged: people, clutter and far-field darkness (D215 items 1 to 3).

**Lighting and materials**
1. If this pass was meant to change the far-field brightness or the print, it does not reach the matched plates. In
   R004, R110 and R111 the far hall is as bright and as evenly lit in both plates.
2. The flywheel discs in R001 and R108 are still plaster-white. They are the largest material fault left in R001.

## What is uncertain or not done

- **Repeatability** of my rubric is estimated (about ±0.2), not measured. Here it does not matter, because the gap
  is 0.
- **Below my visual threshold:** I cannot exclude a change too small or too local to see at 1:1. One example would
  be a region I did not crop at 1:1: R002's corners, R003's bottom right, R108's bottom right, R111's centre or
  R112's top left. I saw those regions only in the side-by-side quadrants, which carry the side bias, and found
  nothing there apart from that bias.
- **The side-bias explanation** (resampling phase) is a hypothesis. The X | X control shows the effect but does not
  prove its cause.
- **Which plate is main:** not known to me, and not needed, since I see no difference.
- **Not run:** the blind "which is real" test (checklist 4b) and the tour (4c). The fool rate is not affected.
- Rough token use: about 120k (Opus 5.5).

## Lead's addendum: unblinding (by the chief architect, after the report)

The plates do differ. They are not identical files.

| View | Mean print, main → branch (0–255) | Pixels changed by more than 10 levels |
|---|---|---|
| R001 (daylight; D216 percentile move) | 80.8 → 72.8 | 31 % |
| R004 | 41.0 → 36.4 | 0.8 % |
| Flash views | change of 1–2 | about 0 % |

Corner means fall by 2–13 levels (cos⁴ vignette).

The critic saw none of this on single 1:1 crops. The effect lies below what a viewer notices without a direct comparison. The result stands: no rubric effect (1.99 = 1.99). Ruling: D222.
