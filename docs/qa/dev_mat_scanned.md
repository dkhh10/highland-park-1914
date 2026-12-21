# Development comparison: main vs candidate on the same 8 views (blind X/Y)

This is a development test under D215 ruling 3. It is not a numbered QA round and changes no scored result.
Written by the independent QA critic (Opus 5.5) on 2026-12-21. I built none of what is scored here.

## How this was made

- **Inputs:** 16 plates, `<view>_X.png` and `<view>_Y.png`, for R001_A, R002_B, R003_B, R004_B, R108_A, R110_B,
  R111_B and R112_B, in the lead's scratchpad (`matblind/plates/`). They show the same scene, camera, people,
  poses and "1914 photo" print step. One plate of each pair is current main and the other is the candidate.
  X and Y were assigned at random per view.
- **Blindness:** I did not open the key folder (`matkey/`), any `renders/dev/mat/` folder,
  `docs/research/mat_scanned.md` or any worktree. I did not read any decisions.md entry newer than D217.
  I ran no file metadata, size or pixel statistics on the plates and computed no X−Y difference. I judged by
  eye only, from full frames and from side-by-side crops of the same region of X and Y. The crops were made
  with ffmpeg crop, scale and hstack, with no statistics, in my scratchpad (`mdev/`). From the lead's brief I
  know the candidate concerns materials. Nothing in my scoring depends on knowing which plate is which.
- **References:** I found the matched period photo for each view through `photoFile` and `photoCrop` in
  `world/cameras/<view>.json`, as round 19 did. R003 and R004 share leaf 133, and R111 and R112 share leaf 130.
- **Not read:** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`,
  `docs/research/d001_evidence.md`.
- **Scale:** round 19's (`docs/qa/round-19.md`, N2, photo mean 1.98), as used in `docs/qa/ceiling_test.md`.
  Half steps only. I move a line by a half step only where a difference is visible at the view's scale and
  bears on that line. Smaller differences are named in the notes and not scored.
- **D217 ruling 2:** the notes below say what is wrong. They do not set targets taken from the matched
  photos.
- **Machine:** no browser, Blender, scorer, vitest or rendering. I only viewed images and made crops.

## Per-view scores

Lines: Geo = geometry and proportions, Mat = materials and wear, Light = lighting and atmosphere, People,
Props = props and clutter, Period = period correctness.

| View | X: Geo | Mat | Light | People | Props | Period | **X mean** | Y: Geo | Mat | Light | People | Props | Period | **Y mean** | More like a real photo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 2 | 1.5 | 1.5 | 2 | 3 | **2.00** | **Y, clear** |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | Y, slight (below rubric resolution) |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | none |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | Y, slight (below rubric resolution) |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | **2.08** | 2 | 1.5 | 2 | 2 | 2 | 3 | **2.08** | Y, slight (below rubric resolution) |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | X, slight (below rubric resolution) |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | **1.75** | 1.5 | 2 | 1.5 | 1.5 | 1.5 | 3 | **1.83** | Y, slight |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | none |

**Preference count: Y 5, X 1, none 2.**
- Strength: clear 1 (R001), slight 5 (R002, R004, R108, R110, R111), large 0.
- Four of the six slight preferences (R002, R004, R108, R110) are below the rubric's resolution and scored
  equal.

In no view does either plate come near to passing for the period photo. Against either plate, I would pick
the real photo in all 8 views at about 0.9 confidence or more, as in round 19 and the ceiling test.

**Only the materials line moves, and only in two views.** The people, poses, geometry, props, lighting
layout and print are the same in X and Y in every view, as far as I can see.

## Summary

Means over the 8 views (each view weighted equally):

| Line | X-set | Y-set | Y − X | Round 19 (for reference) |
|---|---|---|---|---|
| Geometry | 1.88 | 1.88 | 0 | 1.88 |
| Materials | 1.56 | 1.69 | +0.13 | 1.63 |
| Lighting | 1.81 | 1.81 | 0 | 1.81 |
| People | 1.63 | 1.63 | 0 | 1.63 |
| Props | 1.94 | 1.94 | 0 | 1.94 |
| Period | 3.00 | 3.00 | 0 | 3.00 |
| **Overall (mean of view means)** | **1.97** (94.5/48) | **1.99** (95.5/48) | **+0.02** | 1.98 |

The per-view gap (Y − X) is +0.08 at R001 and R111 and 0 in the other six views.

**Reading under D215 ruling 3.** The gap between the sets is 0.02. My estimated repeatability is about ±0.2
(estimated, not measured), so the gap is far inside it. **Neither set wins this comparison by more than
±0.2.** The preferred plate is Y in five views, but the difference shows at the rubric's scale only in R001
(the near plank floor) and R111 (the aisle floor). Everywhere else it shows only in enlarged crops.

## What separates X and Y (per view, region by region)

Across the 8 views, one plate of each pair usually has a more textured surface on the floor, the bin and box
sides, the line rails or the vise. That plate shows shorter boards with visible butt joints, mottling,
scuffs or a speckled grain. The other plate has smoother, longer, more uniform planks, and in some views long
glossy streaks. The textured plate is Y in R001, R002, R003, R004, R108 and R111, and X in R110 (near floor
and bench top) and R112 (vise and bench top). R110 is mixed: Y's far aisle shows more plank striping. That
is an observation about appearance only, not a guess at the key.

- **R001 (Y, clear).**
  - Near plank floor (bottom right, about 20 % of the frame): X has long, bright, glossy streaks running
    along the planks and few board joints, which reads as a lacquered or wet-wiped CG floor. Y is matte and
    darker, with shorter boards, staggered butt joints and a slight grain. It reads as worn plank. Both have
    the same white specks.
  - Bin sides and line rail: X has a fine, uniform noise. Y has mottled, streaked metal or paint with faint
    scratches.
  - Hung board (top left): X shows a clean veneer-like wood grain. Y's surface is coarser and more weathered.
  - **Y-side tell:** a small bright specular glint on the round pipe under the rail.
  - I did not see the tiling polka-dot grime named in the ceiling test in either plate at my crops' scale.
  - Both: plaster-white, speckled flywheel discs; the same caps and white shirts; the same faces.
- **R002 (Y, slight, below resolution).**
  - Floor right of the stand: X has long, thin, bright plank-edge lines. Y has a more mottled floor with a
    visible board-end joint.
  - Floor left: Y has a darker oval blotch, like an oil stain.
  - The table and the column look the same. The print step's blur hides all of this at full frame.
- **R003 (none).**
  - Near floor at the left: Y shows plank lines and some grain. X is a smooth dark gradient. The plate's
    floor is near-black here, and I cannot rank one over the other.
  - Bench, people and the far field look the same.
- **R004 (Y, slight, below resolution).**
  - Aisle floor: X is lighter, with long smooth plank streaks. Y has a mottled grain, board joints and darker
    patches.
  - Near boxes: Y's sides carry small light flecks and grime. X's are plain.
  - Ceiling, stacks and lamps look the same.
  - Both keep round 19's tells: the open, evenly lit aisle, the regular lamp row, and the plank floor in
    perfect perspective.
- **R108 (Y, slight, below resolution).**
  - Aisle floor: Y has denser grain within the boards, board-end joints and some mottle, and is a little
    lighter. X is smoother and darker, with fewer lines.
  - Bins, people and roof look the same.
  - The risk on Y's side: at full frame its evenly spaced stripes are a little more prominent and regular.
- **R110 (X, slight, below resolution).**
  - Near floor at the left: X has light, mottled patches, which read as wear. Y is smooth and uniform.
  - Bench top: X has more stains and specks. Y is smoother.
  - Far aisle: Y has more distinct plank striping.
  - The crate top looks much the same in both.
- **R111 (Y, slight).**
  - Aisle floor (right third): Y has clear scuffs and abraded light patches along the boards, which read as
    real wear. X is smooth dark planks.
  - Vise and bench top: Y has a mottled, speckled surface. X's vise is smoother.
  - **Y-side tells:** the scuff patches have a faintly rectangular, stencil-like repeat. The vise speckle reads
    as granite rather than cast iron.
  - Both: the pale near man from behind and the open, bright hall. These still decide the blind pick.
- **R112 (none).**
  - Vise: X has a strong salt-and-pepper speckle, the same granite look as R111 Y. Y's vise is smoother and
    darker.
  - Bench top: X carries stains. Y is smoother.
  - The stained bench is a gain for X and the granite vise is a loss. Net: no preference.
  - The floor is almost unseen. People and roof look the same.

## Faults the textured plates add, and faults neither set fixes

**Added on the textured side (wherever it falls):**
1. The **vise (R111 Y, R112 X) prints as speckled granite**, not as painted or oily cast iron.
2. The **R111 floor scuffs repeat** as faint rectangles.
3. A **specular glint on the R001 pipe** (Y).

**Unchanged in both sets** (these still decide the picks, as in round 19 and the ceiling test):
- uniform, clean people (one cap family, white shirts and braces, smooth faces, the pale near man in R111 and
  R112);
- tidy, sparse benches;
- bright, evenly lit deep vistas;
- plaster-white, speckled flywheel discs (R001, R108);
- a clean print with no halation or motion blur.

The candidate makes the floors and some metal look more worn at close range. It does not reach the
plate-scale tells.

## Highest-value fixes (ranked, per role; from this test only)

**Lighting and materials**
1. Keep the matte, jointed, worn floor (R001 Y, R111 Y). It is the one gain a viewer sees at full frame. Get
   rid of the long glossy streaks seen on the other side in R001 and R004.
2. The vise and small cast parts must not print as granite: use a coarser, darker, oil-dulled iron with
   less high-frequency speckle (R111, R112).
3. Break the rectangular repeat of the floor scuffs (R111).
4. The flywheel discs (R001, R108) are still plaster-white with speckle in both sets. That is the largest
   material fault left in R001.

**Chief architect**
1. Under D215 ruling 3, this comparison does not show a win above ±0.2 (gap 0.02). Read it as a correctness
   and close-range gain only, not as a rubric gain.
2. The check-4 levers are still people, clutter and far-field darkness (D215 items 1 to 3).

## What is uncertain or not done

- **Repeatability** of my rubric is estimated (about ±0.2), not measured. The X/Y gap of 0.02 is inside it.
  The materials gap is two half steps over eight views.
- **Below-resolution preferences:** in R002, R004, R108 and R110 I prefer one plate in enlarged crops but
  scored the pair equal. In R003 and R112 I have no preference.
- **Which plate is main:** not known to me. Which side is "textured" changes from view to view (Y in six, X
  in two), so I cannot say from appearance alone that one set is consistently the candidate.
- **Scale drift:** I did not view round 19's renders. The calibration rests on round 19's written scores
  and on the ceiling test. Both sets land within 0.01 of round 19's 1.98.
- **Not run:** the blind "which is real" test (checklist 4b) and the tour (4c). The fool rate is not
  affected.
- Rough token use: about 90k (Opus 5.5).

## Lead's addendum: unblinding (written after the critic's report, by the chief architect)

Key: R001 Y=branch, R002 X=branch, R003 Y=branch, R004 Y=branch, R108 X=branch,
R110 X=branch, R111 Y=branch, R112 X=branch.

Branch (scanned materials) **1.99**, main **1.97**: +0.02, inside ±0.2. No rubric win (D215 ruling 3).

Preferences:
- for the branch in 4 views: R001 clear; R004, R110 and R111 slight;
- for main in 2 views: R002 and R108, both slight;
- none in 2 views.

Read: a close-range correctness gain on the floor (R001), plus two defects the branch introduced:
- cast iron prints as granite (R111, R112);
- the scuffs repeat as rectangles (R111).
Both went back to the branch for a fix before merge.
