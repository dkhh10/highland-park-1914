# Historian r17: what the flash plates were exposed for; print highlights; R001 flow

Run date 2026-12-13. Branch `hist-r17` (from `main` 34ec103). Asked by D091 item 4 and D087
item 3. Reading task on material in the repository plus a few web reads. Ledger entries:
`docs/sources.md`, section "Added by historian r17". Quotes under 15 words.

Note on paths: the photo index is `docs/reference/photo_index.md` (not `docs/research/`). Plate
crops are those in `world/cameras/R*.json` (`photoCrop`). The S001 page images are Google
halftone scans at about 970 x 1450 px per page; the jp2 originals in
`docs/reference/S001/raw` (main checkout) are no larger, so nothing sharper exists locally.

## 0. Method and its limits

- Each plate was viewed as a crop upscaled 2x (sips), and tones measured as Rec. 709 luma of the
  scan in hand-placed boxes (5th / 50th / 95th / 99.5th percentile; script in the scratchpad,
  not committed). Box coordinates are page-image pixels and are listed below so anyone can
  repeat them.
- **What the halftone can and cannot show.** In every plate the brightest printed tone is luma
  about 120 to 145 against paper white 180 to 185: the halftone highlights all carry a dot. So a
  figure burnt on the negative and a figure merely well exposed both land at the top of the
  scale. The plates can show (i) the order of brightness between distance bands, (ii) whether a
  band falls to the print's black, (iii) whether a light garment keeps fold modelling. They
  cannot give negative density.
- Cast shadows: at this resolution (screen about 100 lines per inch, scan about 4 px per line)
  only gross shadows are legible. Side and height readings below are low confidence at best.
- Distances: the bands are near (under about 2 m from the lens), middle (about 2 to 6 m, the
  bench or line row), far (beyond about 6 m). Where metres are given for the model they are the
  model's own figures from `light_pass17.md` section 3 and `world/lighting/shop_se.json`
  (`subject_m`), not measured by me.

## 1. The flash plates

### 1.1 Tone table (box luma on the page scans)

| plate | region (page px x0,y0-x1,y1) | p5 / p50 / p95 / p99.5 |
|---|---|---|
| leaf 130 | paper margin 875,300-930,600 | 178 / 180 / 183 / - |
| R111 | whole photo 97,155-852,676 | 8 / 11 / 77 / 119 |
| R111 | nearest man's shirt (back to camera, left edge) 107,391-193,507 | 10 / 109 / 123 / - |
| R111 | bench-row man's shirt, right 645,316-721,386 | 11 / 98 / 116 / - |
| R111 | bench-row man, centre 444,306-494,366 | 10 / 49 / 89 / - |
| R111 | near floor, lower right 600,532-826,658 | 9 / 10 / 13 / - |
| R111 | room beyond, top left 97,155-399,256 | 8 / 13 / 46 / - |
| R112 | whole photo 98,751-852,1257 | 12 / 19 / 115 / 132 |
| R112 | inspector's coat (nearest, left) 138,977-249,1103 | 14 / 118 / 131 / - |
| R112 | white shirt, right 697,942-792,1003 | 20 / 120 / 131 / - |
| R112 | men across the bench 485,902-576,962 | 12 / 69 / 112 / - |
| R112 | bench front (vertical, facing lens) 249,1143-375,1194 | 16 / 22 / 76 / - |
| R112 | room beyond, top 98,751-500,852 | 10 / 15 / 59 / - |
| leaf 128 | paper margin 30,800-90,1200 | 177 / 182 / 184 / - |
| R110 | whole photo 107,754-861,1252 | 20 / 32 / 120 / 134 |
| R110 | inspector's sleeve (nearest) 268,1066-369,1207 | 25 / 119 / 133 / - |
| R110 | middle man, left (suspenders) 147,895-198,965 | 45 / 121 / 134 / - |
| R110 | middle man, centre (white shirt) 369,885-419,930 | 45 / 126 / 135 / - |
| R110 | bench top, centre 434,1036-535,1081 | 45 / 104 / 126 / - |
| R110 | far end band 258,754-711,814 | 17 / 26 / 75 / - |
| leaf 40 | paper margin 870,700-940,1100 | 180 / 185 / 191 / - |
| R108 | whole photo 74,614-848,1228 | 18 / 46 / 110 / 142 |
| R108 | first man's face (knitted cap) 316,867-353,913 | 29 / 94 / 124 / - |
| R108 | second man 384,882-466,975 | 30 / 52 / 75 / - |
| R108 | men 4 to 6 along the line 564,862-719,934 | 30 / 44 / 68 / - |
| R108 | white rag on the trough, centre right 616,991-647,1068 | 36 / 128 / 142 / - |
| R108 | near foreground, lower left (wheels, trough) 74,1104-332,1228 | 17 / 30 / 59 / - |
| R108 | roof glazing 229,624-590,655 | 27 / 100 / 143 / - |
| leaf 132 | paper margin 860,500-920,800 | 179 / 184 / - / - |
| R002 | whole photo 464,438-785,835 | 18 / 30 / 104 / 121 |
| R002 | white coat, left man at the stand 537,488-573,587 | 32 / 106 / 117 / - |
| R002 | apron, right man 676,564-702,670 | 21 / 67 / 113 / - |
| R002 | stacked parts, left 464,471-510,577 | 19 / 48 / 115 / - |
| R002 | flywheel, right edge (nearest object) 739,610-782,736 | 26 / 37 / 87 / - |
| R002 | box on the floor, bottom 583,799-623,829 | 34 / 93 / 115 / - |
| R002 | background above the men 596,438-762,471 | 22 / 28 / 41 / - |

### 1.2 Per plate: observation, inference, confidence

**R111** (S001 p.107 upper, leaf 130; State B, spring 1914)
- *Observation.* Brightest zone: the light shirts of the nearest man (left edge, back to the
  camera) and of the men along the bench 3 to 6 m off; the nearest shirt is the brightest by a
  small margin (median 109 against 98) and keeps visible folds. The room behind the bench row
  is black (median 13), the near floor is black (10). A bright glazed panel at top right.
  Cast shadows: not legible (as hist_r11 found).
- *Inference.* The exposure serves the middle band, the bench row. A single lamp at the camera
  dosed for the nearest man (D091 reading b, about 15 times less light at the bench row) would
  print the bench-row shirts about 1.2 log below the near shirt, in the lower third of the scale;
  they print at the top instead. One lamp near the camera fits; nothing calls for a second charge.
  The nearest man is at or above the top of the print; whether he is blocked on the negative the
  halftone cannot tell, but his folds survive. Fall-off beyond the row is steep (to black within
  a few metres). Lamp side and height: no reading.
- *Confidence.* Band: medium. Lamp position: none.

**R112** (S001 p.107 lower, leaf 130; State B)
- *Observation.* Brightest: the inspector's light coat (nearest figure at left, median 118) and
  the white shirt at right (120), equal, both at the top (132). Men across the bench, middle
  distance, mid-light (69); beyond them black (15). The bench's vertical front, facing the lens,
  is dark (22) while the bench top and the piston rims are bright. Specular points on the pistons
  sit on their upper, image-left sides; the inspector's face, turned image-right, is in shadow;
  his coat keeps its folds.
- *Inference.* As R111: exposed for the bench and the men at it; the nearest man shares the top
  tone with the middle band rather than standing above it. Light from above and image-left of the
  lens, which agrees with the existing reading (shop_se.json: left, low). The dark bench front
  hints at a lamp well above the bench, but a dark-painted front would do the same.
- *Confidence.* Band: medium. Side left: low. Height above the lens: low (not measurable).

**R110** (S001 p.105, leaf 128; State B)
- *Observation.* The most even of the five. The nearest figure (inspector, back to the lens, at
  left front) prints his sleeve at 119, the same as the middle men's shirts at 121 and 126; the
  sheet-metal bench top is light (104). Light holds from the near edge to about the middle of the
  bench, then falls: the far end is dark (26) but heads there still show (95th percentile 75).
  Folds in the inspector's sleeve are visible. Camera high (photo_index: lens 2.0-2.3 m) looking
  down. I could not read the rods' shadows on the bench myself at this resolution; the existing
  reading (shadows image-right and down: lamp left and above, medium) is not contradicted.
- *Inference.* Exposed for the bench and the men along it (middle band); the nearest man held at
  the top. The high, down-looking camera (and a lamp above it) shortens the difference in lamp
  distance between near and middle figures, which may be why this plate is the most even.
- *Confidence.* Band: medium. Side: low (mine), medium (existing reading).

**R108** (S001 p.19, leaf 40; State A hardware)
- *Observation.* Mixed exposure: the roof glazing is at the top of the scale (143) by daylight.
  Among flash-lit things the brightest is a white rag on the trough at centre right, some 4 to
  5 m along the line (128); next the first man's face (94), held in tone (eyes, moustache and
  cap shadow legible). Along the line the men darken: second man 52, men 4 to 6 at 44. The
  nearest objects (flywheels and trough at lower left, about 1 to 2 m) are darker than the first
  man (30). His face is lighter on its image-left side; the cast shadows I can see are consistent
  with a source left of the lens but not legible enough to add to the existing reading.
- *Inference.* The exposure serves the first men on the line (middle band, near end). The near
  foreground is not over-lit: either its materials are dark (cast iron, oily trough) or the lamp
  stood high so that the nearest low objects were not much closer to it than the men's faces;
  the plate cannot separate the two. One lamp; the steady fall along the line fits a single source
  near the camera.
- *Confidence.* Band: medium-low. Side left: low. Height: not readable.

**R002** (S001 p.109, leaf 132; spring 1914, State A hardware at the west end)
- *Observation.* Brightest: the men at the far end of the pipe stand, about 3 m off (white coat
  106, apron 67-113), and the box on the floor at the bottom of the frame (93); the parts stacked
  at left are lit (48), the right side is darker (flywheel at the right edge 37, a man at upper
  right 51 against the left man's 106). Behind the men the room is black within a metre or two
  (28). Cast shadows: not legible.
- *Inference.* Exposed for the men at the stand (middle band; here they are also the nearest
  figures). The darker right side weakly suggests the lamp stood to the camera's left. One lamp.
- *Confidence.* Band: medium-low. Side left: low.

### 1.3 Across the five plates

- In no plate is the nearest figure clearly brighter than the white-clad men of the middle band;
  in R110, R111 and R112 the two share the top tone. The evident subject of each plate is the row
  of men at their work (bench or line), and its caption agrees (R110 "Bench with Men at Work";
  R111, R112 the north bench; R108 "Team Work"; R002 the line's west end).
- Of the two readings in `light_pass17.md` section 3 / D091 item 4: the plates support (a),
  "the operator dosed for the bench row", and exclude (b), "dosed for the nearest figure", for a
  single lamp at the camera. They do not prove that the nearest man was blocked on the
  negative: the halftone cannot separate "blocked" from "at the top of the print with detail",
  and the folds left in his clothes argue for some detail.
- Far fall-off is steep in R002, R111, R112 (to the print's black within a few metres of the
  bench row), gentler in R110, and masked by daylight in R108.
- More than one charge: no evidence in any plate (no second shadow set, no lit zone that breaks
  the fall-off with distance). Not excluded.

## 2. Period practice in the ledger (and three web reads)

**(a) Which object the charge is reckoned for, when figures stand at different distances.**
- S321 Schriever, "Elementary Flashlight Photography", ¶689 (1908-09; read 2026-12-13 through
  the chestofbooks transcription, new to the ledger): the powder for a room depends on the walls
  "as well as the distance of the object furthest from the camera". Amateur practice with Eastman
  flash cartridges; table ¶690 by distance (10, 15, 25 ft) and wall tone.
- S320 Cassell 1911, p.257 (Crabtree table, page image): "distance of main object". Which object
  is "main" when several stand at different distances is not stated.
- S320 p.258 (page image): for groups, two or more lamps fired together, one much nearer
  (hist_r12 F8). S321 vol. VI ¶523-524 (transcription): diffusing umbrella or screen between the
  lamp and the nearest people (hist_r12 F7). Both are ways of evening near and far, not a rule
  for which distance the charge serves.
- No period source read says to dose for the nearest figure. Schriever's "furthest object" is the
  only explicit rule found, and it points away from the nearest man.

**(b) Lamp height and side** (all already in the ledger; nothing new): S320 p.258, at least 1 ft
above the sitter's head, the higher the better, for portraits on one side of the camera and a
little nearer the figure; S321 ¶482, interiors, one foot above the top of the camera and "only a
trifle to the side"; S321 ¶523-524, 536-538, groups and interiors, on one side, as high as
possible, not within 2 ft of the ceiling, higher for larger interiors; S322 p.84 (1922), anywhere
outside the picture; portraits about 3 ft above the head at 6 ft.

**(c) Printing.**
- Tone given to the brightest detail: S332 Mees 1920, about pp.66-67 (OCR through a summary, new
  wording for the ledger): a print needs "highlights which are almost white paper". This is the
  nearest period statement found: the highlight is placed just off paper white, not on it. It
  gives no number for "almost".
- How print exposure was set: S332 about p.79, by trial exposures (15, 20, 30 s) with a standard
  negative and fixed development; about p.76, paper scale measured from "the first perceptible
  difference from white paper".
- Use of the whole paper curve: S332 about p.68, "in printing we are forced to use the whole
  curve" (already P6 in hist_r14).
- Toe of gaslight or bromide paper: only the qualitative S332 pp.66-67, densities "increase
  gradually at first" (P5). **No numeric gradient found.** Mees Figs. 68-69 are still not read as
  images.
- An explicit "print for the highlights" rule: **not found**. Searched: `docs/sources.md`,
  `docs/research/` (grep "highlight", "high lights", "main object"); web: one search on
  gaslight-paper manuals (Rawkins, "First Steps" on chestofbooks surfaced, not read), one on the
  Kodak Velox Book (Canadiana copy of 1909 has no readable OCR; a PDF copy exists on a genealogy
  site and was not fetched under the no-download rule), the Mees OCR text, and one search on
  flash practice for figures at several distances.

## 3. R001: flow direction (D087 item 3)

- *Observation* (NARA print, full resolution crops). Nearest flywheel on the rail (lower left):
  bare, only the hub with four studs. Second and third: sixteen magnets laid in radially, nothing
  standing on them. Beyond the men's hands (the fourth wheel onward): magnets with supports and
  clamp screws standing up in rings; further along the wheels look the same or fuller, and a
  spindle tool hangs over the line about the sixth or seventh wheel.
- *Inference.* The assemblies grow more complete **away from the camera**. The work flows away
  from the lens; the camera stands at the receiving (upstream) end. R108's caption says the same
  for its view ("The work is moving toward the back of the picture"). So both plates look
  downstream. This confirms the photo_index correction of 2026-12-09 and removes the first
  candidate of D087 item 3 (R001 taken looking upstream from the far end).
- *Confidence.* Medium-high (the bare-to-clamped order is clear over the first five wheels; the
  far wheels are small and dark).

## 4. Conflicts found (for the chief architect; not decided here)

1. **R001 against R108, still open.** Both now read as looking downstream from the receiving end,
   men on the far side. D087's remaining candidates are a light source on R001's camera side
   that no source shows, or different dates or line positions. My reading narrows the conflict;
   it does not resolve it.
2. **Which distance the charge serves.** Schriever ¶689 (furthest object) against Crabtree
   (S320 p.257, "main object", undefined). The plates side with neither strictly: they are
   exposed for the middle band, the working row, and not for the farthest room.
3. **Model against plate, near low objects.** R108 (and R001, shop_se.json pass-10 note: near
   troughs dark under every geometry) print the nearest low objects darker than the first men;
   R111's near floor and R112's bench front are black or dark. A point lamp a little above the
   lens would light them strongly. Either their materials are darker than modelled or the lamp
   stood higher (as S320 p.258 and S321 ¶523-524 advise). The plates cannot decide which.
4. Print highlight: Mees "almost white paper" fits the pass-17 rule of printing the key with some
   tone (t_k above 0) but gives no number; t_k stays an estimate.

## 5. What I did not do

- No reading of the July 1914 magneto photographs; nothing under `eval_private/`.
- No new readings of lamp height from shadows: not legible at the resolution of the scans.
- Mees Figs. 68-69 not read as images; the Velox Book not read.
- Page numbers for the new Mees quotes are approximate (OCR running heads broken) and the
  wording came through a summary, not the page image.
