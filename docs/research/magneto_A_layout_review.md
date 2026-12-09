# Magneto line, State A (1913): layout evidence review (historian, 2026-12-09)

Scope: the physical layout of the 1913 flywheel-magneto line (spacing of men and flywheels, the
side the men work from, where the parts troughs stand, bench length). Written without reading
`docs/status.md`, `docs/qa/`, `scorer/out/`, `scorer/targets*` or `eval_private/`, and without
running the simulation or the scorer. No output figure was used. Proposals only: nothing in
`sim/params/` or `world/layout/` was changed.

Trigger: the character builder reported (1) 22 in between men is at or below shoulder width,
(2) the troughs are across the line from the men (0.81 m reach), whereas R001 seems to show the
troughs on the camera side with the men.

## 0. A framing correction

State A (September 1913) is not a stationary (one man, one complete magneto) assembly. That was
the method before the line: S001 p.112 (leaf 135, read on the OCR, figures in it are outputs and
are not used): "the Ford fly-wheel magneto had been a one-man assembly, each workman on this job
doing all the assembling of one fly-wheel magneto". From about April/May 1913 the work was a
sliding line, pushed from man to man (`magneto.A.line.drive`, estimate). The 29 positions are
29 men along that line, one operation each (`magneto.A.crew.total`, `magneto.A.operations.count`).

## 1. Material examined

| Item | Date | What it gives | Rights |
|---|---|---|---|
| R001, NARA 1633486 (S107), 3916 x 2826 px | Apr-summer 1913 | the line, men, flywheels, troughs, legs | PD-ship |
| R108, S001 p.19 (leaf 40), page image 2125 x 3288 px (intern copy of IA leaf 39) | undated, 1913 hardware | same line, other stretch | PD-ship |
| R002, S001 p.109 (leaf 132) | spring 1914 | west end, 1913 pipe stand; men on both sides in 1914 | PD-ship |
| R119, R120, American Machinist v.39 p.314 (S144) | Aug 1913 | field-coil bench (no men), insulating room (no men) | PD-ship |
| S001 pp.102, 109, 111-115 (leaves 125, 132, 134-138); p.102 and p.109 read on the page images, the rest on the OCR | spring 1914 text | assembly principle, line height, crews | PD |
| `docs/research/periodicals.md` sections (iv) and (vii) | - | American Machinist Aug 1913 and Engineering Magazine Jul 1914 contents | - |
| S101 (Assembly Magazine 2003, secondary, copyrighted) | 2003 | via `magneto.md` C9 only | cite only |

Not available on disk: the THF "Static assembly of magnetos, c.1913" print (S138 / L02); it is the
pre-line bench and reference-only in any case. Ford Factory Facts (S147): no magneto view in the
photo index; not searched further.

## 2. Measurement method

- **Reference length:** the flywheel outside diameter. Baseline 16 in (S135, scaled, low); 18 in
  (S154, "perhaps 18 in.") is the named alternative (D013 F1). Every length below is given for
  both. Other references (27 in rail, plank width) were not usable: the rail top is never seen
  square-on and the planks are only in the far right corner.
- **Flywheel pitch:** I marked the near-rim centre of every flywheel on the rail from the bare
  one nearest the camera (F1) to F13 (full-resolution x positions about 1350, 1905, 2300, 2725,
  2950, 3130, 3270, 3400, 3510, 3600, 3685, 3760, 3835). With a vanishing point fitted at x about
  5000, 1/(x_vp - x) rises by a near-constant step (0.043-0.053 x 10^-3) from wheel to wheel,
  except one step of about 1.4 pitches between F3 and F4. Cross-check that no wheel is missed:
  the along-line image pitch is about 0.55 of the wheel's own major axis both near (F5: 180 px
  against 330 px) and far (F9-F10: about 90 px against about 160 px). Reading: the wheels touch,
  pitch = OD + 0 to 0.5 in, with an occasional gap of about half a wheel near the start.
- **Men against wheels (method A):** each man is placed at the wheel his hands or tool are on
  (blurred hands, brace bits and a vertical spindle tool were followed down to the rim). Bodies
  are not used directly: they stand across the line, and in this oblique view a cross-line offset
  moves the image point along the line.
- **Men against heads (method B, check only):** head-to-head image distance scaled by the
  man's own cap width (taken as about 10 in) and the 0.55 along-line foreshortening. Less
  reliable: the men lean by different amounts and stand at different distances from the rail.

## 3. Answers

### Q1. Spacing of men and of flywheels, 1913

| Man (R001, far-side row) | Works on | Evidence |
|---|---|---|
| M1 knitted cap, striped shirt | F2 (right hand); left hand in the nearest trough | hands |
| M2 waistcoat, white sleeves | F4 | both hands |
| M3 jacket with badge | F5 | blurred right hand |
| M4 dark cap, bent | F7 | brace bit on the rim |
| M5 cap, brace | F8-F9 | brace bit |
| M6 moustache | about F9-F10 | hands at a vertical spindle tool |
| M7 | F10-F11 | hand on the spindle tool handle |
| M8, M9 | about F12, F13 | heads and hands, blurred |

- **Per man (method A):** M1 to M8 is 7 intervals over about 10 pitches, **1.4 pitches per man**;
  by sub-stretch 1.25 to 1.6. Range 1.2-1.6.
- **Per man (method B):** 13 to 25 in between successive heads at OD 16, mean about 19 in;
  i.e. about 1.2 pitches. Used only to bound method A from below.
- **In inches:** at OD 16: about 22-23 in (range 19-26 in); at OD 18: about 25 in (range 22-29 in).
  At 22 in the current table value sits in the middle of the 16-in reading.
- **Per unit:** flywheels touch on the slide, pitch 16-16.5 in (OD 16) or 18-18.5 in (OD 18),
  with an occasional gap of about half a wheel near the start of the line.
- **Relation:** fewer men than wheels, about 1 man per 1.4 wheels, so about 0.4 of a waiting
  wheel between neighbours (agrees with `magneto.A.station.buffer_capacity` = 1, range 0-2).
  No man is seen working two wheels in turn or walking; each man's hands are on one wheel (M1
  also reaches into the trough). **No men on the near side** in either 1913 view, so no
  both-sides stagger. On the one working side the men are staggered in depth and turned: M2
  leans far over the rail, M3 stands back with his arm past M2's shoulder, M4 and M5 bend low
  with braces, and several torsos are turned obliquely to the line. Their outlines overlap in the
  image. That is how the photo shows men at about 22 in. In plan, men did not all stand square
  to the line at one stand-off.
- **Confidence:** relation (1.2-1.6 pitches per man) medium; inches low-medium, because the OD
  is itself low (16 vs 18 in, D013 F1). The shoulder-width figure in the builder's report
  (0.48-0.57 m) was not checked against an anthropometric source (no network in this run).
  0.57 m is a large value for a clothed man of 1913; checking it is left to the builder.

### Q2. Which side the troughs are on; where the men stand in R001

- **R001:** the camera stands in the near-side plank aisle at the start (receiving) end of the
  line: the nearest wheel (F1) is bare, F2-F3 have magnets laid in, and later wheels carry the
  supports and clamps. **Men on the near (camera) side: 0. Men on the far side: about 9-10 in
  the main row** (M1-M9 plus blurred heads beyond), and about 5 more at other benches behind and
  to the left. The near side holds the troughs and an empty aisle. The far side holds the men.
  The line between them is two rails with an open slot between, carrying wheels nearly
  edge to edge.
- **Trough position:** sheet-metal troughs stand outboard of the near pipe legs. Their back wall
  is at about the leg line and the near rail. Their top lies well below the rail top. They are
  in the first three leg bays only (bays ending at full-res x about 2330, 3080, 3460). The next
  two bays in view (to x about 3880) have no troughs, only a low outer pipe rail on the near
  side; a contrast-stretched crop shows floor and braces there.
- **Reach:** M1's left forearm goes down behind F1, through the slot between the rails, and his
  hand comes out under the near rail into the nearest trough (medium that the hand is his,
  low-medium on the exact path). So the far-side men did take parts from the near-side troughs,
  stooping over the 27 in line. Estimated geometry (low-medium): near rail outer edge about 9 in
  from the line axis (the wheel spans both rails); trough about 10 in deep; **trough centre about
  0.33-0.45 m from the axis on the near side**, not 0.55 m as in the world layout's `sides`
  reasoning. A man stooping 30-45 degrees has his shoulder over or just behind the far rail, so
  the horizontal reach is about 0.5-0.7 m, plus about 0.25-0.35 m down. That is long but
  possible, and it is what R001 shows.
- **R108:** the same arrangement. Men (about 6-8) on the far side, one long trough on the near
  (camera) side over at least three bays, the near aisle empty except for clothing hung on a
  stand. The moustache man of R001 (M6) appears first in R108's row. Either the camera stood
  further along the line or men had moved; the two views cannot be lined up.
- **Builder's claim (2):** not supported. In R001 the troughs are on the camera side, but the men
  are not: they are across the line. The current `sides` (men N, troughs S) agrees with both
  photographs.
- **Confidence:** men on one side only, troughs on the other: **medium-high** for the stretches
  seen (two independent 1913 views agree), medium for the whole line.

### Q3. What the texts say

- **Bench or line length:** not stated. Searched S001 pp.102-115 (leaves 125-138) on the OCR,
  and pp.19, 102 and 109 on the page images (pp.111-115 OCR only in this run; the table's quotes
  from them were image-checked earlier); `periodicals.md` (American Machinist 21 Aug 1913
  Colvin article: silent on the line; Engineering Magazine Jul 1914 = S001 text).
- **Men at the line at one time:** only S001 p.112 (leaf 135): "placed in work with 29 men,
  splitting the one-man operations into 29 operations" (start-up, spring 1913), and p.114 (leaf
  137): 18 men about March 1, 1914. Nothing dated September 1913. R001 shows about 9-10 in the
  stretch in view.
- **One man per complete magneto (stationary):** only before the line (p.112 quote in §0).
- **Arrangement of units and parts:** general principle only, S001 p.102 (leaf 125, read on the
  page image): "The Ford shops assembling practice is to place the most suitable component on
  elevated ways or rails, and to carry it past successive stationary sources of component supply,
  and past successive groups of workmen who fix the various components to the principal
  component". R108 caption (p.19): "The work is moving toward the back of the picture, approaching
  completion by successive operations as it passes from team to team". Height: p.111 (leaf 134):
  built 8 inches lower than the correct 35 inches. Secondary only (S101, paraphrase): parts bins
  were placed under the line, and each man slid the flywheel to a colleague 18 to 36 inches away;
  source of that range unknown.
- **Comparable 1913 bench (R119, AM p.314 Fig. 8):** two field assembling blocks on one bench, about
  two block diameters apart, with a parts box at the back of the bench. No men are shown, so the
  view gives neither a worker side nor a spacing.

### Q4. What follows for the layout (evidence only)

- **Spacing:** keep 22 in. The evidence now reads 1.2-1.6 flywheel pitches per man, 19-26 in at
  OD 16; confidence could rise from low to low-medium, but not to medium. Suggestion: tie the
  value to the pitch (1.4 x `magneto.A.work.min_pitch`) in the note, so the OD 18 sensitivity
  moves it to about 25 in consistently.
- **Side:** men on one side (N in the layout), troughs on the other (S), as now. Evidence
  raises `magneto.A.workers.side_of_line` from low to medium (proposal below).
- **Troughs:** across the line from the men, centre about 0.33-0.45 m from the axis (layout text
  says 0.55 m). In R001 they occupy only the first three bays. Whether bays further on had troughs
  is not decidable from R001 alone (R108 shows a long trough elsewhere on the line).
- **29 positions:** no source states a length, so there is nothing to fit against. 29 x 19-26 in
  = 46-63 ft of working rail; with 4 ft at each end, 54-71 ft. The table's 60 ft (range 45-80)
  and the layout's 60 ft placeholder inside the 124 ft bay (X 503-627) both accommodate this.
- **Side finding, pipe-leg spacing:** legs at full-res x about 2330, 3080, 3460, 3700, 3880 give
  about 2.5-3 wheels per bay (3.5-4.3 ft at OD 16; 3.9-4.7 ft at OD 18), not the "about 4
  flywheels" (5.5 ft) of `magneto.A.line.pipe_leg_spacing`. Confidence low-medium, so it is not
  proposed below; for the 3D builder to weigh.

## 4. Proposed table entries (medium or better)

| id | old | new | kind | source | locator | confidence |
|---|---|---|---|---|---|---|
| `magneto.A.workers.side_of_line` | `one_side`, confidence low; source S001 p.19 only | `one_side` (unchanged), **confidence medium**; source S107 + S001 | estimate | S107; S001 | NARA 1633486 (R001): 0 men on the near (trough) side against about 9-10 on the far side; S001 p.19 photo (leaf 40, R108): same arrangement | medium |
| `magneto.A.parts.bin_layout` (notes only) | "Bins are on the side opposite the men; reach under the line about 20 in." | add: "troughs stand outboard of the near pipe legs, back wall at about the near rail; centre about 13-18 in (0.33-0.45 m) from the line axis; in R001 present in the first three leg bays only; a far-side man reaches through the slot between the rails into the nearest trough (R001, knitted-cap man)" | estimate | S107; S001 | NARA 1633486 full-res x 900-3900, y 1400-2800; S001 p.19 photo | medium (side and outboard position), low-medium (distance) |

Not proposed (below medium): the spacing value (stays 22 in, low to low-medium); the pipe-leg
spacing (5.5 ft against about 4 ft measured here); trough presence beyond the third bay.

## 5. Undecidable from the material on disk

- The flywheel OD (16 vs 18 in): it scales every length above by 12 %.
- Spacing over the whole 29-man line: only about 13 wheels and 9-10 men are resolvable in R001.
- Whether troughs ran the full length (R001 vs R108).
- Line length, line position in the room, and the September 1913 crew.
- How troughs were refilled (an aisle on the trough side suggests truckers from that side, but
  nothing shows it).
