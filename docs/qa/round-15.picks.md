# Round 15 blind picks (written before any render, reference photo or key was opened)

Critic: QA critic, round 15 (Opus 5.5). Before writing this file I had opened only
`renders/round-15/blind/P01.png` to `P08.png`. In this session I had not opened the round-15 blind
key, `pairs.json`, any round-15 or earlier render, any reference photograph, any progress snapshot
or any `renders/dev/` file. As in rounds 08 to 14, I ran no tone statistics before the picks. I had
read the text of `docs/qa/round-14.md` (including its picks and per-view notes),
`docs/qa/round-14.picks.md`, the round-14 critic's scratch script that holds the round-14 rubric
notes, and `docs/decisions.md` D137 to D148, which describe the renders and the R004 plate in words
and figures (D138 lists what the R004 plate shows: closed vista, dark floor without seams, a tight
group of men in dark coats). I had read the render logs' one-line output (path, size, sim hash),
not the images. While locating round 14's file layout I printed the first 40 lines of
`docs/qa/round-14.blindkey.json` (round 14's key, P01 = R002 real on the left); it says nothing
about round 15's pairs, which are drawn afresh with a crypto RNG. Knowledge of the famous R001 NARA
image from training cannot be excluded. The words of round 14 ("pale near man in braces and apron
seen from behind", "X-braced stand with a disc on top", "one broad flat cap", "regular row of domed
lamps") match what I saw in several pairs; I state it so the confidences can be read with that in
mind.

| Pair | Real photograph is | Confidence | What gave it away |
|------|--------------------|-----------:|-------------------|
| P01 | right | 0.96 | Left: a near man in a flat pale shirt, crossed braces and apron seen from behind, the brightest and smoothest shape in the frame; a sparse tidy bench with a few pale objects; even plank floor. Right: a dense tangle of parts on the bench, men in different clothes and heights, halftone colour fringing. |
| P02 | left | 0.94 | Right: men from behind in identical crossed braces at an even row of pale discs on a tidy bench, an even floor, the room behind empty and evenly grey. Left: packed men in hanging aprons at different heights and turns, dark halftone. |
| P03 | left | 0.95 | Right: smooth figures in one cap shape, tidy pale boxes and blocks on the bench, a clean plank floor in perfect perspective, men standing apart; left: a bowler hat, a dense tangle of rods and pistons along the bench, faces with expression, halftone screen. |
| P04 | right | 0.90 | Left: a bright tidy aisle with a regular row of domed lamps, a plank floor with visible seams in perfect perspective, crisp men in white shirts and dark vests standing apart, clean straight posts; right: dark posts, murk, one tight dark group of men, irregular pale stacks, soft focus. The left's overhead and pale stacks are denser than last round; the floor and the lamps decided it. |
| P05 | right | 0.99 | Left: every man in the same broad flat cap, smooth faces lit evenly and now turned up towards the lens side, a fold-free white sleeve, clean square bins in perfect perspective, a pale plank floor; right: knit cap, striped shirt, heaped bolts in the bins, worn hands, belts and pulleys overhead. |
| P06 | left | 0.96 | Right: the same pale near man in braces and apron from behind, tidy bench with a few blocks, smooth figures, even plank floor; left: a dark packed bench of parts, men in different clothes, halftone fringing. |
| P07 | left | 0.94 | Right: a row of men in one flat-topped cap shape with smooth, evenly lit faces, all at the same lean shoulder to shoulder, clean smooth trough walls, regular bright roof glazing; left: varied caps, moustached faces with expression, a hanging cloth, mottled dirty floor. |
| P08 | left | 0.90 | Right: an X-braced stand with a flat disc on top, one man in a white shirt and braces, a clean floor and an even, empty room; left: men packed at different heights, a murky pipe stand, a pale scrap on the floor, halftone. Smallest pair. |

Mean confidence 0.943.
