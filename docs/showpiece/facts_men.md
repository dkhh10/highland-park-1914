# Facts behind the men

Every value is sourced or marked **estimate**. Source ids: `docs/sources.md`.

## Dress

| Fact used | Value | Source |
|---|---|---|
| Headwear | caps 44 to 54 %, bare 35 to 39 %, soft felt hats about 9 % | S379, `docs/research/costume_census.md` |
| How caps sit | level 85 %, pulled down 15 %, never pushed back | S379 |
| Shirt tone | light 64 %, mid 14 %, dark 20 %; no stripes seen | S379 |
| Rolled sleeves | 17 to 22 % | S379 |
| Aprons | 30 to 35 % | S379 |
| Moustache | about 25 % (15 to 35), no beards | S379 |
| Braces against belts | 65 % / 35 %; web 1 to 1.5 in wide, buttoned inside the waistband, no clips | S382, `docs/research/braces_fastening.md` |
| Trousers | dark 83 % | S379 |
| Badge | German-silver Ford badge worn by every hourly man; place on the body not stated | S001 p.44 |
| Badge place | high on the left breast: brace, waistcoat, bib (one is seen on the chest of a work jacket, S001 p.126); size and shape under "The crowd" | estimate |
| Two of three prototype men have rolled sleeves (more than the census share) | chosen to show forearms | estimate, not for the crowd mix |
| Garment cut (panel shapes, ease, hem widths, five-button waistcoat, high waist) | working cut of about 1910 | estimate |
| Cloth weights: shirt 170, trousers 420, waistcoat 550, apron 380 g/m2 | typical flannel shirting, heavy wool, duck | estimate |
| Boot shape, 26 mm heel, 148 mm shaft | laced ankle boot | estimate |

## People

| Fact used | Value | Source |
|---|---|---|
| Faces | random draws from the ICT-FaceKit identity space (seed 11, draws 5, 9, 13); nobody is portrayed | invented |
| Ages 24, 52, 44; stature 1.735, 1.70, 1.68 m | inside the range asked for | estimate |
| Dirt on cuffs, knees, apron, hands | where hands wipe and knees rest | estimate |

## The crowd

Mix of heads, ages, clothes and headwear: `docs/showpiece/facts_workforce.md`, sections 1.5, 2.3 and 2.4 (D252).
What was built from it, and what is estimate on top:

| Fact used | Value | Source |
|---|---|---|
| Twelve faces | draws 5, 6, 10, 13, 17, 18, 19, 20, 26, 27, 29, 31 of seed 41 of the ICT-FaceKit identity space; ears made 14 % smaller; nobody is portrayed and no face stands for an origin | invented |
| Ages 19 to 54, three moustaches, no beard | D252 | facts_workforce.md |
| Seven caps, four bare heads, one soft felt hat | D252 | facts_workforce.md |
| Ten cuts, dyes per cut | tone shares of the census | S379; colours estimate |
| Turn-down collar, width 43 to 65 mm; jumper collar 58 mm; notch lapel to 78 mm | | estimate |
| Braces run inside the waistband, no button shows, leather ends, slide buckle in front | S382, `docs/research/braces_fastening.md` | sourced, buckle height estimate |
| Waistcoat back of lining cloth with strap and buckle | usual cut | estimate |
| Badge outline: front of the car, 28 x 35 mm, on the left breast | facts_workforce.md | shape sourced there; its numerals are not modelled |
| One foreman in 48 men, waistcoat, white collar and tie | 255 of about 13,000 stood above the workman (S001 p.46), rounded | estimate |
| Open-end wrench 0.30 m, ball hammer 0.33 m, crank brace 0.35 m high with 95 mm throw, cotton rag | common shapes | estimate |
| Spectacles on one head of twelve, small ovals in a thin rim; the glass is not drawn | D252 | shape estimate |
| Rounds of work: bouts of pulls, regrip, look, fingers; which operations tap, hammer or use fingers only | list of movements per operation in `sim/params/chassis_estimates.json` (S001 pp.142-150) | which clip shows it and every length: estimate |
| Place within 0.26 m of the choreography's, facing up to 14 degrees (work) or 24 degrees (wait) off, lean up to 0.17 m, turn at most 5.5 rad/s | | estimate |
| Height | mean 1.71 m, spread about 6 cm: four bodies (1.68, 1.70, 1.735, 1.775 m) times 0.93 to 1.05 per man (`sizeOf`). 1.714 m is the mean of 868,445 United States recruits aged 21 to 30, 1917-18 (Davenport and Love 1921, as given in NBER working paper h0121; read in a search summary, not in the paper; no id in `sources.md` yet) | mean sourced second hand, spread estimate |
| Build | breadth and depth 0.93 to 1.09 of what the height asks for (`widthOf`) | estimate |
| How often each cut is dealt, of twelve men: shirts 3.2, aprons 1.7, bib overalls 2, jumper suit 1, work jacket 1.8, sack coat 1, waistcoat 1.5 | facts_workforce.md 2.3, a little evened out | estimate |
| Shirts open 8 cm below the collar, one cut 11.5 cm | "soft open collar", facts_workforce.md 2.1 | depth estimate |
| Waiting: still for 3 to 9 s, then a shift of weight in 2 to 6 s | | estimate |
| Blink every 2.2 to 6 s, gaze held 0.6 to 2 s | | estimate |
| Grease on thighs, cuffs and apron, sweat at armpit and back, shine at the knee | where the work puts it | estimate |

| Stains: own place and size per man, three in ten nearly clean, the foreman clean | | estimate |
| Reflectance as rendered in the hall: skin about 0.24, pale shirt 0.47, brown jacket 0.13 | measured in the picture against a flat 0.30 grey; what real skin and cloth have is an estimate | estimate |
| Waiting with the wrench hanging in the hand, with a hand in the pocket, with a rag; no talking, no sorting of parts (D253) | | estimate |
| Holding a big part: hands 1.02 m up, 0.36 ahead, 0.24 to each side | agreed with the cars' builder | estimate |
| Sidestep with a load at 0.45 m/s, 0.42 m per double step | pace of the choreography | estimate |

## Work clip

| Fact used | Value | Source |
|---|---|---|
| Frame half width 0.29 m, top 0.635 m above the plane the tyres stand on | cars builder, from Page 1915 fig. 5 | as given by the lead |
| Wrench 0.25 m open-end, five strokes per loop, one of them short | | estimate |
| Waistcoat bending stiffness 2.0e-4 (`kappa` in garments.py), about twelve times the plain wool cloth used here, for cloth, interlining and lining together | | estimate |
| Hands of the pushing men at 0.94 m, the bar of the truck as built (37 in, `world/blender/stage/cars/plant.py`); trunk lean 24 degrees | | estimate |
| With a load backwards: the steps run backwards; sideways steps only below 0.9 m/s | | estimate |
| Walk speed 1.24 to 1.29 m/s, push 1.02 to 1.06 m/s | from the mocap stride after retargeting; the runtime scales the rate to the simulated speed | estimate |

Open: on the 1914 line the car rides on rails, so the frame top stands about 0.91 m above the floor
(lines 1 and 3, rail tops 24.5 in, S001 p.111, with `B.railTop + 0.03 - 0.381` of the core plan). The bent
clip here serves 1913 only; 1914 needs a second, nearly upright work clip.

## Handover 2026-12-23

**Done and committed (stage-men):** ten cuts and twelve heads packed (assets about 23 MB, uncompressed); holes in the bent khaki coat gone, seen in the
1913 opening; skin and cloth in the sun; hands of pushers at the truck's bar; loaded men step backwards; contact with core's work points (1914 medians
1 cm or less, worst B.op22 12 cm). Cost with ten cuts, men on against off, 1440p, scale .55: GPU +1.39 / +1.38 (1913 start, along), +1.63 / +0.14 ms
(1914 start, along; the last one noisy), main thread at most +0.99 ms. All men tests passed before the last code and document changes were saved.

**Half done:** seated cloth. Baked in `build/men/raw` (not in git): apron_c, vest_d, jacket_a. Missing: jumper_b, sack_b, bib_d (jumper_b was stopped in
the middle). The packed `crowd.bin` is the state BEFORE this: consistent, but the driver's apron stands out like a board, coats show
trousers at the seat, and a piece of shirt shows at the armpit of the man in front at the 1914 start (the fix is in `crew.py hide`, not packed yet).

**Next command** (about 20 min, no GPU): `sh tools/men_sit.sh jumper_b sack_b bib_d`
Then `tools/gpu_lock.sh men-look sh tools/men_job.sh` (driver, stills, 1913 opening with core's new pushers, WebGL2) and look at build/men/v12 and g7.

**Do not delete** `build/men/cache` and `build/men/raw` before that: the bakes are only there. Delete `build/men/cache/wear` (about 2.5 GB) afterwards.
**Merge:** stage-men can be merged as it is, with the faults named above. Better after the next pack.
**Not tested:** WebGL2 with ten cuts, governor levels, the overalls, apron and shirt cuts by eye in deep bends, side steps with loads in the hall,
faces and blinking at 1x with the new state. Regular ripples at the knees of the trousers look artificial close up.
