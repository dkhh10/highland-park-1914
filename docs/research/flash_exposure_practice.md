# Flash exposure practice and the negative's shoulder (historian, hist-flash)

Run date 2026-12-19. Branch `hist-flash` (from main 4c1fe9a0). Asked by the chief architect after
light pass 41 (branch `light-pass41`, `docs/research/light_pass41.md` section 1): the R111 and R112
near man (1.9 / 2.0 m from the lamp) lands 0.3-0.5 log (p50) past the end of the negative's
straight line, because the dose rule doses for `perCamera.subject_m` ("the man nearest the lens
axis", 4.4 / 6.1 m from the lamp), and the shoulder (`negative.shoulderWidth_log` 0.2, "NO SOURCE")
flattens him. Two sourcing questions: (1) whom a period operator dosed for, and how near figures
were handled; (2) the over-exposure end of period plates' characteristic curves.

Research and writing only. No code or parameter file changed. Nothing here was chosen for its
effect on a render or plate (D082); I did not look at any render for this note. It builds on
`docs/research/flash_practice_r18.md` (hist r18, sections 2 and 4.2), which it does not repeat.
All sources read online as archive.org OCR text streamed to the terminal and searched; nothing
was downloaded or saved; no Firecrawl call. Page images were not seen (OCR only); the numeric
tables were checked by their own printed difference columns (H&D) or by the OCR word coordinates
(Davis and Walters). All sources used are US public domain (see the ledger entries).

## 0. Answers in short

| Question | Recommendation | Confidence |
|---|---|---|
| Definition of `subject_m` | Keep dosing for the **principal object**: the work or working row the plate is made to show, measured from the lamp (as now). Re-word the label: not "the man nearest the lens axis" but "the principal object on the lens axis (the working row)"; at R111 and R112 the value does not change. No period source doses for the nearest figure. | medium |
| Alternative reading | Several sources dose for the **farthest object / farther wall / size of the room** instead (conflict F1). That reading gives a larger charge, i.e. the near man lands further past the line, not nearer. | (stated, not recommended) |
| `negative.shoulderWidth_log` | **0.25, range 0.15 to 0.35**, replacing "NO SOURCE" by S365 Exp. 21-22 and S334 Table 3 (fits in the model's own softplus form, section 2.3). The evidence narrows the old range at the low end: w = 0.1 fits every period curve read 1.2 to 3.8 times worse (rms) than its best width. | low-medium |
| Shoulder form (flag) | The one measured period curve that runs to maximum density (H&D Exp. 22) keeps about 0.3 of gamma for 0.4-0.7 log past the model's line end, then turns over (reversal). The softplus with an asymptotic ceiling at gamma x L cannot hold that tail at any width (conflict F3). | low (one plate, 1890) |
| Near figures in practice | Period means were: lamp high (7-9 ft, "as high as possible"), at one side and behind the camera; diffusing screens (thin cloth cuts about one third); opaque screens near the lamp to shade over-bright spots; several lamps, the strongest at the side; posed groups put at equal distance. None was a dose rule for the nearest man. | medium |

## 1. Exposure practice for flash interiors, 1905-1917

### 1.1 Whom the charge was set for

| # | Rule, as printed | Source (page) | Date, place | Conf. |
|---|---|---|---|---|
| Q1 | "The number of flash sheets required to light a room varies with the distance of the object farthest from the camera, and the color of the walls and hangings." Table: 10, 15, 25 ft, light or dark walls, 1 to 4 sheets. | S366 Eastman Kodak, *The Modern Way in Picture Making*, "Interiors by Flashlight", p.66 (table p.67) | 1905, Rochester | high (wording, OCR) |
| Q2 | Charge depends on "the distance between the subject and the flashlamp; or, in the case of an interior or large group indoors, on the size of the room" | S367 Photo-Miniature No. 135, *Flashlight Photography* (Tennant), p.125 | Dec 1914, New York | high (wording, OCR) |
| Q3 | Crabtree's magnesium table, "Distance of main object" with room size, reprinted from *Photographic Monthly*, March 1906 | S367 pp.126-127 (same table as S320 p.257, 1911) | 1906 / 1914 | high |
| Q4 | Flash powder by "Distance of Principle [sic] Object" and furnishings, 6 to 25 ft (1/4 to 4 teaspoonfuls); pure magnesium by "Farther wall 10 feet distant, 1 teaspoonful; 15 feet, 2; 20 feet, 3; 25 feet, 4"; Mortimer's portrait amounts by distance "from flash" | S368 Photo-Miniature No. 157, *Exposures Indoors*, pp.42-43 | Jan 1917, New York | high (wording, OCR) |
| Q5 | Commercial uses reduced to three essentials, the third "the use of sufficient flash material ... to give a fully exposed plate" | S367 pp.146-147 | Dec 1914 | high |
| Q6 | Machinery and shop interiors: "Exposures should always be ample", since an under-exposed plate cannot be saved, "but a moderately over-exposed plate can easily be treated in development" | S369 Photo-Miniature No. 110, *Commercial Photography*, p.66 (paper by S. Ashton Hand) | July 1910, New York | high |
| Q7 | "by flashlight, we keep the exposure constant and use enough of the flash material to fit that"; "the further it is asked to illuminate the less brilliant will be its response" | S368 p.41 | Jan 1917 | high |
| Q8 | (already held) charge set by "the distance of the object furthest from the camera" | S321 ¶689 | 1909 | medium |
| Q9 | (already held) portraits: grains by distance from the sitter's head | S364 | 1913 | medium |

Reading. Every period rule found sets the charge for either the **main or principal object**
(Q3, Q4 flash powder, Q9) or the **farthest object, farther wall or room size** (Q1, Q2 interiors,
Q4 magnesium, Q8). Commercial practice for machinery leaned to full exposure, accepting moderate
over-exposure and treating it in development (Q5, Q6). **No source tells the operator to set the
charge or stop for the nearest figure**, and none to hold the charge down so that a near figure
keeps its tone. Searched for such a rule: S366, S367, S368, S369, S370 (whole texts by keyword:
nearest, foreground, over-exposed, distance, charge), Wall 1912 (S335, the Flashlight entry
pp.348-349), Schriever vol. IX ch. XIX (S321 addition), and archive.org full-text search
(phrases with flash, nearest, foreground, over-exposed, factory, machine shop, 1890-1925):
not found.

For a plate made to show a working row (S001 p.227, leaf 250: "The pictures are flash, actual
work, no posing"), the principal object is that row. That is what the model's dose rule already
does at R111 and R112 (hist r18 section 2.2 and hist_r17 found the plates exposed for the row).
Recommended definition of `subject_m`: **the distance, from the lamp, of the principal object on
the lens axis: the operation or working row the plate illustrates**. The present label "the man
nearest the lens axis" should be re-worded to that, because "nearest" invites the reading that
the nearest man is the subject; the value at R111 (5.88 m from the lens) and R112 (4.13 m)
already names a man of the row, so no number changes. Confidence medium (several independent
manuals agree on "main / principal object"; none is a Ford or factory source).

On the distance's origin: Q2 and Mortimer (Q4, Q9) measure it from the lamp; Q1 and Q8 from the
camera; Crabtree (Q3) does not say. With the lamp near the camera they coincide for the row; the
model's lamp distance (light pass 18) agrees with Q2. No change.

### 1.2 How near figures were handled

| # | Practice | Source (page) | Date | Conf. |
|---|---|---|---|---|
| P1 | Lamp "two feet behind and two to three feet to one side of the camera", "at the same height or a little higher than the camera"; behind, so the flash does not strike the lens; to the side, for "a little relief" | S366 p.66 | 1905 (amateur flash sheets) | high |
| P2 | Groups: chairs in a semicircle "so that each chair will be exactly the same distance from the camera" | S366 p.67 | 1905 | high |
| P3 | Lamp "well above the camera and at one side"; heads: "rarely be lower than seven feet from the floor"; full figures "eight or nine feet"; "The commonest fault in all amateur flashlight work is placing the light too low." | S367 p.132, pp.143-144 | Dec 1914 | high |
| P4 | Muslin, cheesecloth or tracing-cloth screen between flash and subject "to soften and modify the illumination"; if that under-exposes, more powder or the pan nearer, outside the field | S367 p.132 | Dec 1914 | high |
| P5 | Diffusing screens "less often for general interiors"; "thin cloth intercepts about one third of the rays" | S368 pp.41-42 | Jan 1917 | high |
| P6 | Opaque screens, "rather close to the light-source", to shade "too brightly illuminated spots that otherwise would give too great density" | S368 p.40 | Jan 1917 | high |
| P7 | Supplementary flashes "behind protecting partitions, posts or pieces of furniture for lighting the farther spaces" | S368 p.41 | Jan 1917 | high |
| P8 | Flashbags (white fire-proofed muslin) diffuse the flash; two- or three-bag work: "the heaviest charge is placed at the side, with a weak light in front of the group, behind the camera"; a banquet group: six bags, four at the side, two in front, camera in the corner between | S321 addition, Schriever vol. IX ch. XIX (Prosch Mfg Co.), ¶421-427, ¶434, pp.231-239 | 1908 | high (OCR) |
| P9 | Main light "as high up as possible", angle about 45 degrees; a large room or hall: two lamps, the lesser opposite to lighten shadows | S335 addition, Wall 1912, pp.348-349 | 1912, London | high |
| P10 | Mixed light: a flash "concealed ... by some article of furniture or by a screen" lights the dark corner of a room lit from one side; room lights left burning during the flash | S366 p.65; S367 p.132 | 1905; 1914 | high |
| P11 | Develop flashlight exposures in "a well diluted, slow but sure density-giving developer such as rodinal or glycin" | S367 pp.146-147 | Dec 1914 | high |

Reading for R111 and R112 (inference, mine). The period means of keeping a near figure off the
shoulder were placement (high, to the side, behind the camera), diffusion, an opaque screen
near the lamp for "too brightly illuminated spots" (P6), and moving the figures (P2). For "actual
work, no posing" (S001 p.227) the last was not available. None of these is a dose rule, so they
bear on the lamp inputs (pan height, side, fore/aft, screen), not on `subject_m`. Of them, only
P6 is aimed squarely at a near hot spot; whether S001's photographer used any of them is **not
known**. Two new numbers: P5's one-third loss for a thin cloth diffuser (the screen transmission
hist r18 proposal 3 lacked; about 0.67, for "ordinary light", 1917) and P3's 7-9 ft lamp height.

## 2. The over-exposure end of period characteristic curves

### 2.1 Measured and printed curves found

| # | Curve | Source (page) | What it shows | Conf. |
|---|---|---|---|---|
| N1 | H&D Experiment 21: "Manchester Slow" plate, ferrous oxalate, standard candle, 0.625 to 5,120 c.m.s. in doublings | S365 p.102 (H&D 1890) | straight from 40 to 1,280 c.m.s., mean 0.266 density per doubling; "after an exposure of 1,280 C.M.S. further doubling produces less and less increase in density" (p.103): next steps 0.203, 0.174, 0.090 | high (table self-consistent) |
| N2 | H&D Experiment 22: same plates (opacity 332, p.110), 1 to 524,288 c.m.s. | S365 pp.103-105, Diagram 8 | "almost in a straight line to exposure 2,048, when the growth of densities becomes slow. The densities reach their maximum at exposure 16,384", then fall (reversal). Steps past 2,048: 0.165, 0.125, 0.103, then -0.034 | high (all but one printed difference reproduce) |
| N3 | H&D's theoretical curve for the same plates | S365 pp.110-111 | calculated densities 2.860, 3.138, 3.328, 3.405 at 1,024-8,192 c.m.s.: approaches its limit faster than the plate did (observed 3.508 at 16,384) | high |
| N4 | Davis and Walters, Tables 2-3: an example record, straight line 0.25 per doubling (gamma 0.83); "The overexposure region (above log E = 1.1) is sometimes referred to as the 'shoulder.'" Shoulder steps from log E 0.8: 1.90, 2.13, 2.30, 2.45, 2.55 | S334 addition, pp.9-10 | written as what "One would, for example, obtain"; illustrative, not one named plate | medium |
| N5 | "Period of Over-exposure ... As the curve tends to become parallel to the axis of abscissae ... There will be no contrasts." | S365 p.106 | form only | high |
| N6 | Endurance: the exposure an emulsion "will endure and still render in the most exposed area ... the texture of a surface"; average modern emulsion "a practical latitude of more than four hundred per cent"; hard emulsions "quickly ... clog the film"; at 8 times the endurance, a cloud and the sky beside it "no longer distinguishable" | S370 Steadman, *Unit Photography*, pp.11-13, 84-85, 93 | 1914, New York | medium (no curve numbers) |
| N7 | Thickly coated plates: exposure prolonged from about half a second to "three seconds ... without any detriment" (latitude of exposure) | S371 Abney, *A Treatise on Photography*, p.110 | 1907 printing, London | medium (Abney's own plates) |

Not found: a measured characteristic curve of a 1910-1915 commercial plate or film (Seed,
Cramer, Wratten, Eastman) that runs into the shoulder, in text form. Davis and Walters' 86 charts
(S334, plates of spring 1920) remain the best candidate but are images; the archive.org OCR of
S334 (`sensitometryofph18112davi`) gives the text and Tables 1-5, not the charts. Mees (S332,
S333), Jones (*J. Franklin Inst.* 189, April 1920, "tone reproduction") and Huse (*JOSA* 1,
July 1917) describe the over-exposure period in words only. Searched: those texts, Abney's
*Treatise* (1907), Cassell (S320), archive.org full text for "period of over-exposure" with
"straight line" and latitude (1905-1926).

### 2.2 What the numbers say, relative to gamma

Increments per doubling (0.301 log) as a share of the straight line's increment:

| Curve | 1st doubling past the line end | 2nd | 3rd | 4th | then |
|---|---|---|---|---|---|
| N1 Exp. 21 (line end 1,280, per H&D) | 0.65 | 0.34 | (data end) | | |
| N2 Exp. 22 (line end 2,048, per H&D; line 0.343 per doubling, 16-2,048) | 0.48 | 0.36 | 0.30 | -0.10 (maximum passed) | reversal |
| N3 H&D theory (same plates) | 0.81 (1,024-2,048) | 0.55 | 0.22 | | limit |
| N4 Davis and Walters | 0.68 | 0.60 | 0.40 | (data end) | |

So in the measured curves the slope falls to about a third of gamma within one or two doublings
of the line end, and in Exp. 22 it then stays near 0.3 of gamma for two more doublings, about
0.9 log in all from the line end to the maximum, which is followed by reversal.

### 2.3 Fit in the model's own form

Script `docs/research/flash_exposure_scripts/shoulder_fit.py` (pure Python, grid search): the straight line held from the
source's own straight segment; fitted L (the model's line end, where the slope is half gamma) and
w in the model's shoulder, D = line - gamma x w ln(1 + exp((log E - L)/w)) (the
`photo1914.params.json` formula above the toe). RMS density error at the best w and at fixed w:

| Curve | best w | rms at w = 0.1 / 0.2 / 0.3 / 0.5 | fitted L vs the line end in the text |
|---|---|---|---|
| N1 Exp. 21 | 0.16 | 0.031 / 0.029 / 0.042 / 0.068 | E 2,410 vs 1,280 (data stop 0.33 log past L: upper tail not constrained) |
| N2 Exp. 22 (points 1,024-16,384) | 0.25 | 0.094 / 0.072 / 0.071 / 0.110 (best 0.068; the line itself scatters by 0.1) | E 3,050 vs 2,048 |
| N3 H&D theory | 0.19 | 0.033 / 0.009 / 0.032 / 0.076 | E 2,980 |
| N4 Davis and Walters | 0.30 | 0.039 / 0.020 / 0.010 / 0.031 | log E 1.66 vs 1.1 |

Note on L: the model's L is where the slope has already fallen to half of gamma; the period
texts end the straight line where the fall becomes visible, 0.2-0.5 log earlier. A line-end
ratio read from a period text is therefore not the model's `straightLineRatio` as such; the two
differ by about the shoulder's half-width. That bears on `straightLineRatio` (sourced range 1 : 25
to 1 : 256) only as a definition note; I did not re-examine that parameter.

### 2.4 Recommendation for `negative.shoulderWidth_log`

- **Value 0.25 log; range 0.15 to 0.35.** The four curves give 0.16 to 0.30 in the model's
  form, median about 0.22-0.25. Every curve fits w = 0.1 worse than w = 0.2 (by 1.1 to 3.7 times
  in rms), and w = 0.5 worse than w = 0.3 on every curve (N2 0.110 against 0.071, N4 0.031
  against 0.010); the range is drawn round the four best widths. The present value 0.2 lies inside it; the change 0.2 to 0.25 is within the spread of the
  sources, and the main gain is that the parameter now has sources (S365, S334) and a narrower
  range. Confidence **low-medium**: one 1890 plate type with ferrous oxalate, one illustrative
  1922 table, and H&D's own theory; no 1913/14 commercial plate was measured in text form.
  H&D's law of constant density ratios (S365; development changes all densities in proportion)
  is what lets a shape normalised by gamma carry over from their development to gamma 0.8.
- **Form (flag, for the chief architect).** The one curve that runs to the maximum (N2) holds
  about 0.3 of gamma from 0.4 to 0.7 log past L before it turns over. The model's softplus at
  w = 0.25 gives 0.12 of gamma at 0.5 log past L and 0.05 at 0.75. At the near man's position
  (0.3-0.5 log past the line end, light_pass41 1.3) the period plate's local slope would then be
  about 0.3 of gamma where the model has 0.08-0.23. This is one plate of 1890; I do not propose
  a new form on it. If the chief architect wants it pursued, the decisive source is still
  Davis and Walters' charts at full resolution (download request D6 of hist r18).
- **Not proposed:** any number chosen from the shirt's printed spread in R111 or R112 (D082).
  The sensitivity light pass 41 measured (shirt density spread 0.012 / 0.048 / 0.080 at w 0.1 /
  0.2 / 0.3) is recorded there and played no part in this choice.

## 3. Conflicts (for `docs/decisions.md`; not decided here)

- **F1 Dosing subject.** "Main / principal object" (S367 pp.126-127 and S320 p.257, Crabtree
  1906/1911; S368 p.42 flash-powder table, 1917; S364, Mortimer 1913, portraits) against "object
  farthest from the camera / farther wall / size of the room" (S366 p.66, Kodak 1905; S321 ¶689,
  1909; S368 p.42 magnesium list, 1917; S367 p.125 for interiors, 1914). S368 prints both on one
  page, one per material. Recommended reading for a plate of a working row: principal object
  (section 1.1). The farthest-object reading would raise the charge.
- **F2 Lamp height.** Kodak 1905 (S366 p.66, amateur flash sheets): "the same height or a little
  higher than the camera", 2 ft behind it. Against: S367 pp.143-144 (7 ft for heads, 8-9 ft for
  full figures; "too low" the commonest fault), S335 pp.348-349 ("as high up as possible"), S320
  p.258, S321 ¶523-524, S364 (hist r18 L1-L8). The professional and later sources agree on high;
  the 1905 amateur booklet is the outlier. Bears on `pan.height_m` (hist r18 K1).
- **F3 Shoulder form.** H&D's theory (S365 pp.110-111) approaches its maximum quickly (w 0.19 in
  the model's form); their measured Exp. 22 (pp.103-105) is slower at the top (w 0.25 plus a
  tail at 0.3 of gamma) and passes the theory's limit (3.508 observed at 16,384 c.m.s.);
  Davis and Walters' example (S334 pp.9-10) fits w 0.30. Section 2.4 takes the measured
  curves; the form question is open.
- **F4 Where the straight line ends.** H&D end it at 1,280 (Exp. 21) and 2,048 (Exp. 22) c.m.s.;
  the model's L (half-slope) falls at 2,410 and 3,050 on the same data, 0.27 and 0.17 log later.
  Definition, not a disagreement of fact; noted so that a period "line length" is not entered as
  `straightLineRatio` without that offset.

## 4. Not determined

- The exposure rule, lamp position, screen or charge of S001's own photographer (no statement
  in S001; hist r18 section 1).
- A measured shoulder of a 1913/14 commercial plate or film in numbers (Seed, Cramer, Wratten,
  Eastman). Needs the S334 charts at full resolution, or a Kodak Research Laboratories
  sensitometric paper of 1913-1920 with tables (not located).
- Whether the S001 plates were developed in a dilute developer (P11), which would lower gamma
  but, by H&D's constant density ratios, not the shoulder's position in log exposure.
