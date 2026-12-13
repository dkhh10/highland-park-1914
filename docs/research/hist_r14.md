# Historian r14: interior exposure practice and the tone chain of plate, print and halftone, 1900-1920

Run date 2026-12-13. Branch `hist-r14`. Asked by the chief architect after D079 item 6 (R001's
photo mode far darker and harder than the plate). Three questions: (1) how a photographer of the
period chose the exposure of a daylit interior; (2) how plate, print and halftone compressed the
tones, set against what `world/src/photo1914.ts` and `world/src/photo1914.params.json` do today;
(3) the light output of flash powder per grain. New sources: S332 to S338 and additions to S320
and S107 in `docs/sources.md` ("Added by historian r14").

Rules kept: no render and no render-to-plate ratio was looked at. No value below is chosen to
match a plate. The July 1914 magneto photographs were not opened. `eval_private/` was not read.
Quotes are kept under 15 words.

How read: most period texts were read as the **full archive.org OCR text**, streamed and searched
line by line (not a web-fetch summary, and nothing saved to disk). That is more exact than a
summary but it is still OCR: "OCR text" below means that, and page numbers come from the OCR's
running heads. "Page image" means I saw the printed page. The Bennett exposure table (S320
p.231) was checked in two independent scans of the same book (Cornell and a second archive.org
copy) because its numbers matter.

---

## 0. What the model does today (read only)

From `world/src/photo1914.ts` (header comment and code) and `world/src/photo1914.params.json`.
`world/lighting/shop_se.json` holds no photo-mode block of its own; its `flash` block is the only
part of that file used by photo mode (flash on or off per plate, dose rule `charge = k d^2`).

| Link | What the model does | Number | Cited source in the file |
|---|---|---|---|
| Spectral response | orthochromatic luminance, weights on linear R, G, B | [0.0, 0.024, 0.976] | S161 (Mees/Kodak 40 : 1 : 0) |
| Lens, vignette | gaussian softness; vignette 1 - 0.35 r^2 | - | none (reasoning only) |
| Halation | threshold 2.8 x midIn on exposed value, radius 0.004 w, strength 0.25, cap 6.2 x midIn; reasoning: "un-backed glass plate" | - | none (reasoning only) |
| **Exposure key** | median orthochromatic luminance of the NEAR_FIELD (x 15-85 %, y 50-95 % of the frame from the top), after GTAO and vignette, set to a key value | photographic print 0.0517; halftone page 0.1129; per camera 0.0416 to 0.1409 (R001 takes the print value) | **no historical source**: derived by bisection so that the curve plus print stage reproduce each plate's own measured near-field median (R001 NARA print: 0.078). Disclosed as a fit in D065 ruling 5 and in `keyValueByCameraReasoning` |
| **Tone curve** | one log-logistic curve from exposed value to printed value: black + (white - black) / (1 + (x / midIn)^-contrast (1/m - 1)) | contrast 1.7, midIn 0.18, midOut 0.38, blackOut 0.02, whiteOut 0.93 | reasoning: "like a plate developed for contrast and printed on gaslight paper"; blackOut from R001's 5th percentile; **no period sensitometric source** |
| Grain | gaussian, mid-tone weighted | sigma 0.018 | none |
| Print stage | linear remap of [blackOut, whiteOut] onto the medium's paper white and black, measured on the scans | NARA print 0.918 / 0.012; halftone plate ceiling 0.501, black per page 0.016-0.06 | scan measurements (project tools), D017 item 2 |
| Print tone | warm tint | [1.0, 0.985, 0.95] | none |

Measured properties of the model's curve (my computation from the formula above, not a render):

| Property | Value |
|---|---|
| Printed density range (whiteOut to blackOut) | D 0.03 to 1.70 (range 1.67, reflectance 1 : 47) |
| Exposure range from first visible tint (D_min + 0.04) to 90 % of the density range | 1.76 log units (5.8 stops, about 1 : 58) |
| Gradient dD / dlog E | 0.30 at x 0.01; 0.69 at 0.02; **1.21 at the key 0.0517**; 1.23 at 0.1; 0.97 at 0.18; 0.64 at 0.3; 0.27 at 0.6; 0.13 at 1.0; 0.04 at 2.0 |
| Exposure above the R001 key needed to print 0.31 / 0.60 / 0.70 / 0.85 / 0.89 | +1.5 / +2.6 / +3.1 / +4.1 / +4.8 stops |

So the curve is steepest exactly where the key puts the near field, and a tone printed 0.70
(the plate's near faces) must receive about 1.7 stops less exposure than one printed 0.89 (the
plate's white sleeve). The curve's overall length (1 : 58) is not out of line with the sources
in section 2; its **shape and its fixed character** are where the sources differ (2.5).

---

## 1. Exposure practice for daylit interiors, about 1900-1920

### 1.1 Findings

| # | Finding | Source, date, page | Quote or paraphrase | Read how | Conf. |
|---|---|---|---|---|---|
| E1 | The rule as printed: full exposure for the deepest shadows, then develop for the highest light. | S320 Cassell 1911, p.261 (entry on flower photography) | "give the plate a full exposure for the deepest shadows"; "the goal of development is detail in the shadows" | OCR text | high (wording); the exact "expose for the shadows, let the highlights take care of themselves" was **not found** in any period text read |
| E2 | Correct exposure puts the subject on the straight line; too short loses shadow detail. | S334 Davis and Walters 1922 (survey of 1920), p.10 | "time of exposure should be such as to give densities ... on the straight-line portion"; "If the exposure is too short, there is no detail in the shadows" | page image | high |
| E3 | Same rule from Kodak; worked example: a 1 : 32 subject exposed four times above the clear-glass threshold sits on the straight line. | S333 Studio Light 1917, "Tone Values II" (June), pp.9-11 | "we expose so as to place the scale of intensities ... on that straight line portion" | OCR text | high |
| E4 | Same, in Kodak's textbook: a technically perfect negative has no wholly clear and no blocked area. | S332 Mees 1920, pp.65-66 | "expose so that the subject ... falls into this period of correct exposure" | OCR text | high |
| E5 | Interiors: under-exposure is fatal; a rapid plate for long exposures to get "full detail" in dark interiors. | S335 Wall 1912 (9th ed.), pp.48-49 | "in interior work it is absolutely hopeless" | OCR text | high |
| E6 | Over-exposure up to 1.5 to 2 times needs no special treatment; only over-exposure has latitude. | S320 p.229 (Exposure, Incorrect); p.329 (Latitude) | "it is only in over-exposure that latitude can really exist" | OCR text | high |
| E7 | Interior meter practice (Watkins): actinometer exposed with the camera, held where the light is "a fair average", neither in the deepest shadow nor at the window, facing the window. | S336 Watkins Manual, 8th ed. 1919, p.45-46 | "neither in the very deepest shadow or ... close to the window" | OCR text | high (Watkins's own method) |
| E8 | Exposure table (H. W. Bennett), f/16, plate 200 H and D, best light (midday in June): **workshops 30 s to 1 min; rooms or workshops with skylights 10 to 20 s**; ordinary rooms 1 to 3 min. "sufficient to secure a fully-exposed plate"; to be multiplied by a season and hour factor (Table II, not legible in OCR). | S320 p.231 (Exposure Tables); same table, church rows only, in S335 Wall 1912 p.49 | "Rooms or workshops with skylights 10 to 20 sec." | OCR text, two scans agree | high for the table; it is British practice for best summer light |
| E9 | Factories (Cassell): with men at work the exposure must be short; large aperture if needed; sharpness of the main figures first; duplicate exposures. | S320 p.235 (Factories, Photographing in) | "The exposure must necessarily be short so as to avoid movement" | OCR text | high |
| E10 | Dinner-hour exposures with a small stop were preferred when work could stop. | S320 p.235 | "the negatives should be taken during the dinner-hour" | OCR text | high |
| E11 | In gloomy interiors daylight is used as far as possible and sometimes magnesium "for the shadows" (auxiliary exposure; already in hist_r12 F14, now read in full). | S320 p.49 | "an auxiliary exposure with magnesium is given for the shadows" | OCR text (full entry) | medium-high |
| E12 | Interiors with strong contrasts: dilute the developer 3 to 4 times for softness and detail. | S335 Wall 1912 p.49; S320 p.229 (diluted developer "lessens contrasts considerably") | "Dilution of the normal developer to three or four times its volume" | OCR text | high |
| E13 | Subject brightness ranges measured by Kodak: normal subject 1 : 40; landscapes 1 : 5 to 1 : 250; home portraits 1 : 65, up to 1 : 100 against dark furnishings. | S333 "Tone Values I" (1917) | "a subject having a scale of 40 to 1 would be ... normal" | OCR text | high (measured, photometer; not an interior factory) |
| E14 | Nature's range "one to several hundreds"; a matt print 1 : 25, glazed 1 : 50. | S320 p.140 (Contrast) | "in a print on matt-paper the range ... is about one to twenty-five" | OCR text | high |

No interior exposure table from *Photo-Miniature*, the Burroughs Wellcome exposure record, or
the Wynne meter instructions was read (archive.org title searches found no Wellcome record; the
Photo-Miniature volumes exist but were not searched in this run).

### 1.2 Windows and roof glazing in the frame

| # | Finding | Source | Quote | Read how | Conf. |
|---|---|---|---|---|---|
| W1 | Factories: windows in the picture covered for nine-tenths of the exposure; windows ahead but out of frame covered throughout or shaded off the lens. | S320 p.235 | "covered during nine-tenths of the exposure" | OCR text | high |
| W2 | Interiors: windows facing the lens fog the plate and spoil gradation; fit a sky-shade or card. | S320 p.307 | "rendering it practically impossible to secure clear negatives" | OCR text | high |
| W3 | Plates should always be backed; almost all commercial plates "now supplied backed" (London, 1912). | S335 Wall 1912 p.49 | "Under no circumstances should a plate be used without being backed." | OCR text | high (UK) |
| W4 | Halation is worst in a dark interior with a bright window; backing table: unbacked "Very bad", caramel or balsam-lampblack "Nil". | S320 pp.50, 285 | "most aggravated form in a photograph of a dark interior" | OCR text | high |
| W5 | Bureau of Standards backed every test plate (caramel or lampblack in shellac), 1920. | S334 pp.30-31 | "All the plates used in the sensitometric work ... were backed" | page image | high |
| W6 | Watkins: an included window is "usually greatly over-exposed"; ignore it when timing development. | S336 pp.98, 104 | "a window, if included, is usually greatly over-exposed" | OCR text | high |
| W7 | Compensator negative (1905) for interiors: a short exposure for windows used as a mask over a full exposure for the shadows. | S320 p.136 | "taking care to give a full exposure for the shadows" | OCR text | high (as a published method; rare in practice, not known for Ford) |

Whether the S001 / R001 photographer used backed plates is **not recorded**. R001 has no window
in frame (hist_r13); R108, R111 show glazing.

### 1.3 Where tones fall on the plate under that practice (illustrative, from sourced ranges)

Placement rule (E1 to E4): the deepest shadow in which detail is wanted is put at the start of
the straight line ("full exposure"); Kodak's worked example puts the lowest tone about 4 times
(0.6 log) above the clear-glass threshold. Plate straight lines from the sources:

| Plate | Straight line | Source |
|---|---|---|
| Cassell chart, plate A (226 H and D, rapid) | 1 : 25 (1.4 log) | S320 pp.480-481 |
| Cassell chart, plate B (95 H and D, "excellent landscape plate") | 1 : 111 (2.05 log) | S320 pp.480-481 |
| Bureau of Standards examples (two US plates, 1920) | 1 : 132 and 1 : 10.5 (2.12 and 1.02 log) | S334 pp.13-14 |
| Seed 30 portrait plate (Kodak) | 1 : 256 (2.4 log) | S333 II |
| Process plate | about 1 : 4 | S333 III |
| "commercial and process work" plates | shorter than portrait plates (no number) | S333 II |

Blue-band reflectances already on file (hist_r12, hist_r13; mostly estimates): dark wool 0.02 to
0.06; face (light to medium skin) 0.16 to 0.20; white cotton 0.45 to 0.85.

Log exposure above the deepest-shadow placement (dark jacket, reflectance 0.04, taken as the
deepest shadow wanted), central values only:

| Surface | Same light as the jacket | Face and jacket in shade, shirt in 3 x the light (the D075 path-trace ratio: **a model figure, not a source**) |
|---|---|---|
| Dark jacket | 0 (threshold, start of straight line) | 0 |
| Face (0.18) | +0.65 log (straight line) | +0.65 log |
| White shirt (0.65) | +1.2 log | +1.7 log |
| Window or sky | not computed (no source for the luminance); "greatly over-exposed" (W6) | same |

Reading against the plates of the table above: on a 1 : 25 rapid plate the face lies on the
straight line and the shirt at or beyond its top, i.e. **on the shoulder** in the second case;
on a 1 : 111 to 1 : 256 plate both lie on the straight line. A window lies far into the shoulder
on any of them. What the sources therefore support: under shadow-keyed practice the dark
clothing and floor sit at the bottom of the curve, faces in the lower to middle straight line,
white cloth near the top or on the shoulder of a short-scale plate. Which plate the R001
photographer used is not known, so which case applies is not decided.

---

## 2. The tone reproduction chain

### 2.1 Negative: characteristic curve, gamma, development

| # | Finding | Source | Quote or paraphrase | Read how | Conf. |
|---|---|---|---|---|---|
| N1 | Curve in four periods: under-exposure (toe), correct (straight line, D = gamma (log It - C)), over-exposure (shoulder), reversal. | S320 p.167 (Density Calculations); p.481 | "the reverse or turning over of the curve ... the period of over-exposure" | OCR text | high |
| N2 | Gamma = 1 renders subject tones correctly; above 1 increases, below 1 reduces contrast. | S320 p.481; S334 p.11-12; S333 III | "If this development factor or gamma ... is above 1 ... contrasts ... are increased" | OCR text; page image | high |
| N3 | **Negatives were developed to less than unity** because most papers have gamma above 1. | S334 p.12 | "negatives are developed not to unit contrast but to a less contrast" | page image | high (US, 1920) |
| N4 | Portrait plates: maximum contrast low, "no portrait requires" over unity; landscape and commercial plates reach higher; process plates up to 4. | S333 III (July 1917) | "The maximum contrast given by process plates is frequently as high as four" | OCR text | high |
| N5 | Contrast rises with development time to a limit (gamma infinity); BS curves for 3, 6 and 12 min in pyro at 20 C for about 90 US plates and films (charts 1-86). | S334 pp.11-12, 31; charts p.35 ff. | Fig. 7, Fig. 8 | page image (chart numbers not legible at the resolution available) | high (method); gamma values per plate **not read** |
| N6 | A typical negative: densest part about D 2, middle tones 1 or less, shadows about 0.1. | S332 p.43 | "The blackest part of a negative may have a density of perhaps 2" | OCR text | medium-high (generic) |
| N7 | Negative scales (transmission range): very contrasty 1 : 100, medium 1 : 20, flat 1 : 5. | S333 V (Sept 1917), pp.10-11 | paraphrase | OCR text | high |
| N8 | Latitude defined by Sheppard and Mees: under-exposure shows where the slope falls to 2/3 of gamma, over-exposure where it falls to 1/2. | S337 Sheppard and Mees 1907, pp.289-290 | "under-exposure becomes manifest when the slope ... is equal to two-thirds" | OCR text | high |
| N9 | Developer for interiors diluted 3-4 times (E12); under-exposed contrasty subjects in dilute developer: "Detail is obtained without density". | S320 p.229; S335 p.49 | as quoted | OCR text | high |

**Supported gamma for a commercial negative meant for contact printing, 1913/14: below 1,
range about 0.6 to 1.0** (N2, N3, N4). The upper bound is sourced ("not to unit contrast"); the
lower bound 0.6 is **my estimate**: no period number for a typical commercial development gamma
was read (the BS charts would give it per plate and development time, but were not legible).
Confidence low-medium.

### 2.2 Printing papers

| # | Finding | Source | Quote or paraphrase | Read how | Conf. |
|---|---|---|---|---|---|
| P1 | Since Velox (1894) "almost all prints made by contact" are on gaslight (developing-out chloride) papers. | S332 p.72 (1920) | "almost all prints made by contact from negatives are made on gaslight papers" | OCR text | high for 1920; for 1913 medium |
| P2 | Gaslight paper is a very slow bromide-type paper, developed in seconds (metol-hydroquinone). | S320 p.271 | "Gaslight paper (so called) is really a very slow bromide paper" | OCR text | high |
| P3 | **Paper exposure scales**: Special Velox 1 : 20, Regular 1 : 10, Contrast 1 : 5 (log 1.3, 1.0, 0.7); softest papers up to 1 : 100 (log 2.0); Artura Iris (portrait) 1 : 60 (log 1.8). | S332 p.77; S333 IV (Aug 1917), V (Sept 1917) p.9 | "the softest papers require a range of exposures from 1 to 100" | OCR text; Part IV also read through the chestofbooks transcription | high |
| P4 | **Print reflectance range**: deepest black reflects 2 % glossy, 4 % velvet, 7 % matt; range 1 : 50, 1 : 25, 1 : 15 (D about 1.7, 1.4, 1.2). | S333 IV; S332 p.74 (velvet 1 : 25); S320 p.140 (matt 1 : 25, glazed 1 : 50) | "With matt papers it will be 1 to 15, with velvet papers 1 to 25" | OCR text | high (the two sources differ for matt: 1 : 15 Kodak 1917, 1 : 25 Cassell 1911) |
| P5 | Paper curve shape: densities "increase gradually at first" (toe = the highlight end), then a straight part, then a quick stop at maximum black (shoulder = the shadow end, reached much sooner than on a negative). | S332 pp.66-67 | "very soon stops altogether" | OCR text | high (qualitative; Fig. 68-69 not read numerically) |
| P6 | Print must use the whole paper curve, toe and shoulder included, unlike the negative. | S332 p.67 | "in printing we are forced to use the whole curve" | OCR text | high |
| P7 | **The paper is chosen to fit the negative**: paper scale numerically equal to the negative's transmission range; professionals make the negative fit the paper by lighting and development, finishers keep several grades. | S333 V pp.9-11; S332 p.77 | "the scale of the printing paper must be numerically equal to the range" | OCR text | high |
| P8 | Paper too hard for the negative: empty highlights or blocked shadows; too soft: grey flat print. | S332 p.77; S333 V | paraphrase | OCR text | high |
| P9 | Paper contrast is fixed by the maker; development changes density, not contrast. | S332 p.77 | paraphrase | OCR text | high |
| P10 | Printing-out papers (Solio, albumen) still in use 1920 but chiefly for proofs; long exposure in daylight. | S332 pp.69-71 | paraphrase | OCR text | medium |
| P11 | Control in printing (shading, local printing) keeps each part's gradation and is preferred to chemical reduction for local excess contrast. | S320 (Harmonising Contrasts, about p.290; Control in Printing, about p.141) | "By control in printing, the gradation of the various parts remains unchanged" | OCR text | high (as a method; use on R001 unknown) |

How a long-scale negative was fitted to a short-scale paper (P3, P7, N3): by developing the
negative to lower contrast (gamma below 1) or by choosing a softer grade (scale up to 1 : 100),
so that the negative's whole density range, deepest shadow to highest light, spans the paper's
whole scale. The paper then lays the highlights on its toe (P5): the lightest negative-to-print
interval is printed with less than the paper's mid gradient. **No period number for the
gradient of the paper toe was found**; Mees's curves (Figs. 68-69) and Kodak's Velox scale figure
would give it if read as images.

### 2.3 Halftone in a 1915 book

| # | Finding | Source | Quote or paraphrase | Read how | Conf. |
|---|---|---|---|---|---|
| H1 | Screen rulings: commercial, book and periodical printing 125 to 140 lines per inch; magazine and fine book 140 to 166; coarse screens "give most contrast". | S338 Verfasser, *The Half-tone Process*, 5th ed., pp.31-32 | "coarse screens give most contrast, whilst fine screens give greater detail" | OCR text | high (UK manual, about 1912-19) |
| H2 | Halftone reproduction shows fewer tones than the eye sees in a print (Kodak's 44-step wedge reproduced). | S332 p.75 | "limitations imposed by the process of half-tone reproduction" | OCR text | high (qualitative) |
| H3 | Kodak's own illustrations warn of "the inability of the half tone process to give an exact reproduction". | S333 II p.10 | as quoted | OCR text | high (qualitative) |
| H4 | Project measurements on the S001 scans (not a period source): plates print at most 0.46 to 0.56 (scan luma, 99.5th percentile) on a page whose bare paper is 0.73 to 0.77; densest ink 0.016 to 0.067. | `photo1914.params.json` printStage (light pass 6, 8) | measured on scans, tone curve of the scanner unknown | project tool | medium as a scan statistic, not convertible to densities |

**A period density range for letterpress halftones on book paper was not found** (searched
Verfasser 1899/5th ed., Cassell, Mees 1920, web). Modern figures (coated stock ranges of about
1.2 to 1.6) were seen only in search excerpts of modern sources and are not entered.

What the halftone adds, in words the sources support: a ceiling below bare paper (smallest
printable dot), a floor at solid ink, fewer distinguishable steps, more contrast with coarser
screens. Highlight separation in the plate therefore suffers twice: on the paper toe of the
photographer's print or copy, and at the halftone's highlight ceiling.

### 2.4 Reference plates: print or halftone (from hist_r11 table 3 and hist_r13)

| Plate | Medium of the scan we compare with | Extra compression added (qualitative) |
|---|---|---|
| R001 | continuous-tone **photographic print** (NARA 306-PSE-73-1534, 3916 x 2826 JPEG), no screen | print paper only (scale and toe of an unknown paper); **when this print was made is not recorded** in anything read; a later copy print (a copy negative plus a modern paper) cannot be excluded and would add a second negative-positive stage. Not verified: the NARA catalogue page returned no content to the fetch |
| R108 | S001 halftone (p.19, leaf 40) | print or copy, then halftone (ceiling, ink floor, screen) |
| R002, R003, R004 | S001 halftones (leaves 132, 133) | same |
| R110 | S001 halftone (leaf 128; Google scan, screen not resolved) | same, plus a low-resolution scan |
| R111, R112 | S001 halftones (leaf 130) | same |

### 2.5 Model against the sources

| Link | What sources support (numbers, ranges) | Conf. | What the model does | Gap |
|---|---|---|---|---|
| **Exposure key** | Key on the **shadows**: the deepest shadow wanted with detail placed at the start of the straight line (E1-E4), generous rather than short (E5, E6); or Watkins's incident meter at an average spot facing the window (E7). Bennett: skylit workshop 10-20 s at f/16, H and D 200, best light, "fully exposed" (E8). | high (rule); medium (that a commercial factory photographer followed it) | Near-field **median** keyed to the value that reproduces the plate's own near-field median print value (R001 0.078). | The key is a plate fit, not a practice. Period practice fixes a **low percentile** (deepest shadow wanted) at the toe and lets the rest fall where the scene puts it. No source gives a print value for that placement. |
| **Spectral response** | ordinary or unfiltered ortho plate: blue (hist_r12) | medium | [0, 0.024, 0.976] | none found in this run |
| **Negative curve** | toe, straight line 1 : 4 (process) to 1 : 256 (portrait), 1 : 25 to 1 : 132 for general plates (1.4 to 2.1 log); shoulder beyond; gamma below 1 for contact printing (0.6-1.0, lower bound my estimate) | high (shape, ranges); low-medium (gamma) | **no separate negative stage** | Not modelled: a shoulder that compresses tones placed beyond the plate's straight line (white cloth under shadow-keyed exposure on a short-scale plate, 1.3). |
| **Development to fit** | negative developed shorter (or paper softer) so the negative's range fits the paper (N3, P7); dilute developer for contrasty interiors (E12) | high | fixed contrast 1.7 for every scene | The period chain is **adaptive**: the subject's own range, deepest shadow to highest light, is mapped onto the paper's whole range. The model's curve is fixed and does not change with the scene's range. |
| **Paper** | exposure scale 1 : 5 to 1 : 100 (0.7 to 2.0 log; Special Velox 1.3, Artura Iris 1.8); print range 1 : 15 matt, 1 : 25 velvet, 1 : 50 glossy (D 1.2 to 1.7); toe at the highlight end, early stop at maximum black | high (numbers); high qualitative for shape | one curve of total length about 1 : 58 (1.76 log) and print range 1 : 47 (D 1.67), symmetric in log exposure, peak gradient 1.2 | Length and print range lie inside the supported ranges. The model's shape (symmetric logistic) is not the period shape: paper toe in the highlights plus negative shoulder make the period chain's **highlight end flatter than its shadow end**; the shadow end stops abruptly at paper black. No source gives the toe gradient in numbers. |
| **Overall gradient** | subject 1 : 40 normal, 1 : 100 to 1 : 250 strong (E13, E14) mapped onto print 1 : 15 to 1 : 50: average overall gradient about 0.5 to 0.9 (my arithmetic from these ranges: e.g. 1.4 / 2.0 = 0.7 for a 1 : 100 subject on velvet) | medium | 0.85 average over its own range; 1.2 at the key | The model's mid gradient (1.2) is above the sourced average; whether a period print had a local gradient of 1.2 anywhere is not established (gamma below 1 times a paper gradient above 1 could give it in the mid-tones). |
| **Halation** | backed plates were general for commercial plates by 1912 (UK) and in BS testing (1920) (W3, W5); Ford practice unknown | medium | modelled as an **unbacked** plate | Conflict R14-C2. |
| **Lens flare** | windows facing the lens fog the plate and spoil gradation (W2) | high (qualitative) | no flare or veiling term | Not modelled; flare lifts shadows, it does not compress highlights. |
| **Halftone** | ceiling below bare paper, ink floor, fewer steps (H1-H3); density numbers not found | high qualitative | print stage: linear remap onto measured ceiling and floor | Consistent in kind; the linear remap has no extra highlight compression; no source to say how much. |
| **R001 print** | photographic print of unknown date (2.4) | low | photographicPrint medium, measured white 0.918, black 0.012 | If the NARA image is a later copy print, the chain has two negative-positive stages, not one. Not verified. |

**Answer to the question "what in the process compresses faces and shirts into under one stop
of print tone"**, as far as the sources go:
1. Exposure keyed on the shadows (full exposure) lifts every lit surface up the curve; nothing
   in practice keys a median of the near field (E1-E7).
2. White cloth placed 1.2 to 1.7 log above the deepest shadow lies at the top of, or beyond,
   the straight line of a 1 : 25 rapid plate: the plate's shoulder compresses it (1.3, N1).
3. The negative's whole range is fitted onto the paper by development and paper grade (P7, N3);
   the paper lays the highlights on its toe, which flattens them further (P5, P6).
4. A halftone adds a ceiling below bare paper (H1-H4) for all plates but R001.

Each of these is supported in kind and with ranges; **none is supported with the numbers needed
to say how much each contributes for R001** (plate type, development, paper grade and the date of
the NARA print are unknown). Items 2 and 3 are absent from the model as mechanisms; item 1 is
present only as a plate fit.

### 2.6 Conflicts (stated, not resolved)

- **R14-C1 Exposure key.** Model: near-field median matched to the plate's printed median (a
  fit; D065 ruling 5). Sources: the shadows are keyed, at the toe (E1-E4), or an incident meter
  at an average spot (E7). Both readings with citations above.
- **R14-C2 Halation.** `photo1914.params.json` halation "reasoning": un-backed plate. S335 Wall
  1912 p.49: almost all commercial plates supplied backed, never use unbacked; S334 pp.30-31:
  backing standard in testing. No source for the Ford photographer's plates.
- **R14-C3 Matt paper range.** S333 IV (Kodak 1917): matt 1 : 15. S320 p.140 (Cassell 1911):
  matt 1 : 25, glazed 1 : 50. Different papers and years; both recorded.
- **R14-C4 Factory exposure length.** Cassell's factory entry asks for a short exposure when men
  work (E9); Bennett's table gives 10 s to 1 min for workshops at f/16 (E8). R001's blur (hist_r13)
  fits seconds; the two are compatible only with a large aperture or a faster plate than H and D
  200, as Cassell itself says.
- **R14-C5 Daylight time in the flash rule.** `shop_se.json` `flash.rule.charge_src` estimates
  T_day 3 to 35 s at f/11 to f/16 with "ISO 3 to 12" plates and 300 to 1000 lux (no source).
  Bennett (E8): skylit workshop 10-20 s at f/16 on an H and D 200 plate in best light, more in
  other months. The two overlap; I did not convert H and D to ISO (no source for the conversion
  read). Stated for the chief architect, not resolved.

---

## 3. Light output of flash powder (D077 item 3)

| # | Finding | Source | Quote | Read how | Conf. |
|---|---|---|---|---|---|
| L1 | **1/64 grain of magnesium burnt in air gives as much photographically active light as 300 standard candles for one second**, measured as through the glass of a negative (printing). | S320 Cassell 1911, p.347 (entry "Magnesium") | "one-sixty fourth of a grain of magnesium burnt in air" | OCR text, two scans agree | medium (no method or author named; actinic, not visual) |
| L2 | Ribbon and powder give about the same light weight for weight; 1 in of ribbon in contact printing equals 4 min of a flat-flame gas burner at the same distance. | S320 about p.40 (Artificial Light) | "weight for weight, give approximately the same illumination" | OCR text | medium |
| L3 | H and D sensitometry used candle-metre-seconds of a standard candle; inertia of a 226 H and D plate 0.15 c.m.s., of a 95 H and D plate 0.36 c.m.s.; speed = 34 / inertia. | S320 pp.480-481 | "the speed of the plate is found by dividing 34 by the inertia" | OCR text | high |

From L1: **1 grain = 64 x 300 = 19,200 candle-seconds; 1 g (15.43 grains) = about 296,000
candle-seconds**, in "photographically active" standard-candle units. This is an actinic
equivalence (the standard candle is weak in the blue), so it is **not** a visual output in
lumen-seconds and must not be compared with modern candela-seconds without a spectral
conversion that no source read gives.

Tie to the Crabtree dose table (S320 p.257, f/11, "fairly rapid plate"), my arithmetic, in the
same standard-candle units as H and D inertia (L3), lens losses and cos^4 ignored:
- 15 grains at 9 ft (2.74 m): 288,000 c.s / 2.74^2 = about 38,000 candle-metre-seconds on the
  subject.
- Image-plane exposure H = R x E t / (4 N^2) = R x 38,000 / 484 = about 79 R c.m.s.
- Dark wool R 0.04: about 3 c.m.s.; face 0.18: 14; white cotton 0.65: 51.
- Against inertias 0.15 to 0.36 c.m.s. (L3): the dark wool is 9 to 21 times above the inertia,
  the white cotton 140 to 340 times, i.e. beyond the 1 : 25 straight line of the rapid plate in
  S320's chart but inside the 1 : 111 plate's range to 40-80 c.m.s.

So the chain from grains to plate exposure **closes to within about an order of magnitude**: the
Crabtree dose plus Cassell's equivalence gives a full, shadow-keyed exposure on a rapid plate,
consistent with E1, and on the generous side. Unknowns: what "fairly rapid" means in H and D,
combustion losses in a tray, the directional loss of a tray flame, lens transmission, and
whether Cassell's printing equivalence holds for a negative plate's spectral response.
Confidence low-medium. This gives the chief architect a sourced route to k in the dose rule;
it does not give a lumen-second value.

Not found: a period or later photometric measurement of flash powder in lumen-seconds or
candela-seconds per gram (searched web in English and German, Cassell, Mees 1920, Faber's
*Military Pyrotechnics*). A modern military report quoted in a search excerpt gives
photoflash compositions of 15,000 to 50,000 candle-power-seconds per gram; the report itself
(apps.dtic.mil) refused the fetch (HTTP 403) and was not pursued, so it is **not entered**. A
Viennese catalogue seen only in a search excerpt gives a dose rule of 1 g at 1 m, 4 g at 2 m,
9 g at 3 m (again proportional to d^2); not read, not entered.

---

## 4. Not found, not done, uncertain

- The exact maxim "expose for the shadows and let the highlights take care of themselves":
  not found in a period text (searched Cassell 1911, Wall 1912, Mees 1920, Watkins 1919, Studio
  Light 1917 OCR; one web search). The rule itself is in E1-E4.
- Interior exposure numbers from *Photo-Miniature*, the Burroughs Wellcome record and the Wynne
  meter: not read.
- Bennett's season and hour factor (Cassell Table II): not legible in the OCR; a page image
  would give the April and September factors for Detroit's latitude (London-based, so only
  approximate).
- Gamma values per plate from the Bureau of Standards charts (S334 charts 1-86): not legible
  at the resolution available; a page image at higher resolution would give a sourced gamma
  range for 1920 US plates at 3, 6 and 12 min development.
- Numerical shape of a 1913 gaslight paper curve (toe gradient): not found; Mees 1920 Figs.
  68-69 and Studio Light 1917 IV Fig. 2 were not read as images.
- Halftone density range of a 1915 book page: not found.
- Date and generation of the NARA R001 print: not verified (catalogue page empty to the fetch).
- H and D to modern ISO conversion: not sourced; not attempted.
- The OCR texts were read in full with exact wording; page numbers come from running heads and
  can be off by one where an entry spans two pages. Page images were seen only for S334.

Web use: 9 web searches (standard mode), 7 page fetches (one, the S334 PDF, was saved by the
fetch tool to its own result folder and read there; nothing downloaded by me), about 30
streamed reads of archive.org OCR texts and search API (`curl` piped to `grep`, no file
written). Firecrawl: 0 calls.
