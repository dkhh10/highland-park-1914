# Development comparison: main vs candidate on the same 8 views (blind X/Y), machinery clutter

This is a development test under D215 ruling 3. It is not a numbered QA round and changes no scored result.
Written by the independent QA critic (Opus 5.5) on 2026-12-21. I built none of what is scored here.

## How this was made

- **Inputs:** 16 plates, `<view>_X.png` and `<view>_Y.png`, for R001_A, R002_B, R003_B, R004_B, R108_A, R110_B,
  R111_B and R112_B, in the lead's scratchpad (`clublind/plates/`). Each pair shows the same camera, people, poses
  and "1914 photo" print step. One plate of each pair is current main and the other is the candidate. X and Y
  were assigned at random per view.
- **Blindness:** I did not open the key folder (`clukey/`), any `renders/dev/mach/` folder or any worktree. I read
  no decisions.md entry newer than D218. I ran no file metadata, size or pixel statistics on the plates and
  computed no X−Y difference. I judged by eye only, from full frames and from side-by-side crops of the same
  region of X and Y (ffmpeg crop, lanczos scale and hstack, no statistics) in my scratchpad (`mcl/`). The
  branch name tells me the candidate concerns machinery and clutter. Nothing in my scoring depends on knowing
  which plate is which.
- **References:** I found the matched period photo for each view through `photoFile` and `photoCrop` in
  `world/cameras/<view>.json`, as round 19 did. R003 and R004 share leaf 133, and R111 and R112 share leaf 130.
- **Not read:** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`,
  `docs/research/d001_evidence.md`.
- **Scale:** round 19's (`docs/qa/round-19.md`, N2, photo mean 1.98), as used in `docs/qa/ceiling_test.md` and
  `docs/qa/dev_mat_scanned.md`. Half steps only. I move a line by a half step only where a difference is
  visible at the view's scale and bears on that line. Smaller differences are named in the notes and not
  scored.
- **D217 ruling 2:** the notes below say what is wrong. They set no targets taken from the matched photos.
- **Machine:** no browser, Blender, scorer, vitest or rendering. I only viewed images and made crops.

## Per-view scores

Lines: Geo = geometry and proportions, Mat = materials and wear, Light = lighting and atmosphere, People,
Props = props and clutter, Period = period correctness.

| View | X: Geo | Mat | Light | People | Props | Period | **X mean** | Y: Geo | Mat | Light | People | Props | Period | **Y mean** | More like a real photo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | Y, slight (below rubric resolution) |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | none |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | Y, slight (below rubric resolution) |
| R004 | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | 2 | 2 | 2 | 1.5 | 2.5 | 3 | **2.17** | none |
| R108 | 2 | 1.5 | 2 | 2 | 2 | 3 | **2.08** | 2 | 1.5 | 2 | 2 | 2 | 3 | **2.08** | none |
| R110 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | **2.5** | 3 | **2.08** | **Y, clear** |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | **1.75** | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | **1.75** | Y, slight (below rubric resolution) |
| R112 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | X, slight (below rubric resolution) |

**Preference count: Y 4, X 1, none 3.**
- Strength: clear 1 (R110), slight 4 (R001, R003, R111, R112), large 0.
- All four slight preferences are below the rubric's resolution and scored equal.

In no view does either plate come near to passing for the period photo. Against either plate, I would pick the
real photo in all 8 views at about 0.9 confidence or more, as in round 19, the ceiling test and the
materials test.

**Only the props line moves, and only in one view (R110).** The people, poses, geometry, lighting, floor and
metal materials and print are the same in X and Y in every view, as far as I can see. In R002, R004 and R108 I
found no difference at all in full frames or crops, apart from one indistinct bench-top item in R002 (below).

## Summary

Means over the 8 views (each view weighted equally):

| Line | X-set | Y-set | Y − X | Round 19 (for reference) |
|---|---|---|---|---|
| Geometry | 1.88 | 1.88 | 0 | 1.88 |
| Materials | 1.56 | 1.56 | 0 | 1.63 |
| Lighting | 1.81 | 1.81 | 0 | 1.81 |
| People | 1.63 | 1.63 | 0 | 1.63 |
| Props | 1.94 | 2.00 | +0.06 | 1.94 |
| Period | 3.00 | 3.00 | 0 | 3.00 |
| **Overall (mean of view means)** | **1.97** (94.5/48) | **1.98** (95/48) | **+0.01** | 1.98 |

The per-view gap (Y − X) is +0.08 at R110 and 0 in the other seven views.

**Reading under D215 ruling 3.** The gap between the sets is 0.01. My repeatability is estimated at about ±0.2
(not measured), so the gap is far inside it. **Neither set wins this comparison by more than ±0.2.** The
difference shows at the rubric's scale in one view only: R110, where the candidate-looking side has a fuller
rod bench and filled shelving. Everywhere else the added objects are small, far off or dark. They can be seen
only in enlarged crops.

## What separates X and Y (per view, region by region)

In six views, one plate has more loose objects than the other: parts and tools on bench tops, pistons with
rods standing in them, cans, filled shelves, boxes on the floor. That plate is Y in R001, R003, R110 and R111,
and X in R112. In R002 the only difference is one indistinct item on a far bench. In R004 and R108 I found
none. This describes appearance only; I am not guessing the key.

- **R001 (Y, slight, below resolution).**
  - Background bench at left, behind the near man's shoulder (about 1 % of the frame): Y has a dark can or pail
    with two rod-like parts with ring ends standing in it, plus a few small dark items on the bench top. X shows
    the background man's white apron fold and a bare bench top there.
  - Question, not scored: if those two parts are connecting rods, they are on a line that otherwise shows
    magneto work. At this size I cannot tell rods from tongs or tools.
  - Bins, flywheel discs, floor, overhead belts and all people: no difference that I can see. The near floor
    still has the long glossy streaks and white specks, and the discs are still plaster-white.
- **R002 (none).**
  - Far-left bench (in deep shadow): Y shows a slightly different, darker item at the right end of the bench top
    where X shows a lighter bench edge. Even at 4x I cannot say what either is. The print step's blur hides it
    completely at full frame.
  - Near stand, column, man and hall: no difference.
- **R003 (Y, slight, below resolution).**
  - Far-right bench, in front of the seated worker: Y has dark tools or parts lying on the bench top. X's bench
    top is bare there.
  - Near men, benches and ceiling: no difference. The frame is dark enough that this needs a crop to see.
- **R004 (none).**
  - Left benches, centre line, flywheel stacks, right bench with posts, floor: no difference found.
- **R108 (none).**
  - Line, bins, people, roof, aisle and far right: no difference found.
- **R110 (Y, clear).** The one view where the change is visible at full frame.
  - Centre benches (about 25 % of the frame): Y has piston-and-rod assemblies (rods standing upright in pistons),
    loose rods lying across the bench, wrenches and small parts scattered between the piston groups, and more
    items at the far end. X has the sparse layout that round 19 and the ceiling test described: separate piston
    groups on a mostly bare bench. Y is closer in kind to a working rod bench. It is still nowhere near the
    plate's density.
  - Shelf rack at upper left: Y's shelves hold rows of tins or boxes. X's rack is empty.
  - Far aisle: Y has two or three small boxes or crates on the floor near the barrel. X's floor is bare.
  - Lower-left corner (about 6 % of the frame, the nearest new objects): X shows a plain crate top with a speckled
    surface. Y shows two rods standing upright on octagonal pedestal blocks, with a cast shadow on the floor
    behind. **Y-side tells:**
    - The pedestals carry the same speckled, stone-like texture as X's crate top. At this near distance they
      read as granite plinths, not wood or iron.
    - The rod shanks are thin and the eyes oversized. At full frame the pair reads as two odd posts and draws
      the eye to the corner.
  - Possible fault, not certain at this resolution: in the right-hand group, one upright rod seems to run
    through a piston and on into a second piston below it, which may be an interpenetration.
  - Props: X 2, Y 2.5. Materials held equal: the speckled near surface is in both plates, only on different
    objects.
- **R111 (Y, slight, below resolution).**
  - Near bench, piston group in front of the bending man: Y has a rod standing up in the pistons. X's pistons are
    bare.
  - Far bench, beyond his head: Y has more parts and a clamp-like item on the bench top.
  - Aisle at right: Y has a low dark crate on the floor and a small box further back. X's aisle is bare.
  - Vise, drawer of rods under the bench, people and roof: no difference. The pale near man and the open, bright
    hall still decide the blind pick.
- **R112 (X, slight, below resolution).** The reverse of R111.
  - Near bench: X has a rod standing in the piston group, a file lying on the bench and a small tool left of the
    vise. Y's pistons and bench top are bare.
  - Far bench (right): X has rods, a clamp and an upright part. Y has fewer.
  - Vise, drawer, people and roof: no difference.

## Faults the cluttered plates add, and faults neither set fixes

**Added on the cluttered side (wherever it falls):**
1. **R110 near-left pedestals:** speckled, stone-like octagonal blocks with oversized rod eyes. They are the
   nearest new objects and the most CG-looking.
2. **R110 bench:** a possible rod-through-piston interpenetration (uncertain).
3. **R001 background:** the rod-like parts in a can may belong to another department (a question, uncertain).

**Unchanged in both sets** (these still decide the picks, as in round 19, the ceiling test and the materials
test):
- uniform, clean people: one cap family, white shirts and braces, smooth or mask-like faces, the pale near man
  from behind in R111 and R112, and the cap seen from behind as a pointed hood shape (R111, R112);
- benches that are still sparse against the plates' tangles. Even R110 Y is a few dozen objects against a
  forest of rods;
- bright, evenly lit deep vistas (R004, R110, R111, R112);
- plaster-white flywheel discs and the glossy streaked near floor (R001);
- a clean print with no halation or motion blur.

## Highest-value fixes (ranked, per role; from this test only)

**Machinery and props builder**
1. Keep the R110 bench fill: rods standing in pistons, loose rods and wrenches. It is the only change a viewer
   sees at full frame.
2. Fix or move the R110 near-left pedestal pair. Give the blocks a wood or iron finish instead of the speckled
   stone texture, and check the rod proportions (eye size against shank). As they stand, they are the newest
   near-field tell.
3. Check for rod and piston interpenetration on the R110 bench.
4. The fill is too thin to change the rubric: one view in eight moved. The gain at rubric scale is in density
   where the camera is close (R111 and R112 near benches, R003 centre bench), not in far benches or aisle
   floors that the print step and the darkness hide. R002, R004 and R108 did not change at all.
5. Check that parts placed on a bench belong to that bench's department (R001 background can).

**Lighting and materials**
1. The speckled near-field texture (R110 crate top or pedestals, and the vise in R111 and R112) still prints as
   granite. Same finding as the materials test.

**Chief architect**
1. Under D215 ruling 3, this comparison shows no win above ±0.2 (gap 0.01). Read it as a close-range props
   gain in R110 only, with one new near-field tell to fix before merge.
2. The check-4 levers are still people, bench density at near range, and far-field darkness.

## What is uncertain or not done

- **Repeatability** of my rubric is estimated (about ±0.2), not measured. The gap of 0.01 is one half step on
  one line in one view.
- **Below-resolution preferences:** R001, R003, R111 (for Y) and R112 (for X) are visible only in enlarged
  crops and are scored equal.
- **Which plate is main:** not known to me. The cluttered side is Y in four views and X in one, so appearance
  alone does not show which set is the candidate.
- **Nothing missed in R002, R004, R108?** I checked full frames and three to four crops per view. A small change
  in a region I did not enlarge could have escaped me, but it would also be below the rubric's resolution.
- **Scale drift:** I did not view round 19's renders. The calibration rests on round 19's written scores and on
  the two earlier development tests. The X set lands on 94.5/48, the same sum as the main-like set in the
  materials test.
- **Not run:** the blind "which is real" test (checklist 4b) and the tour (4c). The fool rate is not affected.
- **Guardrails 1 and 2:** not in scope. I read no sim code or parameters in this test.
- Rough token use: about 110k (Opus 5.5).

## Lead's addendum: unblinding (by the chief architect, after the report)

Key: R001 Y=branch, R002 X=branch, R003 Y=branch, R004 X=branch, R108 X=branch, R110 Y=branch,
R111 Y=branch, R112 X=branch.

| Set | Score |
|---|---|
| Branch (clutter) | 1.98 |
| Main | 1.97 |

The difference is +0.01, inside ±0.2. Every preference the critic stated went to the branch:
- clear: R110;
- slight: R001, R003, R111, R112;
- none: the 3 views where the clutter is not visible.
The direction is consistent, but the size is below the rubric's resolution. The R110 "octagonal granite pedestals" tell is on the branch. Ruling: D219.
