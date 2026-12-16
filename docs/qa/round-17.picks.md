# Round 17 blind picks (written before any render, reference photo or key was opened)

Critic: QA critic, round 17 (Opus 5.5). Before writing this file I had opened only
`renders/round-17/blind/P01.png` to `P08.png`, plus one 2.2x enlargement of `P04.png` itself
(`build/qa17/P04_zoom.jpg`, made from the pair image only, both halves, no other file). In this
session I had not opened the round-17 blind key, `pairs.json`, any round-17 or earlier render image,
any reference photograph, any progress snapshot or any `renders/dev/` file, and I did not open any
earlier round's blind key. As in rounds 08 to 16, I ran no tone statistics before the picks. I had
read the text of `docs/qa/round-16.md` (including its picks, per-view notes and the R004 tells),
`docs/qa/round-16.picks.md`, the round-16 critic's scratch script that holds the round-16 rubric
notes (`build/qa16/mkvisual.mjs`), and `docs/decisions.md` D160, D161, D164, D167, D168 and D169,
which describe the renders (the capped and strapped member end at R004 and R108, the darker piston
runs at R110 to R112, the shirts and caps, lamps off) in words and figures. I had read the render
logs' one-line output (path, size, sim hash) and four fields of the sidecar JSON files (commit,
tree clean, tier, backend), not the images. Knowledge of the famous R001 NARA image from training
cannot be excluded. Round 16's words for the renders ("pale near man in crossed braces from behind",
"X-braced stand with a flat disc", "one broad flat cap", "row of domed lamps", "plank floor with
seams in perfect perspective") again match what I saw in several pairs; I state it so the
confidences can be read with that in mind.

| Pair | Real photograph is | Confidence | What gave it away |
|------|--------------------|-----------:|-------------------|
| P01 | right | 0.96 | Left: the pale near man in crossed braces seen from behind, the brightest, smoothest shape in the frame; a sparse bench with a few objects; smooth figures; an even grey room. Right: a dense bench of machinery, men in different clothes, halftone fringing. |
| P02 | right | 0.94 | Left: a row of men in broad flat caps, all at one lean, shoulder to shoulder, smooth evenly lit faces; clean trough walls; a plank floor with seams in perfect perspective. Right: moustached faces with expression, varied hats, a hanging cloth, a mottled floor. |
| P03 | right | 0.93 | Left: men from behind in identical crossed braces at an even row of pale discs on a tidy bench, the room behind even and grey. Right: packed men in hanging aprons at different heights and turns, dark halftone. |
| P04 | right | 0.90 | Left: an open, deep aisle with a regular row of domed lamps (greyer than I expected, not glowing), a plank floor with seams converging in perfect perspective, crisp separate men in white shirts and dark vests, clean posts. Right: dark posts, murk, one tight dark group, irregular pale stacks. In the enlargement a short pale vertical hangs from the overhead near the top centre of the left half; it did not decide the pick. Floor, depth and men decided it, as in rounds 15 and 16. |
| P05 | right | 0.99 | Left: broad flat caps (now of slightly different shapes), smooth evenly lit faces, clean square bins in perfect perspective, a pale plank floor, low contrast. Right: knit cap, striped shirt, heaped bolts in the bins, worn hands, belts and pulleys overhead. |
| P06 | right | 0.96 | Left: again the pale near man in crossed braces from behind, a tidy bench, an even plank floor with seams, an evenly grey far room. Right: a dense, dark packed bench, halftone. |
| P07 | right | 0.90 | Left: an X-braced stand with a flat disc on top, one man in a white shirt and braces, a clean, even, empty room. Right: men packed at different heights, a murky pipe stand, a pale scrap on the floor, halftone. Smallest pair. |
| P08 | left | 0.95 | Right: the bench now carries dark standing rod runs instead of pale blocks, but it is still tidy and sparse; smooth figures in one cap shape standing apart; a clean plank floor in perfect perspective; an evenly grey empty room. Left: a bowler hat, a dense tangle of rods along the bench, faces with expression, halftone. |

Mean confidence 0.941.
