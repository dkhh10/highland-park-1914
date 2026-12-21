# Ceiling test (D208 ruling 1): blind rubric of two renderers on the same 8 views

Development test, not a numbered QA round. It changes no scored result. Written by the
independent QA critic (Opus 5.5) on 2026-12-21. I built none of what is scored here.

## How this was made

- **Inputs:** 16 plates, `<view>_X.png` and `<view>_Y.png` for R001, R002, R003, R004, R108,
  R110, R111, R112, in the lead's scratchpad (`ceilblind/plates/`). Same scene, camera,
  people, poses and "1914 photo" print step; two renderers; X/Y assigned at random per view.
- **Blindness:** I did not open the key folder (`ceilkey/`), any `renders/dev/ceiling/`
  folder, `docs/research/ceiling_pt.md`, any worktree, or any round-19 render image. I ran no
  file metadata, size or pixel statistics on the plates. I judged by eye only: full frames,
  plus side-by-side crops of the same region of X and Y (ffmpeg crop and hstack, no
  statistics) in my scratchpad. I had read the status note that a path trace is one of the two
  renderers; nothing in this file depends on which one it is.
- **References:** the matched period photo for each view via `photoFile` and `photoCrop` in
  `world/cameras/<view>.json` (the way round 19 matched them). R003 and R004 share leaf 133;
  R111 and R112 share leaf 130; the crops separate them.
- **Not read:** `eval_private/`, `docs/predictions/`, `docs/research/kpi_evidence_chassis.md`,
  `docs/research/d001_evidence.md`.
- **Scale:** round 19's (`docs/qa/round-19.md`, N2: photo mean 1.98). Half steps only. I move a
  line by a half step only where a difference is visible at the view's scale and bears on that
  line. Differences smaller than that are named in the notes, not scored.
- **Disregarded as agreed:** R110 lower left (about 13 % of the frame) and R112 left edge
  (about 4 %), where the static props differ between X and Y.
- **Machine:** no browser, Blender, scorer, vitest or rendering. Image viewing and crops only.

## Per-view scores

Lines: Geo = geometry and proportions, Mat = materials and wear, Light = lighting and
atmosphere, People, Props = props and clutter, Period = period correctness.

| View | X: Geo | Mat | Light | People | Props | Period | **X mean** | Y: Geo | Mat | Light | People | Props | Period | **Y mean** | More like a real photo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 2 | 2 | 1.5 | 2 | 3 | **2.08** | **Y, clear** |
| R002 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | Y, slight (below rubric resolution) |
| R003 | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | 1.5 | 1.5 | 2 | 2 | 1.5 | 3 | **1.92** | Y, slight (below rubric resolution) |
| R004 | 2 | 1.5 | 2 | 1.5 | 2.5 | 3 | **2.08** | 2 | 2 | 2.5 | 1.5 | 2.5 | 3 | **2.25** | **Y, clear** |
| R108 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 1.5 | 2 | 2 | 2 | 3 | **2.08** | **Y, clear** |
| R110 | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | **Y, clear** |
| R111 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 3 | **1.75** | 1.5 | 1.5 | 2 | 1.5 | 1.5 | 3 | **1.83** | Y, slight |
| R112 | 2 | 1.5 | 2 | 1.5 | 2 | 3 | **2.00** | 2 | 1.5 | 1.5 | 1.5 | 2 | 3 | **1.92** | **X, slight** |

Preference count: **Y 7, X 1, none 0.** Strength: clear 4 (R001, R004, R108, R110), slight 4
(R002, R003, R111, R112). Large: 0. In no view does the better plate come near to passing
for the period photo: I would pick the real photo against either plate in all 8 views at about
0.9 confidence or more, as in round 19.

## Summary

Means per line, computed over the 8 views (each view weighted equally):

| Line | X-set | Y-set | Y − X | Round 19 (for reference) |
|---|---|---|---|---|
| Geometry | 1.88 | 1.88 | 0 | 1.88 |
| Materials | 1.50 | 1.63 | +0.13 | 1.63 |
| Lighting | 1.75 | 2.00 | +0.25 | 1.81 |
| People | 1.56 | 1.63 | +0.06 | 1.63 |
| Props | 1.94 | 1.94 | 0 | 1.94 |
| Period | 3.00 | 3.00 | 0 | 3.00 |
| **Overall (mean of view means)** | **1.94** (93/48) | **2.01** (96.5/48) | **+0.07** | 1.98 |

Per-view gap Y − X: +0.17, 0, 0, +0.17, +0.17, +0.08, +0.08, −0.08.

**Reading for D208 ruling 1.** Both sets score **near 2**: 1.94 and 2.01. The gap between
them, 0.07, is inside my estimated repeatability of about ±0.2 (estimated, not measured; round
19 N11). Whichever plate set is the path trace, it does **not** score "well above 2". Under the
ruling's own terms the result points to **the assets as the ceiling**, not the renderer. The
renderer that wins 7 of 8 views buys about a quarter step of lighting and an eighth of
materials, and none at all on geometry, props or period. People move only where the light
puts some shape into faces (R108).

## What separates X and Y (per view)

The preferred plate in each view has the same family of traits: contact shadows where
objects meet a surface, darker undersides and cavities (bench interiors, parts bins, the space
under the line), soft falloff, shadow and grain in small textures, and lamp-shade undersides
lit by bounce. The other plate reads flatter: objects float, cavities are as bright as the
tops, and hard edges carry a thin bright rim.

- **R001 (Y, clear).** Y: the parts bins cast soft shadows on the floor and are dark inside.
  The floor is matte with grain. Shirts are matte. Faces carry some occlusion under the cap
  brims. X: the bins sit on the floor with no contact shadow. The floor planks have long bright
  specular streaks. The shirts have a waxy sheen. The faces are darker and drawn with game-like
  eye and brow shading. **Y-side tell:** a regular polka-dot grime pattern shows on the hung
  sheet at top left and on the bin sides (a tiling decal that the flatter light in X hides).
  Both: one cap family at one lean, every man in a white shirt with braces, clean
  parts, plaster-white flywheel discs, an evenly lit, clean plank floor. The plate has dark
  knitted caps, striped and dark jackets, motion-blurred hands and bins of dark, oily
  parts.
- **R002 (Y, slight).** Y: a darker ring and contact shadow under the column hub. The bolts on
  the table rim are legible, and the under-table space is a little darker. X is flatter. Both are
  heavily blurred by the print step, and the rubric cannot tell them apart at this scale. Both:
  the hall behind is open and regular, where the plate shows dark, crowded men in dark
  clothing.
- **R003 (Y, slight).** Y: the chain under the line is visible, the under-table space is
  darker, and the feet have faint contact shadows. X: lighter floor and lighter under-table.
  Both: the centre man in a white shirt and apron is the brightest shape. Suspender backs
  repeat. Benches are tidy.
- **R004 (Y, clear).** Y: the flywheel stacks show ring grooves and a darker, mottled tone.
  Bench undersides and the floor under the benches are dark. The ceiling has more contrast.
  X: plain pale cylinders, a uniformly bright near floor with a few black specks (left), and
  shallow shadows. Both: the open, evenly lit deep aisle, the regular lamp row and the plank
  floor in perfect perspective (round 19's tells). The plate is murky, dark and cluttered at
  right.
- **R108 (Y, clear).** Y: the faces have eye sockets and shading under the brims, and the
  bins are dark inside with lit parts on top. The lamp shades are lit from below (bounce). X:
  the faces are flat, white, mask-like. The bin contents are lit as evenly as the rim. The
  shades are dark. **Y-side tell:** the magnets on the flywheels print as pure black
  blocks. Both: pale, smooth hands and forearms. The men are cleaner and paler than the plate's
  dark-coated, moustached men.
- **R110 (Y, clear).** Y: the pistons and the trough sit on the bench with contact shadows.
  The trough walls read as a channel. The piston pin holes are legible. X: the pistons look as
  if they float on a flat, uniformly lit bench, and the trough nearly vanishes. Both: the near
  man is a clean white shape with a bald-looking head and cap. The bench is sparse; the plate's
  bench is a dense forest of connecting rods.
- **R111 (Y, slight).** Y: the vise and the bench top carry texture and soft shadow, and the
  parts under the bench are visible in the dark. X: the vise has a thin bright edge rim (a CG
  outline look), and the under-bench space is flatter. **Y-side tell:** a glaring lamp shade at
  top left. Both: the pale near man from behind (D192) and the open, bright hall; the plate is
  dark machinery almost edge to edge.
- **R112 (X, slight).** The reverse of R111: X has the grained vise with soft shadow, a darker
  bench and lit shade undersides. Y has the edge-rimmed vise and the lighter, flatter
  bench. Both: the same pale near man in apron and braces, a tidy bench, and a regular roof
  with pulleys. The plate has a cluttered bench of rods and caps and darker, varied men.

## Top 5 things that still make both sets look CG

Ranked by how much of the frame and of the first impression each accounts for. All five are
in both sets; the renderer changes none of them materially.

1. **People: uniform, clean, mannequin-like (about 30 to 50 % of the frame in R001, R108,
   R111, R112, R110).** One cap family at one lean, one costume (white shirt, braces, apron)
   repeated, smooth faces and hands with no stubble, sweat or dirt, cloth without weight or
   creases, everyone frozen sharp. The plates show dark, varied, worn clothing (knitted caps,
   striped jackets, dark coats), moustaches, and motion blur on working hands. The pale near
   man (R111, R112) and the pale centre man (R003) are the single brightest shapes in their
   frames. This is the first thing the eye lands on in every view.
2. **Tidy, sparse benches and regular repetition (about 20 to 30 %).** Parts sit in neat,
   spaced groups (R110, R111, R112, R003); flywheel stacks, lamps, pulleys and posts repeat on a
   perfect grid (R004, R108, R111). The plates are dense tangles of rods, caps, tools,
   rags, belts and drop cords, with nothing on a grid.
3. **Bright, open, evenly lit depth (about 20 to 40 % in the deep views R004, R108, R110,
   R111, R112, R002).** The far hall is legible and evenly lit all the way back. In the plates the
   background drops into near-black within a few bays, with only a few blown highlights. The
   better renderer darkens cavities near the camera but does not change this far-field
   impression.
4. **Clean materials: plank floors and metal (about 15 to 25 %).** The plank floors are clean and
   regular with no oil, swarf or wear paths. The parts are clean and pale (R001 flywheel discs
   read as plaster). The grime that does exist shows as a tiling dot pattern (R001 Y). The
   plates' floors and bins are dark, oily and broken up.
5. **Optics and print (whole frame, low intensity).** A uniform blur and fine, even grain
   instead of a period lens: no halation round the windows and lamps, no edge fall-off, no motion
   blur, no depth-of-field gradient, and a clean tone curve with mid-greys where the plates have
   crushed blacks and chalky whites. R001's plates are sharp where the NARA print has strong
   local contrast; R002's are so blurred that the rubric cannot see the scene.

## Highest-value fixes (ranked, per role; from this test only)

**Chief architect**
1. Read this as "assets are the ceiling" under D208: neither renderer lifts the rubric
   above about 2. Put the step-change effort on people and clutter before more renderer
   work.
2. If the path trace is kept for a still "photo" mode, its gain is cavity and contact
   shading (about +0.25 lighting, +0.13 materials). That is worth having, but it is not a step
   change.

**Crowd builder**
1. Costume and headwear variety to the plates' mix (dark jackets and coats, knitted and soft
   caps, fewer white shirts and aprons), with dirt and creases.
2. Faces and hands: stubble, moustaches, grime, and less smooth skin.
3. The pale near man (R111, R112) and the pale centre man (R003): darker dress.

**Machinery / environment**
1. Bench and bin density to the plates (rods, caps, tools, rags, oily parts), irregular
   placement.
2. Break the grids: stack heights, lamp and pulley spacing, posts.

**Lighting and materials**
1. Far-field darkness: let the hall fall off to near-black within a few bays, as the plates do.
2. Floor and part wear (oil, swarf, wear paths); darker, oilier parts; remove the tiling dot
   grime pattern (R001 sheet and bins).
3. Print step: halation, motion blur on moving hands, a harder tone curve (deep blacks).

## What is uncertain or not done

- **Repeatability** of my rubric is estimated (about ±0.2), not measured. The X/Y gap (0.07)
  is inside it. The per-line gaps are made of two to four half steps over eight views.
- **R002 and R003:** I prefer Y slightly but scored them equal; the differences sit below a
  half step.
- **Scale drift:** I could not view round 19's renders (to keep this blind), so the
  calibration to round 19 rests on its written scores and notes. Both sets land within
  0.04 of round 19's 1.98, which suggests the scale held.
- **Which renderer is which:** not known to me. The preferred plate in each view shows the same
  family of traits (contact shadow, dark cavities, bounce on lamp undersides), so the 7 to 1
  split probably reflects one renderer winning, assigned to Y 7 times and to X once by the
  draw. That is an inference from appearance, not a check of the key.
- **Not a blind "which is real" test:** checklist 4 b was not run, and the fool rate is not
  affected. I state only that I would not have been fooled by either plate.
- Rough token use: about 110k (Opus 5.5).

## Lead's addendum: unblinding (written after the critic's report, by the chief architect)

The key (random per view): R001 Y=PT, R002 Y=PT, R003 Y=PT, R004 X=PT, R108 X=PT,
R110 Y=PT, R111 X=PT, R112 Y=PT. PT is the Cycles path trace, RT the browser.

| View | PT mean | RT mean | Preferred plate |
|---|---|---|---|
| R001 | 2.08 | 1.92 | PT (clear) |
| R002 | 2.00 | 2.00 | PT (slight) |
| R003 | 1.92 | 1.92 | PT (slight) |
| R004 | 2.08 | 2.25 | RT (clear) |
| R108 | 1.92 | 2.08 | RT (clear) |
| R110 | 2.00 | 1.92 | PT (clear) |
| R111 | 1.75 | 1.83 | RT (slight) |
| R112 | 1.92 | 2.00 | RT (slight) |
| **Mean** | **1.96** | **1.99** | PT 4, RT 4 |

The critic's guess that "one renderer won" does not hold: the preferred plate is PT in
four views and RT in four. The traits the critic liked (contact shadow, dark cavities,
bounce on lamp-shade undersides) appear in whichever plate scored better, and that was not
always the same renderer. Neither renderer lifts the rubric above about 2. Ruling: D215.
