# Sound: what is sourced and what is estimated

No recording and no sound measurement of Highland Park in 1913/14 is known to us. When something sounds,
where, and which work it belongs to comes from the simulation. What it sounds like, and how loud it is,
is an estimate. Source ids: `docs/sources.md`. Recordings: `docs/showpiece/credits.md`.

## 1. Sourced

| Heard | Source |
|---|---|
| Which operation runs where, when it begins and ends, how many men are on it | simulation, through StageFrame |
| Order and length of the hand movements inside an operation (start a nut, run it down, tighten, split pin ...) | `sim/params/chassis_estimates.json`: movement lists built from S001 pp.142-150, times estimated there |
| 1914: chain hoist lowers the motor (op 10) | S001 plate p.144 |
| 1914: brackets fixed in a press at operation 1; no hand riveting on the chassis lines, so no rivet gun is heard | S001 pp.142-150 |
| 1914: a man fills the radiator, lever man and driver start the motor on the friction drive and attach an exhaust hose (op 44); no hand crank is heard; the car leaves on its own power | S001 p.150 |
| Crank braces for the nuts, a special nut brace on each line | S001 pp.134-135 |
| Link chain on sprockets: "All the Ford chain-driven lines use the chain and sprockets of the Link Belt Engineering Company" | S001 p.189 (leaf 212), caption |
| Three chains, their speed, length, drive and idler positions | S106 p.672, S001 pp.139-150, simulation |
| The shop next door: "the steady hum of the lathe, the incessant tapping of the hammers, the dull thud of the presses" | S001 p.416, written about the Ford shops in general, not about this wall |
| 1913: parts are brought by hand trucks to stands where the car is built; gangs walk from car to car | S001 pp.135-136 |
| Hall 76 ft wide, 640 ft of it modelled, concrete, long wall of glass | `world/src/johnR.ts`, `docs/showpiece/facts_hall.md` |

## 2. Estimates

| Heard | Reasoning |
|---|---|
| Loudness of every sound at 1 m (`sounds.ts`): hammer 98, heavy part 98, tap 86, wrench 81, step 65, idling motor 79, driving 86, truck 63, chain link on the sprocket 91, chain drive 84, murmur of three men 60 dB | everyday orders of magnitude; no measurement of the period. Trucks and talk were lowered and the chain raised after the first render, in which rumble (1913) and murmur (1914) covered the work: a choice for legibility, not a finding |
| Which noise a hand movement makes: 1 to 3 pulls to tighten, 2 to 3 taps on a split pin, a click per turn of the brace, 1 to 3 hammer blows to line up a hole | mechanics of the movement; S001 gives the work, not the blows |
| Chain links: pitch 4 in, so a link seats every 3.3 s per line at the simulated speed; the lines 0, 0.31 and 0.65 of a pitch apart, each with its own ring | pitch from the cars builder (`facts_cars.md`); offset free |
| The link step is heard beside the visitor everywhere along the line, fading 3 dB and not 6 per doubling of distance, and cars up and down the line knock after it | a chain on a sprocket moves unevenly once per link (polygon effect), so the whole line is jerked at the same moment, and rails, frames and axles radiate together as a line. The effect is mechanics; how loud it was is not known |
| Hum of the chain drive (motor and gears, three slightly different) | S106 shows one drive for three lines; its noise is synthesised |
| Slack taken up when the year changes to 1914, three clanks | dramaturgy, not an event of the simulation |
| 1914: motors run from op 44 until the car has left; 11 dB quieter from 11 to 14 s after the start | the exhaust hose (S001 p.150) only makes sense on a running motor; the two numbers are estimates |
| 1913: the finished car's motor is cranked by hand where it stands, runs during that operation and is stopped; the car is then pushed out | the simulation has starting in operation 5; S001 does not describe completion in 1913 |
| Trucks: iron wheels, knocks every 0.7 to 2.9 m, about a third squeak once a turn | wheel 13.4 in from the cars builder |
| Talk: murmur where two or more men stand waiting, 6 dB quieter in 1914; no calls | how much was said is not known to us. The recordings are smeared until no syllable is left (170 ms pieces without phase, three layers, one backwards); the calls of the first version were taken out, because a word in them could not be ruled out |
| Street outside: a wagon, muffled by the glass wall by 17 dB, louder through door D | order of magnitude for single glazing with open vents |
| Room: absorption of surfaces, men (0.6 m2 at 1 kHz) and stock; reverberation 1.8 s with 600 men, 2.2 s with 210 (1 kHz). One impulse response for 400 men serves both years | Eyring; textbook coefficients. The difference between the years is small beside the other changes |
| Fall-off with distance in a flat room | Kuttruff's law, quoted from memory, not checked in the book |
| Cars, men and stock take 0.2 dB per metre out of every path beyond 4 m | a full shop is quieter at a distance than an empty hall; the number is an estimate |
| Ring and click between 5.5 and 14.5 kHz on metal blows | the recordings end near 9 kHz; free modes struck by the impacts found in the recording itself |
| The ten nearest men at work keep their level; what is further steps back by up to 18 dB; the hall is mixed at 50 % of its computed level; feet, wheels and talk lose their low end with distance | a choice of the mix, not physics: two ears in a hall single one man out, a recording needs help |
| 1914: hoist rattle 6 dB, fittings set down 4, wrenches and final pulls 2, and everything but the chain another 4 beyond some 8 m quieter than the same sound in 1913 | a choice of the mix, not physics: the chain leads, the small sounds around it step back |
| A link seats and its roller drops 0.04 s later (0.17 s until round 2) | estimate; at 0.17 s each link was heard as two strokes |
| Highs lost behind men and cars, 14 m reference distance | estimate |
| 50 % of the scattered sound is heard at the source, the rest from the hall | floor and slab are close, their echoes come within some 20 ms and fuse with the blow |
| Real loudness range compressed to 86 %; the ear settles within seconds and takes back two fifths of the difference to 82 dB, at most 9 dB | so that steps and hammers fit on ordinary speakers; the same law for both years |

## 3. Clock

Up to 4x every blow falls at its simulated moment. Above that, blows are drawn from the same work at two to four
times the real rate, at most 260 a second, and played softly without places of their own: a denser hall, not a
faster one. That bed takes its loudness from the same plant at real pace and is meant to rise from 1 dB (5x)
to 5 dB (1000x) above it; no single blow in it may stand out. Pause fades out and puts the audio context to sleep; so does a
hidden tab. `prefers-reduced-motion` plays no clanks at the change of year and limits peaks further.

Change of year (all of it dramaturgy, an estimate; steps from `world/stage/core/change.ts`):

- In full: motors, trucks, talk and the chain drive die away with the clock during its 1.0 s of rest and the
  hall rings out; from 1914 the three chains let go one after the other. Once the plant has turned, the three
  chains of 1914 take up their slack when the picture's wave reaches 2, 14 and 34 m from the visitor (0.33,
  0.58 and 0.81 s after the turn). The drive runs up with the waking clock.
- Later changes, 1.1 s: the old year is cut, the hall rings out, the chains follow after 0.3, 0.51 and 0.71 s.
- Skipped with the key: 0.06, 0.14 and 0.22 s; clanks still to come are pulled forward.
- On the ride time does not stop at the change of year. The hall empties from the visitor's feet to its end and the
  sound of 1913 (the last heard are the steps of the two who push) is shut off with it and rings out; quiet while
  the line and the cars come; the nearest chain takes hold when the car sets off, the others 0.25 and 0.47 s after
  it, and the line is heard. While time runs fast in that scene, every second link of the visitor's own chain is
  heard, though the plant's other single noises are not. The chain itself never stood: the quiet is dramaturgy.
- The ear does not adapt to the pause, so 1914 is heard against 1913 and not against silence.

Films: `tools/stage_shot.ts` has the audio module write its score down frame by frame while the pictures are
taken; `tools/stage_audio_render.ts --tape` renders that and puts it into the file. No length is fixed in code.

## 4. Known gaps

- Hands on screen and blows in the ear: section 7 says what agrees and what does not yet.
- The hammer of a Ford assembler of 1914, a Ford chain block and the chain drive itself are stood in for by
  other tools of the same kind.

## 5. Measured (tools/stage_audio_render.ts, 22 Dec 2026)

### With the model of record (D253), 23 Dec 2026

Standing still for 30 s, the same levels as in round 2 -> after tuning. Aims: section 6, unchanged; bold misses them.

| | Events a minute | Share of time 6 dB up | Seconds with an event | Bed, dB(A) | Median event | Chain step |
|---|---|---|---|---|---|---|
| 1913 entrance | 88 -> **148** | 17 -> 21 % | 80 -> 97 % | -37.9 -> -40.7 | 8.9 -> **8.9** dB | 0.01 -> 0.01 |
| 1913 middle | 194 -> 194 | 22 -> 26 % | 97 -> 97 % | -39.6 -> -41.7 | 10.9 -> 13.0 dB | 0.01 -> 0.01 |
| 1913 end | 166 -> 198 | 16 -> 20 % | 93 -> 100 % | -38.0 -> -39.4 | 9.9 -> 11.0 dB | -0.02 -> 0.01 |
| 1914 entrance | 184 -> 146 | 20 -> 22 % | 100 -> 100 % | -39.9 -> -43.9 | 11.7 -> 9.6 dB | 0.34 -> 0.45 |
| 1914 middle | 180 -> 136 | 30 -> **28** % | 100 -> 100 % | -44.3 -> -48.1 | 16.3 -> 17.2 dB | 0.52 -> 0.52 |
| 1914 end | 142 -> **88** | 21 -> 17 % | 100 -> 90 % | -41.2 -> -42.2 | 14.8 -> 16.7 dB | 0.65 -> 0.68 |

The 60 s walks: 1913 129 -> 169 events a minute, 16 -> 20 %, median 8.5 -> 9.0 dB, -27.8 -> -28.0 LUFS; 1914
202 -> 170, 24 -> 24 %, 12.0 -> 12.0 dB, -28.1 -> -30.2 LUFS. One half-minute is a small sample: whether a part
falls near the visitor moves the count by tens. In 1914 each link counted twice, once for its seat and once for its drop,
which made about 100 of the events a minute; in 1913 wheels, knocks and feet covered the tools.

### Rounds 1 and 2, with the fitted worker values (22 Dec 2026)

Nobody has listened to it yet. The same 60 s walk in both years, rendered offline, first version and round 2:

| | 1913 first | 1913 now | 1914 first | 1914 now |
|---|---|---|---|---|
| Loudness | -24.8 LUFS | -27.4 | -28.4 LUFS | -28.4 |
| Peak | -4.6 dBFS | -3.5 | -11.3 dBFS | -10.0 |
| 125-1000 Hz | -33.5 dB | -36.8 | -41.3 dB | -41.5 |
| 1-4 kHz | -37.9 dB | -38.9 | -39.6 dB | -39.6 |
| 9-16 kHz | -66.2 dB | -63.4 | -64.2 dB | -62.6 |

(Bands measured on the sum of both channels.) Against the aims of section 6, standing still for 30 s:

| | Events a minute | Share of time 6 dB up | Seconds with an event | Bed, dB(A) | Median event | Chain step |
|---|---|---|---|---|---|---|
| 1913 entrance | 18 -> 126 | 5 -> 15 % | 27 -> 90 % | -31.6 -> -36.7 | 8.3 -> 8.3 dB | -0.02 -> 0.06 |
| 1913 middle | 50 -> 188 | 6 -> 17 % | 63 -> 100 % | -31.5 -> -35.7 | 6.9 -> 8.7 dB | -0.04 -> 0.20 |
| 1913 end | 12 -> 124 | 3 -> 15 % | 17 -> 97 % | -32.1 -> -37.1 | 7.8 -> 8.7 dB | -0.01 -> -0.01 |
| 1914 entrance | 94 -> 180 | 9 -> 19 % | 83 -> 100 % | -35.7 -> -37.8 | 7.7 -> 10.4 dB | 0.16 -> 0.34 |
| 1914 middle | 122 -> 216 | 10 -> 25 % | 93 -> 100 % | -37.0 -> -41.8 | 8.1 -> 11.7 dB | 0.11 -> 0.40 |
| 1914 end | 72 -> 132 | 10 -> 19 % | 90 -> 100 % | -37.8 -> -41.1 | 8.2 -> 14.1 dB | 0.44 -> 0.59 |

Clock, 1913 at the entrance, median level: 1x -35 dB, 5x and 60x -36, 1000x -34.5 (first version: -29 to -30, -31,
-33.5, -39). In the live page 1000x came out 4.5 to 8 dB above 1x in three runs. At 1000x it still has short holes.

Missed: 1913 has too few events at the entrance and at the end (aim 150), stays under 20 % of the time at every
place, and its events stand just under 9 dB. 1914 has more than planned in the middle. The wrench loop of the
men's clips brings a repetition of its own into the middle of 1913 (0.20, aim below 0.1). Turning the
nearest men up by 5 dB was tried and dropped: no more events in 1913, and a weaker chain in 1914.

What these numbers cannot tell: whether a hammer sounds like a hammer, whether the hall feels like this hall,
whether the added ring sounds like metal or like a toy, whether the repeated wrench tires the ear, whether
direction is right on headphones, whether the smeared murmur still sounds like men. The event count also takes the
beats of the chain and a squeaking wheel for events; it does not know a man from a truck.

## 6. Round 2: aims, written down before tuning

Measure (`audible()` in `tools/stage_audio_dsp.ts`, it hears only the finished sound): the bed is the median
A-weighted level of the 2 s around a moment; an event is a rise to 6 dB or more above it. Three places, 30 s
each, standing still: entrance, middle (z -118), end of the line (z -150).

| Aim | 1913 | 1914 | Reason |
|---|---|---|---|
| Events a minute | 150 to 240 | 90 to 180 | Blows further apart than about a quarter of a second are heard one by one; from about 8 a second they fuse into a texture. A man at work strikes about once a second and then pauses, so two to four a second is three to five men who can be followed by ear |
| Share of time 6 dB above the bed | 20 to 35 % | 10 to 25 % | Below, the bed is all there is; above, the blows are the bed |
| Seconds with an event | 85 % | 80 % | no moment without a man at work |
| Chain step, correlation after one link (3.33 s) | below 0.1 | 0.3 at every place | the pulse of the year must be heard where the visitor enters |
| Median event above the bed | 9 dB or more | 9 dB or more | just at 6 dB is only just heard |

These are choices for being heard on loudspeakers and headphones, not historical values. Two ears in a real
hall separate directions far better than a recording does; the quieter bed stands in for that.

## 7. Ear and eye strike together

Interface: `world/stage/men/timing.ts`, `clipdata.ts` and `assets/stage/men/hits.json`, taken unchanged from
stage-men 38b49d20; format in `docs/showpiece/men_format.md` section 6 there. No number is copied.

- **Hands** (`world/stage/audio/strokes.ts`): every man at work within 7 m strikes when his clip passes a mark:
  wrench, tighten, hammer, tap, brace (one a turn), set (heard as the clink of a nut or small part). Further off, the
  list of movements of his operation goes on, whose strokes nobody can see. Near, the list keeps only what has
  weight or is not in the picture: parts set down, tools taken up, hoist, press.
- **Feet** (`world/stage/audio/feet.ts`): which clip a man shows and how far he is in it is worked out in every frame
  as `men/index.ts` does it (small steps, a new clip only once it has settled, sidestep, step kept from one gait to the
  next), also before the sound starts, so heels fall as the picture shows them. Who moves in a clip of work or of
  standing, such as the men of 1914's operation 2 beside the frame at 0.2 m/s, makes no footfall. The test compares
  with the men module itself. Above 4x, steps are drawn for the bed as before.
- **How many men.** The first version held this to the three nearest, because the clips pulled without pause. Since the
  men work in rounds of 30 to 90 s the limit is gone. Blows a second from within 7 m, over 60 s (counted in the score,
  not heard in the sound):

| | men at work there | list only | marks, 3 men | marks, all |
|---|---|---|---|---|
| 1913 entrance, middle, end | 2.9, 6.5, 0.9 | 4.2, 8.3, 1.4 | 4.0, 8.9, 1.4 | 3.9, 9.0, 1.4 |
| 1914 entrance, middle, end | 3.2, 6.7, 2.9 | 4.5, 6.4, 1.5 | 5.1, 5.7, 2.3 | 5.8, 4.8, 2.2 |

- The tests derive the expected blows and heels from `timing.ts` itself, sampled every millisecond, for four operations,
  four men, three working heights, 1x and 4x. Nothing is missing and nothing is added.
- The picture shows this only once the new crowd of stage-men is in.
- The measurements of section 5 were made before this change; they are to be repeated when the worker values follow D253.

## 8. The guided story (D495 to D499)

Other than the free walk, the story does not play the hall as it is. All of this is the mix, a choice, not a finding:

| Heard | Where it comes from |
|---|---|
| Bed: the shop next door and the murmur, 170 to 2200 Hz, the same in both years | loops of the walk, steady |
| Steps, tools of the man who is followed | simulation, his own; raised, and only at the pace of life |
| The wheel lifted, set on, pushed home | the moment from the phase of his hands in the picture; the kind of noise an estimate |
| Steps of the many while the lines grow | steps of the simulation, thinned to three or four a second: not a count of men |
| A magnet laid on, a row of wheels moved up, a link | the room's own events, the nearest, thinned |
| The chain takes hold | moment set by the picture, noise put together from the slack of a chain, a frame and a link: dramaturgy |
| Beat of the chain | links of the simulation, but never less than 1.1 s apart under a fast clock: no speed can be read from it |
| The motor of the car that drives out | simulation; the others, which run too, are left out |
| Narrator and wife | synthetic voices, no recordings of people (`credits.md`) |

Numbers, `tools/stage_story_sound.ts`, the film of 9e8d6e0a against the same scenes with the directed mix, without speech:

| Per scene | Before | After |
|---|---|---|
| Places within 10 dB of the loudest at once | 1.5 to 8.5 | 0 to 1.8 |
| Kinds of noise that stand out | 2 to 12 | 0 to 4 |
| Blows in the score a second | 7 to 408 | 0 to 2.5 |
| Of these from outside the picture | 57 to 98 % | set round the middle |
| Left against right, half second to half second | 2.1 to 5.5 dB | 0.4 to 1.6 dB, 3.1 in "push" |
| Dip at a cut | down to -25 dB | -1 to -4 dB in 1913, to -11 between beats in 1914 |
| Middle level, scenes with work | -34 to -27 LUFS | -41 to -33 LUFS |
| The empty floor | digital silence, 6 s | 10 to 16 dB under the bed |
| The jolt of the chain | not heard | -19 LUFS (400 ms), 18 dB over the scene |
| Whole film | -27.7 LUFS, 4.6 dB from second to second | -33.4 LUFS, 3.3 dB; speech, at about -19, comes on top |

The numbers say that less happens at once and that it stands still. Whether it sounds good, or like a hall, they do not say.
