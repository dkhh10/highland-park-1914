# What the 1913/14 photographic process did to the eight scored plates

Historian, 2026-12-15. Branch `hist-photo-process`. Research for a decision not yet taken
(D149, round 15 N8): it records what is known about the process and does not recommend
modelling it or not. Tone placement (exposure key, characteristic curve, print range) is already
modelled and is not redone here.

Scripts: `docs/research/photo_process_scripts/` (Node, `sharp` from the repository's
`node_modules`; deterministic; each prints the numbers quoted below; run from the repository
root). Python here has no numpy, PIL or scipy, so everything is in Node; the FFT is a plain
radix-2 in `lib.mjs`.

| Script | Prints |
|---|---|
| `01_scan_scale.mjs` | printed plate frames, page trim, scan resolution of each copy |
| `02_halftone_fft.mjs` | periodic structure per plate (screen, moire, compression), the R108 screen candidates |
| `03_edges.mjs` | 10-90 % edge rise on fixed edges and on the printed frame borders |
| `04_motion_r001.mjs` | the smeared hand in R001, its scale through the camera, the exposure arithmetic |
| `05_halation.mjs` | brightness tails on the dark side of bright edges, against reference edges |

`01` extracts five JP2 page images from the main checkout's
`docs/reference/S001/raw/fordmethodsandf00faurgoog_jp2.zip` into `build/photo_process/`
(git-ignored) with macOS `sips`; without them it skips that part.

Rules kept: on S001 leaves 150 to 175 nothing was opened (none of the eight plates is there; the
text on S001's own photography was read on leaves 127, 131, 250 and 322). No July 1914 magneto
photo was opened. Nothing under `docs/reference/**/raw/` or `docs/reference/restricted/` is
committed. One web lookup set (catalogue records, section 0.2); HathiTrust's catalogue answered
HTTP 403 and was not retried.

**Correction to the brief.** The "1914 photo" mode does not model tone only. Its process chain
(`world/src/photo1914.params.json`, `order`) already holds lens softness (Gaussian sigma
0.0006 W at the centre to 0.0016 W at the corner, "NO SOURCE"), vignette (1 - 0.35 r^2,
"NO SOURCE"), halation of a backed plate (strength 0.025, radius 0.004 W, the strength sourced to
S320 and S335 as a range 0 to 0.05, threshold and radius reasoning only) and grain (sigma 0.018,
cell 0.0006 W, "NO SOURCE"). It has no motion blur, no halftone screen and no retouching. Where a
measurement below bears on one of those numbers, the comparison is stated as a fact, not as a
proposal.

## 0. The copies we hold

### 0.1 Which file is which

| Plate | State | Caption source, date | Copy on disk | Medium of the copy | Rights |
|---|---|---|---|---|---|
| R001 | A | NARA 1633486 (S107); THF "April 1913", S001 p.112 "about May 1, 1913" (D067 item 4) | `docs/reference/photos/NARA_1633486_magneto-line-1913.jpg`, 3916 x 2826, grey | scan of a photographic print (Wikimedia Commons copy of the NARA file) | public domain (S107) |
| R002 | B | S001 p.109, leaf 132, spring 1914 | `S001_leaf132_magneto-line-west-end.jpg`, 943 x 1458 (JP2 page size), grey | Google scan of a halftone page | public domain (S001) |
| R003 | B | S001 p.110 upper, leaf 133, spring 1914 | `S001_leaf133_magneto-line-middle-and-east-end.jpg`, 943 x 1458, grey | as R002 | public domain |
| R004 | B | S001 p.110 lower, leaf 133, spring 1914 | same file, lower plate | as R002 | public domain |
| R108 | A | S001 p.19, leaf 40, undated (1913 low line) | `S001_leaf040_magneto-team-work.jpg`, 970 x 1452, sRGB | Google scan of a halftone page, via the PDF | public domain |
| R110 | B | S001 p.105, leaf 128, spring 1914 | `S001_leaf128_piston-rod-bench-south-looking-east.jpg`, 970 x 1452, sRGB | as R108 | public domain |
| R111 | B | S001 p.107 upper, leaf 130, spring 1914 | `S001_leaf130_piston-rod-north-bench-two-views.jpg`, 970 x 1452, sRGB | as R108 | public domain |
| R112 | B | S001 p.107 lower, leaf 130, spring 1914 | same file, lower plate | as R108 | public domain |

Plate crops are each camera's `photoCrop` in `world/cameras/R*.json`. Copies other than these
(the THF print of R001, the HathiTrust copy of S001, the Engineering Magazine printing, S106)
were not available.

### 0.2 Scan resolution and printed size (`01_scan_scale.mjs`)

- **JP2 page images (R002, R003, R004 files):** archive.org (S358) gives 133 ppi (scandata `<dpi>133`,
  item metadata `ppi: 133`, read 2026-12-15). Check against the paper: the page trim on leaf 133
  measures 858.8 x 1284.4 px, which is 6.46 x 9.66 in (16.4 x 24.5 cm) at 133 ppi. The Library of
  Congress record of S001 (S357; LCCN 15026954, MARC 300 $c, read 2026-12-15) gives "26 cm", the
  binding height rounded up to the next centimetre; a leaf of 24.5 / 25.0 / 26.0 cm implies 133.2
  / 130.5 / 125.5 ppi. **Range used: 125.5 to 133 ppi.**
- **PDF-derived files (R108, R110, R111, R112):** the same printed frame is 1.126 to 1.127 times
  wider in the file than in the JP2 page image (four plates; heights agree on leaves 40 and 128,
  1.126-1.131; on leaf 130 the JP2 frame heights were not found cleanly, 1.08). **149.8 ppi** at
  133 for the JP2, range 141 to 150. This matches the intern note's "about 150 ppi" for the PDF
  images; both statements are right for different files.
- **Printed plate sizes** (frame in file px / ppi; plus or minus 6 % for the ppi range):
  R002 332.8 x 408.1 px = 2.50 x 3.07 in; R003 688.2 x 370.6 = 5.17 x 2.79 in; R004 682.7 x
  365.0 = 5.13 x 2.74 in; R108 783.6 x 622.1 = 5.23 x 4.15 in; R110 764.8 x 509.1 = 5.11 x
  3.40 in; R111 765.1 x 530.5 = 5.11 x 3.54 in; R112 764.2 x 516.0 = 5.10 x 3.44 in. The full
  text measure (and full-width plates) is 679 to 688 px in the JP2 images, about 5.1 in.
- **R001:** no printed size or scan resolution is recorded in what I have. Its aspect 1.386 is
  near a 5 x 7 in plate (1.40). If it were a whole 5 x 7 print the scan would be about 560 ppi;
  that is a hypothesis, not a measurement. All R001 lengths below are also given as fractions of
  the frame width, which do not depend on it.

## 1. Text evidence on how the pictures were made

| # | Statement | Where | Covers | Date | Read on |
|---|---|---|---|---|---|
| T1 | The chapter's writer "only at the end of three weeks of study and photograph-taking" saw the principles | S001 p.104, leaf 127 | the piston-and-rod chapter (inspection and assembling, which also carries the magneto pages pp.107-112) | spring 1914 | page image (JP2) |
| T2 | "one diagram and three photographs are shown" | S001 p.108, leaf 131 | the piston-and-rod job: the bench plan p.104 and the three bench photographs, i.e. R110, R111, R112 | spring 1914 | page image |
| T3 | "The pictures are flash, actual work, no posing." | S001 p.227, leaf 250 | the commutator chapter only (D073 item 6) | 1914 | page image |
| T4 | "shown idle in this posed picture" | S001 p.299, leaf 322 | the bushings job only | 1914 | page image |
| T5 | Factories: exposure "must necessarily be short so as to avoid movement" when men work; dinner-hour exposures preferred; windows in the picture covered "during nine-tenths of the exposure" | S320 Cassell 1911, p.235 | period practice (British) | 1911 | ledger entry (hist_r14 E9, E10, W1); not re-read by me |
| T6 | Bennett's table, f/16, H and D 200, best light: "Workshops 30 sec. to 1 min."; "Rooms or workshops with skylights 10 to 20 sec." | S320 p.231 | period practice | 1911 | ledger (hist_r14 E8); not re-read |
| T7 | Open flash: only the burning time counts; in a bright room the shutter opened just before the flash | S320 pp.257-258; S322 about p.88 | period practice | 1911, 1922 | ledger (hist_r12 F12, F13) |
| T8 | Flash burn time "about 1/20 of a second" (Kodak powder); 1/80 to 1/20 s (perchlorate mixtures), about 1/7 s (plain magnesium) | S323 (1917 patent); S324 (about 1925) | period practice | 1917, about 1925 | ledger (hist_r12 F15) |
| T9 | Backed plates general for commercial plates by 1912; unbacked halation "Very bad", backed "Nil" | S335 p.49; S320 p.50 | period practice | 1912, 1911 | ledger (hist_r14 W3-W5) |

What the text does not say: who made the magneto plates, with what camera, lens, stop, plate or
exposure. No statement on retouching or on the halftone screen was found in S001 (OCR of all
leaves outside 150-175 searched for photograph, camera, flash, snapshot, exposure, picture). T3
and T4 show that S001's plates include both flash "no posing" work and at least one posed
picture; neither statement covers the eight plates.

## 2. Per plate

Edge rises are 10-90 % distances on the stored file (section 3 of the summary explains what they
bound). "Frame" edges are the printed border of the halftone block (paper to ink): they hold the
reproduction and the scan only, no lens and no motion, so they are the floor for every other edge
on that page.

### R001 (NARA print, State A, spring 1913)

1. **Exposure: daylight time exposure (seen), no flash shown** (agrees with D067, D076; hist_r13
   tested cast shadows and camera-facing light). Evidence in the plate, measured here
   (`04_motion_r001.mjs`):
   - The right hand of the dark-jacketed man right of the spectacles man (over the fourth
     flywheel, file px u 2837-2950, v 1219-1378) is a translucent smear: its upper (cuff) and
     left boundaries rise over 14.5 and 15.1 px, while the stud beside it (u 2946, sharp fixed
     object, seen crisp across the smear's lower part) rises over 2.1 px and the near rail band at
     the centre (script 03, C2) over 3.8 px. Coverage of the smear's middle against a sharp lit
     hand (spectacles man's knuckles): alpha 0.83 to 0.92.
   - Heads at the far right of the row are blurred or doubled (u 3540-3680, v 600-770; seen, not
     measured); the mustache man between them is sharp. A time exposure in which some men held
     still and some moved.
   - **Scale at the hand:** 28.3 to 30.2 px/in, depth 10.6 to 18.0 ft along the axis (14.7 to 15.5 ft for the operative camera) (the range
     covers the camera's undetermined focal length, hfov 35 to 57 deg, and two placements of the
     hand, line-axis plane or 4 in above the rail). The scale is nearly independent of the focal
     length because the rail geometry pins it.
   - **Exposure arithmetic.** Reading B (boundary width): motion across the boundary =
     sqrt(rise^2 - static^2) / 0.8 = 17.4 to 18.6 px = 0.58 to 0.66 in. Reading A (extent): smear
     159 px = 5.26 to 5.61 in, minus a hand of 3.5 to 7.5 in: 0 to 2.11 in. Hand speeds are an
     assumption (no source on disk): 0.05 m/s (slow manipulation) to 1.0 m/s (a quick reach).

     | Speed (estimate) | Time for 0.66 in (B) | Time for 2.11 in (A, upper end) |
     |---|---|---|
     | 0.05 m/s | 0.33 s | 1.07 s |
     | 0.1 m/s | 0.17 s | 0.54 s |
     | 0.25 m/s | 0.07 s | 0.21 s |
     | 0.5 m/s | 0.03 s | 0.11 s |
     | 1.0 m/s | 0.02 s | 0.05 s |

     These are the times of one move, so they are **lower bounds** on the exposure: about 0.02
     to 0.33 s on reading B. The high coverage (0.83 to 0.92, where a single uniform sweep of a
     3.5 in hand over the 5.4 in smear would give about 0.65) says the hand stayed within the
     smear for most of the exposure, moving back and forth or resting; so **no upper bound** can
     be taken from it. The period table (T6) gives 10 to 20 s at f/16 for a skylit workshop on an
     H and D 200 plate, which is a practice figure, not a reading of this plate; the stop and
     plate are unknown. Confidence: medium that the exposure was a time exposure, low for any
     number above the lower bound.
2. **Sharpness** (`03_edges.mjs`; frame width 3916 px):

   | Edge | Where (radius 0 centre, 1 corner) | 10-90 rise | Fraction of width |
   |---|---|---|---|
   | C2 near rail band, lower edge | centre (0.19), line at about 10-18 ft | 3.81 px | 0.97 per mille |
   | BL1 near rail band, upper edge | bottom-left (0.79), a few feet from the lens | 4.70 px | 1.20 per mille |
   | TL1 vertical pipe against the tarpaulin | top-left (0.86), far field | 10.69 px | 2.73 per mille |
   | TL2 tarpaulin lower edge | top-left (0.77), far field, cloth | 12.21 px | 3.12 per mille |
   | stud beside the hand (right edge) | 0.40 | 2.09 px | 0.53 per mille |

   Rejected as not clean steps (over- or undershoot of 25 % or more, contrast under 40, or the
   best fit at the rotation limit): the second wheel's rim (undershoot 30 %), the third wheel's
   rim and a bin partition (rotation at the limit), the far column at top right (contrast 12 in
   the haze), a pipe leg on the dark floor (contrast 7), the mustache man's cap (rotation at the
   limit). The near field (centre and bottom-left
   corner) is equally sharp, 0.97 to 1.20 per mille; the top-left far field is 2.7 to 3.1 per mille.
   Depth and field position coincide there (far objects are at the top), so **lens field
   softness and defocus cannot be separated**. As a Gaussian (sigma = rise / 2.563) the near field
   is 0.38 to 0.47 per mille of the width; the model's lens term is 0.6 at the centre and 1.6
   per mille at the corner. Overshoot 7 to 9 % on the clean near edges: mild; sharpening of the
   digital copy is possible, not shown.
3. **Halftone: none.** A photographic print (D067). The control spectrum has off-axis peaks
   above its noise (excess 0.47 to 0.65 against a 99.9th percentile of 0.43), but they form a
   harmonic series at 0.137, 0.155, 0.172 and 0.191 c/px along one direction (66 deg), spaced
   about 0.018 c/px: a scene structure repeating about every 56 px (inferred: the row of bins or
   wheels), not the two-vector lattice a screen gives. One on-axis line pattern, period 2.50 px,
   vertical frequency (excess 0.74): a scan or resampling artefact of the digital copy, not of
   1913.
4. **Halation or flare** (`05_halation.mjs`): no window or lamp is in frame. Across the bright
   tarpaulin's lower edge (207 to 32) the tail beyond the 50 % point is 0.32, 0.20, 0.04 at 3, 5,
   10 px (the edge's own 12 px spread) and then **1.0 to 1.7 % of the step at 15 to 30 px**
   (0.004 to 0.008 of the width), against 0.1 to 0.2 % on the reference rail edge. A weak long
   tail: halation, lens flare or haze in front of the far tarpaulin; not separable. Seen,
   cause inferred at best. The model's halation radius (0.004 W) and strength (0.025) are of the
   same order; this is one edge.
5. **Retouching or masking: none seen.** Dark specks on the tarpaulin (dust on negative or print,
   not spotted out) are seen; no painted background, no outlined figures. Vignetting: not
   determinable (the frame's brightness is set by its content).

### R002 (S001 p.109, leaf 132, State B, spring 1914)

1. **Exposure: flash** (D067, hist_r11, medium-high): white apron and shirt lit frontally, black
   background. Heads at the top edge smeared (seen at 2x). Not
   measurable: at 133 ppi a hand is a few px and the copy's own edge spread is 5.4 px. The flash
   share lasted about 1/80 to 1/7 s (T8); a daylight share is not shown and not excluded.
2. **Sharpness:** printed frame 5.44 px = 16.3 per mille of the plate's 332.8 px width (the
   narrow inset makes the fraction large; in page terms it is the same 0.04 in as the other
   pages). No interior edge passed the clean-step test (pipe at left contrast 28;
   stand cross bar overshoot 104 %). Lens: not determinable.
3. **Halftone:** no screen or moire above the noise (2 tiles only; max 0.92 against 99.9th 0.80).
   The copy is effectively descreened (low-passed by the scan chain; whether on purpose is not
   known).
4. **Halation:** no bright source in frame. Not determinable.
5. **Retouching:** black background could be flash fall-off or blocking out; not determinable at
   this resolution. Outlines: none seen.

### R003 (S001 p.110 upper, leaf 133, State B, spring 1914)

1. **Exposure: flash with the shutter open in daylight (open flash)**, medium (hist_r11). Seen
   here: at page px u 615-700, v 255-320 two heads overlap with neither hiding the other (a
   face shows through a capped head): a figure registered in two positions, so the exposure had
   a time component besides the flash. Not measurable (blur floor 6.2 px).
2. **Sharpness:** printed frame left and top borders 6.23 px each (9.05 per mille of 688.2 px).
   No clean interior edge found. Lens: not determinable.
3. **Halftone:** no screen above the noise (max 0.71, 99.9th 0.61).
4. **Halation:** no source in frame; not determinable.
5. **Retouching:** none seen; not determinable.

### R004 (S001 p.110 lower, leaf 133, State B, spring 1914)

1. **Exposure: daylight time exposure, flash not evident** (D067, D076; low-medium). Seen here:
   the figure at page u 495-535, v 1005-1150 is translucent, a pale streak running down from a
   light bib with the line's verticals showing through it (a man moving during the exposure).
   Not measurable at 133 ppi.
2. **Sharpness:** printed frame left 6.01 px (5.44 and 6.21 on its upper and lower 100 px),
   right 4.53 px; 6.6 to 9.1 per mille of 682.6 px. Both round columns failed the clean-step
   test (contrast 39 and 42, over- and undershoot 11 to 54 %). Lens: not determinable.
3. **Halftone:** no screen above the noise (max 1.03 is an axis-near peak at period 2.93 px with
   its on-axis companions: compression or resampling, not a screen).
4. **Halation:** no lamp or window resolved; not determinable.
5. **Retouching:** none seen; not determinable.

### R108 (S001 p.19, leaf 40, State A, 1913, undated)

1. **Exposure: flash, short** (hist_r11 medium; D067 item 1). The skylight glazing registers
   with its bars; the shop beyond the flash prints dark. Seen at 2x: the man with the raised tool
   is blurred; the near hand slightly (hist_r11; position not measured in this run). Not measurable.
2. **Sharpness:** printed frame 5.25 px = 6.7 per mille of 783.6 px. The column at left failed
   (contrast 18). Lens: not determinable.
3. **Halftone: moire seen and measured** (`02_halftone_fft.mjs`), the only plate with one. Two
   components at (0.0391, 0.0658) and (-0.0671, 0.0176) cycles per file px, periods 13.1 and
   14.4 px, angles 59 and 165 deg, excess 0.94 and 0.93 against a 99.9th-percentile noise of
   0.66; amplitude 1.4 and 1.8 grey levels (peak to peak 2.9 and 3.6). It is visible as a
   diagonal dot pattern in the dark field (and is the likely origin of the "dot pattern on R108
   faces" in round 15, N12; not checked). It is the screen folded by the scan's sampling, so its
   ruling is ambiguous: each family of folds fits equally well (residual 0.02):

   | Fold family | Ruling if folded on the JP2 grid (125.5-133 ppi) | if folded on the file grid (149.8 ppi) | Screen angle |
   |---|---|---|---|
   | k of length 1 | 135 to 143 lpi | 160 lpi | near 0/90 deg (87.7) |
   | k of length sqrt 2 | 187 to 198 lpi | 222 lpi | near 45 deg (45.8) |
   | k of length 2 | 260 to 276 lpi | 310 lpi | near 0/90 deg |

   S338 gives 125 to 140 lpi for book printing and 140 to 166 for magazine and fine book work;
   only the first family falls inside those ranges, and it puts the screen near 0/90 deg. A 45 deg
   screen would need 187 lpi or more. Which is true is **not determinable from this copy**; a
   higher-resolution copy of p.19 would settle it at once.
4. **Halation:** across the glazing's lower edge (114 above, 60 below) the tail is 0.08 at 3 px
   and within plus or minus 0.03 from 5 to 30 px, no higher than the printed-frame reference
   (0.18, 0.04, -0.02 at 3, 5, 10 px). **No halo measurable** (seen absent at this resolution).
   The glazing prints at 114 against paper white about 180, so the print stage would hide a weak
   halo in any case.
5. **Retouching:** none seen; not determinable.

### R110 (S001 p.105, leaf 128, State B, spring 1914; one of T2's "three photographs")

1. **Exposure: flash** (hist_r11 medium): frontal light on near sleeves and bench, steep fall-off.
   Middle-distance men sharp, far men soft (focus, motion or reproduction not separable).
2. **Sharpness:** frame 5.95 px = 7.8 per mille of 764.8 px. The pale column at top right failed
   (rotation at the search limit). Lens: not determinable.
3. **Halftone:** no screen above the noise (max 0.63, 99.9th 0.52).
4. **Halation:** none in frame; not determinable.
5. **Retouching:** none seen; not determinable.

### R111 (S001 p.107 upper, leaf 130, State B, spring 1914; T2)

1. **Exposure: flash** (hist_r11 medium), plus enough daylight for the far window band to
   register with mullions. Motion: not seen at this resolution.
2. **Sharpness:** frame 6.06 px = 7.9 per mille of 765.0 px. The lit box on the bench failed
   (contrast 36). Lens: not determinable.
3. **Halftone:** no screen above the noise (max 0.48, 99.9th 0.42).
4. **Halation:** the window panes at the top right (page u 640-690, 710-740, 815-838; v 170-197)
   are 20 to 50 px across with structure inside; the profiles did not give a clean step (one
   failed outright, one placed its 50 % point inside the pane). Not determinable. The panes are
   not blown (hist_r11).
5. **Retouching:** none seen; not determinable.

### R112 (S001 p.107 lower, leaf 130, State B, spring 1914; T2)

1. **Exposure: flash, short** (hist_r11 medium-high): undersides of the overhead disc and
   girder lit from below. Background figures soft (page u 410-505, v 870-915); motion or focus
   not separable.
2. **Sharpness:** frame 5.12 px = 6.7 per mille of 764.2 px. The hanging pipe drop passed the
   step test at 12.27 px (16 per mille), but it is a round, dim, distant pipe: an upper bound for
   that object, not a lens figure.
3. **Halftone:** no screen above the noise (max 0.54, 99.9th 0.47).
4. **Halation:** none measurable; not determinable.
5. **Retouching:** none seen; not determinable.

## 3. Summary table

S = seen, I = inferred, ND = not determinable. Confidence: H high, M medium, L low.

| Plate | Exposure kind | Exposure time | Edge spread, 10-90 (of width) | Halftone | Halation / flare | Retouching, masking, vignette |
|---|---|---|---|---|---|---|
| R001 | daylight time exposure, no flash shown; S (smear, doubled heads), M | at least 0.02 to 0.33 s (one 0.6 in hand move at 1.0 to 0.05 m/s, assumed speeds); upper bound ND; L | near field 3.8-4.7 px (0.97-1.20 per mille), centre and bottom-left alike; far top-left 10.7-12.2 px (2.7-3.1 per mille); S, M | none (photographic print); S, H | tail 1.3-1.7 % of step at 15-30 px (0.004-0.008 W) on one edge; cause ND; S (tail), L | none seen; dust specks unspotted S; vignette ND |
| R002 | flash; I (from hist_r11), M-H | flash 1/80-1/7 s (T8, period); daylight share ND | frame 5.4 px (16.3 per mille of a 2.5 in inset); lens ND | not visible, copy descreened in effect; S, M | ND (no source) | ND |
| R003 | open flash with a daylight share; S (overlapping heads), M | flash as T8; daylight share ND | frame 6.2 px (9.1 per mille); lens ND | not visible; S, M | ND | ND |
| R004 | daylight time exposure, flash not evident; S (translucent figure), L-M | ND (resolution) | frame 4.5-6.2 px (6.6-9.1 per mille); lens ND | not visible; S, M | ND | ND |
| R108 | flash, short; I, M | flash as T8 | frame 5.3 px (6.7 per mille); lens ND | moire S, H: periods 13.1 and 14.4 px, 1.4-1.8 grey levels; ruling ND: 135-143 lpi near 0/90 deg, or 187-198 near 45 deg, or finer (JP2 grid); L | none above the reference at the skylight edge; S (absent), M | ND |
| R110 | flash; I, M | flash as T8 | frame 6.0 px (7.8 per mille); lens ND | not visible; S, M | ND | ND |
| R111 | flash plus some daylight; I, M | flash as T8 | frame 6.1 px (7.9 per mille); lens ND | not visible; S, M | ND (panes too small) | ND |
| R112 | flash, short; I, M-H | flash as T8 | frame 5.1 px (6.7 per mille); lens ND | not visible; S, M | ND | ND |

Scan resolution: R002-R004 files 125.5-133 ppi; R108, R110-R112 files about 141-150 ppi
(149.8 at 133); R001 unknown.

## 4. Common to the S001 halftone plates, and what differs

**Common (measured on all seven):**
- The copy's own blur is the same on every page in page terms: printed frame borders rise over
  4.5 to 6.2 px, about 0.035 to 0.047 in on the page (0.9 to 1.2 mm), a Gaussian sigma of
  1.8 to 2.4 file px. On full-width plates that is 6.6 to 9.1 per mille of the plate width. No
  interior edge of any S001 plate was sharper than its frame, so **lens softness, focus and the
  halftone dot are all below what these copies resolve**; any lens number taken from them would be
  the copy's blur.
- The screen itself is not resolved on any page (a 125-200 lpi screen has a period of 0.13 to
  0.2 mm, five or more periods inside the copy's blur). Six of seven show no moire above the
  noise either: the scan chain has descreened them in effect. Whether Google's pipeline
  descreened on purpose is not known.
- Two scan pipelines: JP2-derived files (943 x 1458, greyscale, 133 ppi nominal) and PDF-derived
  files (970 x 1452, sRGB, 149.8 ppi). Both carry compression artefacts on the axes.
- Tonal compression of the page is already modelled (`printStage`); not redone.
- Every S001 plate is a reproduction of a reproduction: halftone block on 1915 paper, then a
  Google scan at about 133 ppi. Nothing about retouching of the negatives or prints can be read
  at this resolution; "none seen" means only that no painted outline is visible at 0.04 in blur.

**Differs per plate:**
- Exposure regime: R004 daylight time exposure; R003 open flash with a visible daylight ghost;
  R002, R108, R110, R111, R112 flash (with the daylight share not visible).
- Only R108 (leaf 40) shows the screen's moire. It is also the only one of the four PDF-derived
  plates to do so, so the pipeline alone does not explain it: its block or its printing may have
  had a coarser screen or stronger dot contrast. Not determinable.
- Plate size: R002 is a 2.5 x 3.1 in inset; the others are full-measure, 5.1-5.2 in wide and
  2.7 to 4.2 in high. The same page blur is therefore 16 per mille of R002's width and 7 to 9
  of the others'.
- Bright sources in frame: R108 (skylight glazing) and R111 (window panes) only; R108 shows no
  halo, R111 cannot be measured.

**R001 against the halftones:** R001 resolves about six times finer (0.97-1.20 per mille of the
width against 6.6-9.1), has no screen, shows motion blur that can be measured, and shows a weak
long tail around one bright edge. It is the only plate on disk from which a lens, motion or
halation number can be taken at all.

## 5. The three process effects with the best evidence

1. **Copy blur of the S001 halftone reproductions** (all seven plates, measured on printed
   frames, high confidence as a property of the copies we compare against): 10-90 rise 4.5 to
   6.2 file px = 0.035 to 0.047 in on the page = 6.6 to 9.1 per mille of a full-width plate
   (16.3 for R002), Gaussian sigma 1.8 to 2.4 file px; overshoot 0 to 3 %, undershoot 0 to 11 %.
2. **Motion blur in the daylight time exposures** (R001 measured; R004 and R003 seen): moving
   hands smear into translucent shapes, boundaries 14.5-15.1 px wide against 2.1-3.8 px for fixed
   edges at R001 (3.7 to 3.9 per mille of the width); one hand moved about 0.6 in (0.58-0.66)
   at 28-30 px/in and its smear has a coverage of 0.83-0.92 against a sharp lit hand (it lingered, or moved back and forth); still men stay sharp
   beside moving ones. Exposure lower bound 0.02 to 0.33 s for assumed hand speeds 1.0 to 0.05 m/s;
   no upper bound from the plate.
3. **Lens plus focus sharpness of the one photographic print** (R001): 0.97 to 1.20 per mille of
   the width (sigma 0.38 to 0.47 per mille) in the near field at the centre and at the
   bottom-left corner alike; 2.7 to 3.1 per mille in the far top-left, where distance and field
   position are confounded.

The halftone moire (R108 only) and the long halo tail (R001, one edge) are measured but rest on
one plate each.

## 6. Conflicts found (stated, not resolved)

- **PP-C1, the brief against the code:** "models tone only" against `photo1914.params.json`,
  which carries lens softness, vignette, halation and grain (all but the halation strength marked
  "NO SOURCE"). Record correction; no source conflict.
- **PP-C2, screen ruling.** `photo_index.md` "Period look" notes: "book reproduction by 133-150
  line halftone" (no source given). hist_r17 section 0: "screen about 100 lines per inch, scan
  about 4 px per line". Measured here: no screen resolved on any S001 copy; R108's moire admits
  135-143 lpi (near 0/90 deg), 160 (if folded on the file grid), or 187 lpi and up (near 45 deg).
  A 100-lpi screen at 133 ppi would have a 1.33 px period, not 4 px; hist_r17's figure is not
  reproduced. S338 (125-166 lpi for book and magazine work) is the only period source on disk.
  The same "Period look" notes say the "halftone dot pattern dominates in S001"; in the copies
  we hold, no dot is resolved and only R108 keeps a moire of 1.4-1.8 grey levels.
- **PP-C3, scan resolution:** archive.org's 133 ppi (JP2) and the intern note's "about 150 ppi"
  (PDF images): both hold, for different files (factor 1.126). Any measurement in px must say
  which file.
- **PP-C4, R001 flash.** `photo_index.md` R001: "plus probable flash (bright white aprons in
  front)" and "exposure about 1/5 - 1 s" against D067 and D076 (time exposure, no flash). This
  run's motion evidence agrees with D067; its lower bound (0.02-0.33 s) is compatible with the
  index's 1/5-1 s (and its "Period look" note, "about 1/5 s to 2 s under daylight"), but no
  number in either place is a measurement of the exposure. The period table (T6) gives 10-20 s
  for a skylit workshop at f/16, Cassell (T5) asks for a "short" exposure where men work
  (hist_r14 R14-C4): the plate bounds the exposure from below only and cannot choose between them.
- **PP-C5, "no posing".** S001 p.227 "The pictures are flash, actual work, no posing" (commutator
  chapter) against S001 p.299 "this posed picture" (bushings job). Both are true of their own
  chapters; neither covers the eight plates.

## 7. Not determined, and why

- Exposure times of the flash plates beyond the period burn time (T8), and whether each had a
  daylight share (only R003 shows one); exposure time of R004 (blur below the copy's floor).
- Any upper bound on R001's exposure from the plate itself.
- Lens softness, depth of field, field curvature and vignetting on any S001 plate (all below the
  copy's 5-6 px floor, or set by content); for R001, lens field softness apart from defocus.
- The halftone ruling and screen angle (R108 ambiguous by folding; others not visible); whether
  the screen of each block was the same.
- Halation on any plate except R108 (absent at the skylight) and R001 (one weak tail, cause not
  separable); R111's panes are too small.
- Retouching of any S001 plate; R001 shows none.
- R001's scan resolution and print size; whether the Commons copy was sharpened.
- Plate type, stop, focal length and camera of any plate (no text found).
- Grain: not measured in this run.

Better copies would settle most of this: the THF print of R001 (THF96001), and any copy of S001
or of S106 (Engineering Magazine 1914) scanned at 600 ppi or more (HathiTrust refused automated
access in this and earlier runs).

## Addendum A1: interior edges, automated search (lighting agent, light pass 29, 2026-12-16)

*Added by the lighting agent at the lead's request (D153 amended). The historian's text above is
unchanged; where this addendum disagrees with it, this addendum is the measurement.*

Section 4 says that no interior edge of an S001 plate is sharper than its frame. That rested on one
or two hand-picked interior edges per plate. `scripts/06_interior_edges.mjs` searches the whole plate
instead: the area inside the frame of `03_edges.mjs`, 10 file px in from it (R001: the whole scan,
40 px in). It looks only at the plates, never at a render. It is deterministic: two runs gave
identical output.

**Method.** One candidate per 5 px cell (R001: 10 px cell), taken at the strongest Sobel gradient
in the cell. Each candidate is measured with `edgeSpread()` along a short segment on the local edge
(6 px; R001: 12 px). The 10-90 % rise is taken along the normal, sub-pixel, at 0.25 px samples. The
alignment is refined by ±10° of rotation and ±1 px of shift, and the sharpest valid alignment is
kept.

A step counts as clean only if all of the following hold:
- contrast of at least 40 grey levels;
- overshoot and undershoot under 25 %;
- the 50 % point centred in the window;
- flat plateaus on both sides (range at most 15 % of the step);
- monotone through the transition (no fall of more than 10 %);
- straight and isolated: both halves of the segment agree within 1 px and each keeps 70 % of the
  contrast. This rejects specks and corners.

Steps closer than 4 segment lengths to a sharper step are dropped, so each one counted is distinct.
Rises are in file px and per mille of the plate width (the frame width).

| Plate | Frame / near-field figure (§3) | Clean steps | 5th sharpest | 5th percentile | Median | 3rd–10th sharpest |
|---|---|---|---|---|---|---|
| R001 | 3.8-4.7 px, 0.97-1.20 ‰ (near field) | 1221 | 2.74 px, 0.70 ‰ | 3.38 px, 0.86 ‰ | 5.95 px, 1.52 ‰ | 0.69-0.73 ‰ |
| R002 | 5.4 px, 16.3 ‰ | 37 | 1.81 px, 5.44 ‰ | 1.61 px, 4.83 ‰ | 2.65 px, 7.97 ‰ | 4.83-6.35 ‰ |
| R003 | 6.2 px, 9.1 ‰ | 47 | 1.70 px, 2.47 ‰ | 1.65 px, 2.40 ‰ | 2.46 px, 3.58 ‰ | 2.40-2.94 ‰ |
| R004 | 4.5-6.2 px, 6.6-9.1 ‰ | 61 | 1.86 px, 2.72 ‰ | 1.78 px, 2.61 ‰ | 3.22 px, 4.71 ‰ | 2.36-3.04 ‰ |
| R108 | 5.3 px, 6.7 ‰ | 82 | 1.65 px, 2.11 ‰ | 1.65 px, 2.11 ‰ | 2.41 px, 3.08 ‰ | 1.97-2.31 ‰ |
| R110 | 6.0 px, 7.8 ‰ | 137 | 1.77 px, 2.31 ‰ | 1.84 px, 2.40 ‰ | 2.79 px, 3.65 ‰ | 2.15-2.47 ‰ |
| R111 | 6.1 px, 7.9 ‰ | 55 | 1.63 px, 2.13 ‰ | 1.62 px, 2.11 ‰ | 2.48 px, 3.24 ‰ | 2.09-2.34 ‰ |
| R112 | 5.1 px, 6.7 ‰ | 108 | 1.64 px, 2.15 ‰ | 1.64 px, 2.15 ‰ | 2.82 px, 3.70 ‰ | 2.10-2.25 ‰ |

**Pooled per medium.**
- **Halftone page:** the seven S001 plates, 527 steps, each normalised by its plate width.
  - 5th sharpest: 1.92 ‰ (R112, 1.47 px), giving sigma 0.750 ‰.
  - 3rd to 10th sharpest: 1.91 to 2.09 ‰, giving sigma 0.747 to 0.815 ‰.
- **Photographic print:** R001, 1221 steps.
  - 5th sharpest: 0.70 ‰ (2.74 px of 3916), giving sigma 0.273 ‰.
  - 3rd to 10th sharpest: 0.69 to 0.73 ‰, giving sigma 0.270 to 0.285 ‰.

Sigma = rise / 2.563 throughout. Crops of the five sharpest steps per medium, with the measured
segment and its profile, are in `renders/dev/light/pass29/interior_edges_halftonePage.jpg` and
`renders/dev/light/pass29/interior_edges_photographicPrint.jpg`. All ten are object edges (a column
side, a rod, a lamp or box edge, a rim). None is a speck, a dust mark or a painted line.

**Reading.**
1. On every S001 plate the interior shows clean steps three to four times sharper than the printed
   frame border: 1.5 to 1.9 file px against 4.5 to 6.2. So the frame border is not a knife edge of
   the copy (the printed rule is itself soft), and section 4's statement does not hold.
2. The sharpest steps sit near the finest rise these scans can carry at all, so the copy's blur is
   at most this figure and may be smaller.
3. 18 of the 20 sharpest S001 steps run within 10° of an axis, against 38 % of all clean steps.
   Section 4 notes compression artefacts on the axes, which may sharpen axial edges. With off-axis
   steps only, the 5th sharpest is 2.31 ‰ (sigma 0.90 ‰). This is stated here, not used.
4. **R001:** the interior steps (0.70 ‰ at the 5th sharpest) are sharper than the hand-picked
   near-field figure (0.97-1.20 ‰).
5. **R002:** a 2.5 in inset, so the same page blur is a larger share of its width. Its own interior
   steps are 1.5-1.8 page px, the same as on the full-measure plates, giving 4.8-6.4 ‰ of its width
   against 16.3 ‰ for its frame.

**Rule applied (lead, D153 amended):** per medium, sigma is the smaller of the frame-border figure
and the 5th sharpest pooled interior step. Here the interior figure is the smaller for both media
and for R002. The values adopted are in `world/src/photo1914.params.json` `reproductionBlur`.

## Addendum A2: print points and blur on unmatched copies only (lighting agent, light cleanse 50, 2026-12-21)

D223 ruling 2 withdraws addendum A1's figures as a basis: they were measured on the eight matched
check-4 photographs. `scripts/07_unmatched_pages.mjs` (photo_process_scripts/) applies the same
definitions to unmatched copies only; none of the eight was opened.

- Pages: S001 leaves 136, 145, 214, 444 (two plates each) and 308 (two plates; the left is R006's
  photoCrop). Plate frames read once by eye from a 100 px grid, searched 25 px inside the frame.
- Halftone print points (Rec. 709 luma of the stored file): plate 0.5th percentile, median of ten
  plates **0.055** (0.039-0.106); plate 99.5th percentile **0.561** (0.467-0.647); bare page strip
  median 0.706. These replace 0.050 / 0.501 / 0.757 and the per-page blacks.
- Halftone blur: 743 clean steps; 5th sharpest **1.582 file px** (3rd 1.535, 10th 1.632), sigma
  0.617 page px. Normalised per plate width: 2.375 per mille (3rd 2.295, 10th 2.418), sigma 0.927
  per mille. The runtime takes the page figure over each view's plate width (photoCrop), so the R002
  inset no longer needs its own entry.
- Photographic print, R023 (NARA print 917, a 1824 px web copy): 99.5th / 0.5th percentile
  **0.969 / 0.012**; blur 885 clean steps, 5th sharpest 0.838 px = 0.460 per mille, sigma 0.179 per
  mille. Low confidence: the copy reaches 0 and 255 and its sharpest steps rise in under one pixel, so
  it was probably resampled, level-stretched and sharpened.
- Black from white through the paper's range 1 : 25 (the audit's alternative) assumes a
  reflectance-faithful sRGB scan: it gives 0.106 (halftone) and 0.213 (print), against measured
  0.055 and 0.012 on the same unmatched copies. The scans are not reflectance-faithful (hist_r14 H4),
  so the measured values are used.
