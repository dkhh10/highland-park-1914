# KPI evidence: flywheel magneto line (slice 1)

Author: historian agent, 2026-12-08. Scope: every OUTPUT-level figure for the flywheel
magneto in S001 (Arnold and Faurote, 1915), plus the secondary readings of the same figures.
These are candidate calibration targets. They must not be copied into `sim/` or `sim/params/`.

Locators: printed page and scan leaf of the archive.org scan `fordmethodsandf00faurgoog`
(pdf page = leaf; printed page = leaf - 23 for every page cited here, checked on each image).
`ocr_verified: yes` means I read the number on the page image, not only in the OCR text.

## Metric vocabulary used below

- **Output rate**: finished flywheel-magneto assemblies leaving the line per stated period
  (per hour, per 8-hour or 9-hour working day = one shift of that length).
- **Labour time per unit**: (men on the line x working minutes) / units. S001 calls this
  "one man's time" per magneto. It is NOT the interval between finished units, NOT the time
  one unit spends on the line (lead time), and NOT a cycle time at one station.
- **Interval between units** (takt achieved): working minutes / units. Computed by me below
  where useful; S001 never states it.
- **Lead time (time a flywheel spends on the line)**: not given anywhere in S001.

## Evidence table

| # | Figure (as printed) | What it measures | Date it refers to | Locator | ocr_verified |
|---|---|---|---|---|---|
| K1 | "from 35 to 40 completed assemblies per 9-hour day" | Output per man per 9-hour day, one-man bench method, experienced men | Before the line, i.e. before about April/May 1913 (no closer date) | p.112 (leaf 135) | yes |
| K2 | "Forty assemblies per 9-hour day, best time for one-man work, gives nearly 20 minutes time to each one." | Claimed labour time per unit, bench method, best man | Same as K1 | p.112 (leaf 135) | yes |
| K3 | "placed in work with 29 men ... the 29 men began turning out 132 magneto assemblies per hour, or 1,188 per 9-hour day" | Line output rate (per hour and per 9-hour day) with 29 men | Start of the line: "about May 1, 1913" (p.112) or "About April 1, 1913" (p.136) | p.112 (leaf 135) | yes (OCR reads "LI8S"; image reads 1,188) |
| K4 | "one man's time producing one fly-wheel magneto assembly in 13 minutes 10 seconds, a saving of nearly 7 minutes time on each assembly, or more than one-third of the best one-man time." | Labour time per unit on the 29-man line, and the saving against K2 | Same as K3 | p.112 (leaf 135) | yes |
| K5 | "a saving of 33 1/3 per cent" (table of contents: "Assembling the fly-wheel magneto. Details of old and new practice showing a saving of 33 1/3 per cent.") | Percentage labour-time saving, old (bench) vs new (line); which new state is not said, matches K4 | Presumably K3/K4 state | p.vi (leaf 15) | yes |
| K6 | "18 men were assembling 1,175 magnetos in 8 hours, or a little more than 7 minutes of one man's time to assembling one magneto." | Output per 8-hour day with 18 men, and labour time per unit | "At that time" = about March 1, 1914, when the new high chain-driven line was installed and the day was 8 hours | p.114 (leaf 137) | yes |
| K7 | "4 men were taken out of the line and the production was 160 in excess of previous performance; 14 men working 8 hours assembled 1,335 magnetos, making 5 minutes of one man's time assemble a magneto, as against 20 minutes when one man assembled the entire job." | Output per 8-hour day with 14 men on the chain line; labour time per unit; increase vs K6 (1,335 - 1,175 = 160) | After "the men became accustomed to the automatically moving assembly": between about March 1, 1914 and the writing of the chapter (p.116 says "now, May 8, 1914") | pp.114-115 (leaves 137-138) | yes (OCR reads "100 in excess"; image reads 160) |
| K8 | "Each assembly weighs 98 lbs., 1,000 are handled per 8-hour day" | Throughput of the combined "Transmission and Magneto Assembling Line" (transmission plus magneto, 98 lb), per 8-hour day | Undated; same section mentions an installation of "August, 1914", so probably mid/late 1914. Not the same line or product as K3-K7 | p.285 caption (leaf 308) | yes |
| K9 | "The chain drive proved to be a very great improvement, hurrying the slow men, holding the fast men back from pushing work on to those in advance" | Qualitative: pacing effect of the chain (for causal-plausibility checks, not a number) | March-May 1914 | p.114 (leaf 137) | yes |
| K10 | "60 inches per minute, which proved much too fast"; "18 inches per minute, was found to be as much too slow" | Qualitative outcome of two chain-speed trials (for perturbation tests) | March-May 1914 | p.140 (leaf 163); p.114 (leaf 137) | yes |

## Arithmetic checks (my computation, for the scorer team; not targets themselves)

| Item | Computation | Result | Matches S001 text? |
|---|---|---|---|
| K1/K2 bench labour time | 540 min / 40 = 13.5 min; 540 / 35 = 15.4 min | 13.5 to 15.4 min | **No.** S001 says "nearly 20 minutes". 20 min would need about 27 per 9-hour day. |
| K3 per hour vs per day | 132 x 9 | 1,188 | yes |
| K4 labour time | 29 x 540 / 1,188 | 13.18 min = 13 min 11 s | yes ("13 minutes 10 seconds") |
| K4 saving | 20 - 13.18 | 6.8 min, 34 % | yes against 20 min; but against the 13.5 min implied by K1, the 29-man line saves almost nothing |
| K6 labour time | 18 x 480 / 1,175 | 7.35 min | yes ("a little more than 7 minutes") |
| K7 labour time | 14 x 480 / 1,335 | 5.03 min | yes ("5 minutes") |
| K7 increase | 1,335 - 1,175 | 160 | yes |
| Interval between finished units | 60/132; 480/1,175; 480/1,335 | 27.3 s (1913 start); 24.5 s (Mar 1914, 18 men); 21.6 s (14 men) | not stated in S001 |

**Main inconsistency (flag for D-entry):** the bench baseline. "35 to 40 per 9-hour day" and
"nearly 20 minutes" cannot both be right. Possible readings: (a) the per-day count is wrong
(misprint, or it counts only part of the day as assembling time); (b) "20 minutes" includes
work not counted in the line figure (fetching parts, inspection, rework); (c) the 20 minutes
is a round figure Ford's men gave the author. S001 itself later reuses "20 minutes" (p.115) as
the baseline for the 5-minute claim. The Yahoo Autos centennial piece (via search snippet only,
page not retrievable) gives "about 15 minutes", which is what the 35-per-day figure computes to.
Recommendation: treat the bench labour time as a range 13.5 to 20 min with low confidence, and
do not use the bench as a calibration target until resolved. The line figures K3, K4, K6, K7
are internally consistent and are the better targets.

## What each figure can be used for

- **Calibration (slice 1)**: K6 and K7 (8-hour day, chain line, State B) and K3/K4 (9-hour day,
  hand-pushed line, spring 1913). Note none is dated September 1913: for State A the only S001
  output is the spring-1913 start-up value (K3/K4); by September the crew may have been smaller.
- **Holdout candidates**: not my call; K8 is a different product (transmission + magneto) and
  should not be mixed with K3-K7.
- **Perturbation tests**: K9, K10 (too fast at 60 in/min, too slow at 18 in/min, 44 in/min good).
- **Units**: per-day figures are per one shift of 9 h (1913) or 8 h (1914). S001 does not say
  whether the magneto line ran a second shift.

## Secondary readings of the same outputs (details and citations in `docs/research/magneto.md`)

| Source | Reading | Relation to S001 |
|---|---|---|
| S010 The Henry Ford, "Ford Methods and the Ford Shops" (M. Anderson, 2021; same text in 2013 Pic of the Month) | "one worker completing one flywheel in some 20 minutes"; "One whole flywheel came off the line every 13 minutes"; "a finished flywheel magneto in just five minutes" | 13 min is turned into an interval between units; S001's 13 min 10 s is labour time per unit (actual interval about 27 s). Omits the 7-minute step. |
| S013 History.com, "Moving assembly line at Ford" | "29 operations performed by 29 men spaced along a moving belt"; "Average assembly time dropped from 20 minutes to 13 minutes and soon was down to five minutes" | "moving belt" wrong for 1913 (hand-pushed rails; chain from March 1914); "average assembly time" ambiguous; omits 7-minute step |
| Assembly Magazine, A. Weber, 2003 (proposed S101) | about 35 per 9-hour shift; "one every 20 minutes"; 29 operators; "shaved 7 minutes"; 14 operators; 1,335 = 5 minutes vs 20 | Follows S001, including its inconsistency; no dates for raise/chain |
| Assembly Magazine, A. Weber, 2013 (proposed S102) | raised line + continuous chain + 14 operators: "1,335 magnetos per day", 5 vs 20 minutes | "per day" = S001 "in 8 hours" (one shift) |
| Yahoo Autos centennial piece (2013, proposed S105, not retrieved; search snippet only) | about 15 min to 5 min; workforce 29 to 14 | 15 min matches 35/day arithmetic; unverified |
