# Historian r15: from which side did daylight reach the magneto line?

Run date 2026-12-13. Branch `hist-r15` (reset to `main` a591328). Asked after the pass-15
comparison sheets: in the R001 plate the men are lit from the camera's side, in our render of
the same view they are back-lit under bright glazing ahead. Three questions: (1) light direction
per plate against the model; (2) which way the machine shop's sawtooth glazing faced; (3) which
configurations of glazing, line and camera fit all the evidence.

Material read: the plates (NARA JPEG of R001, 3916 x 2826; intern 300-ppi page scans of S001
`IAleaf0039_p019`, `IAleaf0129_p107`, `IAleaf0132_p110` (intern file numbering, not the Google
leaf numbers of the ledger); the Google copy of leaf 444, p.419); the comparison sheets
`renders/dev/light/pass15/sheet_*.jpg` (render side only for geometry and light direction, not
tone); `world/layout/plant.json`, `world/cameras/*.json` (read only); the 20 Feb 1914 ground plan
(S106 v.47 p.20), the second-floor plan (S001 leaf 47, intern 2x copy), the 1917 Noble postcard
(S005); the NHL nomination text (S201). Crops and print-value readings were made in the session
scratchpad (nothing committed). The July 1914 magneto photographs were not opened.
`eval_private/` was not read. Quotes under 15 words.

Frames and angles. Plant frame as `plant.json`: X plant east, Y plant north. **Bearings below are
plant bearings** (0 = plant north, 90 = plant east) unless marked "true". Camera headings from
the camera files: yaw from +X converted to bearing.

| Camera | Position (X, Y, Z ft) | Plant bearing | Pitch | hfov |
|---|---|---|---|---|
| R001 | 528.3, 147.3, 4.1 | 64.5 | -7.0 | 40.5 |
| R004 | 608.6, 149.9, 5.2 | 271.3 | -1.4 | 55 |
| R108 | 545.0, 146.8, 4.3 | 67.3 | -2.5 | 51.8 |
| R002 | 524.0, 151.5, 4.2 | 90.0 | -14.0 | 40 |
| R003 | 559.5, 138.5, 5.2 | 333.7 | -8.8 | 55 |
| R110 | 540.7, 132.1, 7.0 | 86.0 | -19.0 | 60 |
| R111 | 561.2, 137.4, 6.0 | 65.0 | -15.0 | 60 |
| R112 | 562.1, 137.3, 5.3 | 50.0 | -10.0 | 61 |

Model roof at these cameras (`plant.json` `structure.bldg.shop.blocks[se]`): ridges plant N-S,
`glazingFaces` E, glazed face 70 deg, valley 13 ft, ridge 20 ft, tooth pitch 20 ft. All eight
cameras stand in the south-east block (X 483-741, Y 30-568).

Rule used throughout (geometry, checked by hand for a 70-deg glazed face and a 22-deg back
slope): **from inside a sawtooth shop one sees the glass only when looking roughly the way the
glass faces; looking the other way one sees the opaque back slopes.** The daylight through the
glass travels away from the glazed side, so vertical surfaces facing the glazed side are lit and
a camera looking toward the glass sees its subjects from their shaded side.

---

## 1. Light direction per plate, and the model at the same camera

### 1.1 The plates

| Plate (date, method) | Lit sides of men, columns, machines, flywheels | Soft shadows (floor, under benches) | Roof in the top of the frame | Main daylight relative to the camera axis | Conf. |
|---|---|---|---|---|---|
| **R001** (1913, daylight time exposure, D076) | Camera-facing sides lit: spectacles man's nose, cheek and white sleeve toward the lens; brace man's camera-side cheek; knit-cap boy's camera-side cheek, ear and striped sleeve; the back of the jacketed man at far left (facing the lens) lit evenly over its whole width. Nearest flywheel rim toward the lens 0.85, its top 0.82 (hist_r13 print values). Men against the bright far field show **no rim light** on their outlines (caps and shoulders print dark against it). Pipe legs, rail sides, bin outsides near black (paint); bin insides light. No left-right difference I can separate on faces or backs. | No hard or displaced shadow anywhere; soft darkening directly under the line and bins; no shadow of the guard rail on the floor. Floor planks right of the line 0.13 median (darkest lit surface). | Top right (bearing about 70-85, elevation 5.5-7.9 deg, 60-80 ft away at the roof heights of `plant.json`): a **uniform mid-grey plane** (median 0.39, 95th percentile 0.49) crossed by girders, one with a painted "X", diagonal members and pendant domes; no bright glass-like bands. Upper left-centre (bearing about 57-68, elevation 2-7.5 deg): behind the large pulleys a bright field with vertical and horizontal bars (median 0.53-0.61, peaks 0.91-0.92); its depth and nature (distant glazing at grazing view, lit machinery, belts) not decidable. No wall sash in frame; no monitor or lantern. | **From behind the camera (camera side) and from above**; left-rear or right-rear not separable. | medium |
| **R004** (spring 1914, daylight time exposure, flash not evident) | Flywheel magnetos on the racks (right) bright on their camera-facing faces; the double pipe column (left) and heavier column (right) light grey on the camera side; a pale flat panel behind the men. Men mostly dark, one ghosted. | Floor dark; nothing readable at about 150 ppi. | A **light-painted beam and purlin grid** directly ahead and overhead, lines running across the view; a few short bright rectangles between beams at the top centre and right (patches, not continuous glass bands). No glazed faces seen from inside. | **From behind the camera** (camera side). | low-medium |
| **R108** (1913, flash, short) | Near men lit frontally by the flash; nothing of the daylight readable on them. | Not readable (flash). | **Sloping glazing seen from inside**, panes with mullions, carried on **lattice trusses** across the top of the frame; its lower edge and a dashed line below both rise to the right, i.e. run toward a vanishing point on the left (plant N-S in the model's orientation; hist_r11 §1b). Glass registered under a short flash: sky-bright. | Daylight not readable on subjects. **Glazing is ahead and above**: by the rule, the glass faces roughly the way the camera looks. | medium (glass ahead); low-medium that it is the same sawtooth as over R001 (R001, R004 and S147 show low girders with knee braces, not lattice trusses) |
| **R002** (spring 1914, flash) | Flash only (white apron and shirt lit frontally, black background). | Not readable. | No overhead, no window in frame. | Not determinable. | - |
| **R003** (spring 1914, open flash) | Flash on the near and far rows. | Not readable. | Light beam grid at the top left; above the canvas sheets the overhead is dark; **no glazing in frame** (glazing would register under flash, as in R108). | Not determinable; the absence of glass is weakly consistent with the camera not looking toward glazed faces. | low |
| **R110** (1914, flash) | Flash only. | Not readable. | Roof not in frame (top edge about +3 deg; glass could enter only beyond about 190 ft). | Not determinable. | - |
| **R111** (1914, flash) | Flash only. | Not readable. | A distant **multi-pane window band** at the top right, light grey with mullions (bearing roughly 80-95, elevation about 1-4 deg): glass toward plant east, either sawtooth faces seen from inside or wall sash. | Daylight not readable on subjects; glass lies ahead-right. | low |
| **R112** (1914, flash) | Flash only (frontal on shirts and inspector; undersides of a disc reflector and of a near girder or duct lit from below). | Not readable. | Frame top about +11 deg (glass faces of `plant.json` would enter beyond about 38 ft). **No glazing in frame** except a small bright patch at the top right edge; the near girder or duct and the reflector hide part of the top. | Not determinable; the missing glass sits weakly against glazing facing the camera's way (NE). | low |

Points worth stating separately:
- **R001 is the only daylight plate with legible men.** Its lens-facing and upward-facing
  surfaces print alike, its camera-facing backs and cheeks are lit, and its silhouettes against
  the bright far field carry no rim light. A camera looking toward the glazing of a sawtooth roof
  would show the opposite (rims lit, faces toward the lens in shade). This is the strongest single
  reading in this report about light direction. Confidence medium.
- **R001's overhead.** hist_r11 §4 showed that no roof surface enters R001's frame nearer than
  about 60 ft. That still leaves the far roof at 60-80 ft, seen at 5-8 deg. Looking across N-S
  teeth whose glass faces the camera's way, the steep glazed faces would face the lens nearly
  square and fill that band with bright glass; the plate shows a uniform grey plane with girders
  instead. That fits back slopes (glass facing away) or a non-glazed underside. Low-medium:
  haze, and the 25-deg skew between view axis and teeth, weaken it.
- **R001 and R004 look in opposite directions in the model (64.5 and 271.3) and are both lit
  from the camera side.** No single sawtooth orientation lights both from behind. Either one
  camera's heading is wrong, or one plate's camera-side light has another source, or R004's
  reading (150-ppi halftone, low-medium) is wrong.
- A mirror-reversed (flopped) print would not change any of this: it swaps left and right, not
  front and back.

### 1.2 The model at the same cameras (from `plant.json` and the camera files)

Glazing normal: plant bearing 90 (E), 20 deg above the horizon. "Light arrives from" = the side
of the camera the daylight comes from.

| Camera | Glazing relative to the camera axis | Glass in the top of the frame | Light arrives from | Plate agrees? |
|---|---|---|---|---|
| R001 | glass faces 25.5 deg right of the view direction: camera looks **toward** the glazed faces | yes (bright strips ahead, as the sheet shows) | **ahead-right**: subjects back-lit | **No** (plate: camera side) |
| R004 | glass faces 181 deg from the view: camera looks away | no (back slopes) | **behind** | yes |
| R108 | 22.7 deg right of view: looks toward | yes | ahead-right | yes for the glass (daylight on men not testable) |
| R002 | dead ahead | yes | ahead | not testable (flash) |
| R003 | 116 deg right of view: looks away, obliquely | no | behind-right | weakly yes (no glass) |
| R110 | 4 deg right: toward | roof out of frame | ahead | not testable |
| R111 | 25 deg right: toward | yes, beyond about 60 ft | ahead-right | weakly yes (window band right) |
| R112 | 40 deg right: toward | yes, beyond about 38 ft | ahead-right | weakly no (no glass seen) |

---

## 2. Which way did the shop's sawtooth glazing face?

### 2.1 Evidence held and read in this run

| # | Source (date) | What it shows on the roof | Glazing side? | Conf. |
|---|---|---|---|---|
| B1 | S001 leaf 47, second-floor plan "Feb. 20, 1914" (caption "As of April, 1914") | South-east block (south of Craneway No. 2, east of Craneway No. 1) drawn "SAW-TOOTH ROOF OVER MACHINE SHOP" with strips running **plant N-S**; west half and the block north of Craneway No. 2 with strips E-W (re-read on the intern 2x copy). Strip symbol: two lines with rungs, symmetric. | **not shown** | ridge direction medium |
| B2 | S005, R. E. Noble postcard, 1917 (pictorial bird's-eye from above Woodward, looking plant east; power house at left = plant north) | Behind Building A the west-half teeth run front to back (plant E-W). Beyond Craneway No. 1, the block south of Craneway No. 2 is drawn as a field of stripes running **left-right, i.e. plant N-S**; the block north of Craneway No. 2 again front to back (E-W). The colourist painted the south-east field light blue, the west-half teeth grey. | not legible; the blue field is at most a hint of glass seen from the west (very low: colourised drawing) | ridge direction low-medium |
| B3 | S106 v.47 p.20, ground plan 20 Feb 1914 | No roof drawn. North arrow (see 2.2). | no | - |
| B4 | S201, NHL nomination text (1977) | the void between the original factory and Factory H "was filled by a one-story machine shop with a saw-tooth roof"; both demolished. | no | high (that it was sawtooth) |
| B5 | S001 pp.23-24 (1914) | machine shop and foundry roofs "saw-toothed"; craneway roofs "ribbed wire glass" (two of four) | no | high |
| B6 | S001 p.419 upper, leaf 444 (1914-15): view "Looking North Through the Main Craneway" | Glazed ridge, clerestory sash on both sides above the crane girders; **below them the sides are open framing (X-bracing) onto the shop on both sides**, with bright areas beyond on the east side. At the Google scan's resolution it cannot be told whether the east-side brightness is the glazed face of the first south-east tooth (which would mean glass facing plant W, toward the craneway) or lit surfaces. | not decidable at this resolution | low |
| B7 | R108, R004, R111 vs R001, R112 (section 1) | as section 1 | split | low-medium each way |
| B8 | General rule: glazed faces turned away from the sun (north in the northern hemisphere) | S342 (modern encyclopaedia; no period text found in this run) | applies only if ridges run roughly E-W | rule: high; source: secondary |

Not found or not read in this run: any period text in the architectural or engineering press on
the Highland Park machine shop's roof (two web searches; the SAH Archipedia entry returned HTTP
403, its mirror refused the connection); any section or roof plan of the shop (none in the ledger;
the foundry section, S001 leaf 361, has illegible heights); aerial photographs of the old shop
roof (none in the ledger); the 1924 Briggs fire-insurance map (S205, reference only, not opened);
a Sanborn sheet (S206, not located); Kahn office drawings. The Ford drawing T-701-C (S135, S311)
is a flywheel part drawing and holds nothing on the building. The 1977 NHL photographs (S202,
restricted) were not opened; the shop was already demolished by then (B4).

### 2.2 Streets, north arrow and true north

| Reading | Plant north relative to true north | Basis | Conf. |
|---|---|---|---|
| S106 p.20 ground-plan arrow, measured this run | **13 deg west** (arrow 13.2 deg clockwise of plant north on the page; 680 px along, 160 px across at 4x zoom) | drafting symbol | medium (as a drafting record) |
| S001 leaf 47 second-floor-plan arrow, measured this run | **13 deg west** (12.6 deg; 290 px along, 65 px across on the intern 2x copy) | drafting symbol, independent drawing of the same date | medium |
| `architecture.md` §1.2 (earlier reading of S106 p.20) | 15 deg west (±3) | same arrow | - |
| Modern coordinates, rough check this run | **about 25-30 deg west** | Woodward bearing from two Wikipedia coordinates on the east side of Woodward 6.3 km apart: Detroit Institute of Arts 42.3594 N, 83.0647 W (S340) and Highland Park Ford Plant 42.4105 N, 83.0996 W (S339): N 27 W; the plant coordinate is not on the street line, so ±3 deg or more. Not a survey. | low |
| `plant.json` / `shop_se.json` | 15 deg west (`plantNorthFromTrueNorth_deg` -15) | architecture.md §1.2 | - |

What the street names fix: Woodward Avenue is the plan's west lot line and its +Y axis (plant
north = up Woodward = NNW true); Manchester Avenue is the south lot line (plant east = ENE true);
John R Street runs parallel to Woodward. The plan's own arrows agree with each other (13 deg); a
rough modern check puts Woodward 10-15 deg further west. **The difference does not change any
sign used here**: with plant N-S ridges the two possible glazing azimuths are true **ENE (about
60-77)** or true **WSW (about 240-257)**; plant-north glass on E-W ridges would face true NNW
(about 330-347). Conflict O1 below.

### 2.3 Answer to question 2

- **Ridge direction in the south-east block: plant N-S** (B1, now corroborated by B2). The
  earlier note that the postcard shows E-W ridges over the whole shop (`magneto_location.md` C2,
  `plant.json` gaps "OPEN C2") is not what the postcard shows for that block: it draws N-S stripes
  there and E-W stripes only in the west half and the north-east block. Confidence low-medium to
  medium.
- **Glazing side in the south-east block: not established by any source.** No plan, section,
  text or exterior view read shows which side is glazed. With N-S plant ridges the glass faces
  true ENE or true WSW; **neither is north light**, so the sawtooth rule of thumb (B8) gives no
  preference between them (both admit direct sun for half the day). The rule does support plant-N
  glass (true NNW) on the E-W blocks, as `plant.json` assumes there.
- **D067 item 7** (east-facing glazing stands). Its basis, per `plant.json` `glazingFaces_src`:
  R108 looking downstream at glass, R004/R003 looking west at opaque back slopes, and the 1913
  line flowing W to E like the 1914 line. That basis still holds **as photographic inference**,
  but it is now opposed by R001's light (1.1, medium) and R001's far overhead (1.1, low-medium),
  plus weakly by R112. **It survives as one of two readings, not as an established fact.** Its
  premise that the 1913 line flowed W to E is itself an inference (section 3, E5).

---

## 3. The magneto line and the R001 camera: configurations consistent with the evidence

### 3.1 Evidence items

| Id | Item | Source | Conf. |
|---|---|---|---|
| E1 | R001 lit from the camera side; no rim light; lens-facing = up-facing | 1.1; hist_r13 §2.2 | medium |
| E2 | R001's far top band is a grey opaque-looking plane, not glass | 1.1 | low-medium |
| E3 | R108 sees glazing ahead while looking downstream ("work is moving toward the back of the picture", S001 p.19 caption, read on the page image) | 1.1 | medium (glass); low-medium (same roof as R001) |
| E4 | R004 (east end, looking west in the model) shows no glass and is lit from the camera side | 1.1 | low-medium |
| E5 | Flow W to E. 1914: the chain drive is at the "Eastern End" (S001 p.110 caption) and conveyors are usually driven at the delivery end (practice inference, not stated); flywheel racks at the east end (R004). 1913: the 1914 line was rebuilt in place with "the old pipe construction" at the west end (S001 p.109 caption), so the same flow is assumed. **No source states either flow direction.** | S001 pp.109-110 (page images) | low-medium |
| E6 | R001 looks downstream: nearest flywheel bare, the next with magnets laid in, further ones carry more parts | NARA print; hist_r11 §1a | medium |
| E7 | R001's structure: knee-braced columns, low girders, line shafting whose pulleys appear nearly round (shafts within about 25-30 deg of the view axis), pale canvas sheets on the far side above the far-side men, line receding to the right | NARA print | medium |
| E8 | Line E-W in the TRANSMISSION ASSEMBLY bay of the south-east block, both states | `magneto_location.md` §0, §5 | low-medium (bay) |
| E9 | R111 glass ahead-right (weak for E); R112 no glass (weak for W) | 1.1 | low |
| E10 | South-east ridges plant N-S | B1, B2 | medium |
| E11 | Craneway No. 1 (glazed ridge, clerestories, open lower sides) is 45 ft west of R001's camera, behind its left shoulder | `plant.json`; B6 | presence high; openness low |

E1 and E3 cannot both hold under one sawtooth orientation **if R001 and R108 look the same way
under the same roof**: E6 and the R108 caption make both look downstream. That is the knot; it
is in the plates, not only in the model.

### 3.2 Configurations

| # | Configuration | Consistent with | Contradicts | Change to the model | Cost |
|---|---|---|---|---|---|
| **K1** | As now: glass plant E, flow W to E, R001 south of the line looking ENE; R001's camera-side light comes from **another source behind the camera**: Craneway No. 1's glazed roof and clerestories through its open side (E11), light surfaces west of the camera, or wall sash | E3, E4, E5, E6, E7, E8, E10, R111 | **E1 unless the other source is strong enough** (under E glass the back slopes face down-east and are lit mainly by the dark floor, so they return little light toward the lens side); E2; R112 weakly | none in geometry; a check that the model's Craneway No. 1 is open and glazed toward the shop at R001 and how much it gives | lowest (a check) |
| **K2** | **Glazing flipped to plant W** (true WSW), everything else unchanged | E1, E2, E5, E6, E7, E8, E10, R112 | **E3** (R108 looking downstream would see back slopes, not glass) and **E4** (R004 looking west would look into the glass, subjects back-lit); R111 weakly | one value: `plant.json` `blocks[se].glazingFaces` E to W, then environment rebuild and re-bake | low (one parameter, one re-bake) |
| **K3** | **1913 line direction reversed** (State A only): flow E to W; R001 and R108 stand on the north side looking WSW (line still recedes right, men on the far = south side, sheets on the south girder row); glass stays E | E1, E2 (looking W sees back slopes), E4 (State B unchanged), E6, E7, E10 | **E3** unless R108's glazing is **Craneway No. 1's roof** seen ahead to the west (its lattice trusses and its height would fit a craneway better than the shop's knee-braced girders, but only if R108 stands far enough east, about 130 ft, for the glass to sit at its 13-19 deg; low); **E5** (continuity of flow with the 1914 line rebuilt in place); R003/R004 men-side readings of 1914 untouched | R001 and R108 camera files, `magneto_A.json` (flow, men's side, bins side), State-A tarpaulin row | high (two cameras, a layout, re-registration) |
| **K4** | Line (State A, or both) moved to another bay: e.g. the west half (E-W ridges, glass plant N) or hard against Craneway No. 1 | no plate fixes another bay; magneto_location's bay is itself low-medium | under plant-N glass, R001 looking ENE gets light from front-left, so **E1 is not fixed**; moving next to the craneway is a stronger form of K1 | layout move, cameras follow | medium-high |
| **K5** | Geometry as now; R001's camera-side light is a flash fired during the daylight exposure | E3-E10 | hist_r13's motion test (sharp opaque copy of the moving hand absent: flash at most a minor share, medium); D076 item 1 | lighting only (reopens D076) | low, but against a ruling |

### 3.3 Which single change reconciles most at least cost

- **No single change reconciles all of E1-E10.** Each option leaves at least one medium item
  standing against it.
- **Cheapest change that fixes R001: K2 (flip the glazing to plant W).** It contradicts R108
  (medium) and R004 (low-medium). Confidence that K2 is the historical truth: **low**.
- **Cheapest option with no plate contradicted at medium: K1 plus a check**, provided the light
  from Craneway No. 1 (or another surface west of the camera) can be shown to dominate the
  lens-side light at R001. If it cannot, K1 leaves E1 unexplained. Confidence: **low**.
- **K3** removes the knot only if R108's glass is not the sawtooth; it costs most and rests on
  the weakest premise. Confidence: **low**.
- What would decide (in order of value): any exterior or aerial view of the old shop roof from
  the east or west (1910-1925); a better scan of S001 p.419 upper (HathiTrust 1919 printing) to
  see whether the first south-east tooth presents glass to Craneway No. 1 (B6); a better copy of
  R108 and R004 (S106 Engineering Magazine plates, July 1914) to read the trusses and the overhead;
  Kahn office drawings of the 1910 shop (Bentley Historical Library, Albert Kahn papers: existence
  of shop drawings not checked).

---

## 4. Conflicts for the chief architect (stated, not resolved)

- **G1 Glazing side, south-east block.** East (`plant.json`, D067 item 7: R108 glass ahead looking
  downstream, R004 looking west lit from behind, R111 window band) against west (R001 lit from the
  camera side with no rim light, hist_r13 Q2-C2 and 1.1 here; R001's far overhead a grey plane;
  R112 no glass). No document decides.
- **G2 R001 against R108 among the plates.** Both look downstream (R108 by caption, R001 by work
  state). Under one sawtooth orientation one sees glass ahead and the other is lit from behind.
  Readings: (a) R001's light has another source behind the camera; (b) R108's glass is another
  roof (Craneway No. 1 or a truss-framed bay; R108 shows lattice trusses, R001/R004 low girders);
  (c) R108 and R001 show different places or flows; (d) R001's light includes a flash after all.
- **G3 R001 against R004.** Opposite headings in the model, both lit from the camera side. One
  heading may be wrong, or one plate's light has another source; R004 is read at about 150 ppi.
- **C2 revised (ridge direction).** `magneto_location.md` C2 says the 1917 postcard shows E-W
  ridges over the whole shop; read this run, it shows N-S stripes over the south-east block, in
  agreement with S001 leaf 47. The conflict, as stated there, dissolves for that block (low-medium).
- **O1 True north.** Both plan arrows: plant north 13 deg west of true (this run; architecture.md
  read 15 ±3 on one of them). Rough modern coordinates: about 25-30 deg west. The models use 15.
  Affects sun azimuths only, not which side is glazed.
- **F1 Flow direction of the 1913 line.** Assumed W to E everywhere (`plant.json`
  `glazingFaces_src`, layouts). No source states it for either year; the 1914 direction rests on a
  conveyor-practice inference from the drive at the east end.

## 5. Not done, not verifiable

- No resection or ray test was run; elevations and bearings in 1.1 are hand computations from
  the camera files' pitch, hfov and plate pixel positions (±1-2 deg).
- R004, R003, R108, R110-R112 read on 300-ppi page scans of halftones (R004 effectively about
  150 ppi). The THF original of R001 was not seen.
- No period text on sawtooth orientation found (the rule is cited from a modern secondary source);
  no aerial of the old shop; insurance and Sanborn maps not consulted; Kahn drawings not sought.
- The strength of Craneway No. 1 as a light source at R001 is a modelling question, not answered
  here.
- Woodward's true bearing checked only from two encyclopaedia coordinates, not from a survey or
  a USGS quad.

Web use: 2 web searches (standard mode), 4 page fetches (2 Wikipedia pages for coordinates;
SAH Archipedia HTTP 403; its mirror refused the connection). Firecrawl: 0 calls.
