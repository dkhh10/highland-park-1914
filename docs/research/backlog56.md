# Historian backlog 56: shaft speeds, wall finish, Bennett's "best light", glass dirt, plate makers, cap sizes

Historian, branch `hist-backlog56`, 2026-12-21. Documents only: no code, render, bake, GPU or browser automation.
Sources for D236 r5, the D238 addendum and D242 r3.

**Rules kept.**
- No matched check-4 plate (R001-R004, R108, R110-R112) was opened. No tone was read from any photograph.
- `eval_private/`, `docs/predictions/`, `kpi_evidence_chassis.md` and `d001_evidence.md` were not read or grepped.
- Nothing was downloaded into the repository. Archive.org text and page images were read in the session scratchpad.
- "Page image" means I read the printed page. "OCR" means I read only the text layer.
- Guardrail 1: each value below stands on its own source. No value was chosen for its effect on any output.
  Where a value changes a render, the direction is not stated, because it was not used.

**Ledger.** New ids S407-S413, plus additions to S001, S142, S320, S382 and S393. All are under "Added by historian
hist-backlog56" in `docs/sources.md`.

**Local copy gap.** `docs/reference/S001/raw/*.pdf` is not in this worktree. Only `S001_pages.txt` (OCR) is here.
The S001 items below are OCR only.

## 1. Line-shaft and belt speeds

### 1.1 Highland Park itself

| Fact | Source | Date | Confidence |
|---|---|---|---|
| Power went to the machines by line shafts and belts, in groups, each group driven by an electric motor. The shafts ran lengthwise or crosswise, as the tool layout required. | S142 Colvin, Am. Mach. 38, p.761, leaf 888 (OCR): "Power distribution is by line shaft and belting, divided into groups, of course, and driven by electric motors with current from direct-connected generators on the gas-engine shaft." | early 1913 | high (wording) |
| The shop practice was overhead countershafts with belt-driven machine tools. | S001 pp.405-406 (already ledgered; `architecture.md`) | 1914-15 | high |
| One machine-level speed: Celfor drills in the front-axle department ran at 430 rpm. This is a spindle speed, not a shaft speed. | S001 about p.175, leaf 198 (OCR; printed page not verified) | 1914 | medium |
| Line-shaft or countershaft rpm at Highland Park | **not found** | | |

**Where I searched without finding a speed:**
- S001 OCR, all pages, for "revolution", "r.p.m.", "per minute", "line shaft", "countershaft" and "belt".
- American Machinist vols. 38 and 39 (1913). I read the full OCR text of every page that names Ford.
- Archive.org full-text search, three queries for Ford, Highland Park, line shafts, group drive and induction motors.
  I found Electrical Review and Electrical World items on Ford, with no Highland Park shaft speed.
- Power (6 Aug 1918, p.1) says the Highland Park power plant was "described in previous issues". Those issues were
  not read. They are the best remaining candidate, together with Power 1915-1917 and Electrical World 1914-1916.
- No 1914 edition of Machinery's Handbook is on archive.org. HathiTrust full-text search refused automated access
  (HTTP 403).

### 1.2 Period practice, 1910-1914

| Quantity | Value | Source | Confidence |
|---|---|---|---|
| Speed of machine-shop line shafts | **120 to 240 rpm** ("SPEED OF SHAFTING. — Machine shops 120 to 240; Wood-working 250 to 300; Cotton and woollen mills 300 to 400"; the preceding sentence gives the unit, revolutions per minute) | S407 Kent, 8th ed. 1910, p.1109, scan leaf n1156 (page image) | high (wording) |
| Group-drive line shafting, 2 1/2 to 3 in, bearings 8 to 10 ft | **150 to 200 rpm** ("Friction load of 2 1/2 to 3-inch shafting, with bearings 8 to 10 feet and running at 150 to 200 revolutions per minute, is about 1 horse-power for every 30 feet of shafting") | S408 Colvin and Stanley, 2nd ed. 1914, p.441, scan leaf n470 (page image) | high (wording) |
| Belt speed "for maximum economy" | **4000 to 4500 ft per minute**. Kent gives this in his summary of Taylor's belting rules, which were derived from heavy main and machine belts. It is not stated as ordinary practice. | S407 p.1121, leaf n1168 (page image) | high (wording), low (as typical shop practice) |
| Typical belt speed on a machine-shop line shaft | **not found as a printed figure.** It follows from rpm x pulley circumference. | | |

Colvin co-wrote S408. He is the American Machinist editor who studied Highland Park in 1913 (S142-S145). His book is
general practice, not a Ford statement.

### 1.3 Recommended inputs

| Input | Value | Range | Basis | Mark |
|---|---|---|---|---|
| Main line-shaft speed, machine shop | **175 rpm** | 120-240 | S408 150-200 (2 1/2-3 in group-drive shafting, the type the plates show); S407 120-240 | `estimate` (period practice, not a Ford figure); confidence medium for the range, low for the point |
| Countershaft speed | **not sourced.** It depends on the machine and is set by the pulley ratio. A sourced line-shaft rpm and the modelled pulley diameters give a countershaft rpm by arithmetic only. | | | gap |
| Belt surface speed | **arithmetic, not a source**: v (ft/min) = pi x D (in) / 12 x rpm. At 175 rpm, the model's d24 and d36 line-shaft pulleys give about 1,100 and 1,650 ft/min (range 750-2,260 over 120-240 rpm). | | S407, S408 for rpm; pulley diameters from `mach_detail.md` | `estimate` |

**Conflicts with the model (for the decision log).**
- `build_magneto.py` has "about 70 rpm", marked "not sourced". That is below both period ranges (120-240 and
  150-200).
- `exposure_regime_per_plate.md` §2.1 assumed 120-250 rpm for its wheel test. That fits S407 and S408, so its
  conclusion stands: R001's wheel was at rest.

## 2. Finish of the brick faces around the south-east block

| Fact | Source | Confidence |
|---|---|---|
| Finish (bare, painted, whitewashed, dado) of the Manchester wing north face, the John R building west face or the craneway bands, seen from inside the shop | **not found** | |
| The John R building (Factory H, about 1911) is reinforced concrete "faced with red brick", with "continuous piers and courses of concrete slab construction" and steel sash. This describes its street faces. | S004 via `architecture.md` §1 | medium |
| Factory walls generally have "about 75 per cent of glass" | S001 p.24 (already ledgered) | high |
| Period US norm: walls and ceilings should be "cleaned and painted a light color". "In all labor codes and factory laws" owners must limewash at intervals ordered by inspectors. | S409 Price 1914, OCR, page not verified | medium (wording) |
| US law in 1914: "Most American states have only the most indefinite legal provisions for general cleanliness ... Indiana and New York require factories to be limewashed when conducive to health or cleanliness". Michigan is not named. | S409 p.508, leaf n532 (page image) | high (wording); low as evidence about Michigan (argument from omission) |
| Ford, 1922: about 700 men keep the shops clean and "all of the paint fresh"; "The dark corners which invite expectoration are painted white." | S120 (already ledgered) | not evidence for 1913-14 |

**Where I searched:**
- S001 OCR for whitewash, paint, painted and white. These hits are all about parts, paper forms or the paint shop.
- Archive.org full-text search, four queries combining Ford or Highland Park with whitewash, "painted white" or white
  enamel.
- Archive.org catalogue for Ford Factory Facts and Ford Times 1913-15. Neither is on archive.org.
- The photo index, for unmatched S001 plates of the south-east block that show a wall face. None was found:
  leaves 134-154 show benches, lines and trucks; leaf 154 was viewed and shows no wall.

**Reading.** No source fixes the finish of these faces. Two things bear on the model:
1. If these faces were built as street faces of four-storey buildings, they were red brick between concrete piers,
   with large steel sash. They would not be continuous plain brick walls. Which of these faces the one-storey shop
   was built against, and whether their sash was kept, is not settled in what I read (D235's "blank or borrowed-light
   wall"). This is a geometry question to check before any finish value.
2. Michigan had no legal duty to limewash (S409, from omission). Ford's own white-paint statement dates from 1922.

**Recommended input.**
- Wall above the dado: **no change, still unsourced.** 0.40 stays, and so does the dado itself (S147 shows a dark band
  on columns in 1915, not on these walls).
- If a sourced alternative is wanted, red brick is a material fact (S004), but its reflectance has no period source.
  The value would be `estimate`.
- Confidence: none for the finish.

**Gaps.**
- Michigan Department of Labor annual reports 1912-1914 (archive.org has the 1909 and 1910 volumes): factory
  inspection orders.
- THF construction photographs of the 1911-12 infill.
- Factory Facts 1915 on HathiTrust (S147, refused automated access).

## 3. Bennett's "best light" (D236 caveat)

**Answer: Bennett's base is a fine, clear day at midday between 31 May and 10 July, in England. It is not overcast.
Weather is a separate multiplier. The D236 caveat is triggered, so the season factor must be redone.**

| Fact | Source | Confidence |
|---|---|---|
| "These exposures, being correct for the best possible light in June, must be multiplied by the figures obtained from the graph (called 'Table II.')" | S320 Cassell 1911, p.231, scan `cassellscyclopae00jone` leaf n258 (page image) | high |
| Table III, "Value of daylight throughout the year": time multipliers by hour and date. At **noon**: 31 May-10 Jul 1; 20 May and 20 Jul 1; 5 May and 5 Aug 1; 20 Apr and 20 Aug 1 1/4; 5 Apr and 5 Sep 1 1/4; 20 Mar and 20 Sep 1 1/2; 5 Mar and 5 Oct 2; 20 Feb and 20 Oct 2 1/2; 5 Feb and Nov 2 1/2 (header printed "Feb. 5 & Nov. 20"); 20 Jan and 20 Nov 3; 5 Jan to 5 Dec 4. At **10 a.m. or 2 p.m.**, same columns: 1, 1 1/4, 1 1/4, 1 1/2, 2, 2, 3, 4, 4, 5, 6. At **9 a.m. or 3 p.m.**: 1 1/4, 1 1/2, 1 1/2, 2, 2 1/2, 3, 4, 5, 8, 10, 12. | S320 p.231 (page image, table read on a full-resolution crop) | high (numbers) |
| "This daylight table disregards the effect of the weather. When the light shows any appreciable departure from the best for the time of year, the exposure should be multiplied by 2; if the weather is dull, multiply by 3; and if very dull or gloomy, by 4 or 5." | S320 p.231 (page image) | high |
| Method: "Subject x Time value x Weather x Lens aperture". Worked example (1): "September 14, 2 p.m., a fine, clear day", Weather **1**, time value 2. Example (2): "April 17, 10.30 a.m., slightly dull [2]", time value 1 1/2. | S320 p.232, leaf n259 (page image) | high |
| A meter (Wynne, Watkins) may replace Tables II/III and the weather factor | S320 p.232 (page image) | high |

**Watkins, Wynne and Burroughs Wellcome** were not read beyond Cassell's account of the Wynne and Watkins meters on
p.232. Meters measure the actual light, so they need no assumed sky. The catalogue has Watkins Bee meter instructions
(14th ed., 1917), but they were not opened.

**What this changes in D236 r1.** D236 assumed the base meant an overcast June midday, and it took the season ratio
from S384's overcast tables. Under Bennett's own rules, a plate's factor is:

  time value (Table III, by date and hour) x weather factor (1 fine and clear; 2 appreciable departure; 3 dull;
  4-5 very dull)

Table III is for England, about 51.5 deg N. Detroit is at 42.4 deg N, so the sun stands higher on the same date. One
way to transfer it is to match Detroit's sun altitude at 10:00 to the English noon column with the same altitude. My
noon altitudes for London are arithmetic: 20 Apr about 50 deg, 5 Apr about 45 deg, 20 Mar about 38 deg, 5 Mar about
33 deg, 20 Jan about 20 deg. This transfer is an `estimate`.

| Plate (date range from D236) | Table III at 10 a.m. as printed (England) | Altitude-matched (Detroit 10:00 sun, from exposure_regime §3) | Weather |
|---|---|---|---|
| R001, Apr-May 1913 | 1 1/4-2 | 1-1 1/4 (48-52 deg) | unknown |
| R108, cold month 1913/14 | 3-6 (Oct-Jan) | about 2 1/2-3 (mid-Jan 21 deg) up to 1-1 1/4 (May) | unknown |
| State B, Mar-Jun 1914 (R002-R004, R110-R112) | 1-3 (3 on 5 Mar, 2 on 20 Mar-5 Apr, 1 1/2 on 20 Apr, 1 1/4 in May) | 1-2 (1 Mar 33 deg gives 2; 15 Apr 48 deg gives 1 1/4) | unknown |
| State A date, Sep 1913 (no plate) | 2 | about 1 1/4-1 1/2 (15 Sep, about 42 deg) | unknown |

**Recommended input** (`estimate`; each part stands on its own source):
- **Time value:** use Table III per plate date at 10:00. Either take it as printed, or transfer it by sun altitude.
  Using one method for all plates is a chief-architect choice. Hour stays unknown (D236).
- **Weather factor: 3** (range 2-5), as Bennett's "dull". This is not chosen for its effect. The sky on the plates
  cannot be read (D236). The model's own sky input is the CIE overcast sky (D235, supported by S384), and
  Bennett's word for an overcast sky is "dull". If the bake's sky input ever changes, this factor follows it.
- Confidence: high that the base is fine, clear weather (the text is explicit). Low for the transfer to Detroit.

**Conflict for the decision log.** Bennett's base (fine and clear, S320 pp.231-232) against the D236 r1 assumption
(overcast). Resolution belongs to the chief architect. The evidence supports redoing the factor as above.

## 4. Period dirt factor for roof glazing

| Figure | Value (transmission kept) | Source | Date | Confidence |
|---|---|---|---|---|
| Glass "covered with dust": "about 30 per cent of light is lost". "Very dirty": "72 per cent". | **0.70** dusty; **0.28** very dirty | S409 Price, The Modern Factory (1914), p.249, leaf n273 (page image); footnote "Nussbaum: Leitfaden der Hygiene" (secondary; Nussbaum not read) | 1914 (US book, German figure) | medium (wording); low (method unknown) |
| City of London offices, windows cleaned every two months: two months' dirt "actually diminished the illumination in the room by about 25 per cent" | **0.75** (vertical windows, 2 months) | S410 A. Blok, in discussion, The Illuminating Engineer (London) 16 nos.4-5 (Apr-May 1923), p.119, leaf n38 (page image) | 1923 | medium |
| Same discussion: for "many large factories, having very extensive areas of glass", nobody could yet state the loss from dirty glass. A speaker asks for a limit at which cleaning becomes essential. | qualitative | S410 p.119 | 1923 | high (that no factory figure existed) |
| Dirty skylights: "50 per cent of their efficiency is lost; that means they must be gone over about once each week" | **0.50** (an assertion, not a measurement) | S411 Hospital Management 16 no.3 (Sep 1923), "Dirty skylights cut efficiency" (OCR; page not identified) | 1923 | low |
| Foundry with dirty glass: mean daylight factor 0.38 % against 5.8 % elsewhere | not a glass factor (two different shops) | S385, S386 (ledgered) | 1913-18 | medium (qualitative) |

**Not found:**
- A measured transmission of dirty sloped factory glass, 1905-1925.
- Clewell 1913 (S330): read in full this time. His dirt figures are for lamp reflectors only, 40 per cent loss in
  14 weeks.
- Kimball and Hand 1922 (S384): no dirt figure.
- Archive.org full-text search, five queries.
- US Transactions of the IES 1906-1925 are not on archive.org under that title. HathiTrust refused access.
- Harrison and Anderson, and Luckiesh: not reached.

**Reading.**
- The period figures span 0.28-0.75.
- The one figure tied to a stated exposure (Blok) is for vertical glass cleaned every two months, in a city.
- The Price/Nussbaum pair separates "dusty" (0.70) from "very dirty" (0.28).
- Sawtooth glass at Highland Park slopes at about 70 deg, has a rough ribbed outer face (S402) and stood next to a
  coal-and-gas power house. Its cleaning interval is not known (D238).
- The period evidence agrees with the modern range D238 used (0.40-0.76). It also adds a lower period bound of 0.28
  for "very dirty".

**Recommended input** (`estimate`): dirt factor **0.60 unchanged**, range widened to **0.28-0.76**.
- The central value now has period support: it sits between the 1923 skylight assertion (0.50) and dusty glass
  (0.70).
- The low end is period-sourced (S409, "very dirty").
- Confidence: low (no measurement on Ford glass; cleaning interval unknown).

## 5. Who made the 1913-14 interior plates, and how

| Fact | Source | Date | Confidence |
|---|---|---|---|
| The American Machinist series of 1913 (S142-S145, incl. R057, R119, R120): photographs by Spooner & Wells for Fred H. Colvin. Catalogue entry, read: Accession 96, Box 3, letter from Colvin to R.H. Berry, Detroit Trust Co., 26 Nov 1926, "regarding photographs taken by Spooner & Wells of Ford Motor Company manufacturing for publication". | S412 THF research guide (web page, read 2026-12-21); S393 SNAC (still only a search summary; the site timed out twice, Firecrawl too) | 1913 (photos), 1926 (letter) | medium |
| No photo credit is printed in the 1913 Am. Mach. Ford articles | OCR of Am. Mach. 38 and 39, all pages naming Ford | 1913 | medium (OCR) |
| Spooner & Wells, Inc. was a New York commercial firm: "For publication or private orders. Developing, printing private orders", Broadway at 65th St. Credits on motor shows, races and the Jamestown Exposition 1906-1916 (Leslie's Weekly); "Photograph by Spooner & Wells, N. Y." (Outing, Jan 1910). | S413 Scientific American 96 no.7 (16 Feb 1907), classified ad (OCR; the street number is garbled, read "1461" in one copy and "1931" in another); Leslie's and Outing credits (full-text search highlights only) | 1906-1916 | medium (that the firm was in New York) |
| SNAC calls Spooner & Wells a Detroit firm. A Detroit Public Library stamp reportedly reads "1231 Woodward Ave., Detroit". | search summaries only; DPL refused access (HTTP 403) | | low |
| S001 1914 plates: Arnold did his own "photograph-taking" for the piston-and-rod chapter (p.104, R110-R112). The commutator chapter's pictures "are flash, actual work, no posing" (p.227). | S001 (already ledgered) | 1914 | high (wording) |
| Ford's own Photographic Department: in 1914 Henry Ford told A. B. Jewett of the Advertising Department "to acquire a camera and someone to operate it". It made films and stills. Before that, "the company employed various photographers and photographic firms". Named Ford photographers (undated): George Ebling, Joseph Farkas, Michael Malley, E.S. Purrington, William Stettler, C.E. Wagner. | S412 | 1914 onward | medium (archive's own summary) |
| R001 (NARA 1633486, THF "April 1913"): maker not recorded | S103, S107 (ledgered) | | |
| Flash, plate, stop or shutter practice of any of these makers | **not found** | | |

**Candidates, unread:**
- THF Acc. 75, Box 10, Folder 6, "Information Regarding Materials Used by the Photographic Department, 9-30-1919".
  This would document plates and flash materials, but for 1919.
- Acc. 96, Box 11, interview with A.B. Jewett.
- Acc. 1481, C.E. Wagner collection (bulk 1915-1929).
- The SNAC/THF Spooner & Wells finding aid.

**Conflict for the decision log.** Spooner & Wells' base: Detroit (SNAC, per summary) against New York (period credits
and the 1907 ad). It may have had a Detroit branch. This does not change any model value.

**Recommended input:** none. Practice stays as ledgered (S367, S368). No plate maker is documented to have used a
particular flash method.

## 6. Men's cap and hat sizes, 1912

| Fact | Source | Confidence |
|---|---|---|
| Hat size against head circumference ("Measures Around Head, Inches"): 6 3/8 = 19 3/4; 6 1/2 = 20 1/4; 6 5/8 = 20 5/8; 6 3/4 = 21; 6 7/8 = 21 3/8; 7 = 21 3/4; 7 1/8 = 22 1/8; 7 1/4 = 22 1/2; 7 3/8 = 22 7/8; 7 1/2 = 23 1/4; 7 5/8 = 23 3/4; 7 3/4 = 24 1/4. "Men's sizes, 6 3/4 to 7 3/4." | S382 Sears Catalog 124 (1912), measurement blank, scan leaf n3, unnumbered (page image, read on a full-resolution crop) | high |
| Men's summer caps, "English golf style" in three shape grades: "Full", "Extra full shape" and "Extra large shape". An engineers' all-leather cap with "Large visor". A leather yacht cap. All in sizes 6 3/4 to 7 3/4. **No crown diameter or visor depth is printed.** | S382 p.343, leaf n350 (page image) | high (wording) |
| Felt hats: derbies with crowns 5-5 1/2 in high and brims 2-2 1/8 in (sizes 6 3/4-7 1/2 or 7 3/4). Soft felts: crowns 4 1/2-6 1/4 in high, brims 2 5/8-4 in. Examples: "Fedora or Tourist Style", crown 5 5/8 in, bound-edge brim 2 3/4 in; Army, crown 5 3/4 in, brim 3 in. | S382 p.342, leaf n349 (page image) | high |
| The share of men in each size | **not found** | |
| Cap visor depth, crown overhang | **not found** (Sears 1912 p.343; one full-text query; no hatters' trade journal reached) | |

**Recommended inputs** (all `estimate` unless marked):
- **Cap and hat headband circumference per man: 21 to 24 1/4 in (53.3-61.6 cm)**, sizes 6 3/4-7 3/4. Sourced range.
  The distribution within it is not sourced.
- **Crown fullness:** at least three grades are sold under one size. Per-man variation in crown overhang is
  supported. Its amount is not.
- **Felt hats:** crown height 4 1/2-6 1/4 in (11.4-15.9 cm); brim 2-4 in (5.1-10.2 cm); derby brim 2-2 1/8 in.
  Sourced ranges.
- **Visor depth:** unsourced. It stays on the audit list. The engravings on p.343 could give a ratio of visor to
  crown, but a catalogue engraving is a drawing, so any such ratio is `estimate`, low.

## 7. Conflicts and decisions for the chief architect

1. **Bennett's base light (D236 caveat).** The source says fine, clear weather, with a dull-weather factor of 3. The
   model assumes overcast. Evidence: §3. This affects the season factor per plate (D236 r1, D240).
2. **Line-shaft rpm.** The model has about 70 rpm, unsourced. Period practice is 120-240 rpm (S407) or 150-200 rpm
   (S408). No Ford figure exists.
3. **Spooner & Wells base.** New York (period credits) against Detroit (SNAC). No model effect.
4. **South-east block wall faces.** No finish source exists. Their construction (red brick between concrete piers
   with large sash, if built as street faces) may not match a plain wall with a dado. This needs a geometry check
   before any finish value.

## 8. Rights

- **US public domain:** S407 Kent 1910, S408 Colvin and Stanley 1914, S409 Price 1914, S410 The Illuminating
  Engineer 1923 (published in the US before 1931; UK author rights not checked, so cite briefly), S411 Hospital
  Management 1923, S413 Scientific American 1907 and Leslie's, S320 Cassell 1911, S382 Sears 1912.
- **Cite only:** S412 (The Henry Ford web page, copyright) and S393 (catalogue metadata).
- **Images:** no image was copied into the repository. Page images were viewed in the scratchpad only. No
  photograph's tone was read.
