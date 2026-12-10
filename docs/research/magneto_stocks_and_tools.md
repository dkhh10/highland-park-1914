# Magneto line: stocks, flywheel diameter, run-down tools (historian, 2026-12-09)

Scope: evidence behind `sim/params/magneto_stocks.json`, the flywheel diameter and unit spacing
on the 1914 chain, and the 1913 run-down tool. Inputs only; no output figure of any line was
used. Source ids resolve in `docs/sources.md`. "Read on the image" means the page image was
opened; everything else is OCR and is marked as such.

## 1. Small-part and finished-goods stocks

### 1.1 What the sources say (dated)

| Fact | Date | Source, locator | Verification |
|---|---|---|---|
| 16 permanent magnets per magneto | Aug 1913 | S144 p.311 synopsis | OCR (clean) |
| After charging, magnets go into trays in polarity order, one tray per motor, and stay so until assembled on the flywheel | Aug 1913 | S144 p.313 right column | read on the image (n318) |
| Flywheel drilled and tapped for sixteen 3/8-24 holes (magnet bolts) and sixteen No.14-24 holes (clamp screws) | mid-1914 text; part unchanged 1913-14 | S001 p.278, leaf 301, flywheel ops 9-12 | read on the image |
| Field coils bolted on with "bit-brace nut wrenches" | Aug 1913 | S144 pp.313-314, Fig. 8 | read on the image (n318-n319) |
| Clearing-house checkers, counters and truckmen move components "first to such departments as are most in need of replenishments", guided by the shortage chaser's blackboard reports; the magneto department is among the departments served | early 1914 | S001 pp.66-67, leaves 89-90 | read on the image (leaf 90) |
| Chassis parts delivered "in lots sufficient for 50 cars each", timed to avoid accumulation | Sep 1913 | S143 p.442 (also S142) | from `periodicals.md`; not re-read here |
| Open sheet-metal troughs with compartments of loose bolts, washers, spools and clamps under the near rail; no magnets in them | 1913 | S107 (NARA 1633486, photo R001) | photo, seen |
| At the 1914 east end, at least five stacks of light round objects about 2-3 ft high, probably finished units, not countable | spring 1914 | S001 p.110 lower, leaf 133 (R004), 300-ppi copy | photo, seen; identification uncertain |
| Mid/late-1914 combined line delivers to the motor lines by an inclined chain elevator and two gravity chutes | after April 1914 (post-B) | S001 pp.284-285 | earlier runs; not used for State B |

### 1.2 What the table records

- **Per-flywheel parts.** Magnets, bolts and clamp screws are sourced or derived (16 each). Washers, supports and clamps are estimates (16 each, from 1922 and dealer data). The consuming operations are the reconstructed ops of `magneto_A.json`:
  - op02-op05: magnets, bolts and washers;
  - op11-op12: supports;
  - op13-op16: clamps and screws.
- **Magnets.** They arrive in sourced trays (State A; State B is an estimate carried forward), one set per tray. The first magnet operation takes the whole tray (estimate). The station holds 100 trays (estimate).
- **Compartments.** One per loose part type per consuming station (estimate). That gives 18 in State A and 14 in State B with `grouping_14` (18 with `grouping_18`). Capacity per compartment stays as already tabled: 200 sets, estimate.
- **Replenishment.**
  - Carriers: the clearing-house truckmen, outside the line crew (estimate built on S001 p.67).
  - Rule: reorder at one lot (50 sets), fill in lots of 50, 15 min lead time (all estimates).
- **Finished units.**
  - Rack capacity 40 in both states (estimate from R004; State A has no evidence at all). 2026-12-10: 45 after the rim change of D025 item 1 (b), same arithmetic (see the table note).
  - Removal: a carrier takes up to 10 units every 3 min to transmission assembly (estimates).
  - The last man blocks when the rack is full (estimate, physical reasoning).
- **Input-only check.** These estimates supply 200 per hour. The fastest rates the inputs allow are about 165 per hour in State B (chain 44 in/min over a pitch of at least 16 in) and about 135 per hour in State A (op10 at 26.6 s). So the stocks do not bind in the base case. This is a check on the inputs, not a target.

### 1.3 Gaps (no source; searched as listed in the JSON `gaps`)

- Line-level replenishment: who, how often, how much.
- Compartments per man.
- Any parts presentation on the 1914 high line.
- Number of magnet trays at the line.
- The 1913 finished rack.
- Destination and carrier of the finished units in 1913 and April 1914.
- Whether the crew counts (29, 18, 14) include stock handlers.

### 1.4 Observation for the chief architect (not applied)

In R001 (1913) the second flywheel from the camera already carries a complete ring of magnets while the one in front is bare. Together with S144's rule that each set stays in its tray until it is assembled, this suggests that **one man laid all 16 magnets**, not four men four each as the op02-op05 reconstruction has it. This bears on the magneto_A operation split and is not an input change I can make. Low confidence: it is one frame and the positions of the men are not certain.

## 2. Flywheel diameter and unit spacing on the 1914 chain

- **New evidence (S154).** Colvin, American Machinist, 28 Aug 1913, p.351, read on the image: "the flywheel of the Ford motor is practically a thin cast-iron disk, perhaps 18 in. in diameter".
  - Dated State A.
  - It is an eyewitness engineer's round figure, hedged "perhaps". Medium confidence.
- **Existing estimate.** `magneto.A.flywheel.diameter` is 16 in (range 15.5-16.5). It was scaled from the S135 drawing's "13 1/8 DIA" callout. Low confidence.
- **Conflict F1.** 18 in (S154) against 16 in (S135 scaled). The gap is 2 in, outside the existing range.
  - If 18 in holds:
    - `magneto.A.work.min_pitch` (16.5 in) is below one flywheel diameter;
    - `magneto.B.work.pitch` (18 in = OD + 2 in) would become about 20 in;
    - the State B chain cap at 44 in/min would fall from about 147 to about 132 units per hour.
  - Possible reconciliations, none verified:
    - the "13 1/8" callout may be a bolt circle or the magnet circle, not the rim;
    - Colvin's "perhaps 18" may be loose.
  - The Ford part drawing, or a measured Model T flywheel from a restorer or museum, would settle it.
  - I did not edit `magneto_A.json` or `magneto_B.json`.
- **Unit spacing on the 1914 chain: not found.** Searched:
  - S001 OCR, leaves 128-140 and 300-310, for apart, pitch, spac, centers, lug, dog and inches. The only hits were the piston vises, 60 in apart, and line heights.
  - S144 and S154 (AM v.39 text).
  - Earlier runs' material.

  The pitch stays an estimate.

## 3. Run-down tool, State A (September 1913)

| Evidence | Date | What it shows | Confidence |
|---|---|---|---|
| R001 / S107 photo, crop viewed | 1913 | Bit braces in men's hands, at least one crank brace; a geared hand driver with a T-handle standing on a flywheel; no power tools, no hose or cable | medium |
| S144 p.314 Fig. 8 and text (field assembly, magneto department) | Aug 1913 | "bit-brace nut wrenches"; two braces on the bench | high for field assembly; medium that the flywheel line used the same tool |
| S138 photo (ref-only) | c.1913 | two bit braces on the static bench | medium |
| S131 Fig. 55 | 1915 service book | brace "T" | low (service, not factory) |
| R003 / S001 p.110 upper | spring 1914 | box-headed geared hand drivers along the line | medium (State B) |
| S001 p.122, motor op 72 "Tighten Bolts with Electric Drill" (R031) | May 1914 | power nut-running existed in the motor department in 1914; none seen on the magneto line | high (fact), not applicable to State A magneto |

**Finding:** in State A, run-down was by bit braces with socket ends, with some geared hand drivers. There is no evidence of ratchets or power tools. This agrees with `magneto.A.tool.rundown` as tabled. The Fig. 8 text adds a second, dated 1913 source for it (S144); the chief architect may add S144 to that entry's citation.

## 4. R003 camera note (report only)

The note in `world/cameras/R003.json` is stale. The geometry is not. Detail is in `docs/reference/photo_index.md` §K.

- **Photo reading.** The main working row stands on the far side, facing the camera. Two dark figures stand near-side with their backs to the camera. Four apron men at the left are in profile facing left.
- **Geometry.** The camera is at Y 144, south of the line axis at Y 151.5, looking west. That puts the far side to the north, which agrees with `magneto_B.json` `workingSide: "N"`.
- **What is stale.** The note sentence "workers stand on the south side facing north ... profile facing right" is wrong on both counts.
- **What the direction rests on.** West rests only on the layout's glazing estimate (low).
- **A second, smaller disagreement.** An earlier photo-index entry for R003 counts "about 10 men on the near side". `magneto_inputs_review.md` puts the main row on the far side, and the re-reading above supports the inputs review. The photo index R003 entry text was left as written. The §K note supersedes it.

## 5. Conflicts for `docs/decisions.md` (chief architect)

- **F1: flywheel outside diameter.**
  - S154 p.351: "perhaps 18 in." (Aug 1913, medium).
  - `magneto.A.flywheel.diameter`: 16 in (S135 drawing scaled, low).
  - Affects the minimum pitch and the State B chain pitch.
- **F2: magnet supply form.**
  - `magneto.A.magnet.supply_form` (estimate, "boards", 1922-25 service books).
  - S144 p.313 (sourced, trays, Aug 1913).
  - Not a contradiction in kind: S144 should replace the estimate as the State A source.
- **F3: who sets the magnets.**
  - The op02-op05 split: 4 men, 4 magnets each (reconstruction).
  - R001 with S144: possibly one man sets the whole tray (low).
- **F4: R003.**
  - The camera note text contradicts the current layout and the photo. The geometry is consistent.
  - The photo index's older "near side" count disagrees with the inputs review.
- **F5: ILO allowance wording.**
  - The earlier note had 5 % for men and 7 % for women.
  - The ILO 4th edition text gives a 5-7 % range and no sex split (S155).
  - The recommendation of 9 % is unchanged.
