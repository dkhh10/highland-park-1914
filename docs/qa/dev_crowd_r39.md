# Dev crowd critique r39 (blind, D222 method as tightened by D229 r4)

Critic: independent blind critic (Opus). Date: 2026-12-21.
Input: `scratchpad/blind_r39/` with 9 views, V1..V9, each as Vn_X.png and Vn_Y.png. The X/Y assignment is randomised per view, so the X column is not one build.
Method: I opened every image on its own with Read, then looked at crops of the faces, heads, necks and hands at 2 to 3x (single-image crops, no composites). I read only CLAUDE.md and the check-4 rubric in docs/quality_checklist.md. I read nothing that names or identifies the builds.

Rubric (check 4a), 1 to 5 per criterion: G = geometry and proportions, M = materials and wear, L = lighting and atmosphere, P = people (count, clothing, posture, activity), Pr = props and clutter, Pc = period correctness. Mean = mean of the six. Half points are used. In most views X and Y differ only in the men's heads and necks, so the two scores usually differ only on P (and Pc in V3).

Identity check: I hashed the files (md5). **V9_X and V9_Y are byte-identical, and both are byte-identical to V4_X.** Visually V9 is also identical. All other pairs differ.

## Per-view table

| View | X: G/M/L/P/Pr/Pc | X mean | Y: G/M/L/P/Pr/Pc | Y mean | Preference | Confidence |
|---|---|---|---|---|---|---|
| V1 | 3/3/3/2/3/3 | 2.83 | 3/3/3/2.5/3/3 | 2.92 | Y | 60% |
| V2 | 3.5/3/3/3/3.5/3.5 | 3.25 | 3.5/3/3/2.5/3.5/3.5 | 3.17 | X | 65% |
| V3 | 3.5/3/3.5/2.5/3.5/3 | 3.17 | 3.5/3/3.5/2.5/3.5/2.5 | 3.08 | X | 60% |
| V4 | 2.5/2.5/2.5/2/3/2.5 | 2.50 | 2.5/2.5/2.5/1.5/3/2.5 | 2.42 | X | 65% |
| V5 | 2.5/2.5/2.5/2/3/2.5 | 2.50 | 2.5/2.5/2.5/2/3/2.5 | 2.50 | X (slight) | 55% |
| V6 | 3/2.5/2.5/2/3/3 | 2.67 | 3/2.5/2.5/1.5/3/3 | 2.58 | X | 65% |
| V7 | 3/2.5/2.5/2.5/3/3 | 2.75 | 3/2.5/2.5/2.5/3/3 | 2.75 | X (slight) | 55% |
| V8 | 3/2.5/2/2.5/3/3 | 2.67 | 3/2.5/2/2.5/3/3 | 2.67 | Y (slight) | 55% |
| V9 | 2.5/2.5/2.5/2/3/2.5 | 2.50 | identical | 2.50 | none (identical) | n/a |

Preference count: X in 6 views (V2, V3, V4, V5, V6, V7), Y in 2 (V1, V8), none in 1 (V9). Because X/Y is randomised per view, this count says nothing about which build wins. Whoever holds the key has to map it.
All per-view differences are small, at most 0.1 on the mean. No image reaches the 3.5 pass level of check 4. The best is V2 at 3.25.

## Fault lists per view

### V1 (magneto line, row of men in caps, dim)
Both:
- Hands are pale and oversized, like mittens or blobs, and much lighter than the forearms and sleeves.
- The front-left man's hair is a smooth helmet-like shell with a hard hairline, and he has no visible collar.
- The man in the white jacket in the middle distance has no readable head or cap: it merges into a dark mass.
- There is a white crescent patch on the peak of the cap of a man further down the line.
- Overall the frame is very dark. The upper half is crushed to near-black, apart from the skylights.

X only:
- The front-left man's face is dark, heavily creased and blotched around the eyes and mouth, so it reads as a rubber mask.
- The third man's cap has a pointed, cone-like crown.

Y only:
- The second man's cap has a hard dark band with a thin pale line below it where the band meets the peak.
- Otherwise the faces are smoother. Preferred for the front-left face and the rounder third cap.

### V2 (wide view of benches and lines, many men mid-distance)
Both:
- One man in a dark coat has a sharp white band across his waist.
- The bowler-hat man's hands are pale and stick-like.
- The white shirts at the left bench are flat and have no folds.
- The figures are small, so the faces cannot be read.

X only:
- The third man in the right group shows a narrow bright vertical strip at his chest or arm.

Y only:
- The same spot is a **large bright white oval patch**, balloon-like, between the third and fourth men of the right group. It is the most visible fault in the pair.
- The white-shirt man at the left bench has his head bowed with no face showing (pose difference, not a fault).

### V3 (close view along the magneto line, front men in braces)
Both:
- The caps are large and beret-like and sit on top of the heads. In the middle group, caps of neighbouring men intersect each other.
- The faces are mask-like, with painted-looking dark creases at the brows and nasolabial folds.
- The second man's shirt shows the chest muscle relief, as if painted onto the body.
- A dark wedge of hair or cap behind the first man's head is detached from any head.
- The drill operators show five near-identical pale forearm shapes floating at the same height, a repeated pose.
- The distant faces are dark blobs.

X only:
- There is a **thin bright seam line at the ear or temple** of both front men.

Y only:
- The caps are taller and puffier, more tam-like, which raises the Pc score.
- The front man's cheek shows **faceted polygon shading**: a triangular flat facet.
- No ear seam lines.

### V4 (bench line from behind, two foreground men in white shirts)
Both:
- The front-left man's cap is an oversized flat disc floating around his head, like a sombrero, not seated on it.
- His back hair is a flat matte dark block.
- His shirt yoke seam is a faceted polygon line.
- The second front man's head is a flat dark fez- or helmet-shaped shell with a straight hard edge and no cap peak.
- The second man's ear is a crumpled pale patch.
- The shirt hem at that man's waist is stepped or sawtooth where it meets the trousers.
- The shirts are flat white with almost no folds.

X only:
- The front-left man has a sawtooth lower edge on the hair block and a white gap between the hair and the collar.
- The ear patch on the second man is small.

Y only:
- The front-left man's white collar and neck rise higher, and **a larger white jagged patch spreads at the ear and nape**.
- On the second man **the pale ear patch extends up into the hair**.

### V5 (same bench from another angle)
Both:
- The front-left man has an oversized floating disc cap and a flat dark hair block. The man behind him reads as bare-torsoed: his skin-coloured upper body shows no shirt, and his head intersects the front man's shoulder.
- The braces man's head is a flat dark dome with no hair texture and no cap peak.
- The braces man's ear is pale and crumpled with dark speckles, and **a pale spike sticks out like an elf ear** behind it.
- There is no shirt collar band: the neck merges into the shirt.
- The yoke seam is a polygon line.

X only:
- The hair block has a sawtooth lower edge.
- The ear patch is smaller.

Y only:
- The ear patch on the braces man is larger and intrudes above the ear into the hair.
- The front man's collar is smoother.

### V6 (looking down the bench, foreground man seen from behind)
Both:
- The foreground man's head is a tall flat-topped block like a bucket or fez, with ragged white fragments at both sides where the ears should be.
- The man on the right edge has a dark dome head with a white ear patch.
- The cap of the man in a light shirt is a large tilted disc that floats off the back of his head.
- The bare hands are pale.
- Most of the frame is near-black, and the dark jackets merge into the background.

X only:
- The foreground man has a small jagged white edge at the nape.
- The mid-left man has a **pointed, hood-like peak** on his hair dome.
- The right-edge man's head outline is faceted, close to hexagonal.

Y only:
- The foreground man has **a wide shredded white band across the nape**, the largest torn patch in the set.
- The light-shirt man shows a pale skin patch behind the ear under the cap.
- The mid-left man's dome is rounder, which is better than X.

### V7 (magneto bench, men from behind and a drill operator)
Both:
- The front-right man has a bare dark hair dome, a folded neck band and a white vertical sliver at the back of his collar.
- The drill operator's raised arm passes through the region of his chin and face.
- The drill operator's hands are pale blobs with dark holes.
- The frame is dark and low-contrast.

X only:
- The drill operator has **a pale skin patch at the temple under his cap** where hair should be.
- The front-right man's hairline edge is smooth.

Y only:
- The front-right man's **hairline lower edge is scalloped or sawtooth**.
- The drill operator's hair is dark at the temple, which is better than X.

### V8 (portrait-format view over a turntable stand, one man in a cap)
Both:
- The whole frame is heavily blurred, including the foreground stand, so nothing is in focus.
- The background men are illegible pale blobs.
- The man's cap is large.
- The shirt reads correctly, but the face is soft and unreadable.

X only:
- There is a **pale patch behind the ear under the cap**, where the back of the head shows light instead of hair.
- One background head is a pale blob with no dark hair.

Y only:
- The hair behind the ear is dark and the ear is more readable. Otherwise the same.

### V9 (same camera as V4)
- X and Y are identical, byte-for-byte, and also identical to V4_X. The faults are those listed for V4 X.

## Top faults across the set, ranked by how often and how visibly they appear

1. **White torn or jagged patches at the nape, ears and behind the ears**, where hair or skin meets the collar: V4, V5, V6, V7, V8. This is the main thing that separates the two builds in each pair, and it is worse in the non-preferred image in V4, V5, V6 and V8.
2. **Hair as a flat untextured dark shell** with a hard, faceted or sawtooth edge, reading as a fez, helmet or bucket: V4, V5, V6, V7, plus a pointed peak in V6 X.
3. **Caps oversized and floating**, not seated on the head, as flat discs (V4, V5, V6) or tam-like crowns (V3 Y). Caps also intersect neighbours' heads (V3).
4. **Hands pale, oversized and mitten-like**, much lighter than the arms: V1, V3, V6, V7. There are repeated identical arm poses along the drill line (V3).
5. **Faces mask-like**, with painted dark creases (V1 X, V3), faceted polygon shading (V3 Y) and a thin white seam line at the ear (V3 X).
6. **White shirts flat with no folds**, with stepped hems at the waistband (V4) and yoke seams as polygon lines (V4, V5, V6). There is a bright balloon-like white patch in V2 Y and a sharp white waist band on a dark coat (V2).
7. **Clipping**: an arm through the chin or face (V7), a head inside a neighbour's shoulder (V5), and a bare-torso-looking man (V5).
8. **Whole frame out of focus in V8.** Large crushed-black areas in V1, V4 to V7 hide the jackets and background.

## What I did not do or could not verify
- No reference photos were in the set, so check 4b (the fool rate) was not run and does not apply to this dev pair test.
- The scores are a single critic's judgement. The X-to-Y differences are small: no more than 0.5 on any sub-score and no more than 0.1 on any mean. A second critic could reverse V5, V7 and V8.
- I used md5 hashes only to check whether images were identical. I did not try to find out which build is X or Y.

## Lead's addendum (unblinding; not for later blind critics)

Key: V1 R108 X=main; V2 R004 X=main; V3 R001 X=branch; V4 R111 X=main; V5 R112 X=main; V6 R110 X=main; V7 R003 X=branch; V8 R002 X=branch; V9 control (identical, R111 main; the critic found it identical).

Result: main preferred in 5 views (R004, R111, R112, R110, R002), crowd-r39 in 3 (R108, R001, R003). Mean main 2.78, branch 2.77. Within ±0.2: no rubric progress, and a visible regression: white torn patches at the nape, ears and temples are worse on the branch in R111, R112, R110, R003 and R002. See D239.
