# Round 19 blind picks (written before any render, reference photo or key was opened)

Critic: QA critic, round 19 (Opus 5.5). Before writing this file I had opened only
`renders/round-19/blind/P01.png` to `P08.png`, each once at the size the pair file has, with no
enlargement or crop. In this session I had not opened the round-19 blind key, `pairs.json`, any
round-19 or earlier render image, any reference photograph, any progress snapshot or any
`renders/dev/` image, and I did not open any earlier round's blind key. As in rounds 08 to 18, I ran
no tone statistics before the picks. I had read the text of `docs/qa/round-18.md` (including its
critic's notes and per-plate tells), `docs/qa/round-18.picks.md`, the round-18 critic's notes script
(`build/qa18/mkvisual.mjs`, which holds the round-18 rubric notes), the first part of
`docs/qa/round-18.visual.json`, and `docs/decisions.md` D188 to D193, which describe the changes
since round 18 in words and figures (R004 far-wall haze, grit and hanger drips, W07 specks, varied
then round flywheel stacks that "print darker and lower in contrast in R004", work boots, the R003
geared-driver pose, the floor reflection occlusion, the shoulder width, the pale near man at
R111/R112 left as is). I had read the render logs' one-line output (path, size, sim hash) and four
fields of the sidecar JSON files (commit, tree clean, tier, backend), not the images. I filtered the
blind-pairs log so that I did not read its camera-to-pair lines. Knowledge of the famous R001 NARA
image from training cannot be excluded. Round 18's words for the renders ("pale near man in crossed
braces from behind", "X-braced stand with a flat disc", "one broad flat cap family", "row of domed
lamps", "plank floor with seams in perfect perspective", "men from behind in identical crossed
braces at an even row of pale discs") again match what I saw in several pairs; I state it so the
confidences can be read with that in mind.

| Pair | Real photograph is | Confidence | What gave it away |
|------|--------------------|-----------:|-------------------|
| P01 | left | 0.94 | Right: men from behind in identical crossed braces and aprons at an even row of pale discs on a tidy bench; an even, grey room; a plank floor. Left: packed men at different heights and turns, faces in profile, hanging aprons, halftone. |
| P02 | right | 0.95 | Left: smooth figures in one cap shape standing apart; a tidy bench with a few dark standing runs and a box; a clean plank floor in perfect perspective; an evenly grey room. Right: a bowler hat, a dense tangle of rods along the bench, faces with expression, halftone fringing. |
| P03 | left | 0.92 | Right: an open, deep aisle under a sawtooth roof, a regular row of pale domed lamps receding, a plank floor with seams in perfect perspective, separate men, regular stacks of ringed cylinders at the right (now darker and less pale than the round 18 words suggested). Left: dark murk, tall dark posts, one packed dark group, irregular pale stacks, halftone. |
| P04 | right | 0.95 | Left: a row of men in broad flat caps of one family, at one lean, shoulder to shoulder, smooth faces; a clean trough; a pale plank floor in perfect perspective under bright glazing. Right: moustached faces with expression, varied hats, a hanging white cloth, a mottled dark floor. |
| P05 | left | 0.96 | Right: the pale near man in crossed braces and apron from behind, the brightest and smoothest shape in the frame; a tidy bench with a few boxes; smooth figures; an even grey room under a lamp row. Left: a dense dark bench of machinery, men in different clothes, halftone. |
| P06 | right | 0.90 | Left: an X-braced stand with a flat disc on top, one man in a white shirt, a clean, even, empty room. Right: men packed at different heights, a ladder-like pipe stand, a pale scrap on the floor, a wheel at the edge. Smallest pair. |
| P07 | left | 0.96 | Right: again the pale near man in crossed braces and apron from behind, a tidy bench with boxes, an even plank floor with seams, a lamp row over an evenly grey far room. Left: a dense, dark, packed bench, men in different clothes, halftone. |
| P08 | right | 0.99 | Left: broad flat caps of one family, smooth evenly lit faces, clean square bins with level loads in perfect perspective, a pale plank floor, low contrast. Right: a knit cap, a striped shirt, heaped bolts in the bins, worn hands, belts and pulleys overhead. |

Mean confidence 0.946.
