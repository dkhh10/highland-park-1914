# Crowd w02: W02's dark merged row (D175 open item)

Branch `crowd-w02` from `main` d79c7e58. Question: is the dark merged row at tour waypoint W02 a fault in the model
(placement, pose or phase synchronisation, a clustering bug in the dress draw), or what the sourced layout gives?
**Answer: the model is right. Nothing under `world/src`, `assets/`, `sim/` or `ui/` changed.** Only a diagnostic tool
(`world/tools/row_audit.ts`), this note and the W02 record were added.

## 1. The view and the men (main, t 1800 s, seed 1)

Rendered with `tools/who.ts --waypoint W02 --t 1800` (colour mode, high tier, 1600 px, as crowd r32 did):
`renders/dev/crowd/w02/W02_A_t1800_who_main.jpg` and `.who.json` (50 men in view).

The near row is made up of the simulated magneto workers of State A, seen from behind and at an angle from the north
(the waypoint is "behind the men, north side"). Output of `npx tsx world/tools/row_audit.ts renders/dev/crowd/w02/W02_A_t1800.who.json`:

| Man | Pitch to previous (m) | Body | Clip | Phase (t / clip length) | Stance yaw (deg) | Outfit | Torso | Coat factor |
|---|---|---|---|---|---|---|---|---|
| w9 | - | b5 | fasten.brace.bolt.h27.v2 | 0.83 | -2.8 | jacket | #33302b | 0.87 |
| w10 | 0.539 | b1 | fasten.brace.bolt.h27.v4 | 0.08 | 0.3 | jacket | #2a2a2c | 0.88 |
| w11 | 0.538 | b5 | fasten.brace.bolt.h27.v0 | 0.63 | -0.6 | jacket | #33302b | 0.88 |
| w12 | 0.539 | b1 | fasten.brace.bolt.h27.v2 | 0.17 | 0.9 | jacket | #33302b | 1.21 |
| w13 | 0.538 | b1 | fasten.brace.bolt.h27.v4 | 0.47 | 1.4 | stripe_rolled | #bcc1c7 | - |
| w14 | 0.539 | b2 | place.small_part.h27 | 0.47 | 3.4 | jacket | #33302b | 0.90 |
| w15 | 0.538 | b5 | place.small_part.h27.v0 | 0.36 | 2.1 | shirt_braces | #c2c5c8 | - |
| w16 | 0.539 | b3 | push.slide.h27 | 0.09 | 1.2 | waistcoat_apron | #4a4a48 | - |
| w17 | 0.538 | b5 | wait.h27 | 0.03 | -2.4 | jacket | #3d3229 | 1.17 |
| w18 | 0.539 | b3 | place.small_part.h27 | 0.19 | -3.6 | jacket | #3e3a33 | 0.87 |

Who moves: every man in the row is on his own simulated operation (D142). w9 to w13 brace bolts, w14, w15, w18 and w19
place small parts, w16 pushes the slide, w17 waits. None is idle in a shared pose.

## 2. Cause, checked in the model

**a. Spacing: the placement equals the sourced station layout.** Neighbouring men stand 0.538 to 0.539 m apart along
the row, all on one line (world z -46.634) facing the rail. `magneto.A.station.spacing` is 21.2 in = 0.5385 m (S107,
NARA 1633486; rule 1.4 x `magneto.A.work.min_pitch` 15.13 in, D015 and D023; estimate, confidence low; range 18 to
42 in). The crowd placement does not pack men closer than the stations: the measured pitch is the parameter to 0.5 mm.
The r32 note's "0.4 to 0.5 m" was a misreading; the true figure is 0.54 m. One side of the line only
(`magneto.A.workers.side_of_line`, S001 p.19 and S107, confidence medium), so from a camera behind the men every back
lies in front of the next man.

**b. Pose and phase: not synchronised.**
- Clip phases over the five brace men are 0.83, 0.08, 0.63, 0.17 and 0.47 of the 12 s clip. They are spread, not
  in step: State A's line is pushed by hand and each operation starts when the sim says.
- The brace run takes the stance cycle v0, v4, v2 (crowd r24, r25 and r27, `BRACE_ROW`), so no two neighbours share a
  stance. The per-man stance yaw is +-4 deg, and the lean, shoulder, nod and sway of crowd r32 apply on top.
- What they do share is the brace exception of `crowd_stagger.json` `postureRule.h27`: every man works the brace bent
  at the rail, turned -28 deg, with no depth set-back. That is a recorded compromise (set back or turned otherwise,
  the hands missed the brace bolt by 2.9 to 8.9 cm, or he overlapped a neighbour in 37 to 100 % of pair frames). It is
  not an accidental synchronisation. The D015 depth stagger stays off in State A by the coordinator ruling of
  2026-12-10 (it doubled the neighbour collisions at this pitch, 91 pairs against 35). I did not reopen either one: both
  are measured choices, and changing them for W02 would be choosing a pose by how a view looks (D082).

**c. Dress draw: no clustering artefact.**
- Over ids w1 to w5000, the outfit unit has a Kolmogorov-Smirnov distance of 0.0142 from uniform (5 % critical value
  0.0192) and a lag-1 autocorrelation of 0.0065 over consecutive ids.
- The realised dark-jacket share is 67.1 % against the State A weights' 67.0 % (jacket 0.59 + jacket_apron 0.08).
  Consecutive ids are not correlated.
- Among the 29 simulated men, 23 wear dark jackets (79 %). The binomial expectation is 19.4 +- 2.5 (z about 1.4), so
  this is not unusual.
- In the near row w9 to w16, 5 of 8 wear jackets and w16 a dark waistcoat. w13 (pale stripe) and w15 (pale shirt,
  braces) are light.
- Four of the six near jackets draw the palette's commonest tone #33302b (weight 3 of 10.5). The crowd r29 coat-tone
  factor (0.87, 0.88, 1.21 and 0.90 here) is the existing per-man spread. That repetition is the palette weight acting
  as written, not a fault.

**d. Geometry of the view (estimate).** I modelled each trunk as a horizontal ellipse 0.46 x 0.28 m (an estimate, not
measured on the bodies) at the drawn roots and yaws, and looked at the angular extents from the W02 camera
(`build/w02/overlap.ts`, not committed). The next man's trunk is hidden by 0 to 4 % at the nearest pair, rising to 36
to 55 % by the eighth pair, depending on the sign convention of the -28 deg turn (0 deg turn: 0 % to 41 %). At 0.54 m
pitch, a camera 2 to 3 m behind the row and at an angle to it cannot see a gap between neighbours past the first two
or three. Dark backs that touch or overlap read as one mass whatever the clip phase.

**Conclusion.** The row is what the sourced 1913 layout gives at that camera: men shoulder to shoulder at about 21 in,
on one side, mostly in dark jackets. The plates' own reading of this line is "men stand shoulder to shoulder and partly
overlap, outlines overlapping" (`magneto.A.station.spacing` notes, `docs/research/magneto_A_layout_review.md`). No
placement, phase or draw fault was found, so per the brief nothing was changed.

## 3. Pairs and pixel diffs

No file that the build reads changed (`git diff main --stat` touches only `docs/`, `renders/dev/crowd/w02/` and
`world/tools/row_audit.ts`, which nothing imports). Main-against-branch pairs of W02 and the eight plates (R001 R002
R003 R004 R108 R110 R111 R112) would compare two builds of the same sources. **I did not render them**, to save a
loaded machine 18 headless renders. Their pixel diff is not measured here; it is 0 by construction of the inputs,
except for any render nondeterminism, which this pass does not test.

## 4. Sim untouched, checks (on the branch)

- `npm run typecheck`: 0.
- vitest: 909 passed, 4 skipped.
- `check:ui`: 13/13, 0 console errors, 3 of 3729 frames over 100 ms (0 excluding loads). The machine was loaded
  (lighting 35b Cycles bake); these are not frame-time figures.
- `tour:hash`: `5e1760b2f89e443d…`, unchanged.
- `tools/who.ts` at W02: the record above (sim workers w9 to w29 at their stations, each on his own operation).
- `check_men_work` and `--varied`: near 0 of 70 failing, far 0 of 60.
- `check_cap_shape`: OK.
- `check_worker_variant`: parity OK on 500 ids x (pooled, A, B), skin checks OK.
- No Blender run (lighting 35b held it). Not needed: no clip work.

## 5. Not determined

- The exact share of each neighbour's silhouette hidden at W02. The ellipse model is an estimate, and its turn sign is
  not verified against the rig. A rendered per-man ID mask would settle it.
- Whether a critic still reads the row as one mass after round 18's lighting. How the backs are lit was not examined; that
  belongs to the lighting pass.
- What would change the picture without tuning to the view: a sourced reading that the 1913 men stood further apart
  (the parameter's range reaches 42 in, layout L2 of `magneto_layout_evidence.md`), or new evidence on the dress mix.
  Both are historian questions, not crowd changes.
