# Round 18 blind picks (written before any render, reference photo or key was opened)

Critic: QA critic, round 18 (Opus 5.5). Before writing this file I had opened only
`renders/round-18/blind/P01.png` to `P08.png`, each once at the size the pair file has, with no
enlargement or crop. In this session I had not opened the round-18 blind key, `pairs.json`, any
round-18 or earlier render image, any reference photograph, any progress snapshot or any
`renders/dev/` image, and I did not open any earlier round's blind key. As in rounds 08 to 17, I ran
no tone statistics before the picks. I had read the text of `docs/qa/round-17.md` (including its
critic's notes, per-plate tells and the R004 tells), `docs/qa/round-17.picks.md`, the round-17
critic's notes script (`build/qa17/mkvisual.mjs`, which holds the round-17 rubric notes), and
`docs/decisions.md` D160, D165, D170, D171, D181 to D187, which describe the lighting changes since
round 17 in words and figures (ceilings, sawtooth glass, mid and far floor reflection, columns, the
R004 far end). I had read the render logs' one-line output (path, size, sim hash) and four fields of
the sidecar JSON files (commit, tree clean, tier, backend), not the images. I had also read the
text tables of the chief architect's D171 runs of today (`renders/dev/fe/d171/results/p39_quiet*`
run logs; no image). Knowledge of the famous R001 NARA image from training cannot be excluded.
Round 17's words for the renders ("pale near man in crossed braces from behind", "X-braced stand
with a flat disc", "one broad flat cap family", "row of domed lamps", "plank floor with seams in
perfect perspective") again match what I saw in several pairs; I state it so the confidences can be
read with that in mind.

| Pair | Real photograph is | Confidence | What gave it away |
|------|--------------------|-----------:|-------------------|
| P01 | left | 0.92 | Right: an open, deep aisle under a bright sawtooth roof, a regular row of pale domed lamps receding, a plank floor with seams converging in perfect perspective, clean posts, separate men in pale shirts, tidy stacked cylinders at the right. Left: dark murk, tall dark posts, one packed dark group, irregular pale stacks, halftone. |
| P02 | left | 0.94 | Right: men from behind in identical crossed braces and aprons at an even row of pale discs on a tidy bench; the room behind even and grey. Left: packed men in hanging aprons at different heights and turns, faces in profile, darker halftone, a pale hanging cloth. |
| P03 | right | 0.96 | Left: the pale near man in crossed braces seen from behind, the brightest and smoothest shape in the frame; a tidy bench with a few boxes; smooth figures; an even grey room under a bright roof. Right: a dense dark bench of machinery, men in different clothes, coloured halftone fringing. |
| P04 | left | 0.95 | Right: smooth figures in one cap shape standing apart; a tidy bench with dark standing runs and a box; a clean plank floor in perfect perspective; an evenly grey room. Left: a bowler hat, a dense tangle of rods along the bench, faces with expression, halftone. |
| P05 | right | 0.90 | Left: an X-braced stand with a flat disc on top, one man in a white shirt, a clean, even, empty room. Right: men packed at different heights, a murky pipe stand like a ladder, a pale scrap on the floor, a wheel at the edge. Smallest pair. |
| P06 | right | 0.95 | Left: a row of men in broad flat caps of one family, all at one lean, shoulder to shoulder, smooth faces; a clean trough; a pale plank floor with seams in perfect perspective; the glazing bright and the room behind clean. Right: moustached faces with expression, varied hats, a hanging white cloth, a mottled dark floor. |
| P07 | left | 0.96 | Right: again the pale near man in crossed braces and apron from behind, a tidy bench with boxes, an even plank floor with seams, an evenly grey far room with a lamp row. Left: a dense, dark, packed bench, men in different clothes, halftone. |
| P08 | left | 0.99 | Right: broad flat caps, smooth evenly lit faces, clean square bins with level loads in perfect perspective, a pale plank floor, low contrast. Left: a knit cap, a striped shirt, heaped bolts in the bins, worn hands, belts and pulleys overhead. |

Mean confidence 0.946.
