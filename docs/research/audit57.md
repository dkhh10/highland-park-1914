# Historian audit 57: painted and broken panes, pane-to-pane dirt, pulley sizes, brick faces of the SE block

Historian, branch `hist-audit57`, 2026-12-22. Documents only. No code, render, bake, GPU, browser or scorer run.
This report answers the three backlog items left open by D230 r4, D238 r7, D242 r4, D238 addendum and D243
addendum 2.

**Rules kept.**
- I did not open any of the eight matched check-4 photographs (R001-R004, R108, R110-R112). Their files are S001
  leaves 40, 128, 130, 132 and 133, and NARA 1633486.
- I did not read or grep `eval_private/`, `docs/predictions/`, `kpi_evidence_chassis.md`, `d001_evidence.md` or
  `slice3_targets_proposal.md`.
- I read no tone value from any photograph. On unmatched photographs I only counted panes and named what each pane
  is: clear, painted out (opaque), missing, open ventilator, or obscured glass. D230 r4 and D223 r1 class these
  identity facts as G.
- Nothing was downloaded. Page images were cut from the local S001 JP2 archive
  (`docs/reference/S001/raw/`) and from local photographs, in the session scratchpad only. No image was added to
  the repository.
- Web: two Firecrawl searches, both for item 3 (do Sanborn maps exist for the site). No page was fetched.
- "Page image" means I read the printed page. "OCR" means I read the text layer only.

**Ledger.** New ids S414-S416, plus additions to S001, S004, S302, S303 and S304. All are under "Added by historian
hist-audit57" in `docs/sources.md`.

---

## 1. Painted-out and broken panes; pane-to-pane dirt (D230, D238 r7, D242 r4)

### 1.1 What the model has now (for reference; nothing here was changed)

`world/materials/library.json` on `light-glazing55`:
- `mat.env.glass_wired` (sawtooth roof): `panePainted` 0.035, `paneBroken` 0.015.
- `mat.env.glass_window` (craneway clerestory, John R upper-storey sash): 0.03 and 0.01.
- A painted pane is near-black and nearly opaque (`paintColor` [0.1, 0.1, 0.095], "black-out paint").
- A broken pane is an open hole with transmission 1.0.
- The pane-to-pane spread (`paneDirt`, `footDirt`, `sashColumnSpread`, streaks) is tagged `paneSpread55`,
  `estimate`, unsourced. Its own note says it was first set by eye from R108 and R006.

### 1.2 Method (D230 r4, D223 r1 and r2)

- **Allowed (G):** counting panes and naming each pane's state on unmatched photographs. A pane is painted out,
  missing or open (a ventilator), or it is not. That is an identity fact about the photographed moment.
- **Not taken (A, or unclear):**
  - any brightness or tone value per pane;
  - any spread of brightness from pane to pane;
  - anything at all from the eight matched plates.
  These are listed in §1.6 as questions for the lead.
- **Statistics.** When none of n panes shows a state, the one-sided 95 % upper bound on the share is about 3/n
  (the "rule of three"). This assumes panes are independent. Painted panes may come in clusters (a whole sash or a
  whole slope), and then the bound is too tight.

### 1.3 Sawtooth roof glass: no local photograph resolves single panes

| Plate (unmatched) | Date | What can be counted | Result |
|---|---|---|---|
| S001 p.285 upper, leaf 308 (R006), "Transmission and Magneto Assembling Line" | mid-late 1914, after State B (photo index) | About 40-50 near panes of the sawtooth glazing (my count, ±10). Each is about 15-25 px through the halftone screen. | No pane reads as clearly dark (painted out) among the lit ones. Missing panes cannot be told from clear ones against the sky. 0 of about 45: upper bound about 7 %. |
| S001 p.285 lower, leaf 308 (R006) | same | Glazing behind the chute frame. Bars are visible, panes are not. | Not countable. |
| S001 p.284, leaf 307 (R109), "Brake-Band Chute" (caption: "Installed, August, 1914") | Aug 1914 or later | Glazing is a light field behind the steel. | Not countable. |
| S001 p.420 upper, leaf 445 (R040) | 1914-15 | Sawtooth glazing at the top of the frame, about 600 px wide in all. | Not countable. |
| S147 Factory Facts (local spreads, about 1700 px a spread), pp.10-11, 28-29 | 1915-16 | Wall sash and flat roofs only; panes not resolved. | Not countable. |

**Result for the roof.** The shares of painted-out and broken panes in the sawtooth glass are **not established**.
- One unmatched plate (R006, after State B) is consistent with a painted share of 0 to about 7 %. That range
  includes the model's 3.5 %, so it neither supports nor rules out that figure.
- **Broken panes in wired glass.** S001 p.393 (leaf 418, page image), on the new buildings of 1914-15: "The
  craneway is roofed with wired glass so that in case of accident no glass can be dropped to craneway floor."
  - The stated reason for wired glass is that a broken pane stays in its sash.
  - The SE block's glass type is still an estimate (ribbed wire glass; D238 r3).
  - If that estimate holds, a broken roof pane would mostly be a cracked pane still in place, not an open hole. The
    model treats every broken pane as an open hole (transmission 1.0). See conflict K2.

### 1.4 Wall sash: unmatched photographs that resolve single panes

| Photograph (unmatched) | Building and face | Date | Panes counted (my count) | Painted out (opaque) | Missing | Other |
|---|---|---|---|---|---|---|
| R023, S304 (NARA print 917, 1824 x 1456) | John R building (Factory H), **east** facade, ground and second storey, the two near bays | spring 1914 (State B) | about 230 (±30), including about 40 panes in 7 open pivot ventilators | 0 | 0 | The **lowest row of the ground-storey sash** is obscured glass in both near bays (about 27 panes). It has a stippled surface and no reflection, unlike every pane above it. The second-storey sash has no such row. One possible crack (low confidence). |
| R045, S302 (LoC det 4a23964, 4720 x 3774) | Building A, Woodward front: 4 upper sash at 2.8x zoom, about 8 more at full scale; 4 ground-storey sash | 1911-13 (photo index) | about 390 in the four sash read at zoom (about 14 x 7 a sash) | 0 | 0 that I could identify | Every dark opening has a tilted ventilator sash in it, so each is a ventilator. A light vertical strip behind one pane is an object inside the room. In the ground storey the panes are dark, so a missing pane cannot be told from glass. |
| R018, S303 (LoC cph 3a21293, 1536 x 1223) | Window wall seen **from inside**, chassis run-off and test | late 1913 to early 1914 | about 50-60 against daylight | 0 dark panes | not decidable from inside | A dark field with a small bright window of 4 panes in the middle distance. It may be a wall with a window or a mostly painted sash. Not decidable; not counted. |

**Result for the wall sash.**
- On the faces I could read, no pane is painted out and none is missing:
  - R023 (State B): 0 of about 230, upper bound about 1.3 %;
  - R045: 0 of about 390, upper bound about 0.8 %;
  - R018: 0 of about 55, upper bound about 6 %.
- The model's `glass_window` has 3 % painted. That is above the R023 and R045 bounds for those faces. It is inside
  the R018 bound. See conflict K3.
- **Scope.** These are street faces of multi-storey buildings, mostly seen from outside. They are not the craneway
  clerestory or the party sash. A missing pane is hard to see from outside except where the glass reflects the
  sky.
- **New identity fact (G).** In spring 1914 the ground storey of the John R east facade had a lowest row of
  obscured, stippled glass (R023). This glass is translucent, not opaque. It is a different class from the model's
  "painted" panes. The environment builder may want it for the John R ground-storey sash.

### 1.5 Painting practice and pane-to-pane dirt: text evidence

| Fact | Source | Date | Confidence |
|---|---|---|---|
| Period practice of painting roof glass, not at Ford: "The southern slant of the skylight is painted with a thin coat of white, while the northern slant is left clear. This keeps out the direct sun rays and also aids greatly in the diffusion of light and the avoidance of injurious glare." | S414 American Machinist 39 no.7 (14 Aug 1913), p.292, leaf 297, "Modern One-Story Shop" (Wells Brothers Co. and Wiley & Russell Mfg. Co., Greenfield, Mass.) (OCR) | 1913 | high (wording, OCR); not Ford |
| Dirt on skylights in a mill district: dust "adheres so closely to the glass as to thwart any efforts to remove it by the ordinary method of cleaning"; one part oxalic acid to nine parts water, scrubbed, then hosed | S415 American Machinist 38 (30 Jan 1913), p.198, leaf 221, "Cleaning Skylights" (OCR) | 1913 | medium (OCR); Pittsburgh, not Ford |
| How often Ford cleaned or painted the shop glass in 1913-14; any Ford statement of painted, whitewashed or broken panes | **not found** | | |
| Any measured or stated spread of dirt from pane to pane, or a soot gradient towards the foot of a sash | **not found** | | |

**Where I searched (item 1):**
- S001 OCR, all leaves, for glass, window, skylight, pane, sash, glazed, paint, whitewash, broken, clean.
  - The hits are about new-building sash (pp.393-395), parts and the paint shop.
  - The only glazing fact is the wired-glass sentence in §1.3.
- American Machinist vols. 38-41 (1913-14), all local OCR, for skylight, sawtooth, roof glass, wire, ribbed or
  window glass and pane. I searched these together with paint, white, wash, clean, dirt, broken, blue, frost,
  replace, glare and sun. Results: the two items above, and one generic sentence on "comparatively small panes of
  glass, inexpensive to replace" (vol. 40, p.945, leaf 950, a trade-school article, OCR; not used).
- Local photographs: every unmatched plate in `docs/reference/photos/` that shows glazing (index entries checked).
  Also S001 leaves 166, 307, 308 and 445 at full JP2 resolution, and the local S147 spreads.

**Reading.**
1. **Colour of painted panes.** The one period practice found paints whole sun-facing slopes with a thin white,
   diffusing coat. It does not paint odd panes black. "Black-out" painting of windows is a wartime practice, later
   than 1914.
   - Highland Park's SE block glazing faced east and took forenoon sun (D086, `reflectance_and_glazing.md` §5). A
     white wash on its glass would have been the period remedy, if Ford used one.
   - No source says Ford did. The model's dark, opaque painted pane (`paintColor` 0.1) has no period support. See
     conflict K1.
2. **Pane-to-pane spread.** No source gives it. Two things are qualitative only:
   - S415 says mill dust can resist ordinary cleaning;
   - S409 (ledgered) separates "dusty" glass (×0.70) from "very dirty" glass (×0.28).
   Neither is a spread between panes of one sash. `paneSpread55` stays an unsourced `estimate`.
3. **Painted and broken shares.** Not established for the roof (§1.3). For the street faces of the multi-storey
   buildings they are at or near zero in 1911-14 (§1.4).

### 1.6 Questions for the lead (measurements not taken)

- **Q1.** May a pane-to-pane tone spread be read from unmatched photographs? D223 r2 lists unmatched photographs as
  a valid basis. D230 r4 speaks only of placements.
  - Reading tone on a halftone (R006) or on an over-exposed print (R018) measures the print as much as the glass.
  - I did not take it. If it is allowed, R018 (interior window wall, LoC print) is the only local candidate. Its
    panes are near saturation, so it can give only a lower bound on the spread.
- **Q2.** D238 r7 calls a painted pane an identity fact (G). D217 r2 says matched photographs never set targets.
  May the lead allow a count of painted or broken panes on R108 or the other matched plates, kept as a separate
  G record and not used as the share? I did not open them.
- **Q3.** Should the obscured lowest row on the John R ground storey (R023) be modelled? It is translucent, so it
  is not a "painted" pane. It is a fact about the John R building, not about the SE block roof.

---

## 2. Highland Park line-shaft and countershaft pulley sizes (D243 addendum 2)

**Item 2 came up empty.** I found no stated or drawn diameter of a Highland Park line-shaft or countershaft pulley
in any ledgered source I could read locally.

| Searched | Result |
|---|---|
| S001 OCR, all leaves: pulley, countershaft, counter-shaft, line shaft, shafting, belt, r.p.m., revolutions, sprocket, worm, horse-power | The only "pulley" hits are the Model T fan-belt pulley (a part), the safety chapter's "driving pulley of an emery wheel" and "belt and pulley guard" (pp.423-430, leaves 448-450, OCR, no sizes), and the belt of Ford's early steam road-carriage (p.11). No line-shaft or countershaft size. |
| S001 page images: leaves 307, 308 and 445 (shafting and belts shown) | Photographs only, no dimension. |
| S001 p.132, leaf 155: motor test blocks | Each motor under test is driven by a Westinghouse 20 hp DC motor "supported on a stand adapted to take the motor and hold the transmission shaft in line with the motor-armature shaft". That is a direct drive, with no pulley (OCR). |
| S001 pp.280-286, leaves 305-309: belts, chains, chutes | Conveyor belt sizes only, for example "192 feet long, 30 inches wide, speed 80 feet per minute" (p.284). It also says "It is of little use to give the conveyor belt and chain speeds because in each installation there is some consideration which fixes the speed" (p.286). |
| American Machinist 38-41, every leaf that names Ford (OCR) | S142 and S145, already ledgered: line shafting run lengthwise or crosswise in groups. No diameter, no speed. |

**Period practice found (not Ford, not chosen for any effect; OCR):** S416, American Machinist "Shop Equipment
News". These are machine makers' stated countershaft pulleys and speeds:
- American Milling Machine Co. plain miller: "dimensions of countershaft pulleys, 4x12 in.; speed of countershaft,
  100 to 175" (vol. 39, p.881, 20 Nov 1913). The order of the two figures is not stated.
- Michigan Press Co. multiple drill: "diameter and face of tight and loose pulleys on countershaft, 8x4 in.; speed
  of countershaft, 750 r.p.m." (vol. 40, p.874, 1914).
- Hayden five-spindle automatic, Cincinnati Automatic Machine Co.: "countershaft, 600 r.p.m.; 10-in. tight and loose
  pulleys with 4-in. double belt to main shaft" (vol. 41, p.224, 6 Aug 1914).

These give an order of size, 8-12 in, for countershaft tight-and-loose pulleys on machine tools of 1913-14. The
model draws 12 in. None of these makers is documented at Highland Park in what I read. Mark: period practice,
`estimate` if used.

**What would settle it (G evidence, not done).** Pulley diameters could be read from unmatched plates by
photogrammetry, against an object of known size at the same depth:
- S001 p.420 lower, leaf 445 (R040): drill presses on a line shaft, machine shop, 1914-15;
- R017 (LoC 755, 1536 px): John R ground floor, overhead spoked pulleys above the chassis line;
- S147 p.10: the crankshaft-grinding department.
The reference objects are the weak point. A Model T wheel is 30 in over the tyre, but it is not at the pulleys'
depth. This is G work under D243 addendum 2. I did not do it.

---

## 3. Brick faces around the SE block: finish, and whether they were sash-and-pier faces (D238 addendum, D243 r1)

### 3.1 Evidence

| # | Fact | Source | Date | Confidence |
|---|---|---|---|---|
| E1 | Factory H "is constructed of reinforced concrete faced with red brick". Its exterior shows "continuous piers and courses of concrete slab construction which set off the steel sash windows, each of which contain 75 panes of glass". It was "connected at the south end of its rear (west) facade with the original Highland Park factory, and the void between the two structures was filled by a one-story machine shop with a saw-tooth roof." | S004 NRHP/NHL nomination, item 7, continuation page one (PDF p.5 of the local text file) | 1977 text, about a building completed about 1911 | high (wording); medium (that the street-face description also holds for the west face) |
| E2 | "The two bays at the extreme south end of the west facade situated at the point where the building was connected to the original Highland Park factory had to be bricked up when that edifice was demolished." | S004 item 7, page two (PDF p.6) | 1977 | high (wording) |
| E3 | My reading of S004 Photo No. 2 ("From southwest, showing west facade and south end of Factory H"): the two south bays of the west facade are four storeys of brick panels inside the concrete frame, with no sash. These are the bays of E2. | S004 photographs, 1977, Ralph J. Christian, AASLH (local copy in `restricted/`, reference only) | Feb 1977 | medium |
| E4 | My reading of S004 Photo No. 1 ("From west, showing west facade of Factory H"): the west facade, seen from a distance, has the same frame of continuous piers and floor bands with large sash in every storey visible above the parked cars. The ground storey is hidden by the cars. | S004 photographs, as E3 | Feb 1977 | low-medium (distance; ground storey not seen) |
| E5 | The John R east facade as built, seen in spring 1914: light, unpainted concrete piers and floor bands; brick spandrel panels under each sash and between storeys, dark in the print and red brick per E1; steel sash with pivoted ventilators. The ground-storey sash has a lowest row of obscured glass (§1.4). | R023, S304 (NARA print 917) | spring 1914 (State B) | high (what is shown) |
| E6 | Inside the John R ground floor, at the far left of a north-west view: a light wall over a dark dado, with a **small** multi-pane window (about 6 panes visible). This is not a full-bay sash. Which wall it is (west or south) is not fixed (open conflict C9, D107 r3). | R011, S001 p.143, leaf 166 (page image, rotated crop) | spring 1914 | low |
| E7 | One-storey buildings: "brick or concrete side walls" | S001 p.23, leaf 44 (ledgered) | 1914-15 | high (general) |
| E8 | The north face of the Manchester wing (the shop's south wall in the model) | **no photograph and no text found** | | |
| E9 | Finish of any of these faces on the side towards the shop (bare, whitewashed, painted, dado) | **not found** (see also `backlog56.md` §2) | | |

### 3.2 Reading

1. **John R west face (the shop's east wall, X 741).**
   - E2 and E3 show that only the two south bays had to be closed when the old buildings came down. By inference,
     the rest of the west facade was already a finished exterior face in its last form: piers, bands and sash
     (E4), like the east face (E1, E5). This is a low-medium inference.
   - Two things are not settled:
     - whether the ground-storey bays towards the shop held sash (borrowed light) or were filled in 1911-14;
     - whether any of them were closed between 1914 and 1977.
   - E6 is weakly against full sash in the ground storey, if it shows the west wall at all.
   - This supports the historian's flag (D243 r1): **a sash-and-pier face of red brick and concrete, not a plain
     plastered wall with a dado.** Confidence low-medium for the storeys above the shop roof, low for the ground
     storey.
2. **Manchester wing north face (the shop's south wall).** Nothing found (E8). The model's "brick with steel sash,
   20-ft bays" stays an estimate.
3. **Finish.** No source gives a whitewash, paint or dado on these faces in 1913-14 (E9). The as-built materials on
   record are red brick spandrels and plain concrete piers and bands (E1, E5).
   - The model's 0.40 "whitewash above the dado" has no support in any reading. See conflict K4.
   - A sourced alternative would describe the materials: red brick, concrete and glass, in the bay proportions of
     E5. Reflectance values for red brick and soiled concrete are not period-sourced. Any value would be
     `estimate`.

### 3.3 What would settle it, for the environment builder

None of these were read in this run.
1. **Kahn office drawings for Factory H (1910-11) and for the 1911-12 machine-shop infill:** elevations of H's west
   facade and sections through the shop. Candidates: the Albert Kahn papers (Bentley Historical Library, Univ. of
   Michigan); Albert Kahn Associates; Ford plant engineering drawings at The Henry Ford (Benson Ford Research
   Center). None was checked.
2. **Hildebrand, *Designing for Industry: The Architecture of Albert Kahn*** (MIT Press; S004 cites it as 1971).
   It may publish Highland Park plans and sections. It is in copyright: cite only.
3. **Sanborn fire insurance maps.**
   - These mark wall material, storeys, party walls and openings.
   - The Library of Congress holds Detroit volumes (for example vol. 10, "1915 - Mar 1950", and vol. 2, 1921; seen
     in search results only).
   - Whether any sheet covers Highland Park before 1920 is **not confirmed**.
4. **DPL construction photographs S343 and S345** (28 Oct 1911 and 2 Jan 1912): Factory H rising beside the SE
   block site (`hist_r16.md`). At full resolution they should show whether H's ground storey towards the shop had
   sash. The DPL site refuses automated access, so a person must fetch them.
5. **S106 ground plan (Engineering Magazine vol. 47 p.20) at HathiTrust resolution:** window openings in the H west
   wall and the Manchester-wing north wall, if they are drawn. The local copy, at 0.89 px/ft, cannot show them.
6. S004 itself does not settle it. Its photographs are 1977, after the shop was demolished, and its sketch map is
   of 1977.

---

## 4. Conflicts for the decision log (stated, not resolved)

- **K1. Colour and opacity of painted panes.**
  - Model: near-black, nearly opaque, "black-out paint" (`paintColor` 0.1).
  - Only period practice found: a thin **white** coat over the whole sun-facing slope, which diffuses light (S414,
    1913, Greenfield, Mass.).
  - Ford: no evidence either way.
- **K2. Broken roof panes.**
  - Model: an open hole, transmission 1.0.
  - S001 p.393 (1914-15, new craneways): wired glass was used "so that in case of accident no glass can be dropped".
    A broken wired pane stays in place, cracked.
  - The SE block's glass type is itself only an estimate (ribbed wire glass, D238 r3).
- **K3. Painted share of wall sash.**
  - Model `glass_window`: 3 % painted, 1 % broken.
  - Unmatched counts:
    - R023 (John R east facade, spring 1914): 0 of about 230 (upper bound about 1.3 %);
    - R045 (Building A, 1911-13): 0 of about 390 (upper bound about 0.8 %);
    - R018 (interior, late 1913 to early 1914): 0 of about 55 (upper bound about 6 %).
  - These are street faces, not the clerestory or party sash the material is used on.
- **K4. Finish of the brick faces.**
  - Model: 0.40 whitewash above a dado (unsourced, D238 addendum).
  - S004 and R023: red brick spandrels and plain concrete piers and bands, with large sash, on Factory H's street
    faces. By inference the same holds for its west face (low-medium).
  - No source for any whitewash.
- **K5 (open since D107 r3, new detail).**
  - R011 shows a small window in a light wall over a dado (low confidence that it is the west wall).
  - E2 to E4 suggest a sash-and-pier west face.
  - The model's John R west wall is solid from inside.

## 5. Values, sourced or estimate

| Value | Status |
|---|---|
| Roof painted share 3.5 %, broken 1.5 % | **unsourced estimate**, unchanged. Not established. R006: 0 painted of about 45, which is consistent with 0-7 %. |
| Wall painted 3 %, broken 1 % | **unsourced estimate**. The unmatched counts in §1.4 give 0 on the faces read (K3). |
| Painted-pane colour (dark) | **unsourced**. Period practice found is white (K1). |
| Broken pane as an open hole | **unsourced**. A wired-glass statement points the other way (K2). |
| Pane-to-pane spread (`paneSpread55`) | **unsourced estimate**, unchanged. No source found (Q1). |
| John R ground-storey lowest row of obscured glass | **sourced (G)**, R023, spring 1914, medium confidence. |
| Countershaft tight-and-loose pulleys 8-12 in; countershaft speeds 100-750 rpm on 1913-14 machine tools | **period practice** (S416, OCR). Not Highland Park. `estimate` if used. |
| Highland Park pulley diameters | **not found**. |
| H west facade: sash-and-pier, red brick and concrete | **sourced inference**, low-medium (S004 E1-E4). Ground storey not settled. |
| Brick-face finish (whitewash 0.40) | **unsourced**. No source for any finish (K4). |

## 6. Rights

- **US public domain:**
  - S001 (1915), S414 and S415 (American Machinist 1913), S416 (American Machinist 1913-14);
  - S004 text (a US National Park Service form);
  - R023/S304, R045/S302, R018/S303 (ledgered as public domain, may ship).
- **Reference only:** the S004 1977 photographs by R. J. Christian (AASLH) are held in `docs/reference/restricted/`.
  Their rights are not checked. They were viewed in the scratchpad, and nothing was copied.
- **Cite only:** Hildebrand (copyright); the Sanborn LoC records (catalogue entries seen in search results only).
- No image was added to the repository. No restricted or raw file was copied into a tracked file.
