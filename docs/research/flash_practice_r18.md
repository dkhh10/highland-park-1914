# Flash practice, shirt tones and print practice for the flash plates (historian, flash r18)

Run date 2026-12-16. Branch `hist-flash-r18`. Asked by D172 finding 5 and order item 4: why the
near men of the period flash plates are bright but not blank, while our R111 and R112 renders
print the nearest man's shirt at print white (light_pass34.md section 3: x = 2.60 log above the
threshold, 0.6 log into the shoulder, 99 % of its light from the flash). The path trace agrees
with the runtime, so the question is which INPUT differs from 1913/14 practice.

Scope: the sources we hold plus a few web reads (section 7). Research and writing only. Nothing
here was chosen to make a render match a plate (D082); every proposal in section 6 is an
operation-level fact with its source, or is marked estimate. Quotes are under 15 words. Plates
are reference only (PD-ship, see each plate's rights in `clothing_mix_plates.md`).

History of this file: drafted by a first historian run (stopped by the lead, WIP commit
478a039c); finished by a second run the same day, which re-ran both scripts (numbers in 1.2 and
2.3 reproduced exactly), re-read the web sources S364 and S338 itself (corrections: S364 is dated
1913, not undated; S338's "machinery subjects" passage is about stopping out the background, not
the sky; page numbers of the burnishing passage), read Mees S332 pp.64-66, and added section 0,
section 4.2 (the negative's shoulder), conflicts K6-K7 and proposal 9.

## 0. Answer in short (as far as the sources go)

1. **What the plates show (measured, 1.2).** The near men's light garments in R111, R112, R110
   and R002 are not darker than the working row: they sit in the top band of each print, at the
   photo's own top tone, but keep a spread of tone (folds read as darker lines). So the
   difference from our render is less the level than the **lost modulation**: our near shirt
   prints flat at 0.97 of the halftone white, the plate's at a median of 0.92 of its photo's top
   with folds. Confidence: high as measured on these copies.
2. **No single sourced input closes the gap; four sourced levers each move it part way** (2.3,
   3.2, 4.2; arithmetic, not a fit). Under the model's own dose rule (a white at the subject is
   placed at the end of the straight line), the near man's excess past the line end depends only
   on (a) flash geometry, (b) his blue-band reflectance against a perfect white, (c) the dose
   placement inside its sourced range, and not on the straight line's length or gamma. Within
   the sourced ranges: lamp height up to 0.42 log, lamp side up to 0.43 log, both with fore/aft
   0.60 log (geometry of a plane facing the camera); shirt reflectance 0.85 to 0.30 up to 0.45
   log (estimate only); dose placement 2.0 to 1.7, 0.30 log. The measured excess at R111 is about
   0.6 log (light_pass34). Which values are right is not determined; none may be picked for its
   effect (D082).
3. **Ranking of the candidates by evidence.** (i) Flash position: sourced practice puts the lamp
   "as high as possible", to one side, often screened or diffused (S320, S321, S364); our lamp is
   at the low end in height only because the ceiling is uncertain (K1). Medium. (ii) Shirt tone:
   "pale on the plate" includes white cotton and light blue or striped work cloth (blue-sensitive
   plate, S325, S321); our 0.85 was inferred, the palette's lightest is 0.58 (K2). Low-medium,
   reflectances estimate only. (iii) The negative's shoulder: period texts describe a gradual
   over-exposure period ("gradually decreasing rise", S332 p.65), and Mees names blocked highlights
   a fault of exposure ("no blocked up masses of silver", S332 pp.65-66); our negative stops
   at a hard maximum, which no source supports in form or width. Medium for the form, no number.
   (iv) Dose: practice dosed for the working row, which the model already does; the placement on
   the line (1.7 to 2.0) is an estimate range. (v) Print practice: retouching and fine etching
   of highlights were routine commercial practice (S338), but nothing shows them on S001's
   blocks; the plates keep a highlight dot, which our print stage already models. Low.
4. **Shirt and coat tones supported for the workers** (3.1): spring 1914 flash plates about half
   in shirt sleeves (light or striped), a fifth to a third in dark jackets or dark tops, a fifth to
   a quarter in long pale aprons; 1913 plates mostly coats and caps (cold month). No text states a
   colour or fabric of Ford work dress. Low-medium.

Inputs of the model, read (not changed) from `world/lighting/shop_se.json` `flash` and
`world/blender/char_style.py`:

| Input | Model value | Model's own label |
|---|---|---|
| Number of lamps | 1 | rule |
| Lamp height | 2.438 m above the floor (`pan.height_m`) | estimate, 2 ft under a 10 ft girder (S321) |
| Lamp side | 0.6 m to the camera's left (`pan.side_m`, per-camera `side_m`) | estimate, range 0.3-1.2; R111 has no reading and borrows R112's left |
| Lamp fore/aft | 0 (`pan.fore_m`) | estimate, range -0.5 to +0.3 |
| Source | bare point, 0.3 m flame, no screen (`source_m`) | estimate |
| Dose | k x d_L^2 for the subject point at `subject_m` (R111 5.88 m, R112 4.13 m), 1.4 m high | estimate; form from Crabtree (S320) |
| Nearest man, R111 | 1.75 m from the lens (light_pass34 section 2) | the model's own placement; R111 camera confidence low, no solve |
| Light shirt albedo | palette `SHIRT_LIGHT` light quarter #c2c5c8, #bcc1c7, #c4bfb2: orthochromatic-weighted 0.58, 0.57, 0.45 (my arithmetic, sRGB to linear, weights 0 / 0.024 / 0.976); stripe ground 0.47-0.53 | estimate |
| Shirt albedo used in the light_pass34 analysis | 0.85 (ortho) | **inferred**, not read (light_pass34 section 3 note) |

## 1. How the plates were lit (input 1)

### 1.1 Per plate

Evidence already in the ledger, re-read and checked against each other; one new measurement
(section 1.2). "Daylight" = the shutter open long enough for daylight to form the image.

| Plate | Page, leaf / copy | Date, state | Regime | Evidence in the plate | Source id (reading) | Conf. |
|---|---|---|---|---|---|---|
| R001 | NARA 1633486 print, 3916 x 2826 | Apr-summer 1913, A | **daylight** time exposure; a weak flash during the open shutter not excluded | brace man's hand a translucent smear, no sharp opaque copy inside it; far heads doubled; far field bright, hazy, legible tens of metres deep; no hard or displaced shadow (none under the guard rail); soft darkening under the line; cap brims shade eyes (light from well above); camera-facing rims and cheeks as light as tops (0.85 / 0.82); catchlights not testable | S107 additions (hist_r11 §3, hist_r13 §2.2, photo_process_plates §2 R001: smear rise 14.5-15.1 px against 2.1 px on a stud; exposure at least 0.02-0.33 s) | medium |
| R002 | S001 p.109, leaf 132 | spring 1914, B | **flash**; daylight share not shown, not excluded | white apron and coat lit frontally; room black within 1-2 m behind the men; heads at the top edge smeared; right side darker (weak hint of a lamp left); cast shadows not legible | S001 addition hist_r11; hist_r17 §1.2; photo_process_plates R002 | medium-high (regime), low (side) |
| R003 | S001 p.110 upper, leaf 133 | spring 1914, B | **flash with the shutter open in daylight** (open flash with a daylight share) | near and far men lit frontally, aprons graded with distance; two heads overlap with a face seen through a capped head (a figure in two positions); near-side dark men blurred; men's image-right sides darker and body shadows image-right (lamp left) | S001 addition hist_r11; photo_process_plates R003; shop_se.json `perCamera.R003.sideReading` | medium (regime), low (side) |
| R004 | S001 p.110 lower, leaf 133 | spring 1914, B | **daylight** time exposure, flash not evident | man at centre ghosted, legs smeared over the line frame, verticals seen through him; even legibility 3-10 m; light beam grid overhead legible; no black background; shadows and catchlights not resolvable | S001 addition hist_r11; hist_r13 §2.3; photo_process_plates R004 | low-medium |
| R108 | S001 p.19, leaf 40 | 1913 hardware, A (undated) | **flash, short**, with daylight registering only in the roof glazing | near man's face lit frontally on a near-black field; steep fall along the row (face 94, second man 52, men 4-6 44); roof glazing at the top of the scale with its bars; raised-tool man blurred, near hand slightly; nose and brim shadows image-right (lamp left) | S001 addition hist_r11; hist_r17 §1.1-1.2; shop_se.json `perCamera.R108.sideReading` | medium (regime), low (side) |
| R110 | S001 p.105, leaf 128 | spring 1914, B (piston bench) | **flash** | near sleeve and bench lit frontally; light holds to mid-bench then falls; far heads still show; upright rods cast shadows image-right and down (lamp left and above); far men soft (motion, focus or print not separable) | S001 addition hist_r11; hist_r17; `perCamera.R110.sideReading` | medium (regime), medium (side) |
| R111 | S001 p.107 upper, leaf 130 | spring 1914, B (piston bench) | **flash plus some daylight** | light shirts near the lens and along the bench lit frontally; room beyond the bench row black (median 13), near floor black (10); distant multi-pane window at top right light grey with mullions (daylight registered during the open shutter); no motion seen; **cast shadows not legible, so no side or height reading** | S001 addition hist_r11; hist_r17 §1.2; photo_process_plates R111 | medium (regime), none (side, height) |
| R112 | S001 p.107 lower, leaf 130 | spring 1914, B (piston bench) | **flash, short** | frontal light on shirts and the inspector; undersides of the disc reflector and the overhead girder lit from below; background reduced to small highlights; specular points on the pistons on their upper image-left sides; the inspector's face (turned image-right) in shadow; the bench front facing the lens dark (22) while its top is bright; sleeve and parts throw shadows image-right (lamp left); background figures soft | S001 addition hist_r11; hist_r17 §1.2; `perCamera.R112.sideReading` | medium-high (regime), low (side), low (height: a dark bench front fits a lamp well above it, or dark paint) |

Text evidence on method (S001): p.227, leaf 250, commutator chapter only: "The pictures are
flash, actual work, no posing." p.104, leaf 127: the piston-and-rod chapter's writer did "three
weeks of study and photograph-taking"; p.108, leaf 131 counts "one diagram and three photographs"
for that job (R110, R111, R112). No S001 statement names the photographer, lamp, plate, stop or
charge (OCR outside leaves 150-175 searched again this run for flash, photograph, retouch:
nothing new).

Catchlights: no reading on any plate. Eyes are too small at the scans' resolution (hist_r13
§2.2, §2.3). Specular points on the R112 pistons (upper image-left) are the only catchlight-like
evidence; they agree with a lamp left of and above the lens (low).

### 1.2 New measurement: how the nearest light garments sit in the print

Script `build/flash_r18/shirt_tones.cjs` (repository page images, Rec. 709 luma, the boxes of
hist_r17 §1.1). The boxes include some dark background, so the low percentiles are not cloth.

| Plate | Garment | p25 / p50 / p75 / p95 | Photo p99.5 | Paper | Share >= photo p99.5 | Share >= 0.9 x p99.5 |
|---|---|---|---|---|---|---|
| R111 | nearest man's shirt (back to the lens, left edge) | 67 / 109 / 116 / 123 | 119 | 180 | 14.6 % | 55.3 % |
| R111 | bench-row shirt, right | 51 / 98 / 109 / 116 | 119 | 180 | 1.7 % | 30.4 % |
| R112 | inspector's coat (nearest, left) | 70 / 118 / 124 / 131 | 132 | 180 | 3.4 % | 47.2 % |
| R112 | white shirt, right | 113 / 120 / 125 / 131 | 132 | 180 | 3.4 % | 57.9 % |
| R110 | inspector's sleeve (nearest) | 34 / 118 / 127 / 133 | 134 | 182 | 3.8 % | 46.6 % |
| R110 | middle man's white shirt | 114 / 125 / 130 / 135 | 134 | 182 | 9.4 % | 65.6 % |
| R002 | white coat, left man | 92 / 106 / 111 / 117 | 121 | 184 | 1.0 % | 39.5 % |

Observation, for judging only (D082: not a target for any input): on every flash plate the
nearest light garment shares the top band of the print with the white-clad men of the working
row, keeps a spread of tone (folds), and at most 15 % of its pixels reach the photo's own top
value. No garment reaches paper white; the brightest printed tone of each photo is 0.65 to 0.74
of the paper's luma (a halftone highlight dot; section 4). Seen on 2x crops of R111 and R112: the
near man's shirt in R111 and the inspector's coat in R112 show folds and creases as darker
lines across the garment.

Against our render (second run; ratios only, both sides in the same display-encoded units, since
the print stage's halftone white 0.501 was itself measured on these scans, hist_r14 H4; the
equivalence of encodings is my reading of `printStage`, not re-verified): light_pass34 section 3
gives the R111 near man's shirt a mean print of 0.484 against the halftone white 0.501, i.e.
0.97 of the top, and flat (D max of the negative). The plate's R111 near shirt has its median at
109 / 119 = 0.92 of the photo's top and its 95th percentile at 1.03; the bench-row shirt 0.82
and 0.97. So the plate's near garment is about as high in the print as ours, a few percent
lower in the median, and it keeps folds. Recorded for judging only (D082).

## 2. Flash position and dose in period practice (input 2)

### 2.1 Position

| # | Statement | Source, page | Date, place | Read on | Conf. |
|---|---|---|---|---|---|
| L1 | Interiors: flash "one foot higher than the top of the camera", "only a trifle to the side" | S321 vol. VI ch. XXVIII ¶482 | 1909, US correspondence course | transcription | medium |
| L2 | Groups and interiors: lamp on one side, quite near the camera, as high as possible, "not closer than two feet to the ceiling"; larger interior, higher lamp; a diffusing umbrella or screen between the lamp and the nearest people | S321 vol. VI ch. XXX ¶523-524, ¶536-538 | 1909, US | transcription (paraphrase for the screen) | medium |
| L3 | Light "at least 1 ft. above the level of the sitter's head", the higher the better; portraits: one side of the camera, slightly nearer the figure; lamp raised on a jointed rod on a stand; muslin screen over the tray | S320 pp.256-258 | 1911, London | page image | high |
| L4 | Groups: two or more lamps fired together, one much nearer; professionals synchronise electrically; several lamps rather than a bigger charge | S320 pp.256, 258 | 1911 | page image | high |
| L5 | Workshops in daytime: naked light kept out of view, fired "behind a pillar" | S320 p.258 | 1911 | page image | high |
| L6 | Factories and machine shops: daylight as a rule; flash only when needed | S321 "Commercial Interiors" ¶177 | 1909 | transcription | medium |
| L7 | Flash need not be behind the camera, anywhere outside the picture; portraits about 3 ft over the head at 6 ft | S322 about pp.84 | 1922, Kodak, amateur | transcription | medium |
| L8 | Portrait diagram: flash "8 feet above the floor, if possible", not "too near the ceiling"; groups: light "as high as possible" so one person's shadow does not fall on the next; "the nearer the light is to the sitter the harsher the shadows"; main light "8 or 10 feet high ... screened from the lens"; "a small screen" keeps direct lamp light out of the lens; "a piece of cheese cloth" on a frame in front of the light to diffuse it, "with advantage" in all flash portraiture; "a single light of small area ... will give harsh shadows"; one main flash and a smaller one "at a distance of a yard or two". (The Rembrandt position "4 feet to the left, and about 1 foot behind" is relative to the **subject's head**, not the lens; the first run misread it.) | S364 Sinclair Handbook, 2nd ed., ch. IX (F. J. Mortimer), parts 2 and 3 | **1913**, London, portraits and groups | transcription, read by both runs (web-fetch summaries quoting the text) | medium |

Supported ranges (all for one lamp near the camera, the case the sources describe for figures
in an interior; none is a reading of an S001 plate):

| Quantity | Sourced range | Basis | Model | Conf. |
|---|---|---|---|---|
| Height above the floor | from about head height plus 1 ft (2.06 m) up to 2 ft under the ceiling; Sinclair 8 ft "if possible" (portraits), 8 to 10 ft for a main light, groups "as high as possible" (2.44 to 3.05 m, and higher for groups) | L2, L3, L8 | 2.438 m, capped by a 10 ft girder underside that is itself an estimate | medium for the rule; the cap depends on the ceiling (conflict K1) |
| Sideways | "a trifle" to "quite near" on one side (S321); no number in any source for a camera-side lamp (Sinclair's 4 ft is from the sitter, not the camera); 0.3 to 1.2 m is an **estimate** reading of S321's words | L1, L2 | 0.6 m left | medium; which side per plate: section 1.1 |
| Fore/aft | slightly nearer the subject than the camera (S320, portraits); behind the camera implied as the usual place by S322 ("need not be behind the camera", 1922); no number for interiors; the -0.3 m case of 2.3 is an **estimate** | L3, L7 | 0 | low |
| Screen | muslin over the tray (S320); umbrella or screen between lamp and nearest people (S321); screen against lens flare (S364) | L2, L3, L8 | none | medium that screens were practice; **not known** whether S001's photographer used one |
| Number of lamps | one usual; several for groups and large rooms, one much nearer | L4, L8 | one | medium; plates show no second shadow set (hist_r17 §1.3), not excluded |

### 2.2 Dose

| # | Rule | Source | Date | Conf. |
|---|---|---|---|---|
| Q1 | Magnesium by distance of the "main object" and room size, f/11, fairly rapid plate: 9 ft 15 gr; 15 ft 30; 25 ft 120; 50 ft 460; 100 ft 1850 (about d^2 over the table) | S320 p.257 (J. H. Crabtree) | 1911 | high |
| Q2 | Subject about 4 ft, flash to one side, about 20 grains of flash powder, f/8 | S321 ¶484 | 1909 | medium |
| Q3 | Charge depends on the walls "as well as the distance of the object furthest from the camera"; Eastman No. 2 cartridges 1 to 4 by 10/15/25 ft and wall tone | S321 ¶689-690 | 1908-09 | medium |
| Q4 | No. 2 cartridge at stop 16 for large rooms and groups of ten or more | S322 about pp.86-87 | 1922 | medium |
| Q5 | Rapid plate ("say, 200 Watkins"), f/8, distance from the sitter's head: 12 gr at 5 ft, 30 at 10, 70 at 15, 100 at 20; "double the powder in case dark colours prevail"; walls and the sitter's dress bear on the charge; a light placed farther off needs powder "increased proportionately" | S364 part 2 (Mortimer) | 1913, London, portraits | medium (transcription) |

Doses for a factory interior of this depth (bench row 4 to 6 m, room beyond 10 m and more): no
source written for a factory or machine shop gives one. The tables give charges by the distance
of the object served; hist_r17 §1.2 found that the plates were exposed for the working row
(3 to 6 m), not for the nearest man and not for the far room. The model's rule (dose for the
working row) agrees with that reading. **No period source tells the operator to dose for the
nearest figure, and none gives a way to hold the nearest figure down other than lamp height,
lamp position, a screen, or more lamps.**

Conflict on the form of the dose law (stated, not resolved): Crabtree (Q1) grows about as d^2;
Sinclair (Q5) grows more slowly (5 to 20 ft: x 8.3 for a distance x 4, about d^1.5). Q2 against Q1
differs by a factor of about 13 at equal distance and stop (hist_r12 C1). The model uses Q1's
form (`dose_src`). None of these is a Ford source.

### 2.3 What the geometry does with these ranges (arithmetic, not a fit)

`build/flash_r18/geometry_ratio.py`: flash irradiance on a vertical surface facing the camera at
the R111 nearest man (the model's placement, 1.75 m from the lens at the left frame edge, chest
1.4 m) over that at the dosed subject point (5.88 m, 1.4 m). Inverse square times cosine; no plate
tone and no render value enters.

| Lamp | Near / subject | log10 |
|---|---|---|
| present pan: 2.438 m, left 0.6, fore 0 | 8.4 | +0.93 |
| right 0.6 instead of left | 4.8 | +0.68 |
| left 1.2 | 8.0 | +0.90 |
| right 1.2 | 3.2 | +0.50 |
| 0.3 m behind the lens (estimate; behind-the-camera implied by S322) | 7.5 | +0.88 |
| 0.3 m nearer the subject (S320, portraits) | 9.4 | +0.97 |
| 3.05 m high (S364 10 ft main light) | 5.2 | +0.71 |
| 3.66 m high (2 ft under a 14 ft truss: S359 with S321) | 3.2 | +0.51 |
| 3.66 m high, right 1.2, 0.3 behind (all at the edges of the sourced ranges) | 2.1 | +0.33 |

Within the sourced ranges, height and side move the near man's share by up to 0.4 log each, 0.6
log together; fore/aft by under 0.1 log. Which side R111's lamp stood on is not determinable from
the plate (section 1.1), and the height's upper bound hangs on the ceiling (K1). These numbers
say which inputs matter; they do not say which value is right, and none may be picked by its
effect on the render (D082).

## 3. Work shirt tones (input 3)

### 3.1 What the plates and texts show

| # | Finding | Source | Date | Conf. |
|---|---|---|---|---|
| W1 | Spring 1914 flash plates (R002, R003, R110, R111, R112; 31 men): shirt sleeves 15, waistcoat over shirt 2, dark jacket 5, light long coat 2, dark top 7; aprons 6 clear + 3 possible, long and pale; braces on at least 4 | S001 addition (hist_r18 §2) | spring 1914 | low-medium (halftones about 100 lpi) |
| W1b | 1913 plates R001, R108 (17 men): jackets or coats 8 to 14 of 17, shirt sleeves 2, waistcoat 1, caps 14 of 16 readable heads; dated to a cold month by clothing, so no plate shows September 1913 dress | S107, S001 p.19 (hist_r18 §2; hist_r11) | 1913 | low-medium |
| W2 | R111: three judged men, all in pale shirts with dark braces, no coat or waistcoat; R112: inspector in a pale sleeved jacket, pale-to-mid trousers; men in pale shirts with braces; a white shirt with dark braces at near right | `clothing_mix_plates.md` (S001 p.107, leaf 130) | spring 1914 | low-medium |
| W3 | R001: one striped shirt (knit-cap boy), dirty pale canvas apron, long pale sleeves (possibly a knit undershirt) | `clothing_mix_plates.md` (S107) | Apr-summer 1913 | medium (sharpest plate) |
| W4 | R003: one man in a mid-grey shirt; one "striped or dark"; R110: one dark buttoned shirt | `clothing_mix_plates.md`, hist_r18 | spring 1914 | low |
| W5 | Workers' clothing is named only as a hazard ("A flowing tie, an open jacket, or torn sleeve"); "Unsuitable clothing" is one of twelve accident causes | S001 p.438, leaf 462; leaf 447 (OCR) | 1914 | high (wording); says nothing of tone or fabric |
| W6 | Ordinary plates respond to blue, violet and UV only; orthochromatic plates unfiltered are still mostly blue-sensitive | S325 p.354; S321 vol. II ¶718-720 | 1922, 1909 | high, medium |

Not found in the held sources: any statement of shirt fabric or colour at Ford (white, blue
chambray, hickory stripe, soiled), any Ford rule on work dress in 1913/14, any laundering
practice. Searched: S001 OCR outside leaves 150-175 (shirt, overall, apron, sleeve, clothing,
garment, chambray, hickory, laundr), `docs/sources.md`, `docs/research/`. Two web reads for a
period textile glossary and a measured indigo spectrum gave nothing usable (section 7).

**What "pale" on these plates means.** Because the plates saw mainly blue (W6), a garment that
prints pale reflects strongly in the blue: clean white cotton does, and so does light blue work
cloth, whose dye absorbs mainly in the orange-red. A pale shirt on the plate is therefore not
proof of a white shirt. Which of the two the R111 and R112 men wore cannot be read from the
plates. (The physics is sourced through W6; the inference about blue cloth is mine.)

### 3.2 Reflectance, plate band (400 to 500 nm). Every figure is an estimate

| Cloth | Blue-band reflectance | Reasoning | Conf. |
|---|---|---|---|
| Clean bleached white cotton, thick or several layers, no optical brightener | 0.75 to 0.85 | estimate in hist_r12 §2.3 (no measured spectrum found); modern brighteners excluded, so below a modern white shirt | low |
| Single white cotton shirt worn over a body (dark undershirt or skin behind it) | 0.45 to 0.60 | two-layer sum on S328's modern single-layer cotton (R 0.4-0.5, T 0.3-0.4), behind it 0.2-0.5 (hist_r12 §2.3) | low-medium |
| Worn, soiled or unbleached work cotton, canvas aprons | 0.35 to 0.65 | estimate, hist_r12 §2.3; raw cotton's yellow is blue absorption | low |
| Light blue work cloth (chambray-type, indigo warp with white weft) or a blue-and-white stripe | 0.30 to 0.55 | estimate (this run): about half the threads white (0.6 to 0.8 as single threads in the blue), half indigo-dyed (low, 0.05 to 0.3 in the blue for a light to medium shade); no measured fabric spectrum found | low |
| Dark wool (jackets, waistcoats) | 0.02 to 0.06 | estimate, hist_r12 §2.3 | low |

For a pale shirt seen on these plates the estimates span 0.30 (light blue or striped work cloth)
to 0.85 (clean thick white). A mix weighted to worn white shirts and light work cloth centres
near 0.5 (estimate). The model's palette light quarter (0.45 to 0.58 ortho) sits inside this
range; the 0.85 used in the light_pass34 analysis sits at its top end, the case of clean, thick,
bleached cotton, and it was inferred, not read (conflict K2).

## 4. Print practice: retouching and highlights (input 4)

### 4.1 Retouching, fine etching and the halftone

| # | Finding | Source | Read on | Conf. |
|---|---|---|---|---|
| H1 | S001 says nothing on retouching, the halftone screen or how its plates were reproduced | S001 OCR outside leaves 150-175 (photograph, flash, retouch, picture, camera, exposure, snapshot); photo_process_plates §1 | OCR | high that nothing is stated in the OCR |
| H2 | No retouching or masking visible at the scans' resolution on any of the eight plates; R002's black background could be fall-off or blocking out | photo_process_plates §2-3 (R001 also "none seen": unspotted dust specks) | page images | "none seen" only; not determinable at 0.04 in blur |
| H3 | Commercial originals were retouched before halftone copying, "so as to increase contrast and bring out detail" and to "soften harsh or intense shadows" (p.372); the Aerograph (airbrush) "an indispensable adjunct" (p.372); Process White "must be used for the high lights where pure white is desired" (p.374); "The most frequent requirement is the painting-out of backgrounds" (p.376) | S338 Verfasser, ch. XXI "Preparation of Originals", pp.372-376 | OCR, re-read by the second run (web-fetch quotes; OCR running heads, pages may be off by one) | medium (period practice, British, edition about 1912-1919) |
| H4 | fine etching "is to lighten"; "impossible to darken, except by burnishing" (p.312); cut-out work: "backgrounds and high lights are cut away" (pp.316-317); highlight tints lightened "with a knife graver" (p.333); "rubbing down high-light dots darkens them" (p.333) | S338 ch. XIV pp.312-317; ch. XVI p.333 | OCR, re-read by the second run (quotes); "quite white are scraped away" (p.300, first run) not re-read | medium |
| H5 | For views the sky, for machinery subjects "the background in the latter, may be stopped out" before etching (stopping out protects an area from the acid, so it keeps its dot while the rest is etched lighter; my gloss). Corrects the first run, which read "sky ... prints black" for machinery | S338 p.332 | OCR, re-read by the second run | medium |
| H6 | A print needs "highlights which are almost white paper" | S332 Mees about pp.66-67 | OCR summary (earlier run, S332 addition) | medium |
| H7 | On the plates, measured: brightest printed tone 0.65 to 0.74 of paper luma; no garment box reaches paper white (section 1.2) | this run, `shirt_tones.cjs`; hist_r17 §0 | page images | high as measured on these copies |

Reading: period halftone practice let the engraver both lighten (fine etching, highlights cut to
white) and darken (burnishing highlight dots), and retouching of the original photograph for
highlights was routine for commercial work (H3, H4). For S001 itself there is no statement
either way (H1), and the copies cannot show it (H2). The plates show the opposite of cut-out
highlights: every highlight keeps a dot (H7). That fits an unretouched highlight or a burnished
one equally; whether the R111 or R112 blocks were burnished in the highlights is **not
determinable**. The model's print stage already holds the halftone's top tone below paper white
(`printStage`); nothing in this section is a reason to change it.

### 4.2 The negative's shoulder (input 5, added by the second run)

D172 names distance, dose and shirt tone. A fifth input decides whether a garment past the
straight line keeps its folds: the form of the negative's over-exposure period. Evidence:

| # | Finding | Source | Read on | Conf. |
|---|---|---|---|---|
| N1 | Four periods of the curve: under-exposure, correct, over-exposure, reversal | S320 p.167, p.481 (hist_r14 N1) | OCR | high (form), no numbers |
| N2 | Past the straight line "a gradually decreasing rise in the steps with increase of exposure": the over-exposure period, where opacities "fail to respond" to more exposure | S332 Mees pp.64-65 | OCR, read by the second run (web-fetch quotes) | medium-high (form); no length given |
| N3 | A technically perfect negative has "no blocked up masses of silver", which would mean over-exposure; an ordinary subject can lie "entirely in the period of correct exposure" | S332 pp.65-66 (the sentence spans a page break) | same | medium-high |
| N4 | "it is only in over-exposure that latitude can really exist"; 1.5 to 2 times over-exposure needs no treatment | S320 p.329, p.229 (hist_r14 E6) | OCR | high |
| N5 | Plate straight lines 1 : 25 (rapid) to 1 : 256 (portrait), general plates 1 : 25 to 1 : 132 | S320 pp.480-481, S334 pp.13-14, S333 II (hist_r14 §1.3) | OCR and page image | high (ranges) |
| N6 | S334's 86 charts (US plates, 1920, 3 to 12 min development) would give the shoulder of a commercial plate in numbers; not legible at the resolution read | S334 (hist_r14 N5; light_pass18 §2 item 4) | page image, low resolution | not read |

The model (`photo1914.params.json negative`): straight line 1 : 100, softplus shoulder 0.2 log
wide (no source), density tending to a hard ceiling gamma x L = 1.6 (the params file says the
widths "have no source"; light_pass18 §2 item 4 calls the hard ceiling a modelling choice that
"probably overstates blocking"). Two consequences, both arithmetic on the model's own files:

1. Under the flash rule `subjectWhite_x = log10(straightLineRatio)` (a perfect white at the dosed
   subject is placed at the end of the line), the exposure scales with the line length. So the
   near man's excess past the line end does not change with the line length (1 : 25 to 1 : 256)
   or with gamma; it is fixed by geometry, his reflectance and the placement 1.7 to 2.0. A longer
   straight line alone would not take him off the shoulder.
2. What a period plate did with tones 0.3 to 0.6 log past the line is described only in words
   (N2: the steps keep rising, more slowly). The model's local gradient, as a share of gamma,
   is 0.50 at the line end, 0.27 at 0.2 log past it, 0.12 at 0.4 and 0.05 at 0.6 (my arithmetic
   from the softplus form, width 0.2): at the near man's 0.6 log a fold that changes exposure by
   0.1 log changes density by about 0.004. A period shoulder kept some of that modulation; how
   much is **not sourced**. (For reference: Sheppard and Mees put the start of over-exposure where
   the slope falls to half of gamma, S337 pp.289-290, hist_r14 N8; on the model's curve that is
   the line end itself.)

Mees's norm (N3) also says that a competent negative avoided blocked masses. Under the model's
chain the near man is blocked at the model's sourced inputs. Either the photographer's set-up
(lamp, screen, dose) kept him lower than our inputs do, or the period shoulder kept modulation
that ours does not, or both; the sources held do not say which (conflict K6).

## 5. Conflicts (for the chief architect; not decided here)

- **K1 Ceiling height, hence the lamp's upper bound.** Model: girder underside 10 ft
  (`plant.json`, estimate 8-12 ft), so `pan.height_m` 2.438 m. S359 Chapman (Domestic
  Engineering, 10 May 1913, OCR): "approximately 14 ft" from the floor to the bottom of the
  trusses in the machine shop (which part not stated; logged in D165). With S321's 2 ft rule the
  lamp's sourced upper bound is 2.44 m on the first reading, 3.66 m on the second. Sinclair (S364,
  1913) gives 8 to 10 ft for a portrait main light and "as high as possible" for groups. Section 2.3 shows height is one of the
  two largest levers within the sourced ranges (0.42 log; side 0.43 log, but the side at R111
  cannot be read, K3).
- **K2 Shirt albedo: read against inferred.** light_pass34 inferred 0.85 (ortho) for the R111
  nearest man from the runtime flash term divided by the path trace's irradiance. The palette's
  lightest shirt is 0.58 ortho (#c2c5c8), and `world/src/crowd.ts` clamps clothing above the
  whitewash luminance at load (`clothingAlbedoMax`). If the man really wears 0.58, then the
  runtime's flash on him is about 1.5 times the path trace's, and the inference's assumption
  (same light on the man in both) fails; if he wears 0.85, something lifts the men's albedo
  past the palette and the clamp. Either way one of the two figures is wrong. A lighting
  question; not tested by render. Second run, code read only: in `crowd.ts` (look loading,
  about lines 1085-1105) the only changes to a clothing colour are `coatTone` on coat regions
  and the clamp to `ALBEDO_MAX` (whitewash Rec. 709 luminance, 0.57 per char_style.py's note);
  no lift was found there. Which look the R111 man (`bg.man.north_piston_bench.01`, body b4)
  gets is chosen at run time and was not read; shader-side terms were not read.
- **K3 Lamp side at R111.** No shadow reading on the plate; the model borrows R112's left
  (same bench, page and apparatus). `r112_camera_resolve.md` puts R112's camera at the same
  south-west corner looking north-east as R111's caption ("Looking from the southwest corner"),
  inspector at the left front in both (reading B, the opposite corner, P about 0.05). That makes
  the borrowing plausible (two views from one corner, perhaps one session), but it is an
  inference: the lamp could have been moved between the two exposures, and R112's own side
  reading is low confidence. Both sides are within practice. Not determinable from the copies held.
- **K4 Dose law.** Crabtree (1911) about d^2 against Sinclair (Mortimer, 1913, portraits)
  about d^1.5 (section 2.2); Schriever's
  "furthest object" against Crabtree's "main object"; the plates follow neither strictly
  (exposed for the working row, hist_r17).
- **K5 Nearest man's distance.** 1.75 m is the model's placement under a low-confidence camera
  (R111: visual fit, no solve; `matched_cameras_slice1.md`). The plate's near man is cut by the
  frame edge, so his distance cannot be measured from his size. Not determinable without a solve.
- **K6 Mees's norm against the model's chain.** S332 pp.65-66: a technically correct negative has
  "no blocked up masses of silver". The model's chain blocks the R111 and R112 near men at inputs
  that are each inside their sourced ranges (light_pass18 §4: x 2.59 and 2.36). Readings: (a) the
  1914 photographer's set-up kept the near men lower than our inputs (higher lamp, screen, a
  lower placement, darker or bluer cloth), or (b) the period negative's over-exposure period kept
  modulation where ours has a hard ceiling (section 4.2), or (c) both; or (d) the plates do have
  blocked near garments and the halftone hides it (the folds argue against this, 1.2). The
  sources held do not separate (a) from (b). The chief architect decides which to pursue; the
  choice must not be made by which brings the render nearer the plate (D082).
- **K7 First run's readings of S364 and S338, corrected by the second run.** S364 is dated
  (London, 1913, 2nd ed.), not undated; its "1 foot behind" is relative to the sitter, not the
  lens, so it gives no fore/aft range for a camera-side lamp; S338 p.332 stops out the background
  of machinery subjects (protects it from etching), it does not print a sky black. Not a source
  conflict; logged so that nobody reuses the draft readings.

## 6. Parameter proposals for the lighting agent

Each is an operation-level fact. None was chosen for its effect on any render or plate; where a
value would move the near man's tone, that effect is not a reason to adopt it (D082).

1. **Lamp height: tie `pan.height_m` to the ceiling decision, not to the 10 ft estimate alone.**
   Rule as now (S321 ¶523-524 "not closer than two feet to the ceiling"; S320 p.258 "the higher
   the light ... the more truthful"). If D155 adopts S359's 14 ft for this room, the rule gives
   3.66 m; S364's "8 or 10 feet high" (1913, portraits, medium) supports 2.44 to 3.05 m independently.
   Sourced rule, value depends on K1. Confidence medium for the rule.
2. **Lamp side at R111: record as undetermined (`sideReading.confidence: "none"` is already
   there) and carry both sides as a stated uncertainty in any report of R111.** Do not pick the
   side by its effect on the near man. Sourced words only (S321 "a trifle" to "quite near"): 0.3 to 1.2 m
   on either side, the numbers an estimate reading of those words. Resolved only by a sharper copy (download request D1).
3. **Diffusing screen: a sourced practice the model lacks.** S320 pp.256-257 (muslin over the
   tray), S321 ¶523-524 (umbrella or screen between the lamp and the nearest people), S364
   (cheese cloth in front of the light to diffuse it; a small screen against lens flare). Whether S001's photographer used one is not known, and its
   transmission or spread is **not sourced** (no number found). If modelled, the transmission
   and size are **estimate only**, to be written down before any render (as D092 did for the
   pan). Confidence that screens were period practice: medium; that one was used here: none.
4. **Fore/aft: keep 0 (no change).** Range -0.3 (estimate: behind the camera, implied by S322) to +0.3 m
   (S320, portraits, "slightly nearer"); no interior figure. Within it the effect is under 0.1 log (section 2.3).
5. **Number of lamps: keep one (no change).** Several lamps were practice for groups (S320
   pp.256, 258; S364), but the plates show no second shadow set (hist_r17 §1.3). A second lamp
   would be an estimate with no plate support.
6. **Dose: keep dosing for the working row (no change).** S321 ¶689, S320 p.257 and the plates'
   exposure band (hist_r17) agree that the charge served the row, not the nearest man. The form
   (d^2) is Crabtree's; Sinclair's slower growth is a stated alternative (K4), 1913, portraits.
7. **Shirt tones: verify, do not lower.** First settle K2 by reading the runtime albedo of the
   R111 nearest man (a measurement, not an inference). The sourced fact is only that "pale on
   the plate" includes white cotton and light blue or striped work cloth (W6 with section 3.2);
   the reflectance range 0.30 to 0.85 and its centre near 0.5 are **estimate only**. The
   palette's light quarter (0.45 to 0.58) is already inside the range; a change to the palette on
   this evidence alone would rest on estimate only.
8. **Print stage: no change.** Period halftone practice could lighten or darken highlights by
   hand (S338), but nothing says S001's blocks were so treated (H1, H2), and the plates' kept
   highlight dot (H7) is already what `printStage` models.

9. **Negative shoulder: replace the hard ceiling by a shoulder that keeps rising, if the chief
   architect takes reading (b) of K6.** Form sourced in words: past the straight line the steps
   keep rising, more slowly (S332 pp.64-65; S320 p.167, p.481), and only very large exposures
   reverse. Width and the density gained are **not sourced**; until S334's charts are read
   (download request D6) any width is an estimate, to be written down with its reasoning before
   any render, and never fitted to a plate's fold contrast (D082). Range for the estimate: not
   proposed here (no number found that bounds it). Confidence: medium for the form, none for
   a number.

Proposals 1, 2, 4, 5, 6 and 8 rest on sources (with the K1 dependency for 1). Proposals 3 (screen
transmission), 7 (shirt reflectance) and 9 (shoulder width) rest on estimate only for any number
they would set.

## 7. Web reads (no downloads; no Firecrawl call in either run)

First run:

- archive.org OCR of S338 Verfasser (`halftoneprocessp00verfuoft_djvu.txt`), four WebFetch reads
  at offsets 0, 300,000, 400,000, 500,000 (chapters XIV, XVI, XXI found; edition year still not
  in the text).
- chestofbooks.com, Sinclair, "Flashlight Photography" parts 2 and 3 (S364), two WebFetch reads.
- archive.org OCR `completeselfinst07schriala`: it is Schriever vol. VII (studio portraiture);
  the vol. VI paragraphs were not in the part read. One WebFetch.
- Gutenberg #52227 (it is Blanco, "Piece Goods Manual", Shanghai 1917, not the textile handbook
  sought): chambray defined as a light plain-weave cloth, denim "largely used ... for workmen's
  overalls"; no work-shirt statement. Not entered in the ledger (not about Detroit, not needed).
- Three web searches (flash manuals for factory interiors; a textile glossary; a measured indigo
  fabric spectrum): no usable factory-flash source, no fabric spectrum.

Second run (2026-12-16):
- chestofbooks.com, Sinclair Handbook index page (edition, date, chapter bylines) and
  "Flashlight Photography" parts 2 and 3: three WebFetch reads; S364 entered in the ledger.
- archive.org OCR of S338 at offsets 0, 470,000 and 560,000: three WebFetch reads (ch. XIV, XVI,
  XXI quotes re-read; no year printed); S338 addition entered.
- archive.org OCR of Mees 1920 (`fundamentalsofph00mees_djvu.txt`) at offset 50,000, pp.26-71:
  one WebFetch read (pp.64-66 on the over-exposure period); S332 addition entered.
- archive.org OCR of Cassell 1911 (`cu31924030707867_djvu.txt`), two WebFetch reads looking for
  the Latitude entry (p.329): not reached (offset 500,000 is pp.71-95; the file is 918,349
  characters, the offsets do not map evenly to pages). Nothing new entered.
- Two web searches: the S364 transcription (found); a 1912/13 mail-order catalogue listing work
  shirt colours (blue chambray, black sateen, hickory stripe): only modern sellers and secondary
  summaries, nothing entered.

## 8. Download requests for Dennis (not downloaded)

- **D1 HathiTrust copy of S001, `mdp.39015002059551` (free, public domain), pp.107 (R111, R112),
  105 (R110), 109 (R002), 110 (R003, R004), 19 (R108), at full resolution.** Would settle: the
  lamp side at R111 (K3), shadow hardness on near figures, catchlights, whether any near garment
  is blocked or burnished. Already listed as high priority in `docs/sources.md` ("Not yet
  consulted").
- **D2 Schriever, Complete Self-Instructing Library, vol. VI (1909), page images (archive.org;
  the identifier for vol. VI is not verified; `completeselfinst07schriala` is vol. VII).** Would
  turn L1, L2 (¶482, ¶523-524, ¶536-538: height, side, screen between lamp and nearest people)
  from transcription into page-image readings.
- **D3 The Engineering Magazine, v.47-48 (1914), Arnold's magneto and piston-bench articles
  (S106, located, public domain).** A second, independent halftone of the same plates: would show
  whether highlights differ between printings (retouching or burnishing of the block, input 4).
- **D4 Chapman, Domestic Engineering, 10 May 1913, page images (S359; 27.3 MB, already requested
  under D165).** Would settle which room the 14 ft truss height belongs to (K1).
- **D6 S334 Davis and Walters, "Sensitometry of photographic emulsions and a survey of the
  characteristics of plates and films of American manufacture," Bureau of Standards (1922),
  the NIST PDF at full resolution (US government work, public domain).** Charts 1-86 give the
  characteristic curves of about 90 US plates and films; they would give the length and form of
  the over-exposure period (section 4.2, proposal 9, K6) for plates of the period. Not legible at
  the resolution read before (hist_r14 N5).
- **D7 A US mail-order catalogue of 1912-1914 (Sears, Roebuck or Montgomery Ward), the men's
  work-shirt pages (public domain; copies on archive.org, identifier not verified).** Would give
  the colours and cloths of mass-market work shirts (white, blue chambray, hickory stripe, black
  sateen) and so narrow the blue-band reflectance mix of 3.2. Not a Ford source.
- **D5 Electrical Experimenter, September 1917, the sequenced electric flash stand for a large
  commercial interior** (seen only as a modern blog excerpt in hist_r12; issue location not
  verified). Would give a period account of lamp layout for a large interior; three years after
  the plates.

## 9. Not determined

- Who made the S001 piston-bench and magneto plates, with what lamp, screen, charge, plate or stop.
- The lamp side at R111 and the lamp height at any plate (cast shadows not legible).
- Whether the near men wore white cotton or light blue work cloth; any measured blue-band
  reflectance of period work cloth.
- Whether S001's blocks were retouched, fine-etched or burnished in the highlights.
- The R111 nearest man's distance from the lens in 1914.
- The S338 edition year.
- The length and form of the over-exposure period of a 1913/14 commercial plate in numbers
  (section 4.2); whether the plates' near garments lie on the straight line or on a gentle
  shoulder.
- Which of K2's two figures is wrong (0.85 inferred against the palette's 0.58 and the clamp):
  a lighting measurement, not a source question.
