# Round 16 blind picks (written before any render, reference photo or key was opened)

Critic: QA critic, round 16 (Opus 5.5). Before writing this file I had opened only
`renders/round-16/blind/P01.png` to `P08.png`. In this session I had not opened the round-16 blind
key, `pairs.json`, any round-16 or earlier render image, any reference photograph, any progress
snapshot or any `renders/dev/` file, and I did not open any earlier round's blind key. As in rounds
08 to 15, I ran no tone statistics before the picks. I had read the text of `docs/qa/round-15.md`
(including its picks, per-view notes and the R004 tells), `docs/qa/round-15.picks.md`,
`docs/qa/round-15.visual.json`, the round-15 critic's scratch script that holds the round-15 rubric
notes (`build/qa15/mkvisual.mjs`), and `docs/decisions.md` D149 to D159, which describe the renders
and the R004 plate in words and figures. I had read the render logs' one-line output (path, size,
sim hash) and the text of the sidecar JSON files (commit, tier, crowd counts; one round-15 sidecar
in full), not the images. Knowledge of the famous R001 NARA image from training cannot be excluded.
The words of round 15 ("pale near man in braces and apron seen from behind", "X-braced stand with a
flat disc on top", "one broad flat cap", "regular row of domed lamps", "plank floor with bright
seams in perfect perspective") match what I saw in several pairs; I state it so the confidences can
be read with that in mind.

| Pair | Real photograph is | Confidence | What gave it away |
|------|--------------------|-----------:|-------------------|
| P01 | left | 0.96 | Right: tidy pale blocks and boxes on a clean bench, smooth figures in one cap shape standing apart, a clean plank floor in perfect perspective, an evenly grey empty room behind. Left: a bowler hat, a dense tangle of rods and parts along the bench, faces with expression, halftone screen. |
| P02 | right | 0.96 | Left: the pale near man in crossed braces and apron seen from behind, the brightest and smoothest shape in the frame; a sparse bench with a few pale objects; an even plank floor with bright seams. Right: a dark packed bench of machinery, men in different clothes, halftone fringing. |
| P03 | left | 0.96 | Right: again the pale near man in crossed braces and apron from behind, a tidy bench with a few blocks, smooth figures, regular roof glazing and lamps. Left: a dense heap of parts on the bench, men in different clothes and heights, halftone. |
| P04 | left | 0.90 | Right: an X-braced stand with a flat disc on top, one man in a white shirt and braces, a clean floor and an even, empty room. Left: men packed at different heights, a murky pipe stand, a pale scrap on the floor, halftone. Smallest pair. |
| P05 | left | 0.90 | Right: a bright open aisle with a regular row of domed lamps, a plank floor with visible seams converging in perfect perspective, crisp separate men in white shirts and dark vests, clean straight posts. Left: dark posts, murk, one tight dark group of men, irregular pale stacks, soft focus. A dark vertical near the centre of the right half's overhead; it did not decide the pick. The floor and the lamp row decided it, as in round 15. |
| P06 | left | 0.99 | Right: every man in the same broad flat cap, smooth evenly lit faces, the near man's eyes turned sideways out of frame, a fold-free white sleeve, clean square bins in perfect perspective, a pale plank floor. Left: knit cap, striped shirt, heaped bolts in the bins, worn hands, belts and pulleys overhead. |
| P07 | left | 0.94 | Right: a row of men in one flat-topped cap shape with smooth, evenly lit faces, all at the same lean shoulder to shoulder, clean smooth trough walls, regular bright roof glazing. Left: varied caps, moustached faces with expression, a hanging cloth, mottled dirty floor. |
| P08 | left | 0.94 | Right: men from behind in identical crossed braces at an even row of pale discs on a tidy bench, an even floor, the room behind empty and evenly grey. Left: packed men in hanging aprons at different heights and turns, dark halftone. |

Mean confidence 0.944.
