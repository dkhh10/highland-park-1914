# Development comparison: three builds on the same 8 views (blind X/Y/Z), light stepwise

This is a development test. It is not a numbered QA round and changes no scored result.
Written by the independent QA critic (Opus 5.5) on 2026-12-21. I built none of what is scored here.

## Result in one line

**In every view, two of the three plates look the same to me. In the six flash views, the third plate has a lit far hall and is less like a real photograph in five of them. In R001 and R004, all three plates look the same.** By letter, the means are X 2.02, Y 2.03 and Z 2.00. Grouped by appearance, the dark-far-field plates score 2.03 and the lit-far-field plates 1.99. Both gaps are inside my estimated repeatability of about ±0.2. In the control C1 (the R003 camera), I see no difference between its three plates.

## How this was made

- **Inputs:** 27 plates, `<view>_X.png`, `<view>_Y.png` and `<view>_Z.png`, in the lead's scratchpad (`lt3blind/plates/`):
  - the 8 matched views R001_A, R002_B, R003_B, R004_B, R108_A, R110_B, R111_B and R112_B;
  - one control set, C1.

  Each matched set is main plus two candidates. The letters were assigned at random per view.
- **Blindness:**
  - I did not open `lt3key/`, any `renders/dev/light/` folder or any `.claude/worktrees/` path.
  - I read no decisions.md entry. The newest D-entry I saw was a heading list from a grep, which ended at D219.
  - I ran no file metadata, size or pixel statistics, and computed no difference between plates. The one technical read was ffprobe's frame size, which I needed to place crops.
  - I judged by eye only.
- **Disclosures:**
  - Reading `docs/qa/dev_light_print48.md` in full printed its lead's addendum, which is the unblinding of that test. I was told to ignore the addenda. It concerns a different test.
  - A grep of `docs/status.md` printed one line (2150). It says the stepwise lighting turn compares main, light-depth49 and light-cleanse50, and that depth49 concerns far-field darkness. So I know that one of the builds is meant to darken the far field. **I do not know which plate is which build.** My preference for the darker far field rests on the matched photos, as described below.
- **Method (D222):**
  - Each full frame was viewed alone at full size: 27 plates, one at a time.
  - I then viewed 1:1 crops (640 × 460, ffmpeg crop only, no scaling), each alone. There were 23 regions × 3 plates. I varied the viewing order of X, Y and Z from region to region.
  - I made one 2× nearest-neighbour enlargement of a single region (the R112 roof) of two plates, each viewed alone.
  - I made no side-by-side or stacked image.

  | View | 1:1 regions |
  |---|---|
  | R001 | far row and pulleys (top right), centre (hands, discs), corner (bottom left) |
  | R002 | background (left), near man, corner (bottom right) |
  | R003 | background (centre), near man (right), corner (bottom left) |
  | R004 | far hall (centre), corner (bottom right) |
  | R108 | far aisle (right), near men (left) |
  | R110 | far hall (centre top), corner (bottom left) |
  | R111 | far aisle (right) |
  | R112 | top centre (roof, lamps), corner (bottom right) |
  | C1 | background, corner |

  I cut R004 left, R108 roof, R110 near, R111 near and centre, R112 near and C1 near but did not view them.
- **References:**
  - I found the matched period photo for each view through `photoFile` and `photoCrop` in `world/cameras/<view>.json`, as round 19 did.
  - I cropped them in my scratchpad (`lt3crit/ref/`). They are for reference only.
  - By eye, C1 is the **R003 camera**.
- **Scale:** round 19's (`docs/qa/round-19.md`, N2, photo mean 1.98), as used in `ceiling_test.md`, `dev_mat_scanned.md`, `dev_mach_clutter.md`, `dev_light_print48.md` and `dev_crowd_r38.md`.
  - Half steps only.
  - Lines start from the latest dev values (`dev_light_print48.md`, and `dev_crowd_r38.md` for people).
  - I move a line only where a difference is visible at the view's scale.
- **Not read:** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`, `docs/research/d001_evidence.md`.
- **D217 ruling 2:** the notes describe faults. They set no targets taken from the matched photos.
- **Machine:** no browser, Blender, scorer, vitest or rendering. I only viewed images and made crops.

## Per-view scores

Lines: Geo = geometry and proportions, Mat = materials and wear, Light = lighting and atmosphere, People, Props = props and clutter, Period = period correctness. Each cell lists Geo / Mat / Light / People / Props / Period, then the mean.

| View | X | Y | Z |
|---|---|---|---|
| R001 | 2 / 2 / 1.5 / 1.5 / 2 / 3 = **2.00** | 2 / 2 / 1.5 / 1.5 / 2 / 3 = **2.00** | 2 / 2 / 1.5 / 1.5 / 2 / 3 = **2.00** |
| R002 | 2 / 1.5 / 2 / 1.5 / 2 / 3 = **2.00** | 2 / 1.5 / **2.5** / 1.5 / 2 / 3 = **2.08** | 2 / 1.5 / **2.5** / 1.5 / 2 / 3 = **2.08** |
| R003 | 1.5 / 1.5 / 2 / 2 / 1.5 / 3 = **1.92** | 1.5 / 1.5 / 2 / 2 / 1.5 / 3 = **1.92** | 1.5 / 1.5 / 2 / 2 / 1.5 / 3 = **1.92** |
| R004 | 2 / 2 / 2 / 1.5 / 2.5 / 3 = **2.17** | 2 / 2 / 2 / 1.5 / 2.5 / 3 = **2.17** | 2 / 2 / 2 / 1.5 / 2.5 / 3 = **2.17** |
| R108 | 2 / 1.5 / 2 / 2 / 2 / 3 = **2.08** | 2 / 1.5 / 2 / 2 / 2 / 3 = **2.08** | 2 / 1.5 / 2 / 2 / 2 / 3 = **2.08** |
| R110 | 2 / 1.5 / **2.5** / 1.5 / 2 / 3 = **2.08** | 2 / 1.5 / **2.5** / 1.5 / 2 / 3 = **2.08** | 2 / 1.5 / 2 / 1.5 / 2 / 3 = **2.00** |
| R111 | 1.5 / 2 / **2** / 1.5 / 1.5 / 3 = **1.92** | 1.5 / 2 / **2** / 1.5 / 1.5 / 3 = **1.92** | 1.5 / 2 / 1.5 / 1.5 / 1.5 / 3 = **1.83** |
| R112 | 2 / 1.5 / **2** / 1.5 / 2 / 3 = **2.00** | 2 / 1.5 / **2** / 1.5 / 2 / 3 = **2.00** | 2 / 1.5 / 1.5 / 1.5 / 2 / 3 = **1.92** |

Bold Light cells are half steps above the latest dev value. Only the Lighting line moves, and only in four views.

In no view does any plate come near to passing for the period photo. Against any of the three plates, I would pick the real photo in all 8 views at about 0.9 confidence or more, as in round 19 and the five earlier dev tests.

## Rankings per view

"=" means I see no difference. The strength is given for each step. "Dark" and "lit" describe the far field.

| View | Ranking (more like a real photo first) | Steps |
|---|---|---|
| R001 | X = Y = Z | none, none |
| R002 | Y = Z > X | Y–Z none; Z → X **clear** (half step on Lighting) |
| R003 | X = Z > Y | X–Z none; Z → Y **clear** (same half step) |
| R004 | X = Y = Z | none, none |
| R108 | X = Z > Y | X–Z none; Z → Y **slight** (below rubric resolution) |
| R110 | X = Y > Z | X–Y none; Y → Z **clear** (half step on Lighting) |
| R111 | X = Y > Z | X–Y none; Y → Z **clear** (half step on Lighting) |
| R112 | X = Y > Z | X–Y none; Y → Z **clear** (half step on Lighting) |

No step is large. In each view, the two plates I tie look the same to me in every 1:1 crop I viewed.

## Summary

Means over the 8 matched views, each view weighted equally. C1 is excluded.

| Line | X-set | Y-set | Z-set | Round 19 (for reference) |
|---|---|---|---|---|
| Geometry | 1.88 | 1.88 | 1.88 | 1.88 |
| Materials | 1.69 | 1.69 | 1.69 | 1.63 |
| Lighting | 2.00 | 2.06 | 1.88 | 1.81 |
| People | 1.63 | 1.63 | 1.63 | 1.63 |
| Props | 1.94 | 1.94 | 1.94 | 1.94 |
| Period | 3.00 | 3.00 | 3.00 | 3.00 |
| **Overall (mean of view means)** | **2.02** (97/48) | **2.03** (97.5/48) | **2.00** (96/48) | 1.98 |

**These letter means mix builds.** The letters were randomised per view, so the X-set is not one build. Grouped by what I see:
- the dark-far-field plates score **2.03** (97.5/48);
- the lit-far-field plates score **1.99** (95.5/48).

In R001 and R004, where all three look the same, I count each view once in both groups. The gap is +0.04, well inside ±0.2. Only the key can turn these into per-build means.

**The pattern across views:**
- **One look differs from the other two in all six flash views** (R002, R003, R108, R110, R111, R112). It is the plate with the lit far hall: X in R002, Y in R003 and R108, Z in R110, R111 and R112.
- **The other two plates of each view look the same to me in every crop.** Far field, black level, contrast, near subjects, grain, blur and corners all match.
- **In the two daylight-type views, R001 and R004, all three plates look the same.** In R001's corner crop, X's shadows seemed a shade deeper. I could not confirm this in the centre crop, so I score it as none.
- The darker far field wins five of the six flash views: four clear and one slight. It moves the Lighting line by a half step in four. Round 19 named "deep vistas lit evenly" as the Lighting tell, and this is the first dev test in which that tell changes at plate scale. But the gain stays inside my repeatability, and it does not change a blind pick.

## C1 (control, R003 camera)

| | Geo | Mat | Light | People | Props | Period | Mean |
|---|---|---|---|---|---|---|---|
| C1 X | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| C1 Y | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |
| C1 Z | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | 1.92 |

**Ranking: X = Y = Z. I see no difference** in the full frames or in 1:1 crops of the background (the hammering man and the far benches) and the bottom-left corner (legs and floor). By eye, all three C1 plates look like **R003_Y**, the lit-background plate. Behind the line, they show lit far benches and men, the curtain band and window light.

## What separates the plates (region by region)

**The lit plate compared with the two dark plates.** This is the only difference I found.
- **Far hall and deep background:** in the lit plate, the space behind the working row is a lit mid-grey. It shows:
  - rows of pulleys and lamps;
  - columns, barrels and distant walking men;
  - a plank floor that recedes in clear perspective.

  In the dark plates the same space is near-black. Pulleys, columns and far figures are at most faint shapes. The 2× crop of the R112 roof shows a pulley's arc as a silhouette against the glazing, so the objects are still there; they are just dark.
- **Black level:** the near-black areas close to the camera match: the floor under the benches (R003 and C1 corners) and the dark legs (R112 corner). The lit plate lifts only the far mid-tones, plus the near floor a little in R002, R110 and R112.
- **Contrast of the whole print:** the dark plates have more global contrast. The lit plate reads milkier and flatter, most of all in R002.
- **Near subjects against the background:** the brightness of near subjects is the same in R003, R108, R111 and R112. In **R002** the lit plate's near man is visibly darker: a mid-grey shirt against the paler shirt of the dark plates. So that plate is flatter at both ends. In **R110**, the lit plate's crate top seemed a shade darker in the corner crop. That is slight, and I am not sure of it.
- **Grain, blur and corners:** no difference that I can see in any view. The defocus of the R002 print step and the corner falloff look the same in all three plates.

**Per view:**
- **R001 (none).** Far pulleys and caps, hands and discs, and the bottom-left rails and floor all look the same in the three plates. In this view, the people are the faults: oversized beret-like caps, heavily shaded faces, and pale, fused hand shapes in the far row.
- **R002 (dark Y = Z > lit X, clear).**
  - X lifts the whole background. Far men, benches and the right-hand floor are legible in mid-grey, and the big wheel at the right stands out against a lit floor.
  - In Y and Z the background is near-black, and the near man and the turntable stand out as in a flash plate.
  - The matched plate is dark everywhere except the near men, so Y and Z are closer to it.
- **R003 (dark X = Z > lit Y, clear, same half step).**
  - Y shows the far benches, men and window light behind the line in grey.
  - In X and Z that band is dark, and the curtain hangings are only just visible.
  - The plate's background is near-black with a pale curtain. The lit band covers about a quarter of the frame, which is not enough for a half step.
- **R004 (none).** The far hall, lamp row, stacks, bench and floor look the same in all three. Round 19's tells are unchanged: the open, evenly lit aisle, the regular lamp row and the plank floor in perfect perspective.
- **R108 (dark X = Z > lit Y, slight).**
  - Y shows the large overhead pulleys, the far aisle with standing men, and a mid-grey aisle floor at the right.
  - In X and Z the right half is near-black.
  - The plate's background is dim but legible: truss lines, and a mid-grey floor at the right. So the dark plates overshoot there, and the lit plate shows the regular CG pulley rows. Neither is right, and I lean to the dark plates only slightly.
- **R110 (dark X = Y > lit Z, clear).**
  - Z shows an open, evenly lit, nearly empty hall: columns, a lone barrel, far men and a receding plank floor. That is round 19's tell.
  - In X and Y the far field is a flat dark field with no depth. It reads like a dark curtain.
  - The plate's background is dark but crowded with men and machine highlights. The dark plates are closer in tone, but they are empty.
- **R111 (dark X = Y > lit Z, clear).**
  - Z shows a long lit aisle with columns, pulley rows, a barrel and walking men.
  - In X and Y the aisle falls to near-black beyond the second column.
  - The plate is dark there, with scattered highlights.
- **R112 (dark X = Y > lit Z, clear).**
  - Z shows rows of overhead pulleys against the roof, and a lighter far floor.
  - In X and Y the roof zone is dark apart from the glazing and the lamps.
  - The plate's background is dark with many small highlights.

## Faults no plate fixes

- **Dark far field without content (the dark plates).** The plates' dark backgrounds are full of small highlights: men's shirts, machine parts, windows. Ours fall to a smooth, featureless dark (most of all in R110 and R111). Darkness hides the empty hall; it does not fill it.
- **R108's right aisle** is crushed to near-black in the dark plates, where the plate shows a mid-grey floor and a legible roof.
- **R001 and R004 (daylight-type views):** no change at all. R004 keeps its open, evenly lit aisle.
- **People:**
  - the cone-shaped cap on the vise man (R111, R112);
  - sawtooth white vest edges and pale tube-like forearms (R108);
  - pale fused hands in R001's far row;
  - bare-looking torsos in R002's background;
  - the pale near man from behind (R110, R111, R112).
- **Benches:** tidy and sparse (R110, R111, R112).

## Highest-value fixes (ranked, per role; from this test only)

**Chief architect**
1. **Two of the three builds are indistinguishable by eye in all 8 views.** If those two are main and a candidate, that candidate makes no visible change at plate scale, like print48 (D222). A render-side check by the lead or builder should confirm what it changes and where.
2. **The build with the lit far field loses five of six flash views.**
   - If it is a candidate, do not merge it on a visual claim.
   - If it is main, the darker far field is the clearest lighting gain in these dev tests. But at +0.04 on the mean (+0.19 on Lighting), it is still inside my repeatability, and it fools no one.
3. **Report per-build means from the key.** My letter means mix builds.
4. **Keep C1.** Here it showed no difference, which again supports the single-image method.

**Lighting and materials**
1. **Fill the dark far field instead of only darkening it.** The plates show scattered highlights (shirts, machine bright metal, windows) in a dark ground (R110, R111, R112).
2. **R108:** the darkening crushes the near-side aisle floor and the roof. The fall-off should follow the distance from the flash, not blacken a floor a few metres from the subject.
3. **R001 and R004 do not respond to this pass.** R004's evenly lit deep aisle is still its strongest lighting tell.

**Crowd builder**
1. The cone cap (R111, R112) and the sawtooth vest edges (R108).
2. The pale fused hands in R001's far row, and the bare-looking torsos in R002's background.

**Machinery / environment**
1. If the lit far field stays in any build, its empty hall (lone barrel, bare floor, regular pulley rows in R110, R111 and R112) needs clutter and people at depth.

## What is uncertain or not done

- **Repeatability:** estimated at about ±0.2, not measured.
- **Below my visual threshold:** I cannot exclude a change between the two plates I tie in each view that is too small or too local to see at 1:1. I did not view these crops: R004 left, R108 roof, R110 near, R111 near and centre, R112 near and C1 near. I saw those regions only in the full frames.
- **R001:** I may have seen slightly deeper shadows in X's corner, but I could not confirm it, so I scored none.
- **Which plate is which build:** not known to me. My "lit" and "dark" groups describe appearance only. I cannot tell whether the lit plates are the same build in every view.
- **People scores:** these are anchored to the latest dev values. I did not re-score them from scratch against the current crowd, which is the same in all three plates of every view.
- **Not run:** the blind "which is real" test (checklist 4b) and the tour (4c).
- **Rough token use:** about 140k (Opus 5.5), most of it on images.

## Lead's addendum: unblinding (by the chief architect, after the report)

**Key.** In every view the plate with the lit far hall was **main**. The two dark plates were depth49 and cleanse. C1 was three copies of main's R003 plate. The critic saw no difference within C1, so the control held.

**Per-build means** (from the critic's grouped scores):

| Build | Mean |
|---|---|
| main | 1.99 |
| depth49 | 2.03 |
| cleanse | 2.03 |

**What the critic saw:**
- **depth49 against main:** preferred in all 6 flash views. In 4 the lighting line rose a half step, in 1 the preference was clear but under rubric resolution (R003), and in 1 it was slight (R108).
- **cleanse against depth49:** no visible difference in any view.

**Caveat.** The critic found in docs/status.md that depth49 is about far-field darkness. Its preference for the darker plates may carry some expectation. Future critics are barred from docs/status.md.

Ruling: D229.
