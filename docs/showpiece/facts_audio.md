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
| Three chains, their speed, length, drive and idler positions | S106 p.672, S001 pp.139-150, simulation |
| The shop next door: "the steady hum of the lathe, the incessant tapping of the hammers, the dull thud of the presses" | S001 p.416, written about the Ford shops in general, not about this wall |
| 1913: parts are brought by hand trucks to stands where the car is built; gangs walk from car to car | S001 pp.135-136 |
| Hall 76 ft wide, 640 ft of it modelled, concrete, long wall of glass | `world/src/johnR.ts`, `docs/showpiece/facts_hall.md` |

## 2. Estimates

| Heard | Reasoning |
|---|---|
| Loudness of every sound at 1 m (`sounds.ts`): hammer 98, heavy part 98, tap 86, wrench 81, step 69, idling motor 79, driving 86, truck 76, chain link on the sprocket 91, chain drive 84, murmur of three men 62 dB | everyday orders of magnitude; no measurement of the period. Trucks and talk were lowered and the chain raised after the first render, in which rumble (1913) and murmur (1914) covered the work: a choice for legibility, not a finding |
| Which noise a hand movement makes: 1 to 3 pulls to tighten, 2 to 3 taps on a split pin, a click per turn of the brace, 1 to 3 hammer blows to line up a hole | mechanics of the movement; S001 gives the work, not the blows |
| Chain links: pitch 4 in, so a link seats every 3.3 s per line at the simulated speed; the three lines a third of a pitch apart | pitch from the cars builder (`facts_cars.md`); offset free |
| Links are heard at idler, drive and along the trough beside the visitor | the same link step runs through the whole chain |
| Hum of the chain drive (motor and gears, three slightly different) | S106 shows one drive for three lines; its noise is synthesised |
| Slack taken up when the year changes to 1914, three clanks | dramaturgy, not an event of the simulation |
| 1914: motors run from op 44 until the car has left; 11 dB quieter from 11 to 14 s after the start | the exhaust hose (S001 p.150) only makes sense on a running motor; the two numbers are estimates |
| 1913: the finished car's motor is cranked by hand where it stands, runs during that operation and is stopped; the car is then pushed out | the simulation has starting in operation 5; S001 does not describe completion in 1913 |
| Trucks: iron wheels, knocks every 0.7 to 2.9 m, about a third squeak once a turn | wheel 13.4 in from the cars builder |
| Talk: murmur where two or more men stand waiting, 6 dB quieter in 1914; calls every 5 to 14 s (1913), 18 to 42 s (1914), never nearer than 11 m, no words | fewer men stand waiting in 1914 because the simulation says so; how much was said is not known to us |
| Street outside: a wagon, muffled by the glass wall by 17 dB, louder through door D | order of magnitude for single glazing with open vents |
| Room: absorption of surfaces, men (0.6 m2 at 1 kHz) and stock; reverberation 1.8 s with 600 men, 2.2 s with 210 (1 kHz). One impulse response for 400 men serves both years | Eyring; textbook coefficients. The difference between the years is small beside the other changes |
| Fall-off with distance in a flat room | Kuttruff's law, quoted from memory, not checked in the book |
| Highs lost behind men and cars, 14 m reference distance | estimate |
| 35 % of the scattered sound is heard at the source, the rest from the hall | floor and slab are close, their echoes come within some 20 ms and fuse with the blow |
| Real loudness range compressed to 86 %; the ear settles within seconds and takes back two fifths of the difference to 82 dB, at most 9 dB | so that steps and hammers fit on ordinary speakers; the same law for both years |

## 3. Clock

Up to 4x every blow falls at its simulated moment. Above that, blows are drawn from the same work at about
twice the real rate and played softly without places of their own: a denser hall, not a faster one. Pause fades out
and puts the audio context to sleep; so does a hidden tab. `prefers-reduced-motion` plays no clanks at the
change of year and limits peaks further.

## 4. Known gaps

- Hands on screen and blows in the ear are not locked together: the men's motion clips have no mark for
  the moment of the blow. Place and operation agree, the single stroke may not.
- The hammer of a Ford assembler of 1914, a Ford chain block and the chain drive itself are stood in for by
  other tools of the same kind.

## 5. Measured (tools/stage_audio_render.ts, 22 Dec 2026)

Nobody has listened to it yet. Same 60 s walk in both years, rendered offline:

| | 1913 | 1914 |
|---|---|---|
| Loudness, peak | -24.8 LUFS, -4.6 dBFS | -28.4 LUFS, -11.3 dBFS |
| Median level of 100 ms pieces | -31 dB | -37 dB |
| Blows placed | 14 369 | 2 453 |
| 40-125 Hz against 1-4 kHz | about even | 7 dB weaker |
| Repetition while standing at the entrance | none at the chain's step | weak peaks at 1.10, 2.24, 3.34 s: the chain's step on three lines |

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
