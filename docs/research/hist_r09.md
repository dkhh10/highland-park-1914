# Historian run r09 (2026-12-12): brace size, trough refilling and "set", workforce origin

Three sourcing questions raised in D043 item 3 and D044 items 6-7. Inputs only; no KPI target
used or written. Source ids resolve in `docs/sources.md` (entries added this run: S001, S107 and
S144 additions, S163-S168). "Read on the image" means the page image was opened.

## 1. The run-down tool and its size

**Which tool (State A, 1913).** A carpenter's crank (bit) brace with a socket end, beside geared
hand drivers. Evidence:

| Evidence | Date | What it says | Confidence |
|---|---|---|---|
| S144 p.314 text and Fig. 8 (read on the image) | Aug 1913 | field coils: "the nuts screwed on by means of the bit-brace nut wrenches as shown at C"; two braces lie on the bench | high, but field-coil bench, not the flywheel line |
| S144 whole article (OCR, pp.311-316) | Aug 1913 | does not describe the flywheel line at all | high (negative) |
| S107 / R001 (full-resolution copy, measured this run) | 1913 | one far-row man runs down with an upright crank brace on wheels that already carry the upright supports; a geared hand driver with T-handle and side crank stands on a wheel nearby | medium for the tool, low for the station |
| S001 p.108 (earlier run) | spring 1914 | piston job in the same assembling department: "turn screw in with brace", then "Tighten screw with open wrench" | high (fact), analogy for the magneto line |
| S001 p.112 (earlier run) | 1914 | the magneto story "will not be told in full at this time": no magneto tool named | high (negative) |

**Stations.** No text names the stations that used the brace. R001 shows it in use only at the
stage after the magnets are laid (wheels already carry upright supports), which fits the
support-and-clamp operations (op11-op16 in the reconstruction), not the magnet-laying ones.
Low confidence: one frame.

**Length and sweep.**
- *Period catalogues* (S166, Millers Falls via a collector's compilation): ratchet braces were sold
  in 6, 8, 10, 12 and 14 in sweep in 1912-1919. Overall length is not printed for ordinary braces.
  One measured modern example (S167): a 10 in sweep Stanley brace, 14 in long (no date for the
  example, low).
- *R001 measured* (S107 addition): head to socket tip about 365 px at full resolution. Scale from
  the same man's fist (hand breadth about 3.5-4 in) and profile (about 4.7-5 in) is about 25-29 px
  per inch. That gives **about 13-15 in (0.33-0.38 m) overall**, and a grip section of about 5 in,
  which is normal for a brace. The crank offset seen is about 2.2-2.6 in (sweep about 4.5-5 in as
  seen; the crank may be turned away from the camera, so the true sweep may be larger, e.g. 6 or
  8 in). Low confidence.
- The two readings agree: a common 8-10 in sweep brace with a short socket is about 13-15 in long.
- *Not found:* a period catalogue page printing overall length against sweep; any Ford text or
  drawing of the brace or its socket. Searched: S001 OCR (brace, wrench, screw-driver,
  nut-runner); S144 full OCR; local American Machinist v.38-v.41 OCR for "bit brace", "nut brace",
  "brace wrench", "socket brace" (one hit, an assembler's tool list in v.38 naming "1 bit brace
  (Millers Falls No. 12)", not Ford); one web search for catalogue lengths.

**Conflict B1 (for the chief architect).** `world/blender/char_clips.py` uses a brace 0.558 m long
(unsourced). R001 gives about 0.33-0.38 m; S167 gives 0.36 m for a 10 in sweep brace. The 0.558 m
value is about 1.5 times the measured one. 23 in braces existed only as special tools (the Millers
Falls No. 52 sill borer, S166).

**Conflict B2 (for the chief architect).** `world/blender/build_magneto.py` gives the brace prop a
10 in sweep ("common period brace sweep"), and `docs/research/magneto_estimates.md` sec.3.1 uses
an MTM "crank, 10 in" element. 10 in is in the catalogue range (S166). The R001 crank as seen
suggests a smaller sweep (about 5 in seen, perhaps 6-8 in true). One frame cannot settle it. If the
sweep in the operation-time estimate changes, that is an input from an independent observation,
not from any output.

## 2. Parts troughs: refilling, "set", capacity

**(a) Who refilled, how often, from what container.** No source describes refilling the magneto
line's troughs in 1913 or 1914. What is sourced is plant practice, early 1914:
- The clearing-house checkers and counters "count the product into suitable receptacles", tag each
  receptacle, and the tag directs "delivering the components to the proper department by crane,
  mono rail or otherwise". The tag has fields "No. of Boxes" and "No. of Pieces" (S001 p.68, leaf
  91, read on the image).
- Truckmen move components "first to such departments as are most in need of replenishments",
  guided by the shortage chaser's blackboard reports (S001 p.67, earlier run).
- Components "at or below the 3,000 danger limit" are flagged each morning (S001 p.65, leaf 88,
  read on the image). This is the plant's finished-component stores, not a trough level.
- Chassis parts in 1913 came "in lots sufficient for 50 cars each" (S143, earlier run; analogy).

So the sources support delivery in counted, tagged boxes (lots), moved by the clearing house. They
say nothing about who tipped the boxes into the troughs, how often, or whether a trough was
filled to the brim.

*Observation (S107/R001, 1913, one instant):* every trough compartment in view looks well filled,
level with or near the rim in the near bays. This shows a well-stocked line at the moment of the
photograph, not a refill rule. Low-medium confidence.

*Is "never refilled to full" right?* No source settles it either way. In the sim it follows from
the estimate rule (reorder at one lot, deliver whole lots of 50 after a 15 min lead time, capacity
150). Parts are used up during the lead time, so whole lots cannot bring the level back exactly to
capacity. Delivery of whole counted lots matches the sourced plant practice. A fixed brim does
not appear in any source. If the builder wants the photograph's full look as the base state,
starting full at shift start is already the table's estimate.

**(b) What one "set" holds.**
- S144 p.313 (read on the image): "each tray holding a set of magnets for one motor". One set =
  **16 magnets for one flywheel**, kept in polarity order in a tray until assembly.
- Dealer data: "3276 Magnet set ... 16 per set" (S134, modern).
- **S001 does not use "set" for magneto parts.** In the whole OCR, 74 lines use "set"/"sets"
  (excluding "set up" and "setting"), and none is about the magneto (they are foundry patterns,
  cutters, rollers and similar). The brief's attribution of the word to Arnold & Faurote is not
  borne out by the OCR (medium: OCR is noisy).
- No period source uses "set" for bolts, washers, supports, clamps or clamp screws. The
  `sim/params` unit "flywheel sets per compartment" is the project's own unit: the quantity of one
  part type needed for one flywheel. Per-flywheel counts: magnets 16 (S144); magnet bolts 16 and
  clamp screws 16 (S001 p.278: sixteen tapped holes of each size); washers, supports and clamps 16
  each are estimates (1922 and dealer data).
- Because a "set" is a count of one flywheel's worth, equal set capacities give unequal volumes
  (a set of spools is far bulkier than a set of washers). This is expected, not an error. No source
  gives a common capacity.

**(c) Stated capacity or size of the bins.** None found. Searched: S001 OCR (stock, tote, trough,
bins, replenish, truckmen; earlier runs), S001 pp.65-68 (page images), S144 full OCR, S142/S143
(earlier runs). The only figures are the project's photo-scaled estimates (compartment about
21.9 x 9.1 x 7.3 in, `magneto.A.parts.bin_capacity_sets` 150, low).

## 3. Workforce origin (for the crowd's skin-tone estimate)

| Figure | Date | Source | Confidence |
|---|---|---|---|
| About 14,000 workers at Highland Park; foreign-born a majority, especially from southern and eastern Europe | 1914 | S163 (Meyer 2004) | medium |
| American-born 29 %, Poles 21 %, Russians 16 %, Romanians 6 %, Italians and Sicilians 5 %, Austro-Hungarians 5 % (the rest not broken down on the page) | 1914 (month not given) | S163 | medium |
| Foreign-born 9,109, 71 %, from 22 national groups | 1914 | S164 (Meyer 1981, excerpt only, not read) | low until read |
| "Three quarters of the [Ford] employees are of foreign birth" | c.1914 | O. J. Abell, quoted in S163 (original not seen) | low-medium |
| "approximately 75 percent" foreign-born in 1914, 58 % in 1916 | 1914, 1916 | S164 (excerpt only) | low until read |
| "Just fifty African Americans worked in 1916 at Ford's flagship Highland Park plant" | 1916 | S165 (Esch 2018, excerpt only) | low-medium |

**Black workers in 1913/14.** No figure for 1913 or 1914 was found. The earliest figure found is
about 50 at Highland Park in 1916 (S165), against a 1914 workforce of about 14,000 (S163). Even if
all 50 had been there in 1914, that is under 0.4 % of the workforce. For a line of 14 to 29 men
the expected number is well below one. No source places a Black worker on the magneto line or on
assembly at Highland Park in 1913/14. No source says there were none.

**What the sources do not give.** Complexion. Origin is not skin tone, and the sources list
origins only, nearly all European.

**Conflict W1 (for the chief architect).** Foreign-born share in 1914: 71 % (S164 excerpt; matches
American-born 29 % in S163) against "three quarters" (Abell in S163) and "approximately 75
percent" (S164 excerpt, ch. 7). Both readings are in Meyer's own work. A library copy of S164
(the January 1914 nationality table and its archival citation) would settle it.

## 4. What builders could change (not changed here)

- `world/blender/char_clips.py` brace length (0.558 m): about **0.36 m** head to socket tip,
  range 0.30-0.42 m (S107 measured, S167). Sweep about **0.20 m (8 in)**, range 0.15-0.25 m (6-10
  in, S166; R001 suggests the low end). Both estimates, low confidence. With a 0.36 m brace the
  35 in line is no longer ruled out by length. For State B there is no direct evidence for the
  brace on the magneto line (R003 shows geared hand drivers; S001 p.108 shows a brace in the same
  department).
- `world/blender/build_magneto.py` brace prop: same length; sweep 10 in may stay (in the
  catalogue range) or drop to 8 in. The chief architect decides (B2).
- `sim/params/magneto_stocks.json`: no change is required by the sources. Suggest a note that
  "set" means one flywheel's quantity of one part type (S144 for magnets), and that whole-lot
  delivery is consistent with S001 p.68. The never-full behaviour is an estimate that no source
  contradicts.
- `world/blender/char_style.py` SKIN: the comment "largely European-born workforce" is now
  sourced (S163). The palette can be labelled as variation within a mainly European workforce
  (S163 shares). Weathering and complexion are not sourced. Black workers at the 1913/14 magneto
  line: expected count well below one (S163, S165). No hex values follow from these sources.

## 5. Unknown after this run

- A period catalogue page printing a brace's overall length (lists found give sweep only).
- The brace's socket size and length; who on the line used it in 1914.
- Any trough refilling rule, refill interval, or trough capacity on this line.
- Any 1913/14 count of Black workers at Highland Park; Meyer's January 1914 nationality table
  (S164) and Esch's footnote source (S165), both unread.
- Not opened: the July 1914 Engineering Magazine magneto plates (protocol not invoked).
- For the owner (library or purchase, no download made): S164 (SUNY Press 1981) and S165 (UC
  Press 2018, ch. 3, pp.83-118).
