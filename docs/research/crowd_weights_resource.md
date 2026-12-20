# Crowd weights re-sourced from non-scored evidence (D196 ruling 5, D198 audit)

Historian, 2026-12-20, branch `hist-crowdweights` from `main` 109ac8b6. Task: the weights marked
"scored-plate derived, pending" in `docs/sources.md` (crowd r34 follow-up audit) were read off the
scored plates, which D082 forbids as inputs. This note re-sources each one from non-scored
evidence, or marks it `estimate: no non-scored evidence`. **It changes no code and no asset value.**
The crowd agent (and lighting, for skin colour) applies the values after the chief architect's ruling.

## 0. Scope, exclusions, what was used

**Weights covered** (grep of `world/` and `docs/sources.md` for "scored-plate derived", plus the
audit list in `docs/sources.md` "Added by crowd r34 follow-up"):

| Weight | Where |
|---|---|
| Outfit weights A, B, pooled; `OUTFIT_RANGES_B` | `world/blender/char_style.py` `OUTFIT_WEIGHTS_BY_STATE`, `OUTFITS[*].weight`, `OUTFIT_RANGES_B` |
| `PLATE_COUNT` | `char_style.py` |
| `MOUSTACHE_P` = 0.45 | `char_style.py` |
| Skin tones (colours and weights) | `char_style.py` `SKIN` |
| `COAT_TONE_MAX` = 1.22 | `world/src/workerVariant.ts` |
| `postureRule.h27` | `world/layout/crowd_stagger.json` |

**Excluded from all counting and never opened in this run:** the eight scored plates R001 (NARA
1633486; repository file `NARA_1633486_magneto-line-1913.jpg`), R002, R003, R004 (S001 leaves 132,
133; intern scans p.109, p.110), R108 (S001 leaf 40; intern scan p.019), R110, R111, R112 (S001
leaves 128, 130; intern scan p.107). No count by anyone else of those plates (hist_r18,
`clothing_mix_plates.md`, `PLATE_COUNT`) is used below. Not read: `eval_private/`,
`docs/research/kpi_evidence_chassis.md`, `docs/research/d001_evidence.md`, `docs/predictions/`.

**Photographs used (all non-scored, viewed in the session scratchpad, nothing downloaded or added to
the repository):**
- S001 page images rendered from the local PDF (`docs/reference/S001/raw/fordmethodsandf00faurgoog.pdf`,
  git-ignored; 150 ppi, leaf = PDF page) for leaves 27, 48, 62, 112, 136, 142, 144, 149, 164, 171,
  223, 296; leaf 134 (p.111) from the intern 300-ppi scan
  `intern_2026-12-08/raw/zip1/FordMethods_flywheel_magneto_pp107-112/FordMethods_IAleaf0133_p111.jpg`.
  Text pages read: leaves 43-44 (pp.22-23), 79 (p.56).
- R053 and R054, Library of Congress Detroit Publishing Co. det.4a25685 and det.4a25683 (S302;
  repository files `docs/reference/photos/LOC_det4a25685_...jpg`, `..._25683_...jpg`, 4,800 px), the
  "4 o'clock shift" on Manchester Avenue, dated in `photo_index.md` to summer 1915-1917 (post-B).
- Counts made by earlier non-scored runs and reused here, not redone: the r34 garment count
  (`docs/sources.md` "Added by crowd r34", S001 non-scored, 64 photographs, 144 legible garments)
  and the hist-caps count (`docs/research/caps_posture_count.md`, 52 photographs, 228 men).

**Web.** WebSearch 5 queries, WebFetch 3 pages (2 read, 1 HTTP 404), Firecrawl 1 search (no
result). No owner name, email or project name in any request.

## 1. Summary table

| Weight | Current | Recommended | Confidence | Source ids |
|---|---|---|---|---|
| Outfit shares, State B | shirt sleeves 0.54, jackets 0.34, waistcoat 0.07, overalls 0.05; long aprons 0.27, waist aprons 0.07 | shirt sleeves 0.58, jackets 0.28, waistcoat 0.08, overalls 0.06; long aprons 0.32, waist aprons 0.03 (outfit split in section 2) | low-medium | S001 (r34 non-scored count) |
| Outfit shares, State A | jacket 0.59 etc. (R001, R108) | the State B shares, `estimate` | low | none for 1913 (section 2.3) |
| Outfit weights, pooled (`OUTFITS[*].weight`) | crowd pass 8 (`PLATE_COUNT`) | the State B shares | low-medium | S001 |
| `OUTFIT_RANGES_B` | hist_r18 (scored plates) | retire; replace by the r34 shares and their sampling ranges (section 2.2) | - | S001 |
| `PLATE_COUNT` | table of the eight scored plates | retire as a source; keep only as a history comment, or delete. Point each user at the non-scored tables (section 3) | - | - |
| `MOUSTACHE_P` | 0.45 | **0.30** both states (range 0.10-0.45) | low | S001 (9 of 24 faces), S302 (5 of 55) |
| Beards | not modelled | keep not modelled (0 full beards in 79 legible faces; under 3.3 %) | medium | S001, S302 |
| Skin tone weights | 19 / 25 / 25 / 19 / 7.6 / 3.8 % | 20 / 27 / 27 / 20 / 5.5 / 0.5 % (section 5.4), both states | low | S163, S164, S165, S001 pp.22-23 and p.56, S372, S374 |
| Skin tone colours | light pass 10 fit to R001/R108 faces | re-derive from measured skin reflectance (S326, S327), not from plates; owner lighting | low-medium | S326, S327 |
| `COAT_TONE_MAX` | 1.22 (R001, R108 coat greys) | keep **1.22**, re-sourced to non-scored S001 neighbours (ratios 1.27-1.47) | low | S001 |
| `postureRule.h27` | turn -25 / +20 deg, set-back 0.13 m, 1 upright in 3 (R001, R108 by eye) | keep values; mark `estimate: no non-scored evidence`; drop the plate citation | low | S001 p.111 (stoop, geometry only) |

## 2. Outfit weights

### 2.1 Evidence (non-scored, State B era)

The r34 count (`docs/sources.md` "Added by crowd r34"; method: by eye, working floors only, scored
plates reported apart and not pooled) on S001 non-scored plates of spring 1914, 64 photographs,
213 men, 144 legible upper garments:

| Outer upper garment | n | share |
|---|---|---|
| shirt sleeves | 81 | 56 % |
| jacket or coat | 40 | 28 % |
| waistcoat over shirt | 12 | 8 % |
| overalls | 9 | 6 % |
| light long coat | 2 | 1 % |

Aprons, 107 men whose apron status reads: 37 (35 %), of which long light 15, long mid 8, long dark
11, waist 3. Sleeves (hist-caps count): rolled 16 of 73 (22 %), already applied by D196 ruling 3.

90 % plate-bootstrap intervals were not computed for this count (the per-photograph table is not
in the repository). Binomial Wilson 90 % intervals, which ignore clustering by photograph and so
are too narrow: shirt sleeves 49-63 %, jackets 22-34 %, waistcoat 5-13 %, overalls 4-10 %,
aprons 28-42 %.

**Not re-verified by me.** I did not recount garments. A spot check in this run (leaves 136, 142,
144, 149, 164, 171, 48, 112, 223, 296; about 30 men) agrees in kind: light shirts with dark
waistcoats or none, a minority of dark jackets, overalls (leaf 149), long aprons over shirts
(leaves 112, 164, 296), no striped shirt that I could identify.

### 2.2 Recommended State B shares and outfit split

Targets for the realised shares of a state's crowd (as the crowd agent did in r32), not for any man.

| Class (target share) | Outfits | Recommended weight | Current B |
|---|---|---|---|
| shirt sleeves 0.58 (56 % + the light long coats, which have no piece) | `shirt_braces` | 0.26 | 0.27 |
| | `shirt_apron` (long apron) | 0.28 | 0.22 |
| | `stripe_bib_apron` | 0.02 | 0.03 |
| | `stripe_rolled` | 0.02 | 0.02 |
| jackets 0.28 | `jacket` | 0.26 | 0.30 |
| | `jacket_apron` (waist apron) | 0.02 | 0.04 |
| waistcoat 0.08 | `waistcoat_rolled` | 0.07 | 0.04 |
| | `waistcoat_apron` (waist apron) | 0.01 | 0.03 |
| overalls 0.06 | `overalls` | 0.06 | 0.05 |
| **long aprons** (target 0.32 = 34 of 107) | `shirt_apron` + stripes | 0.32 | 0.27 |
| **waist aprons** (target 0.03 = 3 of 107) | `jacket_apron` + `waistcoat_apron` | 0.03 | 0.07 |

- The striped outfits (0.04 together) have **no non-scored evidence**: no striped shirt was
  recorded in the r34 count or seen in my spot check. They came from R001. Keep at most 0.04 as
  `estimate` ("plausible, not evidence"), or move them to `shirt_apron`.
- **Dark long aprons.** 11 of the 34 long aprons print dark. `char_style.APRON` holds only light and
  mid canvas tones (`#8a826f` to `#c9c6bc`). A dark long apron (leather or dark duck) is a palette
  gap for the crowd agent, about a third of the long aprons. Not tuned to any view.
- The current B weights are close to these targets (every class within 0.06). The change is a
  re-sourcing more than a visual change.
- `OUTFIT_RANGES_B` (hist_r18) is to be retired. If ranges are still wanted, use the Wilson
  intervals in 2.1.

### 2.3 State A (September 1913)

**Estimate: no non-scored evidence.** No non-scored photograph of September 1913 with legible men
was found (`caps_posture_count.md` section 2; the 1913 American Machinist images S143 p.442 and
S144 p.314 show no men; I did not find others locally). The current State A weights (jacket 0.59,
waistcoat_apron 0.13, ...) come from R001 and R108, both scored. Recommendation: State A takes the
State B shares of 2.2, marked `estimate` (same workforce seven months earlier; low).

Context, not used as a number: at the A/B boundary (winter 1913/14) the r34 count found 5 of 6
legible men in jackets (S001 leaves 26 and 104, LoC print 197), and the S001 plates of spring 1914
are themselves winter-to-spring photographs. September is a warm month in Detroit, so a higher
jacket share for A is not supported by season either. No source measures it.

### 2.4 Pooled weights

`OUTFITS[*].weight` (used when no state is given) take the State B shares of 2.2.

## 3. `PLATE_COUNT`

It is a table of the eight scored plates (crowd pass 8). It is cited as the basis of: the pooled
outfit weights (section 2.4), `MOUSTACHE_P` (section 4), the apron share "about a quarter" in the
`APRON` comment (non-scored: 35 %, section 2.1), and the work-shirt palette of crowd pass 8 (already
re-checked against the non-scored shirt-tone count by crowd r34). Recommendation: no code reads it
as a weight source any more once sections 2 and 4 are applied. Retire it: delete it, or keep it
under a name such as `SCORED_PLATE_COUNT_RETIRED` with the comment "not a source (D082)", so no later
agent cites it. Its non-scored replacements are the r34 garment and shirt-tone count, the hist-caps
headwear and posture count, and the face count of section 4.

## 4. `MOUSTACHE_P` (and beards)

### 4.1 Method

By eye, faces only where the upper lip can be judged (frontal, three-quarter, or clear profile;
near men). A face is counted "moustache", "clean", or left out as unreadable; a dark upper lip
in shadow was left out, not guessed. S001 faces were checked at 1.6x to 3.8x enlargement; the LoC
plates at full resolution or 1.45x to 1.9x. Women and boys were not counted. Each call is low
confidence: at S001's 150 ppi halftone a near face is 30-60 px, and a thin or fair moustache can
be missed (this biases the S001 count down); a dark shadowed lip can read as a moustache (biases up).

### 4.2 Counts

S001, non-scored photographs, spring to October 1914:

| Id | Printed page (leaf), subject | Date | Faces read | Moustache |
|---|---|---|---|---|
| L136a | p.113 upper (136), first operations motor assembling (R029) | spring 1914 | 3 | 1 |
| L136b | p.113 lower (136), op 10 (R030) | spring 1914 | 1 | 0 |
| L134 | p.111 (134), transmission casings (R028), intern 300-ppi scan | spring 1914 | 1 | 1 |
| L142 | p.119 (142), op 35 | spring 1914 | 1 | 1 |
| L144 | p.121 (144), op 58 | spring 1914 | 3 | 3 |
| L149 | p.126 (149), cylinder-bore finish (R032) | 1914 | 2 | 0 |
| L171b | p.148 lower (171), filling radiator (R016) | spring 1914 | 1 | 0 |
| L048 | p.25 (48), special tools, semi-skilled tenders | 1914 | 2 | 0 |
| L112 | p.89 (112), lathe, turn trunnion | 1914 | 3 | 1 |
| L223 | p.200 (223), finish-straightening crank shafts | 1914 (B?) | 2 | 0 |
| L296 | p.273 (296), thrust washers | Oct 1914 (post-B) | 5 | 2 |
| **S001 total** | 11 photographs | | **24** | **9 (38 %)** |

Viewed with no readable face: leaves 27, 62, 164 (both photographs). Wilson 90 %: 23-54 %.
Spring-1914 core (without L296, L223): 7 of 17. Without L144, which alone has 3 of 3: 6 of 21 (29 %).

LoC "4 o'clock shift" (S302), Manchester Avenue, summer 1915-1917 (post-B):

| Id | Faces read | Moustache |
|---|---|---|
| R053 (det.4a25685), foreground street, south sidewalk, kerb group | 34 | 4 |
| R054 (det.4a25683), kerb and street | 21 | 1 |
| **total** | **55** | **5 (9 %)** |

Wilson 90 %: 5-18 %.

**Beards:** no full beard on any of the 79 readable faces (under 3.3 %, Wilson 90 % upper bound).

### 4.3 Reading and recommendation

The two samples disagree (logged as conflict C1). Reasons that can be named:
- **Date.** The street plates are one to three years after State B; the moustache was going out of
  fashion among young American men in those years. Not measured here.
- **Who is near the camera.** S001's near men are often older skilled men or posed operators
  (L144, L112, L296 have greying, moustached men); the shift crowd that faces the camera at the kerb
  is mostly young.
- **Small n.** 9 of 24 in eleven photographs; one photograph (L144) moves the share by 9 points.

Recommendation: **`MOUSTACHE_P` = 0.30 in both states**, range 0.10 to 0.45, `estimate` from these
counts, confidence low. It weights the same-year S001 interiors above the later street plates, and
it lies inside the S001 interval and above the street interval. State A: same value (`estimate`);
no 1913 face count exists. Beards: keep none.

## 5. Skin tones

### 5.1 What the current values rest on

- **Weights** 3, 4, 4, 3, 1.2, 0.6 (19, 25, 25, 19, 7.6, 3.8 %): `estimate`, "a largely
  European-born workforce; darkest tones rare". No plate is cited for the weights.
- **Colours**: light pass 10 multiplied blue by 1.5 and green by 1.5^0.5, choosing the factor with
  the least rms against the **R001 and R108 face greys**. That fit is the scored-plate derivation.

### 5.2 Workforce composition, 1913/14 (text and statistics)

| # | Finding | Date | Source | Confidence |
|---|---|---|---|---|
| W1 | Highland Park village had "a cosmopolitan population of about 20,000", listing Hungarians, Poles, Servians, Armenians, Bohemians, Russians, Jews, Roumanians, Bulgarians, Slavs, Italians, Croatians, Swedes, Norwegians, Austrians, Negroes, Irish, Scotch, English, Dutch, French, Germans, Danish, Welch, Spanish, Japanese, Greeks and Mexicans | "Feb. 14, 1914" | S001 pp.22-23 (leaves 43-44), page image | high for the text; it describes the village, not the plant |
| W2 | Ford printed its change-of-address notice for every employee in eight languages: English, Italian, German, Polish, Greek, Turkish, Russian and Roumanian | 1914 | S001 p.56 (leaf 79), page image | high |
| W3 | Foreign-born workers "came from twenty-two different national groups and numbered 9,109 persons, or 71 percent of the workforce"; "approximately 75 percent ... foreign born in 1914" | Jan 1914 (table, per secondary literature) | S164 (excerpt only, not read) | low |
| W4 | Shares by origin of the about 14,000 Highland Park workers: American-born 29 %, Poles 21 %, Russians 16 %, Romanians 6 %, Italians and Sicilians 5 %, Austro-Hungarians 5 % | "by 1914" | S163 | medium |
| W5 | The Henry Ford: "In 1914, Henry Ford hired Ford Motor Company's first African American employee, a former bricklayer named William Perry"; he came to Highland Park "In February 1914" and was put in the powerhouse | Feb 1914 | S372 | medium (museum narrative, archival basis not given) |
| W6 | "Just fifty African Americans worked in 1916 at Ford's flagship Highland Park plant" | 1916 | S165 (excerpt only) | low-medium |
| W7 | 1,675 Black workers at Ford by the end of World War I | c.1918-19 | S373 | medium |
| W8 | Detroit's Black population in 1910: 5,741 of 465,766 (1.23 %) | 1910 census | S374 (secondary table) | medium |

Not found: a Ford count of Black employees for 1913 or the first half of 1914; the January 1914
nationality table itself (S164 not read). Lead not followed: The Henry Ford holds Sociological
Department tables "Language and Citizenship of Ford Motor Company Employees, According to
Nationality, as of January 12th, 1917" (S375); the figures are only in a page image, not read.

### 5.3 Reading

- **State A (September 1913):** by W5 Ford had **no** African American employee before February
  1914; the labour pool (W8) was about 1 % Black. Share of Black men on the shop floor: 0.
- **State B (April 1914):** a handful at most (W5: one man, in the powerhouse, outside our shops;
  W6: fifty in 1916 in a much larger workforce). Share: under 0.5 %, effectively 0 in our slices.
- The workforce is three-quarters foreign-born, mostly from eastern and central Europe (Poles,
  Russians including Jews, Romanians, Austro-Hungarians), with Italians and Sicilians about 5 %
  and smaller Greek, Turkish-speaking, Armenian and Syrian groups (W1, W2, W4). Skin colour cannot
  be read from nationality. These sources support a light-to-olive range with weathering, and no
  more than a trace of very dark tones.

### 5.4 Recommendation

**Colours (owner: lighting and materials).** Drop the light-pass-10 fit to the R001 and R108 face
greys. Derive the tone colours from measured skin reflectance instead: S326 (NIST, 100 subjects,
forearm) with the face factor of S327 (forehead and cheek about 0.8 of the inner arm in the blue),
as hist_r12 section 2 already tabulates (blue/red about 0.49 light, 0.44 medium, 0.31 dark;
red-band reflectance light 0.60, medium 0.54, dark 0.35, times about 0.8 for a face). A check of
the current palette against these, computed in this run from the sRGB values (linear red, as an
approximation to 649 nm reflectance):

| Tone | Linear R | B/R | Nearest S326 group (with face factor 0.8: light 0.48, medium 0.43, dark 0.28) |
|---|---|---|---|
| `#c4a295` | 0.55 | 0.54 | lighter than light |
| `#bb9887` | 0.50 | 0.49 | light |
| `#ad8b79` | 0.42 | 0.46 | medium |
| `#9a7a67` | 0.32 | 0.42 | between medium and dark (weathered medium) |
| `#7e6145` | 0.21 | 0.29 | dark |
| `#5a4537` | 0.10 | 0.37 | **darker than any of the 100 measured subjects** (minimum forearm red 0.262, so about 0.21 as a face, 0.16 with the weathered factor 0.6) |

The first five tones lie in or near the measured range (the B/R of the light tones match S326
well, as hist_r12 found). The sixth tone is outside it.

**Weights (both states):** 3, 4, 4, 3, 0.85, 0.08, that is about **20 / 27 / 27 / 20 / 5.5 / 0.5 %**.
- Tones 1 to 4 carry the European-born workforce (W3, W4), with weathering.
- Tone 5 (`#7e6145`, dark) at about 5 %: the darkest weathered olive faces (Italians, Sicilians,
  Greeks, Syrians, Armenians, about 5-10 % of the men, W1, W2, W4, plus sun-weathered men of any
  origin). This is an `estimate`; nationality does not give a skin tone.
- Tone 6 (`#5a4537`) at 0.5 % or less, or removed. Its colour is darker than any measured
  sitter in S326, and the Black share of the shop floor was 0 (A) or under 0.5 % (B), W5-W8.

Confidence low: the shares are an estimate tied to workforce statistics, not a count of faces.
I did not count skin tone on photographs; an orthochromatic halftone does not allow it.

## 6. `COAT_TONE_MAX`

### 6.1 Current basis

Neighbouring men's dark coats print at 1.4 to 1.6 times one another on R001 (grey 30.7 / 21.8 / 18.7)
and R108 (73 against 49). Uniform in log over [1/1.22, 1.22], so two men drawing the same palette
tone differ by up to 1.22^2 = 1.49.

### 6.2 Non-scored measurement

Same method as crowd r29: mean grey of a 19 x 19 px patch (about 3 mm of the printed page,
several halftone cells) on the dark upper garment of men standing side by side in one
photograph, on the 150-ppi S001 page images, lighting not separated. Patch positions checked on an
overlay; patches that fell on a face, a sleeve or a garment edge were discarded (3 of 12).

| Photograph | Pair (dark garments) | Greys | Ratio |
|---|---|---|---|
| S001 p.113 upper (leaf 136, R029) | left man's jersey / right capped man's coat | 40.9 / 27.8 | 1.47 |
| S001 p.200 (leaf 223) | second man's coat / hammer man's coat | 57.0 / 39.9 | 1.43 |
| S001 p.39 (leaf 62) | right man's coat / left man's coat | 50.7 / 40.0 | 1.27 |
| S001 p.273 (leaf 296, post-B) | left man's coat / centre man's dark top | 41.9 / 31.8 | 1.32 |
| S001 p.273 (leaf 296), not used | near man's waistcoat / centre man's top: the near man stands much closer to the flash | 62.2 / 31.8 | (1.96) |

Discarded: leaf 136 man 3 (patch on his head), leaf 223 near man (patch across sleeve and waistcoat,
sd 29), leaf 62 waistcoat man (patch on a white sleeve, sd 39).

### 6.3 Recommendation

Neighbouring dark garments in non-scored S001 plates print at **1.27 to 1.47** times one another
(4 pairs, median about 1.38). The model's spread among men of one palette tone reaches 1.49, and
the palette's own jacket tones add to it. **Keep `COAT_TONE_MAX` = 1.22**, with the source changed
from R001/R108 to this measurement. The data would also support a value down to about 1.13
(1.27^0.5); 1.22 covers the largest measured pair. Confidence low: lighting and distance to the
flash are not separated, and the halftone ink compresses the darks (a print grey ratio is not an
albedo ratio). The same limits applied to the old R108 reading.

## 7. `postureRule.h27`

The rule applies to State A men at the 27 in magneto rail. It sets the bent men (v0, v2) turned
-25 deg downstream, and the upright man (v1) turned +20 deg upstream and set 0.13 m further back
(lean -6 deg). The pattern is one upright in three. Its source is "plates R001 and R108 read by eye".

**Non-scored evidence: none.**
- No non-scored photograph of the 1913 magneto line, or of any 1913 line with legible men, was
  found locally (section 2.3). The two magneto photographs of State A hardware are R001 and R108,
  both scored.
- S001 p.111 (leaf 134, page image) gives the low rail ("built 8 inches lower than it should have
  been"; correct height 35 in) and the stoop ("A stooping posture very soon tires the workman").
  It describes no turn, no set-back and no share of upright men. The stoop itself already follows
  from the sourced rail height (D196 ruling 4; crowd r34 measured median trunk lean 31.8 deg at h27).
- The non-scored posture count of spring 1914 (benches and sub-lines: upright 0.50, shallow lean
  0.41, deep lean 0.08) is for lines at the corrected height. It cannot be carried to the 27 in rail.

**Recommendation:** keep the values. Change the source to `estimate: no non-scored evidence`, with
this reasoning:
- (a) The bend at the rail follows from S001 p.111 geometry.
- (b) The turn magnitudes and set-backs were already bounded by measured neighbour interpenetration
  and hand reach (`crowd_stagger.json` notes: -25 to -28 deg and 0.10-0.25 m chosen on scans).
- (c) Only the direction of the turn and the one-in-three upright pattern came from the plates.
  These two remain unsupported by any non-scored source.

An alternative, also an estimate, is to drop the turns (0 deg) and keep the geometry-driven bend.
The neighbour scans of 2026-12-10 found more interpenetration at 0 deg (91 pairs of 144) than at
-28 deg (79). That is a collision reason for some turn, not a historical one. Ruling for the chief
architect; confidence low either way.

## 8. Conflicts for the decision log

- **C1, moustache share.** S001 near faces, 1914 interiors: 9 of 24 (38 %). LoC shift plates
  (S302), 1915-17 street: 5 of 55 (9 %). Both are by eye on non-scored photographs. My resolution is
  0.30 (section 4.3); the chief architect may prefer either sample.
- **C2, first Black employee.** The Henry Ford (S372) says Ford's first African American employee
  was hired in February 1914. S001 pp.22-23 lists "Negroes" in the village population of February
  1914. That is not a contradiction: the list is the village, not the plant. But the museum's
  "first" claim has no archival citation in what I read, and S165 gives fifty in 1916. For State A
  the two readings give 0 or "a very few"; both round to 0 in the crowd.
- **C3, foreign-born share.** 71 % (S164 excerpt, 9,109 persons, January 1914 table) against "approximately 75
  percent" in 1914 (S164 excerpt, ch. 7) and "three quarters" (Abell, quoted in S163). This does not
  matter for the crowd.
- **C4, apron share.** Non-scored 35 % (37 of 107) against the `APRON` comment "about a quarter
  (`PLATE_COUNT`)". Resolution: 0.35, of which 0.32 long and 0.03 waist.
- **C5, palette gaps found.** Dark long aprons (11 of 34 long aprons) have no palette entry.
  Skin tone `#5a4537` is darker than any S326 subject. Striped shirts have no non-scored evidence.

## 9. Rights

- S001, S143, S144, S147: US public domain (recorded).
- S302 (LoC Detroit Publishing Co.): no known restrictions (recorded). Used for viewing only;
  nothing added to the repository.
- S163, S164, S165, S372, S373: copyrighted text. Cited and paraphrased, quotes under 25 words.
- S374: Wikipedia table, CC BY-SA; facts only.
- S375: The Henry Ford, not viewed.
