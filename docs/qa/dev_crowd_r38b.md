# Dev comparison crowd r38b: blind X/Y plate critique (not a numbered QA round)

QA critic (Opus 5.5), 2026-12-21. I built none of the work scored here. Not committed.

## What I read and opened

- Read: `CLAUDE.md`, `docs/quality_checklist.md` section 4, `docs/qa/round-19.md` (check 4 and the critic's notes, stopping before any lead's addendum), and `photoFile` / `photoCrop` in `world/cameras/R00x.json` and `R1xx.json`.
- Not opened: `docs/status.md`, `docs/decisions.md`, any key folder (`cr2key/`, `crkey/`), `renders/dev/crowd/`, `.claude/worktrees/`, `eval_private/`, `docs/predictions/`, and the two research files named in the brief.
- Images: the 18 plates in `scratchpad/cr2blind/plates/`; the period photos cropped to `photoCrop` (made with `sips` into `scratchpad/crit38b/ref/`); and 1:1 crops of the same region from X and from Y (`scratchpad/crit38b/crops/`). I viewed each image on its own. I made no composites, no pixel statistics, no diffs, and I did not look at file metadata or sizes.
- No browser, Blender, scorer or vitest.

## Method

This follows checklist 4a: a rubric of 1 to 5 on six lines, scored against the matched period photo, with round 19's strictness (photo mean 1.98) as the anchor. Each plate was judged on its own. Then I compared X and Y region by region, using 1:1 crops of the people.

Scoring rule: a rubric line moves by half a step only where the X/Y difference is **clear or larger**. A slight preference is noted but does not change the score. Apart from the people, every line got the same score on X and Y: by eye, geometry, materials, lighting, props and the floor are the same in every pair.

Checklist 4b (photo vs render, which is real) and 4c (the tour) are not part of this task. Both plates in each pair are renders, so there is no fool rate.

## Summary over the 8 matched views

| Line | X | Y |
|---|---|---|
| Geometry | 1.88 | 1.88 |
| Materials | 1.63 | 1.63 |
| Lighting | 1.81 | 1.81 |
| People | **1.50** | **1.50** |
| Props | 1.94 | 1.94 |
| Period | 3.00 | 3.00 |
| **Overall** | **1.96** | **1.96** |

Preferences (which plate looks more like a real photograph): **X 4** (2 clear, 2 slight), **Y 3** (2 clear, 1 slight), **none 1**. There is no net winner. The two plates differ only in how the crowd is dressed: clothing, headwear and tone are assigned differently to the same figures in the same poses. Each assignment brings its own faults, and they roughly cancel out.

**Repeatability:** I estimate about ±0.1 on each view mean and ±0.05 on the overall mean. I expect the four "clear" calls to repeat. The three "slight" calls could flip on a second viewing (roughly a 60 to 70 % chance of the same call). R110's "none" could become a slight call either way.

**C1 (reported separately):** by eye it is the **R108** camera (same roof glazing, pulley row, lamp row and the magneto line receding to the right). **I see no difference between C1_X and C1_Y**, in the full frame or in 1:1 crops of the near group and the mid line. Both match R108_X's crowd: the bare-headed near man in a dark buttoned shirt, the second man with pale braces over a dark coat, and the tall peaked cap on the third man. Scores for both C1_X and C1_Y: 2 / 1.5 / 2 / 2 / 2 / 3 = **2.08**. Preference: **none**.

## Per view

Rubric order: Geometry / Materials / Lighting / People / Props / Period.

| View | X | X mean | Y | Y mean | Preference |
|---|---|---|---|---|---|
| R001_A | 2 / 2 / 1.5 / 1.5 / 2 / 3 | 2.00 | 2 / 2 / 1.5 / 1.5 / 2 / 3 | 2.00 | **Y, slight** |
| R002_B | 2 / 1.5 / 2 / 1.5 / 2 / 3 | 2.00 | 2 / 1.5 / 2 / **1** / 2 / 3 | 1.92 | **X, clear** |
| R003_B | 1.5 / 1.5 / 2 / 1.5 / 1.5 / 3 | 1.83 | 1.5 / 1.5 / 2 / **2** / 1.5 / 3 | 1.92 | **Y, clear** |
| R004_B | 2 / 2 / 2 / 1.5 / 2.5 / 3 | 2.17 | 2 / 2 / 2 / 1.5 / 2.5 / 3 | 2.17 | **X, slight** |
| R108_A | 2 / 1.5 / 2 / 2 / 2 / 3 | 2.08 | 2 / 1.5 / 2 / 2 / 2 / 3 | 2.08 | **X, slight** |
| R110_B | 2 / 1.5 / 2 / 1.5 / 2 / 3 | 2.00 | 2 / 1.5 / 2 / 1.5 / 2 / 3 | 2.00 | **none** |
| R111_B | 1.5 / 1.5 / 1.5 / 1.5 / 1.5 / 3 | 1.75 | 1.5 / 1.5 / 1.5 / **1** / 1.5 / 3 | 1.67 | **X, clear** |
| R112_B | 2 / 1.5 / 1.5 / **1** / 2 / 3 | 1.83 | 2 / 1.5 / 1.5 / 1.5 / 2 / 3 | 1.92 | **Y, clear** |
| C1 (= R108) | 2 / 1.5 / 2 / 2 / 2 / 3 | 2.08 | 2 / 1.5 / 2 / 2 / 2 / 3 | 2.08 | **none (no difference seen)** |

### R001_A (NARA magneto line, 1913). Y, slight

- **Clothing and tones.** Near man: a pale shirt with braces in both. In X he wears a pale apron bib. In Y the bib is gone, his left brace hangs as a long loose dark strap down past the waist, and a dark triangular **flap** hangs at his hip. Fourth man: in X a dark vest over pale rolled sleeves, with upper arms so smooth and muscled that the **sleeves read as bare skin**. In Y he wears a dark long-sleeved work shirt with a belt. Fifth man: in X a pale shirt with braces and apron; in Y a dark shirt or jacket. Overall, Y's middle row is darker and more varied, which is nearer to the photo's mostly dark coats, vests and knit cap. X's row reads as a run of pale shirts.
- **Headwear.** In X, every visible head wears the same flat cap. In Y, the far row adds a derby and a soft brimmed hat among the caps. No bare heads in either.
- **Faces and hands.** The same in both: hard-lit, mask-like faces with heavy brows on the near pair. Hands pale and smooth. In the far row, forearms and hands read as pale sausage shapes.
- **Verdict.** Y's darker, more varied row and its extra hat shapes outweigh the new flap on the near man, but only just.

### R002_B (magneto line, west end). X, clear

- **Clothing and tones.** Near man: in X a pale long-sleeved shirt with a dark strap at the chest, a belt and dark trousers; it reads as a shirt. In Y, the torso and upper arm **read as bare, muscled skin**, with pale apron straps over it and a loose apron panel hanging at the hip. The man opposite him across the line: in X a dark coat; in Y **sleeveless or bare-shouldered (skin)**. At the left edge, Y shows a bare upper body; X shows a dark figure. The man at about x 930: in Y a dark sleeveless vest with bare pale arms.
- **Headwear.** The same in both (the near man's flat cap).
- **Faces and hands.** No difference seen.
- **Verdict.** Y puts four "shirts reading as skin" in a frame whose photo shows coats and aprons. People line 1.5 for X, 1 for Y.

### R003_B (magneto line, middle). Y, clear

- **Clothing and tones.** Left group: in X, the first two men wear braces over tops that **read as bare torsos**. In Y the first man wears a dark jacket; the second still has braces over skin-like pale. Near-left man: in X a dark vest over pale sleeves; in Y a mid-grey long-sleeved shirt with a belt. Centre man (the geared driver): in X a white shirt and apron with dark **bands** across the sleeve and upper arm; in Y a dark jacket, so he is no longer the brightest shape in the centre. Man behind, centre right: in X crossed braces on a smooth pale back that reads as skin; in Y a pale collared shirt without braces. The near-right man (pale shirt, crossed braces, apron) is the same in both.
- **Headwear.** Flat caps on most men in both. The near-right man is bare-headed in both, his hair reading as a smooth dark shell.
- **Faces and hands.** No difference seen.
- **Verdict.** Y's darker garments and fewer skin-reading tops are closer to the photo (dark clothes, pale aprons). People line 1.5 for X, 2 for Y.

### R004_B (magneto line, east end, flywheel stacks). X, slight

- **Clothing and tones.** Left bench man: in X a pale shirt; in Y a dark jacket. Line, right side: in Y the man at about x 780 **reads as shirtless (bare torso)**, and the next man wears a sleeveless vest with pale bare arms. In X these men wear dark coats, one with a pale apron string. Far left: a pale man in X, a dark one in Y.
- **Headwear.** The near line man wears a **bowler** in X and a flat cap in Y. The bowler is plausible for 1914, though unusual on a bench worker.
- **Faces and hands.** No difference seen at this distance.
- **Verdict.** Y's bare torso shows at mid distance. Small at plate scale.

### R108_A (magneto team work). X, slight

- **Clothing and tones.** Near-left man: in X a dark buttoned shirt; in Y a dark vest whose edge is a **jagged white band** running diagonally across the chest (the shirt shows through with a torn-looking edge), plus broad bright pale sleeves. Second man: in X pale braces over a dark coat (braces over a jacket look odd); in Y a dark vest over a pale shirt. Middle of the line: in X the pale-shirted man is followed by a dark sleeveless figure whose **arms read as skin**; in Y the pale man has braces and a waistband and the next man wears a dark long-sleeved coat. Y has more pale cloth in the near group, so it is further from the photo's dark jackets.
- **Headwear.** Near-left man: in X **bare-headed**, with close hair that reads as a dark skull-cap shell; in Y a flat cap. Third man: a tall peaked cap in X, a flat cap in Y. Fourth man: bare-headed in X, a soft felt hat in Y.
- **Faces and hands.** The same in both: the near man's face is a hard-lit mask with a heavy brow. Hands are pale, with splayed, claw-like fingers.
- **Verdict.** Y is better in the mid line, but its near man's jagged band is in the largest figure in the frame. Net slight to X.

### R110_B (piston-rod bench, looking east). None

- **Clothing and tones.** Near man, seen from behind: a pale shirt with braces in both. In X the braces join at a hard, geometric **U-shaped yoke band** around the collar; in Y they run straight and look cleaner. Second man on the left: in Y a sleeveless top with **pale bare arms**; in X a dark vest and coat. Background left: in X pale shirts; in Y crossed braces and an apron. Right side: the first man has a pale shirt and braces in X and a dark shirt in Y; the second man gains braces in Y.
- **Headwear.** Three bare heads (near man, left man, right-edge man) are the same in both. **Their hair reads as a smooth, dark, rubbery helmet with a hard hairline** and a ragged pale edge at the collar.
- **Faces and hands.** No difference seen.
- **Verdict.** X's yoke band and Y's bare arm cancel out.

### R111_B (piston-rod north bench, view 1). X, clear

- **Clothing and tones.** Near-left man from behind: a pale shirt and apron in both. X has the collar yoke band; Y has crossed braces. Near-centre man: in X a pale shirt with crossed braces; in Y a dark vest over pale sleeves, with a **jagged shirt edge at the armhole**. Right men: in X one dark, one pale; in Y both dark. Background: in Y a vest with pale bare arms at the left; in both, a bent man carries a pale lump on his shoulder.
- **Headwear.** Near-centre man: in X **bare-headed** (smooth dark hair shell with a hard hairline over the ear); in Y a **distorted, pointed cap**, a tall forward-pointing gnome-like shape. Even at plate scale it is the strongest wrong shape in the frame. The near-left man's flat cap reads, from behind, as an oversized disc in both.
- **Faces and hands.** No difference seen.
- **Verdict.** Y's cap is a glaring geometry fault on a near figure. People line 1.5 for X, 1 for Y.

### R112_B (piston-rod north bench, view 2). Y, clear

The figures here are the same as R111's, seen from the second camera, and the dressing swaps sides: the pointed cap is in R112_X, where it was in R111_Y.

- **Clothing and tones.** Near-left man: in X crossed braces and an apron; in Y a pale shirt with a collar band and apron strings. Near-centre man: in X a dark vest over pale sleeves; in Y a pale shirt with braces. The man behind the near-left man: in X a pale shirt with braces and his face visible; in Y he **reads bare-chested (skin)**. Background pair: in X one dark shirt and one pale shirt with braces; in Y **braces over smooth muscled backs that read as bare skin**. Right: dark jackets in X; a pale shirt at the far right in Y.
- **Headwear.** Near-centre man: in X a **huge, bulbous, vase-shaped cap**, the worst single fault in either set; in Y bare-headed (dark hair shell, hard hairline).
- **Faces and hands.** No difference seen.
- **Verdict.** X's cap outweighs Y's skin-reading backs. People line 1 for X, 1.5 for Y.

## Faults common to both plates (unchanged by this change)

1. **Shirts that read as skin.** Smooth, unwrinkled pale tops with braces over them, on muscled torsos, show up in both sets (R003, R110, R112, R108). Which figures carry them changes between X and Y; the number does not drop.
2. **Bare heads.** Hair is a smooth dark shell with a hard hairline and a ragged pale collar edge (R110 ×3, R111, R112, R108). There is no strand, parting or highlight.
3. **Headwear.** Flat caps dominate. Seen from behind they are oversized discs (R111, R112 near-left). The distorted peaked or pointed cap appears in one plate of each R108, R111 and R112 pair.
4. **Faces and hands.** Faces are hard-lit masks (R001 near pair, R108 near man). Hands are pale with splayed, claw-like fingers (R108). Far-row forearms read as pale sausage shapes (R001).
5. **Garment bands and flaps.** There is a hard U-shaped yoke band at the collar (R110, R111, R112), a jagged vest edge (R108, R111, R112) and a loose dark strap or flap (R001 Y).
6. **Outside the people (identical in X and Y):** clean, evenly lit plank floors; tidy benches; regular roof and lamp grids. These are the round-19 tells. Neither plate changes them.

## Guardrail notes

I made no source or parameter check in this task, since only images were in scope. I found nothing about leakage or tuned inputs. Under D217 ruling 2, the notes above describe faults and propose no target taken from the photos.

## Uncertain

- I judged by eye on 1600 px plates. At this tonal level, some tone calls (shirt versus skin) are judgement calls.
- "Slight" preferences rest mostly on one or two figures. Their repeatability is modest.
- C1: I saw no difference. A difference below what the eye can see at 1:1 in the regions I cropped cannot be ruled out, since I cropped the near group and mid line, not every pixel region.

## Lead's addendum: unblinding (by the chief architect, after the report)

**Key.** The branch was X in R002, R004, R108, R110 and R111, and Y in R001, R003 and R112. C1 was two copies of the branch R108 plate. The critic saw no difference within C1, so the control held.

**Preferences.** The branch was preferred in 7 of the 7 views with a preference; R110 had none.
- Clear: R002, R003, R111, R112.
- Slight: R001, R004, R108.

**Per-build means:** branch 1.98, main 1.94 (people line about +0.1).

**Faults:**
- The worst caps were main's: the vase cap and the pointed cap.
- So were the four bare-skin figures in R002.
- Branch faults left:
  - the loose brace with a hip flap (w2, R001);
  - the skull-cap hair (R108);
  - the U yoke band (R110);
  - braced backs that read as skin (R112);
  - one bowler on a line worker (R004).

**Calibration note.** Both sets scored lower than in r38 round 1 (1.96 against 2.00). This critic was blinded more tightly (no status.md, no addenda), and its scale is stricter. Only differences within one test are compared.

Ruling: D233.
