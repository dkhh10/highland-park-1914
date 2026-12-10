# Flywheel diameter follow-ups: four parameter rules after D023

Historian, 2026-12-10 (Opus 5.5). Input for the chief architect. Answers the four questions the
simulation engineer stopped on after D023 corrected `magneto.A.flywheel.diameter` from 16 in to
14.63 in.

Blindness statement:
- I did not read `scorer/targets*`, `eval_private/` or the target columns of any QA round.
- Each ruling below was written from the sources before any scorer run with the changed value.
- The scores in section 6 are reported as measured. Nothing was adjusted in response to them.

Sources used:
- S311, the Ford record print of part T-701-C "Flywheel" (latest change 20 January 1927). Read on
  the three images under `docs/reference/restricted/thf_flywheel_1927/` and on the 42 zoom tiles
  of the section view, stitched at about 84.5 px per inch. Rights: reference only, never shipped.
- S001, p.277 (leaf 300), for the finished weight.
- S107, NARA 1633486 (R001), for the photo readings. Public domain.
- The project's own research notes, cited by file and section.

## Summary

| Parameter | Depends on the outside diameter? | What the rule gives now | Ruling | Effect on the simulation |
|---|---|---|---|---|
| a. `magneto.A.station.spacing` | Yes. D015 ties it to the wheel pitch: 1.4 pitches per man. The R001 head reading also depended on the 16 in wheel, through the camera scale. | 1.4 x 15.13 in = 21.2 in | **Change 22 -> 21.2 in** | No simulation input reads it. `buffer_capacity` stays 1. The world layout moves. |
| b. `magneto.A.flywheel.rim_thickness` | The photo estimate scaled with the outside diameter: 1.71 in at 14.63 in. S311 dimensions the rim directly. | S311: 1.057 / 1.067 in finish | **Change 1.75 -> 1.06 in**, from the drawing | 3D only. The `rack_capacity` note uses the rim (flagged, not changed). |
| c. `magneto.A/B.parts.bin_capacity_sets` | Yes. The compartment size was scaled from the outside diameter. | 200 x (14.63/16)^3 = 153 sets | **Change 200 -> 150 sets** (both states) | Line-side stocks. They did not bind before. |
| d. `magneto.B.transfer.return_walk_s` | No. "16 in" is the length of each side step, not the wheel. | unchanged, 1.40 s | **No change** | none |

## a. State A man spacing, 22 in

**Basis of the 22 in.** Two readings stand behind it.

1. The D015 rule: about 1.4 flywheel pitches per man (range 1.2-1.6).
   - It was read in R001 from the wheel each man's hands or tool are on
     (`magneto_A_layout_review.md` section 3, Q1, method A).
   - It is a count of wheels per man, so it does not depend on the camera or on any assumed length.
   - D015 ordered that the spacing be "expressed as 1.4 x the minimum pitch". The table note
     repeats this: "any diameter or pitch sensitivity moves the spacing by the same factor 1.4".
2. The R001 head-to-head reading (D022 item 1).
   - Eight heads about 23 in apart, 20-26 in over the camera variants
     (`magneto_layout_evidence.md` section 1.1).

**Is the R001 head reading scaled against a 16 in wheel? Yes.**
- A head gap in inches comes from back-projecting the heads with the R001 camera.
- That camera's focal length, and so its scale, came from the outline of a 16 in rim (pass 2,
  `matched_cameras_slice1.md` section 7.3).
- Without the wheel outline, the focal length is not determined (camera pass 3, section 7.7 of
  that note: the solver gives f an infinite sigma). Over the plausible lenses the same heads give:

| Assumed hfov (deg) | 35 | 40.5 (pass-2 value, kept as operative) | 45 | 51 | 57 |
|---|---|---|---|---|---|
| Mean gap of heads M2-M8 at Y 152.8 (in) | 26.0 | 22.9 | 21.0 | 19.0 | 17.5 |

- Fitting a true-size 14.63 in rim as information gives hfov 40.0 and 22.8 in. That rim fits the
  outline poorly, though (about 40 px rms), so it does not fix the lens.

**Ruling.** The head reading cannot serve as the basis: in inches it is only as good as an
assumed lens. The D015 relation is the camera-free reading, and D023 item 2 says derived values
follow their existing rule and nothing else.

- Rule: `magneto.A.work.min_pitch` x 1.4 = 15.13 x 1.4 = **21.18 in, taken as 21.2 in**.
- Range: 18-42 in, unchanged (D022 item 1). The rule's own band, 1.2-1.6 pitches, is
  18.2-24.2 in.
- Confidence: low, unchanged.

**Conflict to record.** Before D023, the table held 22 in where the rule gave 23.1 in (1.4 x
16.5). D015 kept 22 as "the middle of the 16-in reading". The new value follows the rule exactly.
It does not carry over the old 1 in offset, because that offset has no source.

**Effect.**
- No simulation input reads `magneto.A.station.spacing`. I checked `sim/scenarios/*.json` and
  `sim/src` with grep.
- The one derived input, `magneto.A.station.buffer_capacity`, stays 1. 21.2 / 15.13 = 1.40
  wheels per man, so there is room for 0.40 of a waiting wheel, which is still one place.
- No change in State A or State B output is expected. Section 6 has the measurement.
- What does move:
  - The world layout (`world/layout/magneto_A.json` station positions, 0.8 in less per man).
  - The `magneto.A.line.length` note: 29 x 21.2 in + 8 ft = 59.2 ft. The tabled "about 60 ft"
    stands.
  - The R108 and R001 along-line anchors at st01: -0.03 ft. This is negligible against their
    sigma.

## b. Flywheel rim thickness, 1.75 in

**What S311 dimensions.** Read on the stitched tiles of the section view ("Section-AB"), at the
top of the section:

| Printed dimension | What it spans | Reading |
|---|---|---|
| "1.160 / 1.175 ROUGH", "1.057 / 1.067 FINISH" | Axial width of the rim body, face to face, at the outer diameter of the main rim | **rim width 1.06 in finished** |
| ".685 / .690" | Axial width of the outermost lip, the band from the 13.435 in seat out to the 14.63 in outside diameter. The 16 holes on "7 R." pass through it (the hole's centre line runs through this band in the section). | 0.69 in |
| "13.466 / 13.476 1ST ROUGH TURN", "13.445 / 13.450 2ND ROUGH TURN", "13.435 / 13.437 DIA. FINISH" | The step on the other face: the seat of the starter ring gear, 1.06 - 0.69 = 0.37 in wide | post-1919 feature (D023) |
| "2 5/32" | Overall width over hub and rim | 2.16 in |
| "12 1/16 DIA." | Inside diameter of the rim | rim about 1.28 in deep radially |

- On the 1927 part, then, the outer surface at 14.63 in is 0.69 in high.
- A 0.37 in step at 13.435 in sits beside it. The whole side band seen on a wheel lying flat is
  about 1.06 in.

**Does the 1913 wheel differ?** No source gives the 1913 section. The weight argument limits it:
- S001 p.277 (leaf 300) gives "finished, 35 pounds" for 1913. S311 gives "weight after machining
  36 lbs. approx." for 1927.
- A 1.75 in rim of the same outside and inside diameters would add about 0.69 in x 1.28 in x 2π x
  6.67 in, about 37 cu in of cast iron, or about 9.6 lb at 0.26 lb per cu in (an estimate).
- That would make a 1913 wheel of about 43-46 lb against the 35 lb S001 prints. Filling the 1927
  ring-gear seat back in adds only about 2.5 lb.
- So the 1913 rim cannot have been much wider than the 1927 one.

**The photo estimate.** The tabled 1.75 in came from R001: rim side 100 px against an outside
diameter of 920 px, corrected for the view elevation (16 x 0.109 / 0.93 = 1.9, rounded down).
- The ratio itself does not depend on scale.
- At 14.63 in it gives 1.71 in, still 60 % above the drawing.
- Likely causes are halftone or print blur of the rim edges and the dark rail band under the
  wheel. None is proven.

**Ruling.** Change to **1.06 in**: the S311 finished rim width.
- Kind `sourced` (S311, section view).
- Confidence low: the dimension is explicit, but its use for 1913 rests on the weight agreement.
- Range 0.69-1.2 in: the outer lip alone up to the rough-turned width.
- The photo reading of 1.7 in is recorded as a conflict (section 7).

**Effect.**
- 3D only: `world/src/lineLayout.ts` reads it for the drawn wheel. No simulation input reads it.
- One estimate uses it in its arithmetic: `magneto.B.stock.finished.rack_capacity` (40).
  - Its note stacks an assembled flywheel at "about 4 in (rim 1.75 in, magnets and clamps
    above it)". At 1.06 in the same arithmetic gives about 3.3 in per unit, 9 per stack and
    about 45 per rack.
  - This value is outside the four asked. Flagged for the lead, not changed.

## c. Parts bin capacity, 200 sets per compartment

**Basis.** The note of `magneto.A.parts.bin_capacity_sets` reads:
- compartments "about 24 x 10 x 8 in (scaled from the flywheel OD)", that is, scaled on the 16 in
  wheel in R001;
- about 1,000 cu in of parts in a half-full compartment;
- the spools, the bulkiest part at about 0.4 cu in, set the count.
- "200 taken". `magneto.B.parts.bin_capacity_sets` is "carried over" from it.

**Does it depend on the outside diameter? Yes.** Every compartment dimension scales with the
reference length:
- Lengths shrink by 14.63/16 = 0.914 and volume by 0.914^3 = 0.765.
- The compartment becomes about 21.9 x 9.1 x 7.3 in.

**What the rule gives.**
- Scaling the tabled estimate by the volume ratio: 200 x 0.765 = 153 sets.
- Its own arithmetic does not reproduce 200 even at 16 in. A half-full 1,000 cu in over 0.4 cu in
  spools at 16 per set is 156 sets, not 200. The note does not say why 200 was taken.
- I keep the estimator's choice and scale only what depends on the diameter.

**Ruling.** Change both states to **150 sets**, which is 153 at the two-figure precision of the
original.
- Range 75-380, the old 100-500 scaled by the same 0.765.
- Kind estimate, confidence low, source S107 as before.
- The arithmetic and the 156-versus-200 inconsistency are written into the note.

**Effect.**
- Line-side stocks only.
- With a reorder at one lot, 15 min lead time and 50-set lots (`magneto_stocks.json`), 150 sets
  still exceed what either line can draw in one lead time at the input-derived maxima (about 180
  per hour in State B, about 135 in State A, the stocks summary). So no binding is expected.
- Section 6 has the measurement.

## d. State B return walk, "two 16-in side steps"

- The value is 1.40 s = 2 x 19.4 TMU.
- "SS-C1 (16 in)" is the MTM-1 side-step element, case 1: 17.0 TMU up to 12 in plus 0.6 TMU per
  extra inch, so 19.4 TMU at 16 in (`magneto_estimates.md` section 3.1;
  `magneto_inputs_review.md`, "Unit values").
- The 16 in is the length of each sideways step. The man walks back 32 in to the start of his
  zone after following the work on the chain.
- Nothing in the derivation refers to the flywheel. The coincidence with the old 16 in outside
  diameter is only a coincidence of numbers: two steps of 16 in, not one wheel width.
- If anything, the distance walked back should follow the chain travel during a station cycle,
  which is speed x time. It does not follow the wheel.

**Ruling: no change.**

## 6. Scores before and after (measured)

`npm run score -- --skip-ui --no-write` at the commit before the first parameter change and after
the last. Check 1 is reported fitted and at neutral pace. The neutral-pace figure is the
aggregate of `scorer/lib/neutral_pace.ts` (average and minimum only; no per-target rows were
printed or read).

| Run | Commit | Check 1 fitted | Check 1 neutral pace (average / minimum / would pass) | Check 3 | Check 7 | Leakage |
|---|---|---|---|---|---|---|
| Before | 1e31859 (camera files modified, no parameter change) | 82.4 PASS | 60.35 / 0 / no | 99.7 PASS (1 failure line) | 100.0 PASS | 0 hits |
| After (a, b, c) | dd6c93a | 82.4 PASS | 60.35 / 0 / no | 99.7 PASS (1 failure line) | 100.0 PASS | 0 hits |

- No change, as expected:
  - spacing and rim width are not simulation inputs;
  - the parts bins at 150 sets do not run dry within a replenishment lead time.
- Nothing was adjusted in response.
- The two sensitivity tables (`sim/params/sensitivity/magneto_B_*.json`) carry the same id and
  were aligned to 150 afterwards (commit d044f13). They were not scored separately.

## 7. Conflicts for the decisions log

1. **Spacing, rule against old value.** D015's rule gave 23.1 in at 16 in while the table held
   22 in. At 14.63 in the rule gives 21.2 in, and the head reading gives 22.9 in at the
   wheel-implied lens but 17.5-26 in over plausible lenses. Resolved here by the rule (D015,
   D023 item 2).
2. **Rim width, photo against drawing.** R001 gives a side band of 0.117 x OD (1.71 in at
   14.63 in). S311 gives 1.06 in finished. The S001 weight of 35 lb (p.277) excludes a 1.7 in rim
   of the same diameters. Resolved for the drawing. Open: the 1913 rim's form at the outer
   diameter (no ring-gear seat).
3. **Bin capacity arithmetic.** The note's own numbers give 156 sets at 16 in, not 200. Kept as
   the estimator's choice and scaled.
4. **Rack capacity uses the rim** (`magneto.B.stock.finished.rack_capacity`, 40). At 1.06 in the
   same arithmetic gives about 45. Not changed (outside the four). For the lead.
5. **World layout bay.** `build_magneto.py` uses 48 in "3 flywheels per bay". At 14.63 in that is
   45.4 in. The R001 floor flanges back-project 4.8 and 5.2 ft apart at the operative lens, near
   `magneto.A.line.pipe_leg_spacing` (5.04 ft, 4 pitches). Both depend on the assumed lens. For
   the machinery builder.
