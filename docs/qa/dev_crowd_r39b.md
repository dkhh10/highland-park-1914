# Dev blind critique: crowd r39b (X/Y build pairs)

Critic: independent blind development critic (Opus 5.5). Method: D222 as tightened by D229 r4, as relayed in the brief.
I did not read the barred material: status.md, decisions after D216, other dev_ QA files, key folders, renders/dev, worktrees, and git history or branches.
Input: `/private/tmp/claude-501/s/702063390616/scratchpad/blind_r39b/` V1..V9, X and Y per view. I viewed every image on its own. I made close crops (single image each, no composites) in `/private/tmp/claude-501/s/702063390616/scratchpad/r39b_crops/`.
I also ran a numeric X-vs-Y pixel difference per view. I used it only to find where to crop, and I did not view it as an image.

## Measured facts about the inputs

- **V3_X and V3_Y are byte-identical** (md5 `2098e61b...`). **V7_X is also byte-identical to them.** So V3 is no contrast at all, and V7 is the only view where that camera differs.
- In every other view, X and Y differ only in the men. The building, props and lighting are pixel-equivalent. The changed areas are caps, faces, napes and shirt folds.
- Differences are small in V2, V4, V6 and V9 (under about 1,600 px changed by more than 24 grey levels). They are larger in V1, V5, V7 and V8.

## Rubric

Check-4 sub-scores, 1 to 5 (half points used to separate close pairs):
- G = geometry and proportions
- M = materials and wear
- L = lighting and atmosphere
- P = people (count, clothing, posture, activity)
- Pr = props and clutter
- Pe = period correctness

Mean = mean of the six sub-scores.

| View | X: G / M / L / P / Pr / Pe | X mean | Y: G / M / L / P / Pr / Pe | Y mean | Preference (confidence) |
|---|---|---|---|---|---|
| V1 | 3 / 2.5 / 3 / 2 / 3 / 3 | 2.75 | 3 / 2.5 / 3 / 2.5 / 3 / 3 | 2.83 | Y (65%) |
| V2 | 3 / 3 / 3 / 2.5 / 3 / 3.5 | 3.00 | 3 / 3 / 3 / 2.5 / 3 / 3.5 | 3.00 | no preference (50%) |
| V3 | 3.5 / 3 / 3.5 / 2.5 / 3.5 / 3 | 3.17 | 3.5 / 3 / 3.5 / 2.5 / 3.5 / 3 | 3.17 | identical images, no preference |
| V4 | 3.5 / 3 / 3 / 2.5 / 3.5 / 3.5 | 3.17 | 3.5 / 3 / 3 / 2.5 / 3.5 / 3.5 | 3.17 | no preference (50%) |
| V5 | 3 / 2.5 / 2.5 / 1.5 / 3 / 2.5 | 2.50 | 3 / 3 / 2.5 / 2 / 3 / 2.5 | 2.67 | Y (65%) |
| V6 | 3 / 2.5 / 2.5 / 2 / 3 / 3 | 2.67 | 3 / 2.5 / 2.5 / 2 / 3 / 3 | 2.67 | no preference (55% Y) |
| V7 | 3.5 / 3 / 3.5 / 2.5 / 3.5 / 3 | 3.17 | 3.5 / 3 / 3.5 / 3 / 3.5 / 3 | 3.25 | Y (75%) |
| V8 | 3 / 2.5 / 2.5 / 1.5 / 3 / 2.5 | 2.50 | 3 / 3 / 2.5 / 2 / 3 / 2.5 | 2.67 | Y (60%) |
| V9 | 3 / 3 / 2 / 2.5 / 3 / 3.5 | 2.83 | 3 / 3 / 2 / 2.5 / 3 / 3.5 | 2.83 | no preference (55% Y) |
| **Mean** | | **2.86** | | **2.92** | Y in 4 views, X in 0, none in 5 |

Every image is below the 3.5 pass line on its own.
None of the 18 images would fool me as a period photo. The men give it away in every view that has a man in focus.

## Fault lists

### V1 (magneto line, low camera, men at the bench)

**Both:**
- Hands are pale stiff claws with fused or spiky white fingertips.
- Left man's hair is a dark skull-cap block with a hard stepped hairline. His ear sits flat against the head as a pale blob with a dark gap.
- Faces read as pale masks with drawn eye outlines.
- Shirts are smooth and plastic, and the white-shirted man's torso is pillow-like with no folds.
- Neighbouring men interpenetrate: arms pass into the next man's body, and the third and fourth men's heads and shoulders are fused.
- A pale angular patch near the third man's chest and hand reads as a tear.

**X only:**
- Left man's face has heavy dark crease lines across the cheek and mouth that read as cracks or a mask seam. The mouth is distorted.
- Third man's cap crown rises to a point (cone or hood shape).
- Second man's cap band is barely visible.

**Y only:**
- Face creases are lighter (still a mask).
- Cap crowns are rounded. The second man's cap has a visible dark band.

### V2 (magneto line from behind, braces man foreground right)

**Both:**
- Braces man's nape has a jagged pale frill ring at the collar, like a torn paper edge.
- A bright vertical stripe runs down the back of his neck.
- His ear is a pale blob that looks detached.
- His hair is a dark cap-like mass.
- The braces end at the apron strings, with no visible attachment to the trousers.
- Left-centre man holds a pale hand flat against his face or ear.
- Back-row figures are low detail.

**Differences:**
- X and Y differ only by a few pixels in the brace crossing and a back-row sleeve (Y shows one pale hanging sleeve top-left).
- I see no quality difference.

### V3 (magneto line, high-detail close camera): X and Y identical

**Both:**
- Front man's face has deep dark lines round the eyes, cheek and mouth. The mouth is twisted, and the face reads as a cracked mask.
- Caps are oversized, beret-like black discs, uniform across the whole line.
- Cap peaks show as pale wedge shapes under the crown.
- Hair below the cap behind the ear is a hard black block.
- Second man has a black angular patch on the lower shirt front that reads as a hole or brace-end flap.
- The front man's single brace runs over the shoulder and vanishes.
- Shirts are very bright with little texture.
- The far line is a row of near-identical poses, with drill handles held by pale hook hands. Bodies and caps overlap and interpenetrate.

### V4 (wide aisle view, small figures)

**Both:**
- A man left of centre reads as shirtless: pale skin-like back, no seams or collar.
- He and the next man overlap, with heads touching and bodies merged.
- The bowler-hat man's hand is a pale slab.
- Distant figures are soft blobs.
- I see no X/Y difference at viewing scale (changes are a few pixels in far caps).

### V5 (bench line from behind, two men foreground)

**Both (severe):**
- Left man's cap is a huge flat disc far wider than the head.
- The back of his head is a flat dark mass with a jagged white stepped edge at the nape, which reads as a torn white patch.
- His ear is a broken pale blob.
- His collar is a faceted polygon ring with straight segments.
- Centre man's head is a flat-topped faceted dark "flowerpot" shape with a straight top edge. He has no visible collar; the shirt runs straight into the neck.
- There is a black slot between the arm and torso at the left man's waist.
- Background men have caps and shoulders merging.

**X only:**
- Left man's cap brim is wider still.
- Shirts are smooth with no folds.
- The centre man's ear has dark hard contours.

**Y only:**
- The cap is slightly narrower.
- Shirts carry fold creases at the armpit and elbow, which reads more like cloth. Some creases are thin dark streaks.
- The centre man's ear is softer.

### V6 (line from above and behind, braces man foreground)

**Both:**
- Foreground man's head is a featureless dark rounded block with no hair detail, cap edge or brim.
- His collar is a faceted polygon band.
- His braces are flat untextured stripes, and his shirt is white with no folds.
- A dark mangled hand or arm blob clips through his right shoulder.
- A dark vertical line runs down beside his neck.
- Right man's hair is a dark helmet with a hard hairline. His ear has a dark contour.
- Cap brims are flat discs.

**X only:**
- The dark line beside the neck is stronger.
- The cap brim on the right-centre man is slightly wider.

**Y only:**
- Slight fold creases appear on the right sleeve.
- The difference is marginal.

### V7 (same camera as V3; X is byte-identical to V3)

**X:**
- Same faults as V3. The front man's face has dark crack-like lines at the eye corners, under the eye and along the nasolabial fold, and the mouth is distorted.

**Y:**
- Front man's face is smoother, with the eyes more readable and far fewer black lines. It is still mask-like.
- Remaining faults are shared with X: oversized black cap with hard silhouette; ear with dark crevice; black hair block behind the ear; pale wedge cap peak on the second man; black angular patch on the second man's shirt; identical caps and poses along the line; bodies interpenetrating.

### V8 (bench line from behind; same men as V5 from a closer angle)

**Both (severe):**
- Left man's disc cap is oversized.
- The hair at his nape is a flat dark block with a hard horizontal step.
- His collar is a faceted polygon ring.
- His ear is a pale blob.
- The man beyond him has his head pressed into the left man's shoulder and reads as bare-shouldered.
- Centre man has a flat-topped "flowerpot" head and an ear with a dark contour.
- The centre man's shirt-tail and waist edge is jagged, with a notch above the trousers.
- There is a black gap between arm and torso.

**X only:**
- The cap is wider.
- Shirts have fewer creases.

**Y only:**
- The cap is narrower.
- Shirts have elbow and armpit creases. At the left man's armpit, the creases are very dark ink-like streaks that read as scratches.

### V9 (worker at the bench beyond a foreground stand; man out of focus)

**Both:**
- The man is very soft, and the face is hidden under the cap.
- The shirt reads close to bare skin or a vest, with no seams or collar detail visible.
- The brace front is a short dark rectangle that ends mid-chest, with no visible run to the trousers.
- Hair under the cap is a black blob.
- The foreground is very dark and detail is lost.

**Differences:**
- Y has faint creases on the back. Otherwise the images are the same.

## Top faults, ranked by visual damage

1. **Heads from behind:** a flat dark hair or skull block with a hard stepped hairline. There is a jagged white torn-looking edge at the nape, a pale blob ear, and in V5, V6 and V8 a flat-topped "flowerpot" head. Present in both builds.
2. **Caps:** oversized flat discs, beret-like and uniform across the crowd. Some peaks render as pale wedges, and one crown in V1 X is pointed. Y's caps are somewhat smaller, but the fault remains in both.
3. **Collars:** faceted polygon rings in V5, V6 and V8, and a jagged frill at the nape in V2. Present in both.
4. **Faces:** pale masks with drawn eyes. X adds dark crack-like crease lines and twisted mouths (V1, V7, and V3 identical to V7 X). This is the clearest X/Y difference, in Y's favour.
5. **Hands:** pale stiff claws and slabs with fused fingertips (V1, V3/V7, V4, V6).
6. **Holes, tears and black patches:**
   - black angular patch on a shirt front (V3/V7)
   - black slots between arm and torso (V5, V8)
   - dark hand blob clipping through a shoulder (V6)
   - pale tear-like patch on a chest (V1)
7. **Clipping between men:** heads and bodies merge in V1, V4, V7 and V8, and the far line repeats poses.
8. **Garments:** shirts are smooth and plastic, and some read as bare skin (V4, V8, V9). Braces end at the apron or mid-chest with no join to the trousers (V2, V9). Shirt hems are jagged (V8). Y adds fold creases, which helps, but some creases are ink-dark streaks (V8, and to a lesser degree V5).

## Uncertain or not verified

- Half-point differences are within my repeatability. Only V7 (and to a lesser degree V1) shows a difference I would bet on.
- V3 carries no information: the images are identical. I cannot say whether that was intended.
- I did not judge sub-areas outside the men because they are pixel-equivalent between X and Y.
- Rough token use: about 120k input (mostly images), about 8k output.

## Lead's addendum (unblinding; not for later blind critics)

Key: V1 R108 X=main; V2 R003 X=branch; V3 control (identical, R001 main; found identical); V4 R004 X=branch; V5 R111 X=main; V6 R110 X=main; V7 R001 X=main; V8 R112 X=main; V9 R002 X=main.

Result: crowd-r39b preferred in 4 views (R108, R111, R001, R112), main in none, no preference in 4. Means: branch 2.89, main 2.82 (+0.06, within ±0.2: no rubric progress claimed). No regression named against the branch except ink-dark crease streaks on some shirts (R112, slightly R111). See D242.
