# Flywheel magneto line: bottom-up operation estimates (slice 1 inputs)

Author: historian agent (Opus), 2026-12-08. Status: estimates for review by the chief architect.
Inputs written to `sim/params/magneto_A.json` and `sim/params/magneto_B.json`. Reproducible model:
the element arithmetic below was computed by a script (kept outside the repo; every number in the
tables can be recomputed by hand from section 3.1).

## 0. Blind-estimate statement (guardrail 1)

I did not open `docs/research/kpi_evidence_magneto.md`, `docs/research/d001_evidence.md`, anything
under `scorer/`, or `eval_private/`. The output figures of this line are printed in files I was asked
to read (`docs/research/magneto.md`, `docs/decisions.md`) and are widely known. I did not use them:
no element time, revolution count, pitch, spacing or grouping was chosen, adjusted or checked against
any output (units per hour or day, minutes of one man's time, or the bench rate). There is no
reconciliation step. The station grouping minimises the largest station time of my own element
times; it does not use any output. The totals in section 7 are my own numbers, reported uncompared.

## 1. What was assembled on the line

### 1.1 Scope (what was NOT on the line)

- **Coil ("fields")**: made by women in a separate department (S001 p.21 photo, leaf 42) and put on
  at the motor line, ops 63-64 (S001 p.124, leaf 147, read on the page image).
- **Transmission**: not on this line in 1913 or early 1914. The bare flywheel at the receiving end
  of the 1913 line (S107) carries only the three triple-gear pins, and the finished flywheels
  downstream carry no transmission parts. S001 first shows a combined "Transmission and Magneto
  Assembling Line" in the conveyor chapter (p.285, leaf 308), on a page that also dates a chute to
  August 1914. Pagé 1915 describes the transmission being built onto the finished flywheel as a
  separate job (S131 pp.266-267).
- **Starting-crank ratchet**: on the front of the crankshaft, not the flywheel; never part of this
  line. **Starter ring gear**: only from 1919 (S134 item 3269, "Flywheel for cars with a starter,
  1919-1927"; S130 par.281 describes it for 1925). Not in 1913/14.
- **Triple-gear pins**: pressed into the flywheel before the line. S001 p.277 ops 6-8 bore three
  .6755 holes in the flywheel finishing line; the bare flywheel at the line start (S107) already has
  them. Pagé: "the triple gear supporting pins on the flywheel" (S131 p.266).
- **Magnet charging**: not found. The magnets were handled as charged parts supplied in assembly
  order (1922 and 1925 service sources, below); charging is treated as off-line.

### 1.2 Bill of materials per flywheel (1913/14)

| Part | Qty | Spec | Evidence | Confidence |
|---|---|---|---|---|
| Flywheel T-701, gray iron, finished | 1 | 35 lb; OD about 16 in (est.) | S001 p.277 (leaf 300): "rough, 41 pounds; finished, 35 pounds" (image-checked) | weight high, OD low |
| Magnet, V-shaped, permanent, charged | 16 | thinner than 3/4 in before Sep 1914; about 0.7 lb (est.) | S132 p.52 (1922) "16 magnets"; S131 p.80 (1915) "sixteen current producing coils"; S136: 3/4-in magnets from engine 572,437, 4 Sep 1914 | count medium-high |
| Magnet bolt, 3/8-24, drilled head | 16 | 3/8-24 into tapped hole | S001 p.278 op 9 and p.279 op 13 (image-checked): "Tap sixteen holes at same time, 3/8-inch, 24 per inch"; S134 item 3254EU "drilled head", 16 per car, 1909-1921 | medium |
| Magnet bolt washer | 16 | | S134 item 3255, 16 per car, 1911-1927; S130 par.285 | medium |
| Magnet support (spool), brass or aluminium | 16 | | S132 p.52 "16 magnet supports (brass and aluminum)"; S134 item 3257, 16 per car, 1909-1927; spools visible in the bins of S107 | medium |
| Magnet clamp (plate) | 16 | | S132 p.52 "16 clamps"; S134 item 3277, 1911-1927 | medium |
| Brass clamp screw, No.14-24 | 16 | brass ("bronze" in Pagé) | S001 p.278 op 10, p.279 op 14 (No.14 tap, 24 per inch); S132 p.52 "16 screws (brass.)"; S131 p.257 "the cap screw and bronze screw which holds each in place"; S134 item 3278, 1911-1927 | medium |
| Lock wire | ? | | INFERENCE from the drilled bolt heads (S134). No text found. | low |

Good (S132 p.52) explains why the outer ends use brass screws and brass supports: "Because they are
non-conductors of magnetism." The counterbores S001 lists (sixteen 1/4-in and sixteen 3/8-in, p.278
ops 11-12) fit the two sets of fasteners.

### 1.3 Assembly procedure (service practice, used as the template for the factory sequence)

The only step-by-step description found is the Ford Motor Company service manual (S130, 1925,
pars.281-289 and 316-317, pp.77-79 and 84). Paraphrased:
1. Magnets must go on with like poles adjacent; new magnets come from the factory on a board in the
   order they are to be fitted (par.284: "When new magnets are shipped from the factory they are
   placed on a board"). Good 1922 says the same about boxes (S132 p.52).
2. Place magnets on the flywheel, put the washers over the magnet bolts and run the bolts down,
   but do not tighten (par.285).
3. Check polarity by pushing the magnets sideways; none may stick (pars.283, 286).
4. Put the supports under the magnet ends, lay the clamps on, run the brass screws through clamp and
   support into the flywheel; draw screws and bolts down tightly (par.287).
5. After the transmission is assembled: gauge the clamp faces for height and alignment, tap high
   clamps down with a copper or lead hammer, retighten, peen the brass screw ends (pars.316-317).

Differences for 1913/14: the brass screws went into tapped No.14-24 holes (S001), not through the
flywheel and a ring gear, so peening is not included; the gauge step is kept as a possible line
station (low confidence).

### 1.4 What the photographs show (observations, not inferences)

**S107 / R001, NARA 1633486 (1913, 3916 x 2826 px; pixel coordinates are full resolution):**
- Bare flywheel at the receiving end (x 890-1810, y 1820-2150): face up on two angle rails, three
  triple-gear pins at the hub, a ring of small holes visible.
- Next flywheels (x 1500-2300): magnets in place in a radial V pattern; further down (x 2900-3900,
  y 1100-1500): many vertical screws standing in clamps, i.e. screws placed but not yet run down.
- Flywheels touching or nearly touching all along the visible rail (no fixed pitch).
- Tools: two bit braces in hand (x about 2700-3100, y 1300-1700); a geared hand driver with T-handle
  and side crank standing on a flywheel (x about 3560, y 820-1100); no power tools.
- Men on the far side only, shoulder to shoulder, stooping; about 8 in the main row, more beyond.
- Parts: sheet-metal troughs hung under the near rail from pipe legs with floor flanges, 2-3
  compartments per bay; contents visible: hex bolts/cap screws, washers, spool-shaped supports, flat
  pieces (clamps). A hand reaches into a bin from under the rails (x 1700-2000, y 2400-2600).
  Magnets are not seen in bins.
- Pipe legs at x about 3060, 3450, 3690, 3870 (y 1500-2000).

**S001 p.110 (leaf 133), "Middle of ... Line" (1914):** about 10 men standing upright; two men on
the far side (facing the camera) hold vertical tools with box-shaped gear cases at chest height
(same type as the geared driver in S107); men with their backs to the camera on the near side, so
probably both sides worked. Flywheel spacing on the chain: not resolvable (checked at 600 dpi).
**S001 p.110 lower (1914, east end):** round columns, racks of stacked light-coloured round parts.
**S001 p.19 (leaf 40), p.109 (leaf 132):** add nothing measurable.
**S138, THF135160 "Static Assembly of Magnetos ... circa 1913" (reference only):** a sheet-metal
topped bench with two flywheel-size assemblies on cylindrical stands, two bit braces, wooden parts
boxes at the back, stacked trays of dark V-shaped parts (magnets) at both sides.

## 2. The 29-operation reconstruction (State A)

All operations: `estimate`, confidence low. "Doc." = step documented by a manual (service practice,
1922-25) or visible in a 1913 photo; "Inf." = my inference. The split of 16 positions into groups of
4 or 8 is everywhere an inference.

| Op | Content | Parts added | Tool | Fastener actions | Doc./Inf. |
|---|---|---|---|---|---|
| 01 | Load bare flywheel onto rails, glance at pins/holes | flywheel | none | 0 | photo (S107) / handling inf. |
| 02-05 | Each: 4 magnets from board, washer on bolt, start bolt 2 revs by fingers | 4 magnets, 4 bolts, 4 washers | fingers | 4 starts | Doc. S130 par.285; photo |
| 06 | Push 16 magnets sideways (polarity), square radially | - | none | 0 | Doc. (service) / station Inf. |
| 07-10 | Each: run down 4 magnet bolts, not tight | - | bit brace | 4 run-downs | photo (braces) / Inf. |
| 11-12 | Each: 8 supports under magnet ends | 8 spools | fingers | 0 | Doc. S130 par.287 |
| 13-16 | Each: 4 clamps, start 4 brass screws | 4 clamps, 4 screws | fingers | 4 starts | Doc. S130 par.287; photo (standing screws) |
| 17-20 | Each: run down 4 brass screws | - | brace / geared driver | 4 run-downs | photo |
| 21-22 | Each: final-tighten 8 brass screws | - | wrench or brace | 8 | Doc. (service) |
| 23-24 | Each: final-tighten 8 magnet bolts | - | wrench or brace | 8 | Doc. (service) |
| 25-26 | Each: lock-wire 8 drilled bolt heads, twist, cut | wire | pliers | 8 | **Inf. only** |
| 27 | Height gauge round 16 clamps; tap 2 high clamps; retighten | - | gauge, copper hammer | 2 | Doc. (service, after transmission) / station Inf. |
| 28 | Final visual and hand check | - | none | 0 | Inf. |
| 29 | Lift finished assembly (about 47 lb) to rack | - | none | 0 | Inf.; racks in S001 p.110 |

Totals per flywheel: 32 finger starts, 32 run-downs, 32 final tightenings, 16 lock-wire passes.
The redistribution over 18 and 14 men in 1914 is in section 4.

## 3. Element times, bottom-up (MTM-1)

### 3.1 Method and unit times

Predetermined motion times from the MTM-1 data card (S133). 1 TMU = 0.036 s. The card is defined
for a normal experienced operator at normal pace without allowances, so pace, variability and
allowances stay out as the brief requires. Unit values used (TMU):

| Code | TMU | Code | TMU | Code | TMU |
|---|---|---|---|---|---|
| R4A | 6.1 | M2A | 3.6 | P1S | 5.6 |
| R4B | 6.4 | M4C | 7.3 | P1SS | 9.1 |
| R8B | 10.1 | M6B | 8.9 | P1NS | 10.4 |
| R12B | 12.9 | M6C | 9.5 | P2SS | 19.7 |
| R16B | 15.8 | M8B | 10.6 | P2NS | 21.0 |
| R20C | 19.8 | M8C | 11.8 | RL1 | 2.0 |
| G1A | 2.0 | M12B | 13.4 | T90S | 5.4 |
| G2 | 5.6 | M12C | 15.2 | T180S | 9.4 |
| G4C | 12.9 | M16B | 15.8 | APB | 16.2 |
| G5 | 0 | M16C | 18.7 | EF | 7.3 |
| B | 29.0 | M20B | 18.2 | Crank, 10 in, per rev | 14.4 |
| AB | 31.9 | M24B | 20.6 | Crank, 6 in, per rev | 12.7 |
| TBC1 | 18.6 | SS-C1 (16 in) | 19.4 | Crank start/stop | 5.2 |

Weight allowance (per hand): up to 2.5 lb none; 7.5 lb x1.06 +2.2; 17.5 lb x1.17 +5.6;
22.5 lb x1.22 +7.4. **Caveat:** these card values were applied from the standard MTM-1 card as I
know it; I could not retrieve a copy of the card online in this run to re-check each value. A
Sonnet check against a printed card (Maynard et al. 1948 or any methods-engineering text) is
recommended before the first scored run.

Derived building blocks:
- **One small part from a bin** (handful of 4, under the line, 20 in): (R20C + G4C + M16B)/4 +
  2 x G2 (isolate one part in the fingers) = 12.1 + 11.2 = **23.3 TMU**.
- **One finger revolution**: 2 x (T90S + G1A) = **14.8 TMU** (0.53 s).
- **Thread revolutions to seat**: 24 tpi (S001) x about 1/2 in engagement = **12 rev** (range
  9-18 for 3/8 to 3/4 in); 2 by fingers, 10 by tool. The bolt or screw drops freely through washer,
  magnet notch, clamp and spool, so only the engagement length turns.

### 3.2 Composite elements

| Element | Composition (TMU) | TMU | s | Low-high factor |
|---|---|---|---|---|
| magnet_set (per magnet) | R16B 15.8 + G1A 2.0 + M16C 18.7 + P1SS 9.1 + RL1 2.0 (magnet) + 2 x part 46.7 (bolt, washer) + M4C 7.3 + P1SS 9.1 (washer on bolt) + M8C 11.8 + P2SS 19.7 + 2 finger rev 29.6 + RL1 2.0 | 173.7 | 6.25 | 0.8-1.3 |
| align_check (per flywheel) | 16 x (R4A 6.1 + 2 x M2A 3.6) + 2 x EF | 227.4 | 8.19 | 0.6-1.6 |
| support (per spool) | part 23.3 + R4B 6.4 + G1A 2.0 + M2A 3.6 (lift ends) + M6C 9.5 + P2SS 19.7 + 2 x RL1 | 68.5 | 2.47 | 0.8-1.3 |
| clamp_screw (per position) | part 23.3 + M8C 11.8 + P1NS 10.4 + RL1 (clamp) + part 23.3 + M8C 11.8 + P2SS 19.7 + 2 finger rev 29.6 + RL1 | 133.9 | 4.82 | 0.8-1.3 |
| rundown_brace (per fastener) | M8B 10.6 + P1NS 10.4 (socket on head) + 10 rev x 14.4 + 5.2 | 170.2 | 6.13 | 9 rev 4.57 s - 18 rev 9.24 s (+15%) |
| rundown_geared (per fastener) | M8B x1.06 +2.2 (3.5-lb tool) + P1NS + (10/3) rev x 12.7 + 5.2 | 71.4 | 2.57 | 2.11-3.48 s (+15%) |
| tighten (per fastener) | M8B + P1NS + APB 16.2 + 2 x T90S | 48.0 | 1.73 | 0.8-1.3 |
| lockwire_8 (8 heads) | 8 x (M6C + P2NS + G1A + M6B + RL1) + get wire 38.5 + 6 x T180S + pliers, cut, aside 70.7 | 512.6 | 18.45 | 0.5-2.0 |
| gauge (per flywheel) | get gauge 42.1 + 16 x EF + 8 x T90S + aside 17.8 + 2 x (get hammer 33.6 + 2 x M6B + aside 17.8 + tighten 48.0) | 454.3 | 16.35 | 0.5-2.0 |
| inspect | 16 x EF + 4 x T90S + 8 x (R4A + G1A + M2A) | 232.0 | 8.35 | 0.5-2.0 |
| load (35 lb) | R12B + G1A + G2 + 0.5 x (B + AB) + M24B x1.17 +5.6 + TBC1 + M12C x1.17 +5.6 + P1S + RL1 + 2 x EF | 144.8 | 5.21 | 0.8-1.3 |
| unload (about 47 lb) | R12B + G1A + G2 + M12B x1.22 +7.4 + TBC1 + M24B x1.22 +7.4 + P1S + RL1 + 0.5 x (B + AB) | 138.9 | 5.00 | 0.8-1.3 |
| rotate flywheel 90 deg | R8B + G1A + M8B x1.06 +2.2 + RL1 | 27.5 | 0.99 | 0.8-1.3 |
| push to next man (1913) | R8B + M20B x1.06 +2.2 (7 lb effective) | 31.6 | 1.14 | 0.8-1.3 |
| tool pick-up and lay-down | R12B + G1A + M12B + RL1 | 30.3 | 1.09 | 0.8-1.3 |
| return walk (1914 chain) | 2 x SS-C1 16 in | 38.8 | 1.40 | 0.8-1.3 |

### 3.3 Operation times, State A (1913, bit braces, hand-pushed)

Each op = elements x count + rotations + tool pick-up (if a tool is used). The push to the next man
(1.14 s) is a separate parameter (`magneto.A.transfer.push_time_s`), not inside the op times.

| Op | Elements | Most likely s | Low-high s |
|---|---|---|---|
| 01 | load | 5.2 | 4.2-6.8 |
| 02-05 (each) | 4 x magnet_set + 1 rotate | 26.0 | 20.8-33.8 |
| 06 | align_check + 4 rotate | 12.2 | 8.1-18.3 |
| 07-10 (each) | 4 x rundown_brace + 1 rotate + tool | 26.6 | 20.0-45.2 |
| 11-12 (each) | 8 x support + 2 rotate | 21.7 | 17.4-28.2 |
| 13-16 (each) | 4 x clamp_screw + 1 rotate | 20.3 | 16.2-26.4 |
| 17-20 (each) | 4 x rundown_brace + 1 rotate + tool | 26.6 | 20.0-45.2 |
| 21-24 (each) | 8 x tighten + 2 rotate + tool | 16.9 | 13.5-22.0 |
| 25-26 (each) | lockwire_8 + 2 rotate | 20.4 | 10.8-39.5 |
| 27 | gauge + 4 rotate | 20.3 | 11.3-37.9 |
| 28 | inspect + 4 rotate | 12.3 | 7.3-21.9 |
| 29 | unload | 5.0 | 4.0-6.5 |
| **Sum of 29 ops** | | **604.8** | 453-917 |
| + 28 pushes | 28 x 1.14 | 31.8 | |
| **Total work content per magneto, State A** | | **636.6 s (10.6 min)** | about 480-960 |

The 29 op times are unequal (5 to 27 s). I did not balance them: no source gives the 1913 split,
and equalising them would be a choice the sim's bottleneck behaviour depends on. Two crude
cross-checks against independent S001 motor-line times (p.123-124, leaves 146-147, May 1914, read
on the images): op 55 "Pull No. 1 and No. 4 rods to crank pin and put on nuts and cotter pins",
1 man, 60 s (2 nuts, 2 cotters plus handling); op 62 "Tighten 15 cylinder-head bolts and put in 4
bogus plugs", 1 man, 45 s (about 2.5 s per bolt, my `tighten` = 1.73 s without allowances).
Same order of magnitude; not used to adjust anything.

## 4. State B: distribution over 18 and 14 stations (chain line, 1914)

Changes from State A, each from independent evidence: (a) run-downs with geared hand drivers
(S001 p.110 photo), 2.57 s instead of 6.13 s per fastener; (b) no push; (c) per station cycle one
tool pick-up per tool kind and a 1.40 s return walk. The line height (35 in instead of 27 in) and
"hurrying the slow men" are pace effects and stay out of the times. Grouping = contiguous groups of
the 29 reconstructed ops that minimise the largest station time (my assumption that Ford balanced
the work; S001 gives no grouping). One man per station assumed.

**14 stations** (`magneto.B.st01-st14`, grouping `magneto.B.stations.grouping_14`):

| St | Ops | s (low-high) | St | Ops | s (low-high) |
|---|---|---|---|---|---|
| 1 | 01, 02 | 32.6 (26.1-42.4) | 8 | 14, 15 | 42.0 (33.6-54.5) |
| 2 | 03 | 27.4 (21.9-35.6) | 9 | 16, 17 | 34.0 (27.5-46.9) |
| 3 | 04 | 27.4 (21.9-35.6) | 10 | 18, 19, 20 | 36.3 (29.7-55.2) |
| 4 | 05, 06 | 39.6 (30.0-53.9) | 11 | 21, 22 | 34.1 (27.3-44.3) |
| 5 | 07, 08, 09 | 36.3 (29.7-55.2) | 12 | 23, 24 | 34.1 (27.3-44.3) |
| 6 | 10, 11 | 35.5 (28.6-48.8) | 13 | 25, 26 | 42.3 (22.7-80.8) |
| 7 | 12, 13 | 43.4 (34.7-56.4) | 14 | 27, 28, 29 | 39.0 (23.8-68.0) |

Sum **503.9 s** (385-722), largest station 43.4 s.

**18 stations** (March 1914 start-up, `magneto.B_early.station.s01-s18.time_s`): 01+02 32.6;
03 27.4; 04 27.4; 05 27.4; 06+07 25.9; 08+09 25.0; 10+11 35.5; 12 23.1; 13 21.7; 14 21.7;
15 21.7; 16+17 34.0; 18+19+20 36.3; 21+22 34.1; 23+24 34.1; 25 21.8; 26 21.8; 27+28+29 39.0.
Sum **510.6 s** (390-731), largest 39.0 s. This assumes the geared drivers were in use at the
start-up; S001 does not say.

Sensitivity: with bit braces instead of geared drivers the sums are 620 s (14) and 628 s (18).
The tool assumption moves the 1914 totals by about 20%, more than any other single element.

## 5. Bench baseline (pre-line, one man)

Same assembly elements (ops 2-28 with braces, including the 44 flywheel rotations): 581.5 s. Bench
differences: 4 tool pick-ups instead of 12 (4.4 s); fetch the 35-lb flywheel from a floor stack,
3 paces, bend and lift (9.0 s); carry the finished assembly to a rack, 3 paces (7.6 s); own parts
replenishment, one 40-pace trip with 60 s at the stores counter per 10 sets (10.2 s); no pushes.
**Total 612.6 s (10.2 min)**, range about 470-950 s. Bench layout assumed from S138 (bench with
cylindrical stands, parts boxes at the back, magnet trays beside).
Finding worth noting: bottom-up, the bench has about the same work content as the line. Any
productivity difference between bench and line must then come from pace, learning, walking and
idle time, which are the generic fitted parameters (D004 d), not from the operation times.

## 6. Geometry estimates

| Parameter | Value | Range | Evidence and measurement |
|---|---|---|---|
| Flywheel OD | 16 in | 15.5-16.5 | Partial Ford drawing T-701-C (S135, Fig.4): scale from the "13 1/8 DIA" callout (about 87 px/in at 200 dpi; checked against the 1 5/8 R hub dimension, 145 px = 1.67 in); outer tapped holes on a circle of about 14 in (hole A at r = 603 px; second hole 22.5 deg away at r = 606 px); outermost visible arc r about 7.7-7.9 in. Drawing cropped at the top. |
| Flywheel rim thickness | 1.75 in | 1.4-2.0 | S107 bare flywheel: rim side 100 px vs OD 920 px, view elevation about 21 deg (ellipse ratio 0.36). |
| Magnet weight | 0.7 lb | 0.6-0.85 | S137 snippet (13.6 oz each, later magnets), S136 (thicker magnets only from Sep 1914). |
| 1913 slide: spacing of flywheels | 16.5 in (touching) | 16-17 | S107: wheels touching along the whole visible rail. No fixed pitch on a hand-pushed slide. |
| 1913: spacing of men | 22 in | 18-30 | S107: about 8 men against 9-11 flywheels, about 1.3 wheels per man. |
| 1913: buffer between men | 1 flywheel | 0-2 | 22 in per man vs 16.5 in per wheel. |
| 1913: line length | 60 ft | 45-80 | 29 x 22 in + 2 x 4 ft ends. One side worked. |
| 1913: pipe-leg spacing | 5.5 ft | 4.5-7 | S107: about 4 wheels between legs. |
| 1914 chain: work pitch | 18 in | 16-36 | **Not measurable** on the scans. OD 16 in + 2 in for a pusher dog. |
| 1914: zone length per man | 36 in | 30-60 | S001 p.110: men upright and spaced. Check with inputs only: 43.4 s at 44 in/min = 32 in < 36 in; the high bounds would need up to 59 in. |
| 1914: line length | 60 ft one side (35 ft if both sides) | 35-80 | 18 x 36 in + ends. |
| 1914: sides worked | probably both | - | S001 p.110 upper photo, see 1.4. |
| Bins | troughs under the near rail, 2-3 compartments per 5.5-ft bay, about 24 x 10 x 8 in per compartment | - | S107. |
| Bin capacity | 200 sets per compartment | 100-500 | Bulk volume per part 0.05-0.4 cu in. Replenishment by stock men assumed (S001 p.67, clearing house). |
| Magnet supply | boards of 16 in assembly order | - | S130 par.284 (1925), S132 p.52 (1922); trays in S138 (c.1913). |
| Chain carrier design | not visible | - | S001 p.110 caption mentions only "the bottom line of the driving chain" (return strand below the rails). |

## 7. Totals of the bottom-up estimate (my numbers, uncompared)

| Configuration | Work content per magneto, MTM normal time, no allowances | Range | Largest station |
|---|---|---|---|
| Bench, one man (pre-1913) | 612.6 s (10.2 min) | about 470-950 s | - |
| State A, 29 ops, braces, hand-pushed | 604.8 s ops + 31.8 s pushes = 636.6 s (10.6 min) | about 480-960 s | 26.6 s (ops 7-10, 17-20) |
| B_early, 18 stations, geared drivers, chain | 510.6 s (8.5 min) | 390-731 s | 39.0 s |
| State B, 14 stations, geared drivers, chain | 503.9 s (8.4 min) | 385-722 s | 43.4 s |

These are work content, not output. Throughput, labour per unit and idle time will come out of the
simulation together with the fitted pace, variability and allowance parameters.

## 8. How uncertain each block is (frank)

1. **Operation content (low).** No document lists the factory operations. The sequence rests on a
   1925 service manual, a 1922 repair text, S001 hole data and one 1913 photo. Lock-wiring
   (2 ops), the gauge station and the inspection station are inferences; together they are about
   73 s of the State A content (ops 25-28). If they did not exist the totals drop by about 12%.
2. **Fastener run-down (low-medium, and the most sensitive).** 34 of the 605 s in State A are
   finger starts (32 x 2 rev); 196 s are brace run-downs (32 x 6.13 s). The thread engagement (9-18 revolutions) and the brace
   cranking rate drive these; the tool assumption (brace vs geared driver) moves State B by 20%.
3. **MTM values (medium).** Standard card values, applied without a printed card at hand this run;
   MTM-1 was calibrated on mid-20th-century operators, not 1913 workers with poor posture on a
   27-in line. That difference belongs in the fitted pace parameter, which is why it is kept out.
4. **Part presentation (low).** Reach distance to bins (20 in) and handful size (4) set the 23.3 TMU
   per part used 80 times per flywheel (about 67 s). Handful of 2 would add about 35 s.
5. **Geometry (low).** OD from a partial drawing; spacing from one photo; 1914 pitch not measured
   at all. Pitch and zone length set the paced-line behaviour in State B.
6. **Station grouping (low).** Optimised by me, not sourced. Real 1914 groupings could have been
   less balanced; that would lower capacity in the sim.
7. **Dates.** Service procedures are 1922-25; parts data are dealer listings with year ranges
   covering 1913-14; S001 hole data are 1914 (published 1915). Nothing here is dated September 1913.

## 9. Conflicts and points for the chief architect

1. **Line height in project docs.** `magneto.A.line.height` = 27 in (derived from S001 p.111), but
   `docs/reference/photo_index.md` R001 (the 1913 NARA photo) places the camera assuming "the rail
   top at about 35 in / 0.89 m". The men in R001 stoop, which fits 27 in. The photo index camera
   estimate should be redone with 27 in.
2. **Flywheel weight.** S001 p.277: finished 35 lb (1914). Forum snippet (S137): "Flywheel bare
   approx. 23 lbs." (undated, probably a later flywheel). S001 kept.
3. **Brass screw mounting.** S001 (1914): sixteen No.14-24 tapped holes. S130 (1925): brass screws
   run "through the magnet supports, flywheel and ring gear" and peened. A design change with the
   1919 ring gear; the 1925 peening step is excluded from 1913/14.
4. **Magnet-to-coil clearance** (3D only): S131 p.257 (1915) "no more than 1/32nd of an inch";
   S132 p.36 (1922) ".027 in. nor more than .040 in."; S132 p.52 ".025 in. to .040 in." Not a sim input.
5. **18-36 in between men** (S101, secondary, logged as C9 in magneto.md) vs my 22 in from S107:
   consistent at the low end; S101 not used.
6. **Existing `magneto.B.workers.side_of_line` = "possibly_both_sides"**: my reading of the same
   photo supports "both sides" a little more firmly (far-side men face the camera with drivers,
   near-side men have their backs to it). Left unchanged.
7. The new ids S130-S138 used in the JSON files do not resolve until merged into `docs/sources.md`.

## 10. Proposed new entries for `docs/sources.md`

Merged into docs/sources.md on 2026-12-08; ids there are authoritative. (S130-S138 kept their numbers.)

- **S130** Ford Motor Company, *Ford Service* (Model T service manual, 1925; the copy used is
  labelled "1925 Ford Model T Service Manual 2nd Edition", 296 pp.), pars.274-289 (pp.75-79) and
  316-317 (p.84). https://www.dezosmanuals.com/wp-content/uploads/2021/06/1925-Ford-Model-T-Servcice-Manual-2nd-Edition.pdf
  Rights: published 1925, US public domain since 1 Jan 2021; the scan is a third-party upload of
  the PD original. Good for: assembly sequence, polarity, magnet tester, clamp height gauge.
  Confidence: high for service practice, low as evidence of 1913 factory practice.
- **S131** Pagé, Victor W., *The Model T Ford Car, Its Construction, Operation and Repair*
  (Norman W. Henley, 1915). archive.org `modeltfordcarits00pagrich`,
  https://archive.org/details/modeltfordcarits00pagrich . PD (1915). pp.80-81 (Figs.20-21,
  magneto), p.179-180 (Fig.55, brace "T" for the magnet retaining screws), pp.256-258 (repairing
  the magneto: cap screw and bronze screw per magnet, 1/32 in), pp.266-267 (triple-gear pins on the
  flywheel). OCR read; page images not checked.
- **S132** Good, Alfred A. (formerly Director, Ford Motor Company's Service School), *Ford Car,
  Truck and Tractor Repair* (McGraw-Hill, 1922). archive.org `FordRepair1922`,
  https://archive.org/details/FordRepair1922 (marked Public Domain Mark 1.0). PD (1922). p.36
  (flywheel and clearances), p.52 (Q&A: magneto parts list, brass for non-magnetic ends, order of
  magnets "in the boxes"), p.149 (polarity). OCR read; page numbers from running heads.
- **S133** MTM-1 (Methods-Time Measurement) data card: Maynard, H. B., Stegemerten, G. J. and
  Schwab, J. L., *Methods-Time Measurement* (McGraw-Hill, 1948), and the MTM Association data
  card. Copyrighted; numeric values cited as facts, no text copied. Values in
  `docs/research/magneto_estimates.md` sec.3.1 not re-checked against a printed copy in this run.
- **S134** Lang's Old Car Parts, online catalogue item pages 3252, 3254EU, 3254U, 3255U, 3257,
  3269DU, 3276, 3277, 3278 (per-car quantities and year ranges), e.g.
  https://www.modeltford.com/item/3254EU.aspx (retrieved 2026-12-08). Commercial, copyrighted;
  facts only. Confidence: medium (dealer data, reflects club knowledge, no primary citation).
- **S135** Ford drawing T-701-C, flywheel (partial), reproduced as Fig.4 in "The Model T Ford
  Ignition System & Spark Timing" (undated article, fordmodelt.net),
  https://www.fordmodelt.net/downloads/Model%20T%20Ignition.pdf ; drawing credited "From the
  Research Center collection of the Henry Ford Museum & Greenfield Village". Rights: article
  copyrighted, drawing held by The Henry Ford; reference only. Good for: flywheel geometry (OD
  measured from it, low confidence). Better: request the full T-701 drawing from the Benson Ford
  Research Center.
- **S136** McCalley, Bruce, *Model T Ford Encyclopedia*, MTFCA, page "1914" (comprehensive),
  archived https://web.archive.org/web/2002/http://www.mtfca.com:80/encyclo/1914H.htm .
  Copyrighted; cite and paraphrase. Fact used: magnets 3/4 in thick from engine 572,437, 4 Sep 1914.
  Confidence: medium.
- **S137** MTFCA forum thread "Weight of fully assembled flywheel?" /"Some Transmission Parts
  Weights", https://mtfca.com/phpBB3/viewtopic.php?p=87114 . Not retrieved (HTTP 403); content
  known only from a search-engine summary. Copyrighted. Confidence: low.
- **S138** The Henry Ford, "Static Assembly of Magnetos in the Ford Motor Company Highland Park
  Plant, circa 1913", object 00.1334.74.05371, THF135160, Spooner & Wells print no. 05371,
  https://www.thehenryford.org/collections/explore/artifact/446664 . Rights: "From the Collections
  of The Henry Ford. Gift of Ford Motor Company."; no licence; reference only, do not ship.
  (Probably the same image as photo-index L02, artifact 117112, which has the same title.)
