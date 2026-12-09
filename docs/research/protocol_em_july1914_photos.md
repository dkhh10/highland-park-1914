# Measurement protocol: July 1914 Engineering Magazine magneto photographs

Status: written and to be committed **before** the images are opened (D010 b, QA round 03 N8/N9).
Author: historian agent, 2026-12-09. The author has not seen the images; nobody on the project holds them yet.

**Images.** S106, H. L. Arnold, "Ford Methods and the Ford Shops", The Engineering Magazine,
July 1914, HathiTrust `mdp.39015011400986`, seq 581-583. These are the magneto-line plates that S001
reprints on pp.109-110 (leaves 132-133):
- "West End of Flywheel-Magneto Assembling Line";
- "Middle of ...";
- "Eastern End ...".

Date them as taken before July 1914 publication. They show the 35-in chain line installed about
1 March 1914 (S001 p.111, "three illustrations given herewith").

**Rights.** US publication of 1914, public domain in the US. Use them as reference images. Record
the scan's HathiTrust access terms in `docs/sources.md` at download.

## 0. Rules that bind every measurer

1. **Who measures.** Two independent measurers, M1 and M2. Each is an agent session that has not read:
   - `scorer/targets.json`, `docs/qa/round-*.md`, `docs/qa/calibration-*.md`;
   - `docs/research/kpi_evidence_*.md`, `eval_private/`, or any sim output;
   - this project's State B output figures in any form.

   Each gets only this protocol, the image files and the reference dimensions listed in section 2.
   Neither sees the other's sheet until both are filed. The orchestrating agent strips any figures
   from the brief it writes.
2. **Fixed in advance.** The sheet columns, decision rules and thresholds below are fixed now. A
   measurer may add an observation; he may not change a rule. If a rule cannot be applied, he writes
   "rule not applicable" and why.
3. **No direction.** Results are adopted whatever direction they move any KPI or score. Nobody
   computes or states a KPI effect until the parameter values are committed. The commit message cites
   this protocol's commit hash.
4. **Images as received.** Measure on the HathiTrust page images at the highest resolution offered.
   The only processing allowed is global contrast and gamma, cropping and enlargement; record the
   settings. Do not sharpen or apply AI upscaling.
5. **Sheet.** Each measurer files `docs/research/em1914_measure_M1.md` (or `_M2.md`). For each
   photo it gives the file hash and pixel size. For each item it gives the raw measurements, every
   reference distance used, the reading, and a confidence of high, medium or low.

## 1. Item (a): sides worked

**Count.** For each photo, mark each line position where a man's hands or tools are visibly at a
flywheel. Count the men per side at each such position. Use three classes:
- W, working: hands or a tool in contact with, or within about one hand's breadth of, a flywheel on
  the line;
- N, non-working: hands away from the work, carrying stock, or standing back;
- U, undecidable: hands not visible, or the figure is too dark or blurred.

The near side is the camera side. Note aprons and dress only as description, never as the deciding
criterion.

**Decision rule (applied by M1 and M2 separately, then compared):**
- **Both sides worked:** in at least two of the three photos, at least two distinct positions each
  have a W man on the near side and a W man on the far side at the same time.
- **One side worked:** in every photo where W men can be counted (at least two such photos), all W
  men stand on one side, and at least four W men are counted in total.
- **Undecidable:** anything else, including a single photo with near-side W men.

Outcome mapping:
- **Both sides worked:** `magneto.B.workers.side_of_line` = `both_sides`. The scored baseline loads
  `sim/params/sensitivity/magneto_B_bothsides.json` (re-derived with any change from items c-e).
  `side_14` and `side_18` follow the measured sides only where a station can be identified;
  otherwise they follow the D009 rule.
- **One side worked:** the baseline stays one side. The both-sides table is kept as a sensitivity,
  labelled "refuted by the July 1914 photos".
- **Undecidable:** no change. One side stays the baseline and both sides stays a declared
  sensitivity.

## 2. Item (b): pitch, the spacing of flywheels on the chain

**Reference dimensions** (all independent of output):
- flywheel width across the rim: `magneto.A.flywheel.diameter`, 16 in, estimate. Use it only if no
  better reference is in view, and report its uncertainty (range 15-17 in);
- line height above the floor: 35 in (S001 p.111, sourced);
- column spacing in the bay where columns are visible: the plant drawings give 20 ft;
- any sourced machine or part dimension visible in the same plane.

Each measurer names the reference used per gap.

**Method:**
1. Identify flywheel centres along the line. A flywheel seen obliquely is an ellipse: take the
   centre of the fitted ellipse.
2. Perspective: the rails are straight and parallel. Locate the vanishing point from at least two
   rail or rail-parallel edges. Convert image positions along the line to line distance by the
   cross-ratio, using two reference points of known separation along the line (for example two
   columns 20 ft apart). Alternatively, use the flywheel's own known width at each position as the
   local scale, measured perpendicular to the line.
3. Measure every gap between adjacent flywheel centres that is clearly visible and not occluded.
   **At least 4 measurable gaps across the three photos** are needed to report a pitch.

**Uncertainty.** Report the mean, the standard deviation of the gaps, and an error budget:
- reference uncertainty (for example 15-17 in for the flywheel, which is ±6 %);
- centre-picking error: ± half a rim width in pixels, converted to inches;
- vanishing-point error: recompute with the two extreme rail edges.

State the final pitch as value ± combined uncertainty.

**Irregular spacing.** If the coefficient of variation of the gaps exceeds 15 %, or any gap differs
from the median by more than one flywheel diameter, report "irregular":
- If gaps are integer multiples of a base spacing (some lugs empty), the base spacing is the pitch.
  Record the share of empty lugs as an observation, **not** as an input.
- If no base spacing fits (flywheels free on the rails, pushed), report "no fixed pitch". The
  parameter then becomes a carrier question (item c), and `magneto.B.work.pitch` stays an estimate
  with a note.

**Adoption.**
- If M1 and M2 agree (section 7) and at least 4 gaps were measured, `magneto.B.work.pitch` becomes
  the measured mean. Kind `sourced`, confidence medium (low if only the flywheel-width reference
  was available), with the locator to the seq and the sheets. **The value is taken as measured even
  if it is unfavourable to any KPI.**
- With fewer than 4 gaps, record the readings but keep 18 in (estimate).
- The flywheel diameter is not revised from these photos unless an independent sourced reference
  (line height or columns) is in the same view.

## 3. Item (c): carriers or lugs, and chain type

Record what touches each flywheel and how:
- lug or dog behind the rim;
- pin into the hub bore;
- cradle or fixture;
- none visible (free on the rails).

Also record:
- the chain type: roller, block, detachable link, cable, or not visible;
- whether the chain runs above or below the work (S001 p.110 caption: "bottom line of the driving
  chain");
- whether the wheel lies flat or stands on edge.

Mapping:
- **Hub pin or loose dog:** a wheel can be turned in place, so `rotate` re-presentations may be
  replaced by a turn-in-place element. This is MTM, to be set by the historian after the result.
- **Gripping lug or fixture:** the re-presentation stays as charged now.
- **Not visible:** no change.

## 4. Item (d): tools in hand per station

For each W man with a visible tool, classify the tool:
- geared hand driver (crank on the side, gear case);
- bit brace (offset crank, round head);
- straight screwdriver;
- wrench or spanner;
- none or undecidable.

Note the position along the line (west, middle, east).

Mapping (State B, `magneto.B.tool.rundown`):
- **Geared drivers:** at least 2 run-down tools are classified geared, with M1 and M2 agreeing, and
  no brace is seen. Confidence rises from low to medium.
- **Braces:** at least 2 braces and no geared driver. Switch to `bit_brace` for the 1914 run-down
  operations, using the S001/MTM brace element as in State A.
- **Mixed or undecidable:** no change; record it.

These photos are 1914 only and say nothing about the 1913 tool (QA N9 item 2).

## 5. Item (e): flywheels flat and turnable

For each visible flywheel, note:
- whether it lies flat (face up) or stands on edge;
- whether any man's hand is on the rim in a turning grip;
- whether any flywheel is visibly turned relative to its neighbours (magnet positions not aligned
  along the line).

Mapping:
- If at least 2 flywheels are visibly rotated relative to neighbours on a gripping carrier, or if
  item (c) shows a hub pin, record "turnable". Apply as in item (c).
- Otherwise there is no change.

## 6. Item (f): men visible against the stated crew

Count all distinct men along the line in each photo, by class W, N and U. Note the portion of the
line in view (in feet, by the item-b scale) and whether the photos overlap.

S001 states crews of 18 at installation and 14 later (`magneto.B.crew.*`). Mapping:
- If the W count over non-overlapping views exceeds 14, record that the photos show more than 14
  working men. The photos then date from the 18-man period or show helpers. This is information
  for `magneto.B.crew.*` notes, never a basis for changing crew values without text.
- Station spacing: if W men along one side are spaced regularly, report the spacing as an
  observation for `magneto.B.station.zone_length`. Adopt it (kind sourced, confidence low) only if
  at least 4 spacings are measured and M1 and M2 agree.

## 7. Agreement and disagreement

- **Categorical items** (sides, carrier, tool, flat or turnable): the result stands where M1 and M2
  give the same outcome. Where they differ, a third measurer M3, briefed under the same rules, is
  shown the disputed photo and both sheets' raw marks (not their conclusions). M3's outcome decides
  if it matches one of them. Otherwise the item is **undecidable** and no parameter changes.
- **Numeric items** (pitch, spacing): agreement means the two means differ by no more than the
  larger of the two stated uncertainties. The adopted value is the mean of M1 and M2, with the
  larger uncertainty. If they disagree, M3 measures independently. Adopt the median of the three
  only if M3 agrees with at least one of the others. Otherwise no change.
- The chief architect logs the outcome as a D-entry, quoting the sheets, before any simulation run
  uses the new values.

## 8. What this protocol does not allow

- Choosing which photo, gap or man to count after seeing what it implies.
- Re-measuring because a result is unwelcome. A re-measure happens only for a documented error
  (wrong image, wrong reference), and the reason is written first.
- Using any output figure, chain-speed product or score to choose between readings.
