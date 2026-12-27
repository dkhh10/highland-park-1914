# Handover, 26 December, afternoon (delete when done)

- **F96 (1913 motor), cause measured in the drawn men:** the two holds of each man at its side lay to one side of him, so a lower arm crossed his belly and lay in his own jacket, up to 64 %. The way in led the man at the front through the near front wheel, and he strode ahead while he went sideways. Now the holds are before the chest, the lower arm keeps 20.5 cm from the middle of the trunk (`own_arms` in `handle.py`, `OWN` in `crewclips.py`), the motor comes in 0.24 m farther ahead and then goes back (`left`, `aside` in `crew.ts`), `crew_side` is a new clip for steps to the side, and the hips go back sooner on the way down.
- **F97 (1914 hoist), cause measured:** both men unhooked bent double with the left hand still on the motor; the loose hand chain hung where the platform man's head and chest were (9 cm deep), the guard iron stood in the other man's trunk. Now the left hands leave the motor when it sits (`OFF`), both straighten, the loose chain hangs over the gear case (`besideAt`), and the platform man steps back before the bracket comes (`hoistSpot`).
- **Test:** `through.test.ts` (new, 8 to 13 minutes), two cars per year, six pictures a second. It can miss what lasts less than 0.17 s. Limits are estimates.
- **Ways of 1913 changed:** `ways1913.json` must be written anew after the merge.
- **Still seen:** legs up to 6 cm in frame rail, bracket or tank for a few pictures while a man steps over; after the motor, on changing into other work, an arm in the jacket for up to 0.2 s; near man 1914: the bib stands off with a dark edge.
- **Start of the lift 1913:** the crew takes hold as soon as all are at their places; with the new places car 2219 starts 0.4 to 1.0 s earlier than before. The operation keeps its times.
- **Phase of `crew_side`** (`PASS` in `timing.ts`) is 0.70; `feet.test.ts` measures it sideways. In the walk of `clash.test.ts`, 12.1 s, two men still slide 11 to 14 cm in one picture as they reach the motor (before: one, 10 cm).
- **Pack:** `build/men/job/pack41.sh`. After a change of `handle.py` that other groups do not use, `build/men/mm/rekey.py` keeps their solutions.
- **F77 (driver) not touched**, no other method tried. Still open: 1914 head in the dash, foot in the tyre 1913, men who come too late slide, `idle.test.ts` 1913.

# Handover, 26 December, 04:00 (delete when done)

- **F42, F44, F62: cause proven in the bones.** `stance.ts` began a new stand in every picture while the choreography turned a man bound to a part: both feet stayed at their old place until the turn ended (hips 72 to 86 degrees ahead of the feet), then swung round at 470 (wheel) and 590 (hoist) degrees/s. Clips in `STEPS_ITSELF` (`wheel_lift_`, `hoist_lead`) now bring their own steps; `feet.ts` only carries over where the walk left a foot.
- **Wheel:** `world/blender/stage/men/wheelclips.py` (new): wait with weight going from foot to foot (`WAIT` 8 s), two steps round, crouch, take, lift. Left hand draped over the tyre (`DRAPE` 35 degrees); hands change later in `regrip` (`handling.ts`, hands only, no simulated time).
- **Hoist:** `hoistclips.py` `STEPS`: left, right, then left foot up on the rail while he stands over the right. Right foot 12 cm nearer the rail (`FEET.floor` 0.75 in `hoist.ts`, only read by the clip's table). While the motor comes down: sway, breath, eyes on motor, rail and tail man.
- **Turn on the spot** at most 172 degrees/s (`TURN` 3); who walks with a part or truck 240 (`FOLLOW` 4.2: with 3 the palms of a truck man left the bar in `contact.test.ts`). From a walk to waiting or back 0.6 s, was 0.35 (`change.ts`).
- **Limits in `quick.test.ts` are estimates**, reasons beside them. Red on the old clips: feet behind the hips, swing of the foot, low shin, body past the standing foot, frozen. Turn over 180 and knee backwards were not red there: these did not occur in the old state in the phases tested.
- **Pack:** `build/men/pack38.sh` (about 8 min); solves wheel and hoist anew by itself when their files change.
- **Open:** arrival at the row of wheels (`reach`, 1914): a foot still swings at up to 900 degrees/s, toes up to 81 degrees from the hips. Walk to `crew_floor` 1913: arm up to 3.8 m/s for one picture (reach of 0.36 s in `crew.ts`, not mine to change).

# Handover, 26 December, 02:30 (delete when done)

- **Ways of waiting (F74):** `waitclips.py add A B C D`, `tools/men_leans.ts` (writes `leans.ts`: where a column or sill is free), `waits.ts`, `gaze.ts`.
- **Driver (F77):** new hands in `crowdclips.py drive()`; the grip `drive` in `board.ts` must agree with it. He stood up again after sitting down because near men were drawn between the last and the FIRST picture of a clip done once; corrected in `crowd.ts` (`once`). This touched every lift, seat, hoist, fetch and wheel clip near the camera.
- **F73, cause proven, not corrected:** `crew.ts` gives reach 0.36 s, the crouch in `crew_lift` and `crew_floor` takes 0.81 s; hips fall at 3.2 m/s. Test in `quick.test.ts`, marked `fails`.
- **Pack:** `build/men/addboard.sh [sit]` solves the board clips anew and packs; `pack37.sh` only packs.

# Handover, 26 December, 01:25 (delete when done)

- **Packed, tested, seen in the hall.** `crowd.bin`, `.gz`, `clipdata.ts` and `hits.json` (heel and hand sounds, written by the pack) belong together. Contains core f70846f9.
- **Tests as measured:** types clean; men, handling, same, wheels 91 of 91; audio 20 of 20. Not run: the rest of core, cars and hall, `npm run score`, WebGL2, GPU cost.
- **Wheel clips:** bodies A to D clear of the tyre with every point (`build/men/m1/deep.py`, and the guard in the pack).
- **Fault found by `packed.test.ts` after the first pack, corrected:** `hoist_lead`, right arm of body D 74 degrees between two packed frames, the others the same way but under the limit of 70. Cause: bent over, his shoulder stood 6 to 9 cm from the hand chain; the arm folded shut and the elbow whipped round with every pull. Now he turns the right shoulder back (25 degrees), hips 1.5 cm back, elbow square to the way from shoulder to chain (`TURN`, `BACK`, `elbow_back` in `hoistclips.py`; estimates). More than that and C's left hand no longer reaches (7 cm back: 3.8 cm short).
- **M6 in motion** (`build/men/film27/`, three lines from the front; `m6_draft.mp4`): hands stay on motor and chain, the leading man's shoulders are calm, foot goes up on the rail and down again. **Still wrong:** the platform man rises within about 0.4 s when `start` ends, stands about 0.6 s with a hand on his hip and bends down again to work. The leading man leans over the rail as before (on purpose, core checks the place).
- **M6 measured, all three lines, walk 53 to 67 s** (`build/men/clash38_lines.log`, copy of clash.ts in `build/men/keep_lines/` that also asks for lines 2, 3 and the chains; put it back beside clash.ts to run): leading man at most 5 cm in anything (front guard, motor, cradle), at most 0.4 s, on line 2 neck 3 cm in the guard for 1 s; chain 5 cm in the head on line 1 for 0.3 s (not in the old list, probably from the new turn of the trunk). Platform man in `start`: line 1 thigh 7 and shin 6 cm in rail and guard and chain up to 9 cm in head and trunk, 1.1 to 1.6 s; line 2 thigh 9 cm in the rail, 2.5 s; line 3 shin 4 cm, 0.4 s, chain 6 cm in the trunk. The finish line of the walk has 2 rows (both w33), before 1 (w32).
- **For the next pack:** `build/men/pack36.sh` (about 8 min). `build/men/rekey_fcb.py` no longer blesses hoist clips; a change of `handle.py` needs the wheel solved anew, which happens by itself.
- **Next:** platform man in `start` (stand up while the chains go, or another place: core), rise and bend again without the stop; the turn to the wheel (feet).
- **For core to check:** `handling.ts` STEPS.wheel regrip 2 s (min 1.5), rundown 5.38 (was 6.13); one row in `dropPhase` and `underFoot` in his `hoist.ts`.  Lead approved these on 26 December; core has not answered.
- **Shift per place: dropped, not in the code.** Search and tables are in `build/men/ease/` (`kept/`, logs e13c, e14c). Places over 3 cm: feet up to 6 cm 1914 66 to 63, 1913 21 to 18; body up to 12 cm too 66 to 56, 21 to 17. Useful are only small changes of place for `places.ts` (man's left / ahead, cm): 1914 16.0.1 0/-6, 23.0.1 0/-3, 34.0.1 -6/-1, 34.0.3 0/-6, 38.0.1 0/-2, 44.1.2 2/0, 16.1.3 -3/-4; 1913 4.4.1 0/-6, 4.5.2 1/-3 (to be confirmed with core's list).
- **Core's list, items 4 to 8: no clip made.** Ops 41, 40, 39, 31, 29 and 1913 S1 to S4 need another place or posture height; op 44 (15 cm) and op 20 (7 cm) another place or a step to stand on. The depth in the list cannot exceed the limb's radius (shin 7.5, thigh 10.5, upper arm 4.5, forearm 3.5 cm): on thin parts that value means right through.
- **Cause found:** `Body.look` in `crowdclips.py` reckons with eyes 37 degrees lowered; for men who look ahead use `eyes_on` in `handle.py`. Other clips with far targets (push_car, wheel_lift going down) not checked for it.
- **Still open from before:** WebGL2 and GPU cost once under the lock against D258; critics' films; F02 isolation; F38 steering men; F40; dry run of old clips (`build/men/drymiss.py`); cars' lists; `build/men/raw` and `build/men/cache` are needed for every pack. `cache/wear` (2.8 GB): not checked whether it is.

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
| Apron: neck loop 24 mm wide, strings tied behind in a bow with two ends of 8 to 10 cm | usual work apron; S379 shows long light aprons, the knot is not seen | estimate |
| A free arm turns at most 510 degrees a second (17 in 1/30 s) for any bone against the one before it | quick reach or letting go; the grips are untouched by it | estimate |
| Grease on thighs, cuffs and apron, sweat at armpit and back, shine at the knee | where the work puts it | estimate |

| Stains: own place and size per man, three in ten nearly clean, the foreman clean | | estimate |
| Reflectance as rendered in the hall: skin about 0.24, pale shirt 0.47, brown jacket 0.13 | measured in the picture against a flat 0.30 grey; what real skin and cloth have is an estimate | estimate |
| Nine ways of waiting (`waitclips.py`, `waits.ts`): weight from leg to leg, hands on the hips, arms folded, rag, two men talking, one listening, back against a column, seat against the edge of the window sill, hands on it (it is 0.905 m high, too high to sit on with the feet on the floor; only men of nearly the figure's size), on the heels (only 1913, long waits, no apron). Which one follows from the neighbour, what is within reach and how long he already waits; no sorting of parts (D253) | loops 10.0 to 12.1 s, pace and start differ per man | estimate; nothing is known here about rest, talk or sitting rules |
| Waiting men follow the car or a working man with head and eyes (`gaze.ts`) | side at most 60 degrees, down 24, up 7 | estimate |
| Driver: hands on the lower half of the rim, elbows at the ribs, back 13 degrees forward | wrist bend 35 to 45 degrees | estimate |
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

## Parts in the hands (D259)

What is held where, in which order and for how long is in `world/stage/handling.ts` (cars); the body of the man is ours. All of it is `estimate`
unless an id is given: no source found describes the grips.

| What the visitor sees | Basis |
|---|---|
| The wheel is rolled to the car with one hand on top of the tyre, not carried | estimate: a wheel of about 25 lb (chassis.B.op33.work, itself an estimate) is easier to roll than to carry |
| He turns behind it, squats, takes two of its wooden spokes from below, one in each hand 20 cm out from the hub, waits a moment under the load, lifts with his legs | estimate; trunk and legs after CMU trial 115_08. Tried on the body first: at the tread below the middle the shortest man's face is over the tyre, above the middle nothing would stop the wheel from slipping down |
| What keeps a part from falling | all estimates. Wheel: its spokes lie in the bent fingers. Radiator and tank: one palm up under the lower edge, the other over the top. Dash: one palm up under the lower edge, the other over the top edge (see below), pulling against the tipping. 1913 motor, axles and frame: fingers bent up under the lower edge, two or three men. 1914 motor: hangs on the hoist, the hands only lead it |
| Squatting he looks over the tyre at the axle, sliding it on he looks at the hub | estimate |
| Left hand steadies the wheel on the hub; the right one brings the nut from the pocket and spins it on, then draws an open-end wrench 0.42 m long from the side pocket at his right hip for running down and tightening | estimate; no source found names the tool for this nut. Nut 36 mm over the corners, 16 mm thick: estimate, the same as in `cars/steering.ts`. A brace is as likely, but with the nut 0.40 m ahead of his body its crank would run through his belly |
| Bearing feet stand still on the floor, also in curves and when he sets off (`feet.ts`) | nature; limits 0.42 m and 46 degrees before the foot slips are estimates |
| How fast a man turns: at most 240 degrees a second as drawn (`stance.ts`); choreography 183 walking, 149 standing, 126 with a load | 30 healthy adults of about 24 years, turning on the spot: peak 190.6 +- 27.4, mean 123.6 +- 21.4 degrees a second; half turns while walking: peak 178.8 +- 25.3, 1.98 +- 0.30 s. Sensors 2022, 22, 9322, table 2, https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9737758/ . 240 = mean and two deviations; the three others are estimates below it |
| A turn moves the feet: a quarter turn on the spot counts as 0.7 m of way in the walking clip | estimate |
| Dash: the upper hand lies over its top edge; while he takes it off the stand it is at the upright edge and changes over on the way up | estimate; so the board cannot tip out of his hands, and the wrist bends less |
| Tank ahead of him 0.57 m while he waits and walks with it, both feet down, trunk upright | estimate |
| The nut goes on by a third of a turn at a time, five times, the fingers open and go back between; the wrench swings 54 degrees and is set anew | estimate: a wrist does not turn on and on |
| Driver of 1914: trunk leaning back a little, left knee inside the irons of the front guard and 2 cm farther from the steering column than before, seat drawn 3 cm above the tank's top, elbows down and out of the wheel | estimate, after the measured shapes of the car (the cars' parts) |
| Stance at work (`atwork.py`): at work from the hip upward knees 11 to 15 degrees on the average, 20 at most, feet hip-wide and 5 to 13 cm apart lengthwise, bend from the hips; below that the knees join in, up to about 100 degrees at 0.43 m; step at most 0.20 m. Eyes 0.45 to 0.6 m from the work and above it | estimate; before, the captured lunge stood in every clip (knees 50 to 67 degrees at 0.95 m) |
| Each of the four bodies has its habit: A bends the back, B stands widest and most upright, C in between, D stands with the right foot ahead | estimate |
| Left hand flat on the part beside the work, elbow 0.21 to 0.25 m below the shoulder | estimate |
| Finger work: a nut 19 mm over the flats on a half-inch bolt 60 mm long, held between thumb and two fingertips and turned home | estimate; S001 names the bolting, not the hands |
| The 1913 motor is lifted from the floor out of a deep squat, hips at half their height, trunk upright enough that the chin clears the casting | estimate |
| At the lowest work every second man kneels on one knee | estimate |
| 1914 motor on its hoist: two chain blocks side by side, slings round both ends, two men, one on a raised platform at the tail with his hands on it, one ahead of the motor with a foot on the rail and his hands on the front end | plate "Lowering Motor to Place on Chassis", S001 p.144 = S147 p.23 (D263) |
| The first man leads the motor over by the nose of its crankcase, one palm on it and one under it, with one step of each foot, turns round it, sets his left foot on the rail (0.62 m high) and lowers the front block with his right hand; the second stands 0.70 m from the axis of the line (0.60 to 0.65 measured on the plate: at 0.62 m the hand chain hung so near that his arm folded up and his elbow went 7 cm into the motor) and lowers the rear block | estimate. The plate shows both hands of both men on the motor and the front man at the other rail; there is no room for a man at the tail on the way over (measured on the parts, 24 December) |
| Of the four bodies at work of hip height B stands nearly upright, so that not every back along a line is bent alike | estimate |
| Crossed arms while waiting: left hand on the right upper arm, fingers together, right hand under the left upper arm | estimate |
| Braces end in leather ends on the outer face of the waistband, in front and behind, also when he bends | estimate, and a simplification: S382 has button-on braces, the project's reading (docs/sources.md) is leather tabs on buttons INSIDE the waistband, not seen from outside. Drawn inside, the ends disappeared under the bagging shirt and tore |
| Short steps with empty hands: up to 0.62 m/s and more than 40 degrees off his facing he steps back or aside, he does not turn round | estimate, agreed with the choreography |
| From 1.6 m/s on he takes longer steps (clip `walk_fast`, 0.87 m a step at 1.75 m/s; about 145 steps a minute at 2.1 m/s) | stride from CMU trial 08_01; the limit is an estimate |

## Aprons and overalls as dealt

S379 has a long light apron on 14 % of the men on the chassis floor and overalls on about a quarter. Who lifts or carries a big part wears no
apron here (`lifts` in `cast.ts`): cloth and part would run through each other, and nobody carries an axle against a hanging apron (estimate).

| Year, men | Apron | Overalls |
|---|---|---|
| 1914, all 210 | 29 = 13.8 % | 50 = 23.8 % |
| 1913, the first 210 | 6 = 2.9 % | |
| 1913, all 600 | 62 = 10.3 % | 25.0 % |

So 1913 falls short of the source, most of all near the visitor's start: nearly all men numbered up to 320 are in the groups that lift axles, frames
and motors, and beyond them no more than one man in five can wear one without two aprons side by side. Accepted by the lead, 24 Dec.

## Waiting at the wheel, going down to it, and the platform (24 December, morning)

| What | Value | Source |
|---|---|---|
| Man with a wheel who waits for the car (op 33) | looks at the axle that comes (1 m beside, 1 to 2.6 m ahead of him), one palm on the tread, his weight goes 5 cm to either side in 3 s | estimate. Before, his face pointed at the ceiling: the aim for the head reckoned with eyes lowered by 37 degrees, which is right only for a man bent over his work |
| Turn and squat before he lifts the wheel | 2.0 s, at least 1.5 s; hips go down at most 0.54 m/s (before 1.24) | estimate; the 0.75 s more come off the run-down of the nut, the operation keeps its length |
| Man at the front end of the hoisted motor | takes his foot off the rail at way 0.243 to 0.284 m, before the car's front axle has come up behind it | geometry of rail and axle; when he did it: estimate |
| Man on the platform after the motor sits | takes the left hand off it, straightens, unhooks upright, and from way 0.424 steps back 16 cm and as much along the car, before its bracket comes by | estimate |
| Free hand chain of the rear block when the motor is down | hangs 0.14 m from the middle, over the gear case, not 0.33 m | estimate |
| 1913 motor, the two men at its left | stand 0.57 and 0.07 m ahead of the car's middle, 0.59 and 0.63 m out, between front wheel and over the running-board bracket; hands 17 cm apart before the chest | room beside the car measured on our model; places and holds: estimate |
| 1913 motor, way to the car | 0.24 m farther ahead than its place until 45 % of the way, then back | estimate |
| Taking off the sling, 1914 motor | loose at way 0.385 m, gathered in the right fist of each man until 0.415, let go, hook rises from 0.44 | that hands unhook it is certain, how is an estimate |
| Dash of 1913 | one man, top edge and right edge in two hands, column to his left, turned as it goes on; steps and seconds in `kit.ts` | estimate |
| Making room for the dash | 1913 two men go on to their next place; 1914 the other man stands upright 0.25 m farther out | estimate |
| Front wheel of 1913 | carried with the hub 1.06 m high, 0.44 m ahead, there 0.6 s after setting off; let down in 1.6 s; carried, not rolled | estimate |
| Feet on the platform's edge | each foot stands on what is under it (0.2 m or 0); a foot in the air rises for what lies 0.4 m ahead of its toes, at most 2 m/s | estimate |
| Wheel nut in 1913 | the hub is 0.381 m above the floor (1914: 0.657 m); the clips are made for 1914, so he goes down in his knees by the difference, at most 0.25 m, within about 0.6 s (`LOWEST`, `KNEES` in `index.ts`) | estimate; how these men stood or knelt is not known |
| Where a man waits (F117) | up to 0.17 m each way off the place in the row, never ahead of it: at least 0.06 m back, at most 0.26 m (`place` in `stance.ts`) | estimate |
| Room between men who stand (F122) | 0.74 m middle to middle where the places allow it, by choosing the spot beside the place (never ahead, at most 0.26 m); nearer than 0.72 m no elbows out (`ROOM`, `BROAD` in `waits.ts`) | estimate |
| Two men sent to wait on one spot, 1913 | the second takes the nearest free spot 0.66 m from others, at most 1 m off (`apart` in `core/agent.ts`) | estimate |
| Men who walk | reckon with where the other will be up to 2.2 s ahead, pass at 0.64 m, step aside at 0.7 m/s; who follows keeps 1.2 m; of two who cross one slows to 0.7 m/s (`AVOID`) | estimate |
| Men who only wait | step aside up to 0.4 m at 0.6 m/s for one who comes past, and go back 0.5 s after (`YIELD`) | estimate |
| Men on their way to a heavy part or a wheel of 1913 | go first, up to 2.1 m/s to the wheel as to the heavy part (`BRISK_WALK`): nobody and nothing slows them but who is right before them; whoever gets no further squeezes past, they after 0.4 s, others after 1.5 s (`urgent`, `HASTE`, `SQUEEZE`) | estimate |
| Wiping rag (F123) | 0.17 m of cotton gathered in the left fist, hangs straight down; half as light as clean cotton | estimate |
| Order of the clothes | what lies under is drawn as if it lay deeper by so many mm (table `DEEP` in `packcrew.ts`: coat 6 to skin of the trunk 62), so skin and shirt no longer come through; of the two fronts of a coat the lower one lies 12 mm deeper near its rim; place, light and shadow stay | estimate |
| Hair | combed ribbons 3.6 times as wide as the strands, streaks of 0.7, 2.4 and 8 mm, short hairs drawn on the skin at the hairline | estimate |
| Men who drive the cars off (1914) | no apron | estimate |

## Walking (D285)

The legs of a walking man are computed while the page runs (`men/stride.ts`): prints on the floor, foot pitch, hip height, then hip and knee. Trunk, arms and head stay from the clips.

| Fact used | Value | Source |
|---|---|---|
| Bend of the knee over a step cycle, every 5 % (0.67 / 1.22 / 1.59 m/s) | heel strike 2 / 1 / 1 degrees, after it 7 / 15 / 20, at 30 % (mid stance) 4 / 7 / 8, least 3 / 4 / 3, in the swing 56 / 62 / 63 | means computed by us over 24 legs of 12 adults on a treadmill, open data of Fukuchi, Fukuchi and Duarte 2018, PeerJ 6:e4640, data 10.6084/m9.figshare.5722711. Reference numbers only; no recording from it is shipped |
| Pitch of the foot against the floor over the cycle, same paces | toes up 15 / 21 / 24 degrees at heel strike, flat from 15 to 35 %, heel up 52 / 66 / 72 at most | same |
| Share of the cycle on the floor | 67 / 63.5 / 61.5 % (the foot is steepest where it leaves the floor) | read off the same curves |
| Length of a step | root(60 x 0.0064 x pace): 0.58 m at 0.87 m/s, 0.72 at 1.35, 0.83 at 1.8; the ratio of step length to cadence is 0.0063 +- 0.0007 at the pace people choose and 0.0064 +- 0.0008 when they hurry | Murakami and Otaka 2017, J Phys Ther Sci 29, 722 (PMC5430280), table 1. In proportion to the man's height: estimate |
| Quickest usual cadence 150 a minute, longest step 0.80 m before the cadence passes it | 136 a minute when hurrying at 1.97 m/s in the same table | limit: estimate |
| Steps to the side half as long, at most 170 a minute | | estimate |
| Knees softer under a load by 7 to 14 degrees, longest step 0.34 (sideways) to 0.72 m (truck) | walking behind a cart is close to free walking (search summaries only, PMC8512797; not read in full) | estimate |
| Foot comes down 0.52 of a step ahead of the man's middle (0.44 behind a truck, 0.36 with a wheel), 6.5 to 12 cm beside it, turned out by 7 degrees; toes bend up to 38 degrees; toes clear the floor by 3 cm | | estimate |
| Least bend of a leg 4 degrees | the figure's rest pose has 6 | estimate |
| Who turns off sheds his old pace at 6 m/s2, goes 0.3 m/s until he faces his way within 69 degrees, 0.6 until 40, and 0.8 on a bend sharper than 69 | turns: Sensors 2022, 22, 9322 | estimate |
| Who goes back to a truck that stands walks at 1.6 m/s with free arms and takes the bar from 0.45 m | | estimate |
