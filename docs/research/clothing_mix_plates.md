# Clothing mix on the eight scored reference plates (crowd pass 26)

Historian, 2026-12-15. By-eye count of what the men wear on the eight plates scored in the blind
test (R001, R002, R003, R004, R108, R110, R111, R112). This note records what is seen. It does
not say what the twin should change.

## Method

- **Crops.** Each plate was cropped to its `plan.photoRect` in `docs/qa/round-14.blindkey.json`
  (pixels of the photo file; the R004 crop is `[142, 840, 678, 358]`, as in
  `docs/research/check4_target_plate.md`). R001 is the whole NARA print, so no crop. Files:

  | Plate | File in `docs/reference/photos/` | Crop x, y, w, h (px) |
  |---|---|---|
  | R001 | `NARA_1633486_magneto-line-1913.jpg` | 0, 0, 3916, 2826 |
  | R002 | `S001_leaf132_magneto-line-west-end.jpg` | 464, 438, 321, 397 |
  | R003 | `S001_leaf133_magneto-line-middle-and-east-end.jpg` | 141, 210, 684, 366 |
  | R004 | `S001_leaf133_magneto-line-middle-and-east-end.jpg` | 142, 840, 678, 358 |
  | R108 | `S001_leaf040_magneto-team-work.jpg` | 74, 614, 774, 614 |
  | R110 | `S001_leaf128_piston-rod-bench-south-looking-east.jpg` | 107, 754, 754, 498 |
  | R111 | `S001_leaf130_piston-rod-north-bench-two-views.jpg` | 97, 155, 755, 521 |
  | R112 | `S001_leaf130_piston-rod-north-bench-two-views.jpg` | 98, 751, 754, 506 |

- **Viewing.** Crops were enlarged 2x to 4.5x (Lanczos), and some were turned to greyscale,
  median-filtered (3 px, against the halftone screen) and contrast-normalised. Sub-crops of the
  figure groups were also made. All images were made in `build/r26/plates/`, which is git-ignored.
  No image was added to the repository.
- **"Clearly visible" (judged).** A man counts as judged if at least half of his torso can be seen
  and its tone and outline can be told apart from the background: no heavy motion blur, not lost
  in shadow, not hidden behind another man. Men who are only a face, a head or a dark mass count
  as *seen*, not *judged*. The head (hat) categories are filled only when the head itself can be
  read.
- **Counting.** The categories are independent, so one man can count in several. Each cell reads
  `n (+u?)`: `n` men are a confident read, and `u` more are possible but uncertain. "Pale" and
  "dark" are photographic tones on these plates, not colours. Several plates are flash-lit, which
  makes pale cloth brighter and dark cloth darker than in daylight. All counts are by eye. They
  are not measured with a tool, and a second viewer could differ by about one man per cell.
- **Not done.** The captions were not re-read on the page images for this note; dates, captions and
  pages come from `docs/reference/photo_index.md`. No page text on S001 leaves 150 to 175 was
  opened (none of the eight plates is on those leaves).

## Plate data (date, department, rights)

| Plate | Source, printed page (scan leaf) | Date / state | Department | Rights |
|---|---|---|---|---|
| R001 | NARA 306-PSE-73-1534 (NAID 1633486), same image THF 64.167.833.P.167 | April-summer 1913 (THF: "April 1913"); **State A** reference | flywheel-magneto line | NARA "Unrestricted"; Ford photo published before 1931: PD-ship (high) |
| R108 | S001 p.19 (leaf 40) | undated; 1913 line hardware, so **State A** | flywheel-magneto line | S001 (US 1915): PD-ship |
| R002 | S001 p.109 (leaf 132) | spring 1914, **State B** (1913 pipe stands still in place at this end) | flywheel-magneto line, west end | PD-ship |
| R003 | S001 p.110 upper (leaf 133) | spring 1914, **State B** | flywheel-magneto line, middle | PD-ship |
| R004 | S001 p.110 lower (leaf 133) | spring 1914, **State B** | flywheel-magneto line, east (drive) end | PD-ship |
| R110 | S001 p.105 (leaf 128) | spring 1914, **State B** | **piston-and-rod assembling bench** (south bench) | PD-ship |
| R111 | S001 p.107 upper (leaf 130) | spring 1914, **State B** | **piston-and-rod assembling bench** (north bench) | PD-ship |
| R112 | S001 p.107 lower (leaf 130) | spring 1914, **State B** | **piston-and-rod assembling bench** (north bench) | PD-ship |

R110 to R112 are not the magneto line. Their captions name the piston-and-rod benches, which
`photo_index.md` places in "this same assembling department" as the magneto line (S001 p.111,
leaf 134, via `magneto_location.md` T1).

## Counts

Columns: Seen = persons seen in the crop (about). Jdg = judged. Coat = dark coat or jacket
(sleeved outer garment). Pale jkt = pale sleeved jacket (not a category in the brief; listed
because it occurs). Vest = waistcoat over shirt sleeves. Sleeves = shirt sleeves alone. Pale sh /
Dark sh = shirt tone. Apron gives pale (P) and dark (D) separately. Overalls = overalls or bib
overalls (a bib *apron* counts as an apron). Cap = flat cap; Bowler; Other = other hat; Bare =
bareheaded; Head ? = judged men whose head could not be read at all.

| Plate | State | Seen | Jdg | Coat | Pale jkt | Vest | Sleeves | Pale sh | Dark sh | Apron P / D | Overalls | Cap | Bowler | Other | Bare | Head ? |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R001 | A | ~15 (14-16) | 8 | 4 (+1?) | 0 | 1 (+1?) | 1 | 1 (+1?) | 0 (1 striped) | 2 (+1? colour unseen) / 0 | 0 | 6 | 0 | 1 (knit cap) | 1 | 0 |
| R108 | A | 6-7 | 2 | 2 (+1?) | 0 | 0 | 0 | 0 (+1?) | 0 | 0 / 0 | 0 | 1 (+1?) | 0 | 0 (+1?, bowler or soft felt) | 0 | 0 |
| R002 | B | 4 (+1-2) | 3 | 1 | 0 | 0 (+1?) | 1 (+1?) | 2 | 0 | 1 (+1?) / 0 | 0 (+1?) | 0 | 0 | 0 | 0 | 3 |
| R003 | B | ~9 | 6 | 1 | 0 | 0 (+2?) | 3 (+2?) | 2 (+2?) | 0 (+1?) | 1 (+1?) / 0 (+1?) | 0 (+1?) | 2 (+2?) | 0 | 0 | 1 (+1?) | 0 |
| R004 | B | ~8 (7-9) | 0 | 0 (+3?) | 0 | 0 | 0 | 0 (+1?) | 0 | 0 (+1?) / 0 | 0 | 0 | 0 | 0 | 0 | - |
| R110 | B | ~10 at the benches, more distant heads | 5 | 0 | 0 | 1 | 3 (+1?) | 3 | 1 (+1?) | 1 / 0 | 0 | 0 (+1?) | 1 | 0 | 2 (+1?) | 0 |
| R111 | B | ~8 | 3 | 0 (+1?) | 0 | 0 | 3 | 3 | 0 | 0 (+1?) / 0 | 0 | 0 (+1?) | 0 | 0 | 1 (+2?) | 0 |
| R112 | B | ~11 | 5 | 1 (+1?) | 1 | 0 (+1?) | 2 | 2 (+1?) | 0 | 0 / 0 (+2?, dark or mid) | 0 (+1?) | 1 (+1?) | 0 | 0 | 0 (+2?) | 1 |
| **Total State A** (R001, R108) | A | ~21-23 | **10** | **6 (+2?)** | 0 | **1 (+1?)** | **1** | **1 (+2?)** | **0** (1 striped) | **2 (+1?) / 0** | **0** | **7 (+1?)** | **0** | **1 (+1?)** | **1** | **0** |
| **Total State B** (R002, R003, R004, R110, R111, R112) | B | ~50 | **22** | **3 (+5?)** | **1** | **1 (+4?)** | **12 (+4?)** | **12 (+4?)** | **1 (+2?)** | **3 (+4?) / 0 (+3?)** | **0 (+3?)** | **3 (+5?)** | **1** | **0** | **4 (+6?)** | **4** |

Some uncertain reads are alternatives for the same man: a man counted "+1?" under Vest is also the
"+1?" under Sleeves. The totals simply add the uncertain cells, so they overstate the possible men.
Braces (suspenders), which are not a category in the brief, are seen on these judged men: R110 2,
R111 3 (all three), R112 2 (+1?), R002 0 (+1?, it may be a waistcoat), R003 0 (+2?).

## Notes per plate

- **R001 (A, NARA print, sharpest plate).** All the men stand on the far side of the line. Of the
  8 judged: a glasses-wearing man in a dark waistcoat over long pale sleeves (possibly a knit
  undershirt), with a dirty pale canvas apron and a flat cap; a young man in a knit cap with a
  striped shirt and a pale **bib apron**, with no coat; a man in a tweed flat cap and a mid-grey
  sleeved jacket with a badge; a man at the back left, seen from behind, in a mid-grey work
  jacket and cap with apron ties at the waist (apron colour unseen); a moustached man and a
  bending man in dark coats and caps; a young man, bareheaded, in a dark coat; a man behind the
  line in a cap, probably in a waistcoat over a pale shirt (?). Unjudged: 3-4 more capped heads
  down the line, and one dark hat that may be a bowler. Two of the four "coats" are mid-tone rather
  than dark.
- **R108 (A, coarse halftone, very dark).** One moustached man faces the camera. He wears a
  buttoned, band-collared sleeved jacket (mid-tone) and a dark brimmed hat, either a bowler or a
  soft felt (?). A man next to him wears a flat cap and a dark jacket. A third man may be in a cap
  and a dark garment (?). One raised pale sleeve is further on (?). The pale cloth hanging at the
  right is a rag on the line, not a man.
- **R002 (B, small, strong motion blur).** Three men round a pipe stand. Left: pale sleeves and a
  long pale lower garment (a long apron, or possibly a smock or overalls). Centre back: a dark
  waistcoat over pale shirt sleeves (?; it may be braces). Right: a dark sleeved coat with a long
  pale apron to the knee. No head is readable. A fourth figure at the far right has a dark hat and
  a mid-tone garment (unjudged).
- **R003 (B, dark, flash-lit).** On the left, three men in shirt sleeves: a bareheaded young man
  in a mid-grey shirt with a long pale apron; a man from behind in a pale shirt with a dark lower
  garment (dark apron or trousers, ?); a man in profile in a flat cap and pale shirt, with pale
  cloth to the feet (pale apron or overalls, ?). In the centre, two men bend over the fixtures:
  one in a dark cap (?) with a dark torso and pale sleeve (waistcoat?), and one bareheaded (?)
  moustached man in a pale shirt with a dark V (waistcoat or braces). On the near right, a large
  man in a dark coat and cap. At the right edge, a dark-clad figure is cut off (unjudged).
- **R004 (B, murkiest plate).** A tight group of about 5-6 heads at the line, 1-2 blurred dark
  figures nearer on the left, and one by the drive at the right. No man passes the judged test.
  Impressions only: mostly dark masses (dark coats?), one pale raised sleeve (?), and one figure
  with a pale lower body (pale apron or trousers?). The heads are dark, and caps cannot be told
  from hair. The pale arched shape by the drive is not clothing (a lamp or fitting, ?).
- **R110 (B, piston-rod south bench, sharpest of the S001 plates).** The near man wears a
  **bowler**, a dark waistcoat and long pale shirt sleeves. A man at the left is in a pale shirt with
  braces and rolled sleeves (bareheaded or capped, ?). Behind him is a man with a pale **bib apron**
  over dark sleeves (dark shirt or jacket, ?; cap?). A bareheaded man in a pale shirt with braces
  reaches up. Right: a moustached, bareheaded man in a dark buttoned shirt with sleeves rolled.
  More men further on are pale-shirted and partly hidden, and many distant heads fill the shop
  beyond.
- **R111 (B, piston-rod north bench, very dark).** Three judged men, all in pale shirts with dark
  braces and no coat or waistcoat: one near left from behind (cap or hair, ?), one at the centre
  (bareheaded), and one at the right (bareheaded?). Across the bench, a man in a grey flat cap (?)
  and a dark garment is only partly seen. A pale vertical shape at the right edge may be a pale
  apron (?). The rest are dark masses.
- **R112 (B, piston-rod north bench, other view).** The inspector at near left wears a **pale
  sleeved jacket** and pale-to-mid trousers (pale overalls cannot be excluded), with a dark cap (?).
  A man facing the camera wears a pale tweed flat cap and a dark buttoned jacket. At the centre is
  a bareheaded (?) man in a pale shirt with braces. A man from behind wears a dark upper garment
  with pale shoulders (a waistcoat over a pale shirt, or a coat, ?) and a mid-tone lower garment
  with hanging straps. Near right, a man from behind in a white shirt and dark braces, with a dark
  lower garment (dark apron?, ?). 4-5 more men further on are partly seen, most in pale shirts.

## Comparison with the twin

Crowd pass 26 (`crowd-r26`). The twin's mix was counted, not read off a render: every man drawn in the eight
plate views (`tools/who.ts` dumps of `main`, t 1800, seed 1, line and background men), each decoded with
`world/blender/char_style.decode(id, state)` (the parity twin of `world/src/workerVariant.ts`); distinct men
pooled per state (`build/r26/mix_count.py`, scratch). Classes: dark coat = jacket, jacket_apron; waistcoat =
waistcoat_rolled, waistcoat_apron; shirt sleeves = shirt_braces, shirt_apron, the two stripe outfits.

| State | Men | Dark coat | Waistcoat | Shirt sleeves | Overalls | Apron | Pale shirt showing |
|---|---|---|---|---|---|---|---|
| A, twin (R001, R108 views) | 59 | 43 (73 %) | 6 (10 %) | 10 (17 %) | 0 | 16 (27 %) | 16 (27 %) |
| A, plates (judged 10) | 10 | 6 (+2?) = 60-80 % | 1 (+1?) | 1 | 0 | 2 (+1?) | 1 (+2?) |
| B, twin (six B views) | 123 | 31 (25 %) | 9 (7 %) | 81 (66 %) | 2 (2 %) | 28 (23 %) | 92 (75 %) |
| B, plates (judged 22) | 22 | 3 (+5?) = 14-36 % | 1 (+4?) = 5-23 % | 12 (+4?) = 55-73 % | 0 (+3?) | 3 (+7?) = 14-45 % | 12 (+4?) = 55-73 % |

Reading. For State B every class the twin draws lies inside the range the six spring-1914 plates allow; the
plates do not show more dark coats or fewer pale shirts than the twin draws. The impression of R004 (a tight
group in dark coats, one pale apron and one pale sleeve) rests on men none of whom passes the "judged" test
above (0 of about 8), so it cannot carry a count; and three of the six B plates are the piston-rod benches,
not the magneto line. State A agrees as well (dark coats 73 % against 60-80 %). **Decision of the pass: the
evidence does not support a different mix; nothing was changed** (`char_style.OUTFIT_WEIGHTS_BY_STATE` and
`HEADWEAR_BY_STATE` as on `main`, no new `docs/sources.md` entry). Nothing is keyed to a camera or a plate
(D082). What would change this: a sharper copy of the R004 negative read under its protocol, or more spring-1914
magneto-line plates with judged men.
