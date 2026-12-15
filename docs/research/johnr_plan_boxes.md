# John R building: the boxes on the west wall and east wall of the Feb 1914 plan

Historian, 2026-12-15, branch `hist-ends-r008`, brief D127 ruling 7. Desk work on files in the
repository only (no web requests, no downloads). Findings only: no geometry and no `plant.json`
value was changed. No chassis output figure was read or is used.

## 1. Question

The environment builder found on the Feb 1914 ground plan (S106 v.47 Apr 1914 p.20) three
unlabelled two-cell boxes, about 20 ft square, against the inside of the John R building's west
wall (Y about 185-207, 389-410, 588-611), and a small box straddling the east wall at Y about
566-577 (`plant.json` `structure.bldg.johnR.finalAssembly.ends.planBoxes`). What are they, and
does the plain west wall built at Y 389-410 contradict the sources?

## 2. Short answer

- **The three west-wall boxes are drawn at the same places on the second floor too.** The S001
  fold-out "Second floor plan of Ford Motor Co.", dated Feb. 20, 1914 (S001 leaf 47; caption "As of
  April, 1914, before the new shops were completed"), draws three boxes of the same kind against the
  west wall of the John R building (BODY ASSEMBLY and STOCK). Scaled by me from that poor scan
  (Manchester Ave end to north end, 0.647 px/ft, +-15 ft), they fall at Y about 193, 394 and 597.
  On p.20 they fall at Y about 196, 400 and 600. **So each box goes through at least two storeys:
  it is a shaft, not a ground-floor fitting.** Confidence: medium-high that the same three
  features appear on both floors.
- **What kind of shaft is not stated anywhere I searched.** Neither plan labels them, and the p.20
  legend explains only lot line, railroad tracks, monorail and "under const." The symbol (a
  rectangle split into narrow cells) is the same family as the multi-cell boxes in Building A's
  east strip on p.20, which `architecture.md` section 1.3 already reads, also without a label, as
  elevator symbols. At 0.89 px/ft on p.20 (and 0.65 px/ft on leaf 47) stair treads could not be
  drawn visibly, so the drawings cannot separate stair from elevator.
- **My reading, as estimates:** vertical circulation shafts serving the upper floors of the John R
  building (body assembly and stock rooms on the second floor in Feb 1914). Freight elevator
  (alone or with a stair beside it, one cell each) about 0.5; stairway alone about 0.25; chute,
  lift for one part, or closet stack about 0.25. All `estimate`.
- **The plain west wall at Y 389-410 does contradict the plans** (as an omission, not as a wrong
  position): both Feb 1914 plans draw an enclosure about 20 ft deep against the inside of that wall,
  which fills most of the 25-ft bay between the west wall (X about 741) and the west column row
  (X about 768). The same holds at Y 185-207 and 588-611. Nothing dated after Feb 1914 says the
  shafts were removed. The c. June 1914 chassis plan (S106 v.47 Aug 1914 p.672; S001 leaf 163)
  does not draw the west wall or this bay at all, so it neither confirms nor removes them.
  Confidence that something stood there in Feb 1914: medium; that it still stood in April 1914:
  medium-low (assumed, not shown).

## 3. Evidence

| # | Fact | Date of state | Source | Code |
|---|---|---|---|---|
| E1 | Three two-cell boxes inside the west wall of the John R building, ground floor, at Y about 185-207, 389-410, 588-611; small box straddling the east wall at Y about 566-577; tank-conveyor box on the east wall at Y about 268-285; a further small box in the north-east corner of RECEIVING | 20 Feb 1914 | S106 v.47 Apr 1914 p.20 (`docs/reference/architecture/EM1914-04_p020_ground_plan_feb1914.jpg`), read 2026-12-15 at 3x; Y from the environment builder's scale (0.889 px/ft), my reading agrees within about 5 ft | S |
| E2 | Three boxes of the same form inside the west wall of the John R building, second floor, at Y about 193, 394, 597 (+-15); also a box at the north-east corner (STOCK) and the monorail box on the east wall at Y about 470-490 already noted in `architecture.md` 3.1 | 20 Feb 1914 (captioned "As of April, 1914") | S001 leaf 47 (`docs/reference/architecture/S001_leaf47_second_floor_plan_partial.png`), read 2026-12-15 at 3x | S |
| E3 | A second-floor "DASH CONVEYOR" runs north along the outside of the John R building's west wall, past the south and middle boxes, ending at about Y 470 (+-20) | 20 Feb 1914 | S001 leaf 47, same reading | S, low (scan) |
| E4 | Dash platform across the three lines at s about 174-178 (Y about 401-405), reaching west to the west column row, not to the west wall | c. June 1914 | S106 v.47 p.672, re-measured 2026-12-15 on the 1352 x 1987 render | S |
| E5 | c.1916 (post-B): the dash is "deposited by a chute from the second floor"; wheels "from the third floor" | c.1915-16 | S147 pp.22-23 (as quoted in `architecture.md` section 8) | T, post-B |
| E6 | New six-storey buildings (1914): "Brick-work shafts take the elevator at the [west, OCR 'best'], the stairway in the middle, and form closets at the east" | 1914 (new buildings, not the John R building) | S001 leaf 420, p.395 (OCR; page image not checked) | T, analogy only |
| E7 | Rear axle painting: caption "Putting the Rear-Axle Assembly into the Elevator Carrying It to the Floor Above"; the axles "went up, by means of an elevator, to a horizontal baking oven located just under the roof" | undated (painting chapter, 1914-15) | S001 leaf 408 (caption and text, OCR; printed page not legible in the OCR, page image not checked) | T; location not stated |
| E8 | No plate of the John R room looks at the west wall at Y 185-207, 389-410 or 588-611; the only plate that may show the west wall (R011, sash over a dado) is not placed along Y | - | `matched_cameras_slice2.md` section 5 row 8 and conflict C9 | P, absent |

Searched without finding anything that names these features: S001 OCR for elevator, stairway,
stairs, chute, closet, toilet, lavatory and "John R"; the slice 2 photo index and dossier;
`architecture.md`.

## 4. What the positions suggest (circumstantial, not proof)

- **Middle box (Y 389-410).** Its Y span contains the c. June 1914 dash platform (E4, Y about
  401-405), and the Feb 1914 dash conveyor runs along the outside of the same wall on the second
  floor (E3). A shaft that brings dashes down from the second floor to the dash platform would fit
  both, and c.1916 the dash did come "by a chute from the second floor" (E5). The plan dates differ
  (Feb vs June 1914) and the platform stops at the west column row, about 25 ft short of the box.
  Low.
- **South box (Y 185-207).** It stands at the north end of REAR AXLE ASSEMBLY (Y about 55-208),
  next to the Rear Axle / Final Assembly line. The painting chapter has rear-axle assemblies going
  up by elevator to an oven under the roof (E7), but does not say where. Low.
- **North box (Y 588-611).** It stands just north of the Final Assembly / Receiving line, about
  10 ft south of door D (Y about 616, June 1914). No text links it to anything. Nothing more can
  be said.
- **East-wall box (Y 566-577).** Drawn like the tank-conveyor box (half in, half out of the wall
  line). On p.672 (June 1914) the starter section is at Y about 554-586 and door D at about 616; the
  east wall is drawn continuous at Y 566-577 there (the only gaps are D and the second opening at
  Y about 411-428). Possibilities: a conveyor or chute entry from outside, like the tank box, or a
  wall fitting. Unknown; nothing found.

## 5. Conflicts and notes for the chief architect

- **New (P1 in D127 ruling 7): built west wall plain vs two Feb 1914 plans with three shafts
  against it.** Reading A (plans, S106 p.20 and S001 leaf 47): enclosures about 20 ft square at
  Y 185-207, 389-410, 588-611, through at least two storeys. Reading B (the model): plain wall,
  free 25-ft bay. Not resolved here. If something is built, its size is low confidence (the
  builder's +-5 ft on p.20, +-15 ft on leaf 47) and its kind is an estimate (section 2).
- The second-floor plan (S001 leaf 47) has not been cited before for these boxes; it is the
  strongest new evidence in this note. It is a poor, truncated scan; a better scan of the fold-out
  (on Dennis's download list, D114 ruling 7) would settle the symbol and perhaps show a third-floor
  plan.
- Rights: S106 (The Engineering Magazine, 1914) and S001 (1915) public domain (US); S147 (1915)
  public domain (US). Only short phrases are quoted.
