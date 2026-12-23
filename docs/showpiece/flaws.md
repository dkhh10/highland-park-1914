# Flaw log

The one list of visible and audible flaws of the walkthrough. Kept by the lead; critics and builders
report, they do not edit it. Started 2026-12-23 with critic round 1.

**Rules.** (1) No fix without a proven cause. (2) *Attempts* counts fixes that reached a build. After two
failed ones the method changes, not the details. (3) *Gone* is written only when a critic who built
nothing has looked for the symptom in motion or in dense frames and not found it. The builder's word
and the lead's look are not enough. (4) Symptoms are never deleted; a returning flaw keeps its number.

**Cause:** *proven* (how) / *not proven* (best guess). **Confirmed:** *no* until a critic says *gone*.
Seconds of round 1 refer to `build/round1/tour.mp4`. "v4" is `build/clips/guided_walk_v4_with_sound.mp4`.

## From critic round 1

| # | Symptom (what, where, when) | Cause | Fix so far | Attempts | Confirmed gone |
|---|---|---|---|---|---|
| F01 | Most near men stand idle, hands on hips or arms folded, both years (9-22, 38-42, 44-65 s) | Proven for the amount: most men wait in the frozen model (shares measured, D253). Not proven for the impression that nobody works | Walk goes to moments where men work; more kinds of waiting, fewer folded arms | 1 | no |
| F02 | Men are mannequins at 1 to 1.5 m: smeared eyes, waxy skin, painted hair, rubber sleeves (5-6 s) | **Not proven** (guess: skin roughness and albedo, eye shading, hair without strands) | Skin, eyes, hair, weave reworked; done before a cause was shown | 1 | no |
| F03 | Neighbours carry the same oil stain on the same thigh | Not separately proven; stain sat at one fixed place of a shared texture according to the men builder | Stain shifted per man, three in ten nearly clean | 1 | no |
| F04 | Waiting men stand inside one another | Proven: waiting places had no minimum distance (190 pairs under 0.7 m per moment, 2 after) | Minimum distance in the choreography | 1 | no |
| F05 | Torn, comb-like edges on everything that moves (13, 18-20, 85-88 s) | Proven: history of the temporal upscaling (parts switched off one at a time, facts_core.md) | History rejected where a mover uncovers something. 1.62 to 1.09 % of the aisle picture; **no gain on the driving car** | 1 | no |
| F06 | Finished car floats, no contact shadow (82-93 s) | Proven in two parts: contact patch was a lit surface that mirrored the sky; later pale rectangles, because transparent patches overwrote the floor's surface data | Tyres on their own ground, dark under tyres; then pipeline fix. Cars has looked at two stills since: rectangles gone, contact dark but faint; nobody touches it before a critic has looked | 2 | no; if a critic still sees it, change the method |
| F07 | Driver sits above the tank, arms stiff, touches nothing (82-93 s) | Proven for one part: he fell through the car at low frame rates (tests at 33, 100, 250 ms). Seat height was wrong by measurement | Seat, hands, feet placed; frame rate independent | 1 | no |
| F08 | Two dashes sink through platform and railing (46-47 s) | Not separately proven (no path existed for them, cars) | Slide and table, one after the other | 1 | no |
| F09 | Men in shade are black, eyes black holes (18-20 s; 1914 beside a sunlit floor) | Proven: the probe format lost the light, faces came out below zero | Fourth block in the probe file, baked again | 1 | no |
| F10 | West side unfinished: flat grey panes, brick and crates like wet plastic | Not separately proven (nothing stood behind the panes) | Machine shop behind the panes, softer relief | 1 | no |
| F11 | Outside door D a stage set: seam in the sky, streaked paving, no cars | Proven for the seam: noise texture did not tile (43 of 255 at the edge, 3 inside). Rest not proven | Textures made anew, brick paving, rooms in windows, twelve waiting chassis | 1 | no |
| F12 | Bluish-white patches on shaded floor like fog (83-88 s) | Proven: window and sky term switched off alone on a frozen frame, patches vanish; reflection cone half as wide as it should be | Cone, slab roughness and blocking corrected | 1 | no |
| F13 | Soft, smeared picture; ceiling and columns look brushed | **Not proven** | none | 0 | no |
| F14 | One brown-grey grade, men and room merge | **Not proven.** (The flatter picture of v3 was our own later fault: local exposure adapted by two stops, measured) | Weaker adaptation; the grade itself untouched | 0 | no |
| F15 | 1913 light trails not understood: "sparks, lasers or a screensaver", hide the factory (23-33 s); 1914 trails understood by one of two newcomers | Not proven; only what two newcomers said | Begin with one man, key, hall visible; then thin threads behind men and cars, shorter | 2 | no; if new newcomers fail again, **another way of explaining**, not another redesign |
| F16 | Trails without key and without the sentence that they are our interpretation | Proven: absent from the film | Key and sentence on screen | 1 | no |
| F17 | One sees *that* it changed, not *why*; the car never visibly grows (44-76 s) | Proven: the route passed neither motor, wheels nor radiator | Walk rebuilt around one motor and one car | 1 | no |
| F18 | 1913 motor lift begins, then the cut (36-43 s) | Proven: the cut came before the lift | Shown to the end | 1 | no |
| F19 | The chain's movement is hardly visible (44-64 s) | Not proven (guess: camera moves faster than the chain) | Standing views beside the line | 1 | no |
| F20 | The cut suggests one invention; S001 records steps from October 1913 to February 1914 | Proven: nothing on screen says so | none | 0 | no |
| F21 | Dashes are held almost motionless, without weight (46-55 s) | See F28 | Part of D259 | 0 | no |
| F22 | Empty line end, slow beginning of the ending (78-92 s) | Not proven | Ending begins with a car close by | 1 | no |
| F23 | Few overalls and aprons, near-identical braces (throughout) | Proven: four cuts in the hall | Ten cuts, not merged yet | 0 | no |
| F24 | Unfair to 1913: its trails contain men fetching parts, 1914 leaves fetching out | Proven: not in the model (D253) | Said on screen; the model stays frozen | 1 | no |
| F25 | Only 1914 finishes a car | Proven: 1913 had no such view | A finished 1913 car is pushed out | 1 | no |
| F26 | Faces fill the lens (12, 16, 50 s) | Proven: path too close | At least 2.4 m at eye height | 1 | no |
| F27 | Men and cars fade in as ghosts at the change of year (45 s) | Not separately proven | Places turn in 0.2 s, no transparency | 1 | no |

## From Dennis, 2026-12-23 (v4), and found since

| # | Symptom | Cause | Fix so far | Attempts | Confirmed gone |
|---|---|---|---|---|---|
| F28 | Parts join the car untouched; a wheel floats through the aisle (77-85 s) | Proven: parts flew on their own path; test on the whole walk, 53 such movements in view | One table for part, palms and man (D259) | 1, moment by moment below | no |
| F29 | Men push the 1913 car with their hands in the air (24-30 s) | Proven: hands were set to a work point, not to the surface (35 cm to more than 1 m off). Rest not proven: two side men still 18 and 22 cm off (w138, w110; guess: the clip, comparison of old and new bones ordered) | Palms on named grips; the build now stops when a hand misses by more than 1 cm | 1 | no |
| F30 | Feet slide, above all under load | Proven by measurement (bearing foot, 90th percentile 122 cm/s walking) | Bearing foot held in place | 1 | no |
| F31 | Holes in the back of the khaki coat when he bends (18 s) | Proven: trousers and shirt came through the coat | Covered cloth left out; not merged | 1 | no |
| F32 | Apron tears open at the knee and stands off like a board; trousers show through, skin through a torn sleeve elbow, forearm goes into the trunk (wheel, right-hand man; M1 critic 8.2-18.5 and 24.4-25.2 s) | **Not proven** (guess: folds borrowed from other poses). The men builder's own cloth simulation of the lift failed, so it proves nothing. Next test: same man, same pictures, borrowed folds off and on | **Avoided, not repaired:** the wheel men wear clothes without an apron (not merged) | 0 | no |
| F33 | Men of neighbouring lines lift in the same second | Proven: same timetable (core) | 0 to 3.1 s offset per man, fixed seed, inside the frozen operation times (stage-core 1fdd4e31, not merged) | 1 | no |
| F34 | A finished 1914 car rolls 1.2 m in the street with nobody on it (found by cars' test) | Proven (core): the driver got off by phase, not when the car stood; 3,874 car-seconds in 900 s | Car parks at the kerb, he gets off when it stands; 0 car-seconds after it by core's count (not merged) | 1 | no |
| F35 | 1913 rear axle comes late or goes on without hands (core: 19 of 100 sampled cars more than 8 s late, 17 with no hands) | Proven (core, one thing switched off at a time): lateness from a slow-down in turns that we added ourselves, plus about 2 s from avoidance; without hands because crew places lay inside enlarged column boxes, our F36 fix (16 of 62 rear axles, 0 with the old boxes) | Pile moved; slow-down kept only above 126 degrees; working places beside columns respected (stage-core c6f391de, not merged). Core, 900 s: 0 of 62 without hands (16 before); median lateness front 9.2 s, rear 8.2 s, one at 27.9 s not explained | 1 | no |
| F36 | 1913 push: the wall-side front wheel rolls through barrels and crates by the window wall (M2 critic, clip 3.0-5.2 s) | Proven twice (cars' clash test; hall drove both years through the real meshes): props under the windows reached to X 816.62 ft, tyres ran out to 817.06; core's paths also swung into the wall | Lane cleared, paths moved, check kept as `clear.test.ts` (stage-hall 154c5232, not merged). By hall's check no car touches a prop, no truck or man more than 3 cm (120 s per year). Not checked in motion; the 1913 aisle is visibly barer. Cars' check then found one 1914 box still 8 cm in a man's way (84 s), which hall's check had missed (proven: its man had a trunk of 15 cm and no stride, and it did not watch the walk's seconds). Check corrected, about 50 more cases found over the walk in both years and cleared (stage-hall 902f7465); one waiting place left for core | 2 | no |
| F37 | 1913 push: outside the door the car turns on the spot, rear wheel skids sideways (M2 critic, 12.9-13.9 s); steering wheel does not turn at the door (8.5-10 s) | Proven: the car's middle follows the path and the car points along it, so the rear axle slides sideways at up to 0.89 m/s for 6.5 s. **1914 cars driving off too, up to 0.97 m/s** | Rear axle follows, front wheels steer, curve of 2.8 m (estimate; wider does not fit the hall), both years (stage-core, not merged). Core: rear axle sideways at most 0.02 m/s, before up to 3.16 | 1 | no |
| F38 | 1913 push: the man at the steering wheel walks in front of the rear wheel, his foot goes into the tyre (M2 critic, 11.43-11.67 s) | Proven: his place is 0.21 m in front of the rear tyre, less than his trailing step | New place beside the steering wheel, one hand on its rim, the other free (stage-cars 5c7d4422, not merged). Gone from cars' list; arms still go through rim and dash board in cars' pictures until men's bake | 1 | no |
| F39 | 1913: two men walk through each other (M2 critic, 1.2-1.4 s) | Proven for part: in 36 of 43 meetings before second 34 at least one man walks. In view 119 cases in 1913 (24 of 0.3 s or longer), 32 in 1914 (16) | Ordered | 0 | no |
| F40 | 1913: man in cream swings up at 45 degrees, feet together, holding nothing (0.2-0.45 s); a trouser leg drawn out into a wedge at far left (0.1-0.9 s) (M2 critic) | Not proven | none | 0 | no |
| F41 | 1914 wheel: the tyre cuts into the men's necks and chests during squat and lift, both men (M1 critic, clip 8.7-10.8 s; large in the foreground 25.2-26 s) | Proven: only the palms were solved to the part, and the grip lay 12 degrees below the hub, 0.34 m above the floor, out of reach without bending over the wheel (men, skin points against tyre, up to 4 cm deep; 8 tries with a straighter back did not help). Neck, heads up to 9 cm also in the 1913 motor, 1914 motor and radiator | Written, not in a build: head, neck and trunk kept 3 cm off the held part in the solver, build stops otherwise; wheel grip moved to 25 degrees above the hub (estimate; must hold the weight, see note) | 0 | no |
| F42 | 1914 wheel: men turn about 90 degrees within one frame at the row of wheels, feet and arms in new places (M1 critic, 3.87, 19.77, 23.80 s); other turns take only 3 to 5 frames (7.9, 18.5, 22.5 s) | Proven: core turns the man at about 270 degrees a second, but the drawing kept his old facing and then turned him 120 to 136 degrees in one picture when reaching began | Written, not in a build: he turns while arriving, at most 240 degrees a second (Sensors 2022, 22, 9322: 190 +- 27, as reported by men) | 0 | no |
| F43 | 1914 wheel: no nut and no wrench to be seen; an empty hand circles beside and below the hub (M1 critic, 11.5-22 s) | Proven: no nut existed; the wrench is as dark as the spokes behind it; it was off the nut (palm 17 to 28 cm away) | Written, not in a build: jaw on the nut, nut in the fingers, wrench from the hip pocket (estimate) | 0 | no |
| F44 | 1914 wheel: the right-hand man stands frozen in mid-stride for over 5 s with his wheel (M1 critic, 2.8-8.1 s) | Proven: the code against sliding feet frees a foot only in the air; in a standing clip none ever is, so heels stay 43 cm apart. Affects everyone who stops walking (a side effect of the F30 fix) | Written, not in a build: he sets his feet right one after the other, then shifts his weight | 0 | no |
| F45 | 1914: man in the white shirt, centre right, works in the air above the frame, no part, no tool (M1 critic, from 18.7 s) | Proven (core): the table of work points. In 1914, 38 of 67 lay more than 6 cm from any part, up to 28 cm; in 1913 10 of 32 (several are kit on the floor, which is right). Some on the wrong part: spark plugs worked at the front axle | Table rewritten from S001 pp.144-150, exact spot and posture estimate (stage-core f6950e21, not merged). Core, 60 s, same script before and after: 1914 38 to 1, 1913 10 to 7 (four are kit on the floor). Not seen in the picture | 1 | no |
| F46 | 1913: the next operation begins while the motor is still in the air (core, once in 51 motors) | Proven: the note that the motor is on was deleted 60 s after seating, while the operation runs 250 to 540 s, so the crew lifted the same motor again, up to about seven times (in since 5ad47c85) | Each motor is lifted once (stage-core c6f391de, not merged) | 1 | no |
| F47 | 1913: parts the gang had no time to fit lie beside the car and are put on it while nobody can see (before: they flew to the car) | Proven: hands need longer than the frozen operation gives them. Counted by cars within 15 m of the walk, time lapse left out: 1913 two rear axles (33.1 s, 14.4 m, in view; 56.7 s, 4.1 m, out of view), 1914 none. Counted again with core's newer paths, time lapse included: 0 in both years, because the gang takes both axles at once; one man takes the front axle, two the rear one, of a gang of five; no man was at both axles of a car (core, 22 cars in 300 s) | None; a trick we know of, not a solution | 0 | no |
| F48 | 1913: after the cut at 19.8 s, 15 parts lie beside finished cars (found by cars) | Proven: the film runs the plant on 400 s behind a dark picture, and all that was fitted meanwhile was taken for "no time for hands" (15 rows on one single picture) | A jump of more than 10 s starts afresh (stage-cars, not merged). Cars has looked at stills after all three jumps (20.6, 22.5, 110.4, 121.4 s): no loose part | 1 | no |
| F49 | 1913 push: the caption "Finished. Two men push it out." stands while the car leaves the picture and no man can be seen (cars, walk 22.5 s) | Proven: the visitor stood at X 804.2, Y 629 and looked ahead of the car | New place at X 803, Y 636, eyes on the two men (stage-core, not merged); filmed once, corrected after, not filmed again | 1 | no |
| F50 | 1913 motor: on the way from the floor to the car the three carriers walk through it, two pairs of legs through the front wheel (9 cm), then frame, springs, brackets (3 to 8 cm); walk 14.6-16.2 s, 3.7 to 4.0 m away (cars) | Proven: the straight way from where the motor lies to its seat leads through the wheel. Moving the motor does not cure it: the men stand 0.92 m apart, the wheel is 0.76 m wide | They pass the wheel one after the other, ahead of and behind it (stage-core, not merged). Core, cars' tool, 10-19.9 s: nothing of 0.3 s or longer left; 0.1 to 0.2 s and 4 to 5 cm remain, two men 13 cm in one another while seating have new places (0 on men's solved clips); passing the wheel not measured with the new clips | 1 | no |

Note on F41: palms pressed on the tread above the hub cannot carry a wheel; it would slip down between them. Above the hub the fingers have to hook under the rim or round the spokes.

Not covered: sound. Nobody outside the team has listened, and no critic can hear.

## D259 moments

A moment is **done** only when a fresh critic has checked it in motion or in dense frames.

| # | Moment | Lead has looked | Critic | State |
|---|---|---|---|---|
| M1 | 1914 wheel | yes; missed F41, F42, F44 | critic 1, 2026-12-23: **not done.** No part moves uncarried, no foot slides while lifting, the sequence is believable; F41, F32, F42 are the worst flaws (`critics/moment-M1-wheel-1.md`) | in work |
| M2 | 1913 car pushed out | yes, one frame per second only; missed F36 to F40 | critic 1, 2026-12-23: **not done.** Grips of both men hold in every visible frame, planted feet of the man behind stay put; F36, F37, F38 are the worst flaws (`critics/moment-M2-pushed-out-1.md`) | in work |
| M3 | 1914 radiator, with M4 | no | - | in work |
| M4 | 1914 tank | no | - | in work |
| M5 | 1913 motor and frame | no | - | phases in; waits for the men's next crowd file, then a critic. Rear axle: F35 |
| M6 | 1914 motor on the hoist | no | - | in work |
| M7 | dash at pick-up | no | - | phases run by core's data; waits for the men's bake |
| M8 | driver getting on (and off at the kerb) | no | - | code in steps on stage-core, not seen; waits for the men's bake |
