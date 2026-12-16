# Air clarity and lamps by day in the machine shop, 1913/14 (D162 ruling 3)

Historian, 2026-12-16 (Opus 5.5). Documents only: no code, layout or parameter was changed.
Inputs examined: `world/lighting/shop_se.json` blocks `lamps` and `haze` (read, not edited).
No render of the twin was used as evidence. Scripts that produced every number below:
`docs/research/air_and_lamps_scripts/` (`camlib.py`, `r001_dark_lift.py`, `lamp_greys.py`;
run with `/opt/homebrew/bin/python3.13`). Print values are scan grey / 255 after a 3x3 median.
Not opened: `eval_private/`, `docs/predictions/`, the July 1914 Engineering Magazine magneto
photographs, S001 text on leaves 150-175 (no plate from those leaves was needed).

## 1. Summary

| Input | Present value | Finding | Proposed | Confidence |
|---|---|---|---|---|
| `lamps.on` (shop, by day) | `true`, estimate | In the one plate where lamps can be judged (R001, 1913 daylight time exposure, continuous-tone print) the lamps under all three visible domes are **not lit**: the bulbs print 0.26-0.30, darker than the haze behind them (0.38-0.47) and far below the white sleeve (0.88). Every other plate is undecidable; none shows a lit-lamp signature. Period text treats lamps as night lighting switched on locally as needed. | `false` for daylight working hours in both states; lit only for night shifts and dusk (if the twin models them) | medium (high for the moment of R001, medium for extending it to Sept 1913 and April 1914 by day) |
| haze extinction, floor | 0.003 per m, "fitted, provisional" | Inside what the plate-only reading allows at bench height (about 0.001 to 0.005 per m at the model's albedo 0.5) and inside the physical bracket for oil mist (0.001 to 0.02 per m) | keep 0.003, relabel "estimate, bracketed" | low |
| haze extinction, roof | 0.012 per m, "fitted, provisional" | Lies at the upper end of what the plate allows: R001's top band gives about 0.003 to 0.012 per m **if all the lift of its darks were haze**, and part of that lift is demonstrably not haze | 0.008 (range 0.003 to 0.015); keeping 0.012 is also defensible | low |

Both haze figures are tied to the model's single-scattering albedo 0.5: the plate constrains
the **scattering** coefficient (extinction x albedo), not extinction alone (section 3.2).

## 2. Were the overhead lamps lit by day?

### 2.1 What a lit lamp would look like on these plates (reasoning, estimate)

A 60 W vacuum tungsten lamp of 1913 gives roughly 50 candles. Frosted, its globe has a
luminance of the order of 10^4 cd/m2; clear, the filament is of the order of 10^6 cd/m2.
A white sleeve under daylight from a sawtooth roof (interior illuminance a few hundred to a few
thousand lux, an estimate) has a luminance of the order of 10^2 cd/m2. Even after allowing an
orthochromatic plate's weak response to reddish tungsten light (a factor 0.1 to 0.5 per lumen
against daylight, estimate), a lit frosted lamp exposes the plate 2 to 200 times as strongly as
the white sleeve, a clear one far more. **A lit lamp in a daylight time exposure therefore
prints as the whitest thing in the frame, usually with a halation ring.** In a flash exposure
with an open shutter (S321, S323) it still prints as a bright point against the dark background.
An unlit lamp prints as glass or enamel lit by the room. The test is therefore: is the bulb or
the dome's underside at or above the plate's own highlight level, with a halo?

### 2.2 The plates

Exposure regimes are those already recorded (S107, S001 additions, `hist_r11.md`, `hist_r17.md`).

| Plate | Regime | Lamps visible | Measured (lamp_greys.py) | Reading |
|---|---|---|---|---|
| **R001** NARA 1633486, April-summer 1913 | daylight time exposure, no flash (medium) | three pendant dome reflectors on drop cords, top right; the nearest (dome 1, u 3157-3310, v 0-65) has **two** lamps or sockets hanging below its rim | dome 1 bulbs median 0.26 and 0.30 (max 0.46); dome 1 underside 0.35; air below it 0.38. Dome 2 lamp zone 0.34, its underside 0.30, its top (lit from above) 0.47, air beside it 0.47. Far dome 3 max 0.82. White sleeve 0.88; plate p99.9 0.96 | **Not lit.** Bulbs darker than the air behind them; no glow, no halo, no secondary shadows anywhere (no hard shadow in the frame at all, `hist_r15.md`). Dome tops brighter than undersides: light from above, not from inside. Nothing blown in the top third except small specks (2,898 px at 0.98 or more out of 3.69 million after the 3x3 median; top third p99.9 0.976; the specks were not inspected one by one) |
| R108 S001 p.19, leaf 40, 1913 | flash, short | none identified; roof glazing at top; a horizontal dashed bright line along the shaft line (pale dashes, not points) | not measured: no lamp | undecidable (150-ppi halftone). The dashes read as a lit shaft or pipe, not a row of lamps, low confidence |
| R002 p.109, R003 p.110 upper, R110 p.105, R111 p.107 upper | flash | none identified (R003: drop cords overhead; R111: window band at top right) | - | undecidable |
| R112 p.107 lower, leaf 130, 1914 | flash, short | one disc reflector, lit from below by the flash | disc underside max 0.51, below-disc max 0.44; plate area p99.9 0.53, max 0.61 | undecidable; no point brighter than the flash-lit shirts, no bloom |
| R004 p.110 lower, leaf 133, 1914 | daylight time exposure, low-medium | pale blobs overhead (one "dome at top centre possibly lit", S001 addition r11) | blobs max 0.35-0.46; flywheel stacks max 0.52; plate area max 0.54; page paper 0.84 | undecidable: the halftone never prints above about 0.54, so a lit lamp and white enamel both reach the screen's ceiling. The blobs do not reach it and show no bloom: weakly against lit |
| R017 LoC 3a20510, Feb-June 1914, John R building | flash and window light | a long pale bar at the ceiling, upper left (shape of a trough fitting, possibly a Cooper Hewitt tube unit; not identified) | bar max 0.74; nearest white tyre max 0.80; plate max 1.00 | not lit (low-medium): a lit tube in this exposure would clip |
| R018 LoC 3a21293, late 1913-early 1914, John R building | daylight with probable flash | two pendant domes, white bowls | bowls max 0.81 and 0.89; window glazing 0.93; plate max 1.00 | not lit (low-medium): bowls below the glazing and the clip, no hot spot at the bulb; the bowl brightness is explained by flash or daylight on white enamel |
| S001 pp.419-420 (leaves 444, 445), machine shop general views, 1914-15 | daylight | small pendant fittings may be present; not resolvable | - | undecidable at 150 ppi |

R017 and R018 are in the John R building, not the south-east machine shop: they speak to
Highland Park practice, not to `shop_se`.

**Also read off R001** (not asked, recorded for the builders): the nearest dome carries two
lamps or sockets, not one (`lamps.lampsPerDome` is 1). The far dome 3 is a shallow reflector
with a bright upper rim and a dark small cap, as the nearer ones.

### 2.3 Text

- **S001 p.401, leaf 426 (page image read).** "ARTIFICIAL LIGHTING. The floors are lighted by
  about two thousand ceiling-placed reflectors and clusters, each cluster made up of four 60-watt
  tungsten lamps, having individual switches concealed in the pillars. Clusters supplied by the
  Western Electric Company." Craneways: "fourteen 5,000 candle-power quartz lamps, spaced 60 feet
  apart, placed in the roof peak, 76 feet above the ground, supplied by the Cooper Hewitt
  Company." This is the **new six-storey buildings** (in use from about 20 August 1914, S001
  p.410, leaf 435 OCR: "available for work use since about August 20, 1914"): after State B,
  and not the machine shop.
- **S001 p.404, leaf 429 (page image read).** In the new buildings "the night lighting is made
  as good as can be by placing of a great number of electric lamp clusters, each cluster
  provided with an individual switch so that lighting any one location need not waste current
  by turning on lamps where illumination is not needed." Arnold then says machine-shop lighting
  in general is spoiled by "the present practice of overhead counter-shaft" placing (continued
  p.406, leaf 431: "placing and belt-driving of machine tools"), and that the new shops are "the
  best day-lighted of any shop floors within my observations". Reading: Ford's lamps were night
  lighting, switched locally to save current. Dated: written 1914, new buildings.
- **S142 Colvin, American Machinist 8 May 1913, p.760 (page image read, local `AM38_leaf887.jpg`).**
  Day gangs start at 6, 6:30 and 7 a.m.; night gangs begin "about 4 in the afternoon" and work
  9 hours (as quoted in `periodicals.md`). So in spring 1913 the shop worked through the night
  under lamps. From January 1914 three 8-hour shifts round the clock (Iron Age, 8 Jan 1914,
  as recorded in `periodicals.md`).
- **S359 Chapman, Domestic Engineering, 10 May 1913, pp.404-405 (OCR).** Of the toilet room
  photographs: "Note the natural lighting of this shop [the new machine shop], which is much
  superior to that shown in Fig. 3 in the older shop." The new machine shop was better
  daylit than the older one. Nothing on lamps.
- **S330 Clewell, "Factory Lighting" (1913), pp.7-9 and 14-15 (OCR).** General practice:
  artificial light is used by day "when necessary at certain portions of the day due to clouds
  or smoke"; lamps are switched in groups parallel to the windows because "the lamps most
  distant from the windows will usually be required at times when the natural light near the
  windows is entirely adequate"; an extra switch pays only if it lets lamps be turned off for
  long enough. Under a sawtooth roof no part of the floor is far from glazing, so on this rule
  the whole floor's lamps stay off on ordinary days.
- **S361 Patterson, "Factory Illumination", The American Architect, 24 Feb 1915, pp.135-136
  (OCR).** Saw-toothed roofs are listed among the means to use natural light "to the fullest
  extent", and "no manufacturer has yet been able at all times of year to so operate his factory
  that no artificial light will be needed." General, not Ford.
- **S120 Ford 1922, ch. VII (Gutenberg #7213, read 2026-12-16 with its context).** "When we put
  up the older buildings, we did not understand so much about ventilation as we do to-day. In all
  the later buildings, the supporting columns are made hollow ..." and in the same paragraph
  "during daylight, there is nowhere the necessity for artificial light." The daylight sentence
  follows the "later buildings" sentence; whether it covers the older buildings is not clear.
  1922, Ford shops in general: supporting, not evidence for 1913/14.
- **Lamp type in the old machine shop: not found.** Searched: S001 OCR (lamp, lighting,
  tungsten, candle, reflector, Cooper, Hewitt, Mazda, artificial); American Machinist v.38-41
  local OCR (Ford leaves, lamp/lighting/daylight/ventilation); Electrical World volume indexes
  1910-1915 (Ford: only a fire-pump item 1914 and motor-generator sets 1914); archive.org full
  text 1909-1916 for Highland Park or Ford with tungsten, Mazda, Cooper Hewitt, mercury vapor,
  "electric lamps", "artificial light", saw-tooth lighting. The plates show dome reflectors on
  drop cords (R001), consistent with tungsten lamps in steel reflectors, which Clewell gives as
  the usual fitting under moderate ceilings; no Cooper Hewitt or arc lamp is identified in any
  shop plate. Wattage and spacing in the old shop: not stated in anything read.
- **S362 Iron Age, 6 June 1912, "Making the Ford Motor Car", p.1385 (OCR).** Fig. 5, "A General
  View of the Foundry Pouring Floor, Showing the ... [artifi]cial Lighting": the caption is cut in
  the OCR; the page image would show the foundry's fittings in 1912. Not read (download).

### 2.4 Finding

By day in 1913/14 the shop's lamps were off. Evidence: the only decidable plate (R001)
shows unlit lamps; no plate shows a lit one; the period texts present Ford's lamps as night
lighting switched locally and present the sawtooth shops as daylit; general practice lit lamps
by day only on dark days. Not decidable: whether a few groups were lit on dark winter days or
at the start and end of shifts (in December and January Detroit's daylight does not cover a
6 a.m. start or the afternoon of a shift ending after 4 p.m.). Proposal: `lamps.on = false` for
daylight working hours in both states, with a note that lamps were lit for night shifts and at
dusk. Confidence medium.

**Conflicts found (guardrail 3):**
- L1. `shop_se.json` `lamps.src` cites S001 "p.407, leaf 432" for the four-lamp clusters; the
  passage is on **p.401, leaf 426** (page image). Citation error.
- L2. `shop_se.json` `lamps.globeCap_note` says the globes "print as soft white balls in
  R001/R108". Measured: in R001 the lamps print mid-grey, darker than the air behind them; in
  R108 no lamp is identified. The note's premise is not supported by the plates.
- L3. `lamps.lampsPerDome` 1 against R001's nearest dome with two lamps or sockets (one dome;
  others not resolvable).
- L4. `lamps.on` true (estimate) against R001 (unlit) and the texts above.

## 3. How hazy was the air?

### 3.1 Period descriptions

- **Ventilation, old and new parts, 1913.** Colvin (S142, p.760, page image): "Heating is by
  overhead hot-air ducts in the old part, but in the new portion it comes up around the steel
  columns as can be seen in Fig. 7. Great attention has been paid to this feature, which also
  includes an air washing and humidifying plant to add to the comfort of the men." It "is said to
  reduce the temperature ten degrees or more in summer". Same page: floors "cleaned with hot soda
  ash every Sunday", no chips allowed to accumulate.
- **S359 Chapman (May 1913).** New machine shop: "The heating and ventilating ducts for this shop
  are all under the floor and the outlets are all at the columns." Older machine shop: a "fresh
  air pipe from the heating and ventilating system" is visible in Fig. 3. Toilet exhaust fans
  sized for "a six minute air change in each toilet room"; 25 fans, 29,235 cfm in all (toilets
  only). Everything built since June 1911, heating and ventilating included, by the W. E. Wood
  Co. **No air-change figure for the shop floor was found.**
- **Which part is `shop_se`?** The south-east block was built 1911-12 (S343-S347, D155), so it is
  most likely the "new portion" of both articles: underfloor supply at the columns and, by
  Colvin, the air washer. Not stated by either source (low-medium).
- **S001 p.24, leaf 45 (page image read by an earlier run):** old buildings heated "by indirect
  system on the first floors". S001 pp.412-413, leaves 437-438 (OCR, page image not read): the
  new six-storey buildings change the air about every 25 minutes through eight Sirocco units
  with water-spray washers that collect "all dust particles"; August 1914 on, not the machine
  shop.
- **S360 O'Brien, Heating and Ventilating Magazine, Sept 1914 (OCR).** The same new buildings:
  in winter the air is mostly recirculated through the purifier, which removes "particles of
  dust, soot, oil and other vapors taken up by the air in its passage over the machines and
  workmen". Confirms that machine-shop air carried oil vapour and soot; new buildings only.
- **S120 (1922):** "When we put up the older buildings, we did not understand so much about
  ventilation as we do to-day." Later admission that the older buildings were the worse
  ventilated; which buildings are "older" is not stated.
- **S330 Clewell (1913)** distinguishes spaces "free from belting", spaces "filled with many
  belts" and those with "much dust and dirt" in the air, as in the foundry; a test factory space
  "with not a great deal of dust and dirt in the air" lost light on its reflectors over 13 weeks.
  No visibility or extinction figure.
- **Not found:** any measured visibility, dust count or smoke reading for a Highland Park shop.

### 3.2 From the plates, by a method that does not use the twin

**Method.** Distances from the committed camera `world/cameras/R001.json` (f 5310 px, plant
feet) by intersecting the pixel ray with the floor (pipe-leg flanges) or with the far-row head
plane Y = 152.8 ft (`R001.corr.json`). Known-dark objects: black-painted pipe legs, black caps
and coats. In haze a black object at distance d gains airlight J (1 - e^(-sigma d)). To turn
print values into luminance I bracket the unknown print curve as L proportional to v^k with
k 1.2 to 2.2 (k about 1.2-1.4 makes a black waistcoat (0.063) and the white sleeve (0.88) differ
by the 1:20 to 1:30 one expects of black wool and white cotton; 2.2 is a hard print). For J,
single scattering in a top-lit room gives J about 1.4 x albedo x the radiance of a white
vertical surface (mean sky-hemisphere radiance E/2pi against 0.35 E/pi for a white sleeve
facing the lens; estimate, uncertain by about a factor 2, more towards the glazing where
scattering is forward). The plate therefore fixes the **scattering coefficient** sigma_s =
albedo x extinction; extinction follows only with an albedo (the twin uses 0.5).

**Flash plates are excluded** (R002, R003, R108, R110, R111, R112): the flash falls off with
distance squared and does not light the haze (photographs show no veil in front of the
subject), so near objects are flash-lit and far ones daylit; the lift of darks with distance
measures the flash's fall-off, not the air. All are also 150-ppi halftones whose darkest ink
(about 0.04-0.08) masks small lifts. **R004** (daylight, low-medium) is a halftone too, with a
low-confidence camera whose view direction is open (D144): not used quantitatively; earlier
reading: figures at about 30 ft "as legible as near ones" (`hist_r11.md`).

**R001, bench height (r001_dark_lift.py).**

| Object | Distance (m) | darkest value (p2 or row minimum) |
|---|---|---|
| pipe leg A | 3.9 | 0.012 |
| black waistcoat (spectacles man) | 4.3 (3.5-5.1) | 0.063 |
| pipe leg B | 5.2 | 0.012 |
| pipe legs C | 6.7 | 0.024-0.031 |
| bent man, cap | 7.3 (5.9-8.6) | 0.039 |
| pipe leg D | 8.2 | 0.082-0.094 (lit on its left side; brighter than C by lighting, not by 1.5 m of air) |
| third man, cap | 8.9 (7.3-10.5) | 0.059 |
| moustache man, coat | 10.0 (8.1-11.8) | 0.039 |
| far men, caps (motion-blurred) | 11.6-13.6 | 0.11-0.13 (blur mixes cap and background) |

Distances in brackets: head plane +-1 ft. Paper black of the print is 0.012-0.016 (plate p0.5-p1).
The lower envelope rises from 0.012 at 4-5 m to about 0.035 at 7-10 m. Read as haze alone
(Delta d about 5 m): sigma_s about 0.0013 (k 1.37), 0.0021 (k 1.2), 0.0001 (k 2.2) per m; with
albedo 0.5, **extinction about 0.0002 to 0.004 per m, central about 0.003**. Part of the lift is
lighting (leg D shows how much the lighting alone varies), so this is an upper-side estimate;
the soft toe of the paper could also hide some lift. **The present floor value 0.003 lies
inside.**

**R001, overhead.** Top sixth of the frame against the lower two thirds, five column bands
(distance to a plane at the girder underside, Z 10 ft, estimate, about 19-20 m; to 13 ft about
29 m):

| band (u) | top p2 | top median | lower p2 |
|---|---|---|---|
| 0-783 | 0.149 | 0.614 | 0.031 |
| 783-1566 | 0.129 | 0.490 | 0.031 |
| 1566-2349 | 0.196 | 0.592 | 0.020 |
| 2349-3132 | 0.220 | 0.475 | 0.012 |
| 3132-3916 | 0.286 | 0.396 | 0.016 |

The darks overhead are lifted to 0.13-0.29 against paper black below. Read as haze alone over
about 25 m: sigma_s about 0.005 (k 1.37), 0.006 (k 1.2), 0.0017 (k 2.2) per m; with albedo 0.5,
**extinction about 0.003 to 0.012 per m, central about 0.01**. But the band at u 0-783 holds
pulleys and girders only 3-6 m from the lens (`shop_se.json` haze `perCamera_withdrawn`, light
pass 7d), and its darks are lifted as much (0.149): there the lift cannot be haze. Other causes:
spinning pulleys and running belts blurred to grey during the exposure, overhead members lit
from the glazing above, veiling glare from the bright far field at the top of the frame. So the
overhead figure is an **upper bound**, and the present roof value 0.012 sits at it.

**Long views down the main craneway** (S142 Fig. 5, 8 May 1913, p.760, page image; S001 p.419
upper, leaf 444, 1914-15): the far end wall's window mullions remain legible at the vanishing
point, and in Fig. 5 the crane bridge lettering is crisp at mid distance. At several hundred
feet a 5 to 10 % contrast threshold gives a mean extinction along those sight lines below about
0.01 to 0.02 per m. Low confidence: halftones, Fig. 5 may be retouched (the lettering and a pale
patch beside the hook look worked), distances not measured, a craneway with a glazed roof is
not the sawtooth bay.

### 3.3 Physical bracket (reasoning; estimate)

Extinction = mass extinction efficiency x mass concentration. Machining oil mist droplets of
about 0.5-3 um have an efficiency of about 1-4 m2/g (Mie, Q_ext about 2, density 0.9).
For a bracket of mist concentrations: the present US recommended exposure limit for
metalworking fluid aerosol is 0.4-0.5 mg/m3 (S363, NIOSH 1998), and surveyed modern shops
mostly lie near or below it (S363, search summary only); a 1913 shop with belt drives, oil cups,
flooded cutting and no local exhaust may plausibly have run at 1-5 mg/m3 (not sourced).
That gives **0.001 to 0.02 per m**, to which the city's smoke drawn in through ventilators adds
and the air washer of the new portion subtracts (S142). Koschmieder visibility (3.9 / sigma):
0.003 per m is about 1.3 km, 0.012 per m about 330 m, 0.02 per m about 200 m. Both present
values lie inside the bracket.

### 3.4 Finding

Both present values lie inside what the evidence allows, the roof value at its upper edge.
Proposal (both conditional on albedo 0.5; low confidence):
- floor 0.003 per m: keep (range 0.001-0.005);
- roof 0.008 per m (range 0.003-0.015): the plate's roof figure is an upper bound since part of
  the lift overhead is not haze, and the south-east block was the "new portion" with column
  outlets and an air washer (S142, S359, low-medium for the identification). Keeping 0.012 is
  also defensible; the difference is inside the uncertainty.
- Relabel both from "fitted, provisional" to "estimate, bracketed by
  `docs/research/air_and_lamps.md`" with this method; the stratification (roof about 2-4 times
  the floor) has no source and stays an estimate.

**Conflicts found:**
- H1. `shop_se.json` haze `description` says the in-shop heating is an "indirect system" with hot
  air from ducts "cf. the large duct in R112". For the new portion, Colvin and Chapman (1913) put
  the supply **under the floor with outlets at the columns**, overhead ducts only in the old part
  (already raised in D155 (c)).
- H2. (Not a lighting input; recorded because it was found.) Chapman, 10 May 1913: "The distance
  from the floor line to the bottom of the trusses in the machine shop is approximately 14 ft."
  The model's girder underside is 10 ft (estimate, D155 item 1). The sentence does not say which
  part of the machine shop, and "trusses" may be the sawtooth trusses above the girders. For the
  chief architect: a primary figure bearing on D155.

## 4. Downloads that would need a yes (not fetched)

| What | URL | Size | Rights | Why |
|---|---|---|---|---|
| Domestic Engineering, 10 May 1913 (v.63 no.6), pp.404-405: Fig. 3 toilet room in the older machine shop, Fig. 5 general view of the new machine shop, 1913 | https://archive.org/details/sim_plumbing-heating-piping_1913-05-10_63_6 (PDF 27.3 MB; single page images via the reader) | 27.3 MB (PDF) | US public domain (1913) | two dated 1913 interiors of the old and new machine shop: lamps, ducts, natural light, truss height |
| Iron Age, 6 June 1912 (v.89 no.23), p.1385, Fig. 5 foundry pouring floor "... cial Lighting" | https://archive.org/details/sim_chiltons-iron-age_1912-06-06_89_23 | not checked | US public domain (1912) | full caption and the foundry's fittings in 1912 |
| NIOSH 98-102, Criteria for a Recommended Standard: Metalworking Fluids (1998), exposure chapter | https://www.cdc.gov/niosh/docs/98-102/ | not checked (PDF) | US federal work, public domain | to replace the search-summary figures in S363 by read ones |

## 5. What this run did not do

- No page image was read for S359, S360, S361, S362 (OCR text only, quotes marked so).
- The R001 haze reading rests on an assumed print-curve bracket and an estimated airlight; it
  is an order-of-magnitude bound, not a measurement of extinction.
- The flash plates were not modelled; R004 was not used quantitatively.
- Ford Times 1913-14, Albert Kahn and Truscon literature on the sawtooth shops, and Electrical
  World issue texts (beyond the volume indexes) were not read; Engineering Record 1910-12 and
  Iron Age 1910-11 on the plant's construction were not searched issue by issue.
