# Phase 0 parameter table audit

Auditor: independent agent (Sonnet 5.5). Scope: `sim/params/magneto_A.json`, `magneto_B.json`, `chassis_A.json`, `chassis_B.json` against `docs/interfaces/params_schema.md` and source S001.
Method: OCR fuzzy match on the cited leaf first; page image (leaf = PDF page) for every doubtful, garbled or numeric-critical case. Images viewed: leaves 125 (OCR only), 126, 132, 133, 134, 137, 147, 159, 162, 163 (re-rendered at 400 dpi and cropped), 165, 167, 168, 170, 172, 173, 174, 308. Entries not marked "image" below were matched on clean OCR only.

## Summary per file

| File | Params checked | Match | Value mismatch / unsupported | Quote not found | Could not verify | Valid gaps (no claim) |
|---|---|---|---|---|---|---|
| magneto_A.json | 14 | 12 | 2 (value not stated in the quote) | 0 | 0 | 0 |
| magneto_B.json | 16 | 16 | 0 | 0 | 0 | 0 |
| chassis_A.json | 12 | 10 | 0 | 0 | 0 | 2 (`shifts.count`, `work_height`) |
| chassis_B.json | 21 | 20 | 0 | 0 | 0 | 1 (`chassis.spacing`) |
| chassis_B.json, `workers` of every 2nd operation | 27 | 25 | 0 | 0 | 0 | 2 (`jr01`, `jr03`: gap, no value claimed) |

Notes on "match": the plan dimensions on leaf 163 (327', 32'6", 12'8", 11'2", 20', 25', 25'1", 233'6") were all read legibly at 400 dpi and the numbers agree. Which pair of lines the 12'8" and 11'2" dimensions span is a geometric reading that the page cannot prove (the table already flags it as uncertain). `chassis.B.men_per_line.ops3_45` (derived, 64) was recomputed from the table's own op 3 to 45 counts and equals 64; every one of those counts agrees with the page images (ops 3 to 45, all viewed).

Schema: no missing keys on any param or operation field; no duplicate ids; all `source` values are `S001` (or null on gaps); all `kind` values allowed. Violations are listed in the table below.

Leakage: no param value is an output, and no `derived` or `estimate` value is computed from an output. Quotes and notes that carry output figures are listed separately (lower severity).

Spot extraction (ops 10 to 20, transcribed from images of leaves 168 and 170 before looking at the table): all 11 operations agree with the table in number, men and description. See section below.

## Problems found

| Sev | File | Id | What is wrong | What the page shows |
|---|---|---|---|---|
| real | magneto_A.json | `magneto.A.conveyor.speed` | `kind: sourced`, value 0, quote is "A new high line with chain-drive was installed ... about March 1, 1914". The quote does not state the 1913 speed; 0 is an inference from the later chain date. | Leaf 137 (p.114) gives only the March 1914 chain installation. Nothing states the 1913 line was unpowered. Should be `estimate` (or `derived`) with confidence low, or a gap. |
| real | magneto_A.json | `magneto.A.line.drive` | `kind: sourced`, value `hand_pushed`, quote "the first sliding assembling line ... was placed in work". The quote says "sliding", not hand-pushed. The notes themselves admit it is an inference. | Leaf 159 (p.136) confirms the quote, but nothing on it says men pushed the work by hand. Should be `estimate`. |
| medium | chassis_A.json | `chassis.A.shifts.count` | `confidence` is `""` (empty string). Allowed values are high / medium / low, or null on a gap. | n/a |
| medium | chassis_B.json | `chassis.B.jr07` workers | `kind: sourced` for a crew of 7 that is counted from a photo caption (the notes say so: "not stated as a crew size"). It is arithmetic on a caption, not a stated figure. | Leaf 174 (p.151) caption lists: lever man 1, two handlers 2, two sling makers 2, man on box 1, man at left gallows 1, which sums to 7. Count is right; kind should be `derived` or `estimate`. |
| low | chassis_B.json | `chassis.B.jr05`, `jr06` workers | Value 1 is inferred from a singular noun ("the motor inspector") but marked `sourced`. | Leaf 179 (p.156): quotes match. Singular "inspector" only. Style point; `estimate` is more honest. |
| low | magneto_A.json | `magneto.A.shift.hours_per_day` | Quote contains output: "132 magneto assemblies per hour, or 1,188 per 9-hour day" (quote contains output). Only the 9 hours is the input. | Leaf 135 (p.112) confirms the quote and the value 9 h. |
| low | magneto_A.json | `magneto.A.prior_bench.hours_per_day` | Quote contains output: "35 to 40 completed assemblies per 9-hour day" (quote contains output). | Leaf 135 (p.112), confirmed. |
| low | magneto_A.json | `magneto.A.prior_bench.workers_per_unit` notes | Notes state output figures ("35 to 40 per 9-hour day; 'nearly 20 minutes'"). They are labelled as outputs and sent to the KPI file, but the figures sit in a params note. | Leaf 135 (p.112). Suggest removing the numbers and keeping only the pointer to `kpi_evidence_magneto.md`. |
| low | magneto_B.json | `magneto.B.crew.total` | Quote contains output: "the production was 160 in excess of previous performance" (quote contains output). Value 14 agrees. | Leaf 137 (p.114) bottom, continued on leaf 138. Confirmed on image. The notes already flag this. |
| low | magneto_B.json | gaps[9] | Output figure in a gap text: "about 1,000 per 8-hour day, 98 lb each" (the transmission and magneto line). | Leaf 308 (p.285) caption: "1,000 are handled per 8-hour day". Not an input; remove the number. |
| info | chassis_B.json | `chassis.B.chain.speed` | None wrong. The same page (leaf 165) states "each operation is performed in 7 minutes and 36 seconds ... 300 complete chassis ... in 8 hours". The table correctly leaves both out and says why in gaps[0]. Listed to record that the avoidance is correct. | Leaf 165 (p.142). |
| info | all | `ocr_verified` | Consistent with the notes: the entries whose notes say "not image-checked" are `true` only for `magneto.A.line.construction` (its page-109 caption was image-verified here, so the flag is fair; the p.281 supporting quote is OCR only, and the OCR is legible). | Leaf 132 image confirms the caption. Leaf 304 OCR reads "pipe construction is now abandoned in favor of gray iron supporting members and steel angle-bar sliding-ways". |

No entry was found where a quote is missing from its cited leaf or where a numeric value disagrees with its quote. Several locators put the supporting page second ("p.136 (leaf 159); p.109 caption (leaf 132)") and the quote sits on the second one (for example `magneto.B.line.drive` quote is on leaf 133, `magneto.A.line.construction` on leaf 132); the quote is on a cited leaf in every case.

## Check 2 detail: `workers` of every second operation in chassis_B (27)

Ops sampled: op01, op03, op05, op07, op08, op10, op12, op14, op16, op18, op20, op22, op24, op26, op28, op30, op32, op34, op36, op38, op40, op42, op44, jr01, jr03, jr05, jr07.
All men counts and quotes match the images of leaves 165, 167, 168, 170, 172, 173 (jr05 matches OCR on leaf 179; jr07 matches the caption on image of leaf 174). jr01 and jr03 hold a gap and no quote, which is correct (S001 gives no men). The only reservations are the kind labels noted above (jr05, jr07).

## Check 4: independent transcription of ops 10 to 20 (before looking at the table)

| Op | Men | Short description (from images of leaves 168 and 170) | Table agrees |
|---|---|---|---|
| 10 | 2 | Place motor; connect universal joint of propeller shaft to change-gear shaft | yes |
| 11 | 2 | Line up mud-guard brackets; tighten rear-spring perch nuts, place cotter pins | yes |
| 12 | 1 | Places spark plugs, fixes same | yes |
| 13 | 1 | Seats and caps motor front-support; wires 2 cap screws | yes |
| 14 | 2 | Fix globe housing to end of transmission case; 2 bolts and 2 cap screws | yes |
| 15 | 1 | Cotter pins in the nuts of op 14; wire the cap-screw heads | yes |
| 16 | 2 | Place and fix 2 rear crank-case bracket bolts and 2 bolts with split pins | yes |
| 17 | 1 | Places 4 grease cups (2 universal-joint casings, 2 rear-axle gear housings) | yes |
| 18 | 2 | Place dash assembly; place 4 bolts | yes |
| 19 | 1 | Places muffler, fixes exhaust pipe; replaces rear-axle grease plug after checking grease | yes |
| 20 | 1 | Nails name plate on dash board | yes |

No differences. Op 10 in the table adds interpretive text (motors arrive on engine conveyors from the west side) that is read from the plan, not from the operation list; it is labelled as such. The op list is dated c. June 1914 (leaf 165 text); the tables say so.

## Rough token use of this audit

About 250k tokens in total (large share is page images: 20 page renders at roughly 1.5k tokens each, plus quote and OCR dumps).
