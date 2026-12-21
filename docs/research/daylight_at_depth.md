# Daylight at depth, interior reflectances and period interior exposure practice

Historian, branch `hist-daylight`, 2026-12-21. This is a sources-only study for D234 (in flash-lit "1914 photo" views,
the far hall prints near-black because only daylight lights it). No code, render, bake or GPU work was done.

**Rules kept.** No matched check-4 photograph (R001, R002, R003, R004, R108, R110, R111, R112) was opened. Their
G facts are taken only from `docs/research/flash_practice_r18.md`. No tone or brightness value is read from any
photograph. `eval_private/`, `docs/predictions/` and the two excluded research files were not read or grepped. Nothing
was downloaded into the repository. Text sources were read as archive.org OCR, streamed to a scratch directory; page
images were read where a number matters (marked "page image").

**Ledger.** New ids are S384 to S395. There are also additions to S001, S362, S367 and S368. All are under "Added by
historian hist-daylight" in `docs/sources.md`.

**Scope.** Nothing here proposes a value for any input. Where I compute something, it is marked `estimate` and
given only to compare a source with a current input.

## 1. Daylight inside: levels, daylight factor, glazing, glass, dirt

### 1.1 Highland Park itself (dated facts)

| Fact | Source | Date | Confidence |
|---|---|---|---|
| "The exterior walls of all factory buildings show about 75 per cent of glass, double strength, in steel sash." Two of the four craneway roofs and the auto shed are "nearly 100 per cent ribbed wire glass". The machine shop and foundry roofs are "saw-toothed". | S001 p.24, leaf 45 (page image) | 1914-15 | high |
| The glass of the machine-shop sawtooth is **not stated** anywhere in S001. "Double strength" (clear sheet window glass) is stated for the walls only. | S001 p.24; searched S001 OCR for "wire glass", "ribbed", "saw-tooth", "skylight" | | high (absence) |
| The new 1914 six-storey buildings have craneway lanterns "roofed with wired glass". Arnold calls them "the best day-lighted of any shop floors within my observations". | S001 p.393, leaf 418 (OCR); p.406, leaf 431 (page image) | 1914 | high |
| "Light is the first essential of low labor-cost factory production." Older factories are described as a "bat-and-mole twilight". Overhead countershafting spoils machine-shop lighting. | S001 p.404, leaf 429 (OCR) | 1914 | high (wording) |
| In the foundry, the pendulum mould carrier obscures "the saw-tooth lighting". | S001 p.332, leaf 355 (OCR) | 1914 | medium |
| Iron Age, Fig. 3, section "from the West to the East": the west machine shop has a sawtooth with steep short faces and long low slopes. The steep faces point toward the Main Building side of the drawing. Which compass side they face is not resolved (the viewing direction is not stated), and this is the 1912 west shop, not the south-east block. | S362 p.1385 (page image) | June 1912 | shape high; orientation low |
| The plant was nicknamed the "Crystal Palace" for its glass. | S395 (Biggs 1996, chapter title), Babson 1984: web summaries only | secondary | low |
| A measured foot-candle level or daylight factor for any Highland Park floor | **not found** | | |

### 1.2 Period measurements and design figures (not Ford)

| Quantity | Value | Source, page | Date, place | Confidence |
|---|---|---|---|---|
| Roof-lit buildings: daylight factor (interior over outside unobstructed illumination) | "very uniform and may attain from 2 to 10 per cent" | S385 p.372; S386 p.124 | UK 1913-15 | medium-high |
| Roof-lit buildings, "of the order of" | 2 % | S385 p.387 | UK | medium-high |
| Mid-point daylight factor, roof lighting | foundries 1.4 %; all factories excluding foundries 2.3 %; including foundries 1.9 % | S385 p.388 | UK survey | medium-high (OCR table) |
| Mid-point daylight factor, combined roof and side lighting | 0.6 / 1.8 / 1.0 % (same columns) | S385 p.388 | UK | medium-high |
| Mid-point daylight factor, side lighting only | 0.25 % | S385 p.388 | UK | medium-high |
| Engineering machine shops, daylight factor at the point of work | range 0.23-5.2 %, mid-point 1.5 % (floor mid-point blank in the OCR). Forges and heavy work: floor 1.2 %, point of work 0.3-3.4 %, mid-point 1.0 % | S385 p.389 | UK | medium (OCR column alignment) |
| Centre of some side-lit rooms | "as low as 0.01 per cent" | S385 p.387 | UK | medium-high |
| Dirty glass against clean glass (two different foundries) | mean daylight factor ".38%" against "5.8%" for "an inferior installation with clean glass" | S386 p.125 (quoting the Committee) | UK | medium |
| Outside, horizontal, overcast ("dense cloud layer"), by solar altitude | 726 fc at 20.2°; 1,505 at 41.0°; 2,150 at 61.4°; 2,950 at 71.4° | S384 Table 4, p.618 (page image) | Washington 1921-22 | high |
| Outside, vertical (mean of azimuths), same skies | 279 / 613 / 932 / 1,138 fc | S384 Table 4 | Washington | high |
| Cloudy sky: horizontal against vertical | horizontal "considerably more than twice" vertical | S384 p.615 | | high |
| Seasonal effect, cloudy skies | none beyond solar altitude ("no seasonal variation") | S384 Table 4 heading | | high |
| Outside, UK | December average 500 fc (10 a.m.) to 700 fc (midday); June midday about 4,000 | S385 pp.387-388 | UK | medium |
| Overcast against clear sky (Chicago, Luxfer Prism tests 1897) | overcast sky gives "about double" the light of a perfectly clear day | S389 p.652 | Chicago 1897 | medium |
| White paper indoors against outdoors, "an average room" | "say 1000 to 1". An exposure of about 1/5 s outdoors against "say 5 minutes" indoors at the same stop | S389 p.650 | US 1910 | medium (illustrative) |
| A factory's measured daylight | average 32 fc, minimum 8.6 fc (Thorp) | S386 preface | UK, n.d. | low-medium |
| Daylight that sufficed in a weaving room before lamps were added | 3.2 fc | S389 p.675 (after Marks 1910) | US | medium |
| Minimum interior daylight on a dark day | not below 1 % of sky brightness, "about 2 foot-candles" (Ruzicka) | S389 p.652 | 1907 | medium |
| Window-to-floor area | "1 to 4 and 1 to 5 being American figures for factories" | S386 p.129 | | medium |
| Sill ratio (minimum) | 1 : 100 | S386 p.130 | UK | medium |
| Plain window glass absorption at normal incidence | "about 10 per cent" | S390 p.69 | US 1919 | medium-high |
| Ribbed wire glass against factory ribbed glass | "about 20 per cent. less effective" (the light at depth in a room, Norton's tests; this is not a transmission) | S390 p.70; S389 p.653 | MIT before 1910; Aberthaw 1918 | medium |
| Factory ribbed glass | "almost perfect diffusion" | S389 p.653 | | medium |
| Whitewashing the glass against sun | "largely practised in summer"; it causes "considerable loss of light" | S385 p.373; S387 p.621; S388 (Feb 1914 p.89) | UK, US | high |
| Cleanliness of glass | "Whatever glass is used, cleanliness is essential" | S387 p.621 | US 1918 | high |
| Sawtooth daylight under cloud | the direct sky component is "the major portion of the total" | S387 p.621 | US 1918 | high |
| Shading of a sawtooth's glazing by the next tooth | per cent of skylight cut off by the adjacent tooth, by glazing tilt and lune width; OCR'd cells about 4 to 53 (Table 13) | S384 pp.627-628 (OCR) | | medium |
| Smoky city | Chicago Loop: clear-sky light on surfaces facing away from the sun about 2/3 of Washington's | S384 p.615 | Chicago 1921-22 | medium |

**Answer 1.**
- At Highland Park the sources give glazing shares (walls about 75 % glass; two craneways and the auto shed nearly all
  glass). They give no light level, no daylight factor and no glass type for the machine-shop sawtooth.
- Period measurements of roof-lit factories give daylight factors of about 2 % (mid-point 2.3 % without foundries;
  machine shops at the point of work 1.5 %, range 0.23-5.2 %). The Committee calls roof light "very uniform", and
  Brown gives the reason: the sky component dominates under a sawtooth.
- Side-lit interiors fall to 0.25 % mid-point, and to as low as 0.01 % at the centre of some rooms. Light falls off
  steeply with depth under side light only, not under roof light.
- Glass: plain glass loses about 10 % at normal incidence. No period transmission figure for ribbed or wired glass was
  found; the 20 % for ribbed wire glass is an effect at depth, not a transmission. Dirt can cost an order of magnitude
  (0.38 % against 5.8 %), but those are two different foundries, so this is not a dirt factor.

## 2. Interior reflectances

| Surface | Value | Source | Date | Confidence |
|---|---|---|---|---|
| Limewash, new and clean | 66.5 % (Bloch). Clinton: "Under working conditions no doubt these would be considerably diminished" | S388 p.242 | 1914 | medium |
| Whitewashed ceilings "in the generality" | 66 % thought "somewhat high" (Ritchie) | S388 p.235 | 1914 | medium |
| Boarded long slope of a sawtooth roof | "generally far from white" (Ritchie). "Safer to neglect" its reflection (Clinton) | S388 pp.235, 242 | 1914 | medium |
| White-painted sawtooth ceiling, design value | R = 0.60. White slag roof 0.5 | S387 pp.619-620 | 1918 | high (wording) |
| Black ceiling and roof against white | about 30 % less daylight in Brown's example | S387 p.621 | 1918 | medium |
| Measured walls and ceilings, New York garment lofts (side-lit, mostly white) | walls average 65 %, ceilings 73 %. Alabastine highest, then whitewash and white paint | S391 p.119 | 1913-14 | medium-high |
| Dark walls | "about 5 to 10 per cent" | S391 about p.140 | 1915 | medium |
| White paint, new / old | 82-89 % / 75-85 % | S392 | about 1928 | medium |
| White paints near the ceiling of a factory with metallic and graphitic dust, mean over 20 months | 52.9-69.9 % (initial mean of 26 paints 81.1 %) | S392 Table 4 | about 1928 | medium |
| Smoke-covered | "possibly only 10 per cent". Whitewash and calcimine are "particularly susceptible" to soiling | S392 | about 1928 | medium |
| Natural wood, brown stain | 17-29 % | S392 | about 1928 | medium |
| Plain deal clean / dirty; light-cream paint | 0.45 / 0.20; 0.52 (already in the ledger) | S329 p.49 | 1912 | medium |
| Ford: whitewash or paint colour of the machine-shop deck, walls and columns | **not found** (S001 p.419 "Note Light and Cleanliness of Shop" is the new buildings; S147 light paint, already ledgered) | | | |
| Oily wood-block or plank floor reflectance | **not found**. Nearest: wood brown stain 17-29 % (S392), plain deal dirty 0.20 (S329), dark surfaces 5-10 % (S391) | | | |

**Answer 2.**
- Clean whitewash is about 0.66 (1914), and the period writers say at once that working conditions lower it. A white
  sawtooth ceiling was designed at 0.60 (1918). Maintained white paint in a dusty factory measured 0.53-0.70 (about
  1928). Smoke-covered surfaces measured about 0.10.
- The boarded long slope of an ordinary sawtooth was "generally far from white" (1914). There is no number for that
  surface.
- No source gives a Ford figure for any of these surfaces.

## 3. Photographic practice for large factory interiors, 1910-1917

| Statement | Source | Date | Confidence |
|---|---|---|---|
| Bennett's table: "Rooms or workshops with skylights 10 to 20 sec." at f/16 on a 200 H&D plate, best light at midday in June | S320 p.231 (ledgered; D220 rests on it) | 1913 | high |
| The same table reduced to 200 H&D at f/8: "Workshops 7 seconds to 1 minute"; "Same with skylights. 3 to 6 seconds". Burton: "Fairly lighted interior 20 seconds" | S368 p.49 | 1917 | high |
| Factories: many workers "almost certain to assure us some movement in even a brief space of time". With skylights and ample windows "it will be found possible often to keep the exposure to a second or two", unless the room is so large that the lens must be stopped down. "In other cases it is better to introduce one or more flashes than risk movement", because such pictures are for record and "definition is the chief desideratum". The connected flash-bag system is the most convenient. | S368 p.35 | 1917 | high |
| Flash used to fill shadows inside a daylight exposure: "In making difficult interiors by daylight, a few inches of ribbon burnt here and there during the exposure will serve to illuminate deep shadows", "immensely useful in photographing heavy machinery" | S367 p.122 | Dec 1914 | high |
| Flash was "financial success to many specialists in the photography of engineering and machine-shop work" | S367 p.114 | 1914 | high |
| Open flash: open the lens, fire, "Close the lens immediately after the flash". Room lights may stay lit. | S367 p.132 | 1914 | high |
| Flash "combined with daylight, to obtain instantaneous exposure" (portraiture) | S367 about pp.419-421 | 1914 | medium |
| Factories: "As a general rule daylight may be used as the illuminant" | S321 ¶177 (ledgered) | | high |
| Where men work, a short exposure; auxiliary magnesium "for the shadows" | S320 p.235; Cassell p.49 (hist_r14 E9, E11; ledgered) | | high |
| Ford plates: "The pictures are flash, actual work, no posing." | S001 p.227, leaf 250 (ledgered) | 1914 | high |
| Spooner & Wells photographed Highland Park in 1913 for Fred H. Colvin of American Machinist. Many plates appeared in American Machinist from 8 May to 18 Sept 1913. | S393 (SNAC summary, not read) | 1913 | low |
| Ford started a motion-picture (and still) department at Highland Park in 1914 with two men | S394 (blog summary, not read) | 1914 | low |
| Unmatched plates (G only, no tones read): S001 p.24 "Endless Belt Conveyor between Two Rows of Punch Presses" is a flash plate (near men sharp and lit). American Machinist 11 Sept 1913 p.442 Fig. 11 (stationary chassis assembly, side-lit multi-storey room) looks like a daylight time exposure: the far room is drawn by window light and the men are blurred. | local copies, `docs/reference/S001/raw`, `docs/reference/periodicals/american-machinist/AM1913-09-11_p442` | 1913-14 | medium / medium-low |
| How Spooner & Wells or Ford's own photographers exposed (stop, plate, flash or time) | **not found** | | |

**Answer 3.** The period manuals describe three regimes for factory interiors, all current in 1914-17:
- **(a) Daylight time exposure.** Bennett's table gives 3-6 s at f/8 on 200 H&D in the best light. Practice "often"
  kept skylit factories to "a second or two".
- **(b) Daylight time exposure with flash added for the shadows.** This is S367 p.122 and Cassell's auxiliary
  magnesium. The daylight gets the whole exposure and the flash fills.
- **(c) Flash instead of a long exposure.** This is used to avoid movement where the room is large or dim (S368 p.35).
  The shutter is closed right after the flash (S367 p.132), so daylight gets about the open time only.

The existing r18 study already places the matched plates in these regimes as G facts. R001 and R004 are daylight time
exposures. R003 is open flash with a daylight share. R108 and R112 are short flash. R111 is flash plus some daylight.
No source states which regime Spooner & Wells or Ford's department used as a rule.

## 4. Artificial light by day, 1913-14

| Statement | Source | Confidence |
|---|---|---|
| New 1914 buildings: clusters of four 60 W tungsten lamps; Cooper Hewitt quartz lamps in the craneways | S001 p.401, leaf 426 (in `air_and_lamps.md`) | high |
| Lamps are night lighting, switched locally | S001 p.404, leaf 429 (in `air_and_lamps.md`) | high |
| Lamps by day only on dark days | S330 Clewell (in `air_and_lamps.md`) | medium |
| Daylight sufficed down to 3.2 fc; below that, artificial light was added | S389 p.675 | medium |
| With a sill ratio of 1 : 100, "artificial light would only be required towards the end of a winter's day" | S386 p.130 | medium |
| UK engineering machine shops, artificial light at the point of work: mid-point 1.6 fc (range 0.57-10) | S385 p.389 | medium |
| Lamp type in the old (1910-13) machine shops, and whether any burned in the day shift | **not found** (archive.org full-text search for Ford with tungsten, Cooper Hewitt or arc lamps: no relevant hit) | |

**Answer 4.** The sources agree that lamps were night or dark-day lighting. The only Ford statements are S001
pp.401-404, about the 1914 new buildings. Nothing found says what lamps hung in the old machine shop, or that any
burned by day there. The matched-plate G facts in `air_and_lamps.md` (unlit lamps on R001) are unchanged.

## 5. What this implies for the model

Each item lists the current input (value and file), then what the sources support or contradict. No value is
proposed.

### Window transmission
**Current:** `mat.env.glass_wired` mean 0.30 (transmission 0.6 × meanScale 0.5), estimate: "roughly 0.75-0.8 clean ...
roughly halve it". `mat.env.glass_window` mean 0.45 (`world/materials/library.json`).

- **Supports, in part.** Plain glass loses about 10 % (S390), so clean clear sheet glass is about 0.9. This sits above
  the clean figure assumed for ribbed glass; the ribbed-glass figure itself is still unsourced. Dirt is a large and
  real factor (S386, S387), but no source gives a dirt factor that fits this shop. The 0.38 % against 5.8 % compares
  two different foundries.
- **Unsupported.** The assumption that the shop's sawtooth carried ribbed wired glass. S001 p.24 states that glass for
  two craneways and the auto shed only. The ledger's "ribbed wire glass" must not be read as applying to the
  machine-shop sawtooth.
- **Not a calibration target.** The period daylight factors (2-10 %, mid-point 1.5-2.3 %) are an outcome of glass,
  dirt, geometry and reflectances together. If the chief architect wants to use them as a check on the bake, that is a
  decision for `docs/decisions.md`. Tuning the transmission until the floor gives 2 % would back-solve an input from
  an output.
- **Already noted in D220.** The absolute glass and sky level cancel under the exposure rules. What these sources bear
  on is the depth profile (below).

### Depth profile
**Current:** the dark far hall (D234).

- **Supports uniform daylight in a sawtooth shop.** The sources say roof light is "very uniform" and the sky component
  dominates (S385, S387). Under a sawtooth, a far floor and a near floor should get the same order of daylight. The far
  hall should drop off steeply only where the light is side light alone (0.25 % mid-point, to 0.01 % in deep centres).
- **Points to geometry, not light level.** If the model's far hall is roof-lit, its darkness on flash plates comes
  mainly from the flash-to-daylight ratio (below), not from a fall-off of daylight. This agrees with D234. If the model
  shows a strong daylight fall-off with depth under the sawtooth, that contradicts these sources. The check is a bake
  probe, not a source question.

### Whitewash and reflectances
**Current:**
- `mat.env.brick` wall above the dado: shipping linear 0.507; 0.400 is queued (D220 ruling 3,
  `world/lighting/rebake_queue/light-depth49_whitewash.patch`).
- `mat.env.deck_paint`: texture meanY 0.40 × soiling 0.444 = effective 0.178.
- `mat.env.wood_block` floor: meanY 0.21.

The sources give two readings:
- **Maintained-white reading.** Clean limewash 0.665 (S388). White sawtooth ceiling designed at 0.60 (S387). White
  paint near a dusty factory ceiling 0.53-0.70 over 20 months (S392, about 1928). Measured lofts: walls 0.65, ceilings
  0.73 (S391). Both the queued wall value of 0.40 and the deck's 0.178 lie **below** this whole band.
- **Unwhite-deck reading.** The boarded long slope of an ordinary sawtooth "generally far from white" (S388). Smoke-
  covered surfaces about 0.10 (S392). Whitewash especially quick to soil (S392). Soiled deal 0.20 (S329). The deck's
  0.178 fits this reading.

Neither reading is Ford-specific for the old machine shop. Arnold's stress on light and cleanliness (S001 pp.404,
406, 419) is about the 1914 new buildings.

**Floor.** The 0.21 is within the nearest period figures: wood brown stain 0.17-0.29 (S392) and soiled deal 0.20
(S329). There is no oily-floor figure.

### Sky
**Current:** CIE standard overcast, horizonRatio 0.333, sun off, January 15 at 10:00, sun altitude 20.6°
(`world/lighting/shop_se.json`).

- **Supports.** Kimball and Hand measured near-horizon brightness at 0.25-0.42 of the zenith under cloud (Chicago
  winter, sun 20°; Washington Fig. 4 about 0.4). Horizontal illumination is more than twice vertical under cloud.
  Their charts are computed for 42° N, Detroit's latitude. Under cloud there is no seasonal effect beyond solar
  altitude.
- **Also in the record.** The Chicago tests found overcast skies brighter than clear ones (S389). The Chicago Loop's
  smoke cut clear-sky light to about 2/3 (S384), but that figure is for Chicago, not Detroit.

### Daylight exposure time T_day
**Current:** 27 s at f/11 on 146 H&D; range 13-52 s. It is Bennett's 10-20 s (S320) × 0.473 × 1.37 × a season factor
of 2-4 (estimate, geometric middle 2.83).

- **Supports the base.** S368 p.49 reduces the same Bennett table to f/8 on 200 H&D: "skylights 3 to 6 seconds". That
  is the same as S320's 10-20 s at f/16 (factor 1/4), so the base figure is confirmed by a second printing.
- **Season factor (estimate, arithmetic only).** Kimball's overcast table gives 2,950 fc at sun 71° (June midday,
  Washington) against 726 fc at 20° (January forenoon): ratio 4.1. For April midday (about 58°, near the 61.4° row) the
  ratio is about 1.4. For September midday (about 50°) the ratio falls between the 41° and 61° rows, about 1.4-2.0.
  - If Bennett's "best light" means a bright June midday that is not overcast, the outdoor ratio is larger than these
    overcast ratios. No clear-sky number for that comparison was read.
  - So the model's factor of 2-4 is about right for the bake's January forenoon. It is high for plates taken at an
    April or September midday. The plates' hour and weather are not known.
- **Contradicted by practice.** "It will be found possible often to keep the exposure to a second or two" in skylit
  factories (S368 p.35). The model's 27 s at f/11 on 146 H&D equals about 10 s at f/8 on 200 H&D (estimate: ÷1.89 for
  the stop, ÷1.37 for the plate). That is 5-10 times the practice figure, and 2-3 times Bennett's own 3-6 s. See
  conflict C1.

### Flash charge rule k = T_day / (9 t_open) = 3.0 per m², t_open 1 s
- **Supports regime (c).** For plates of regime (c), short flash with the shutter closed right after (S367 p.132,
  S368 p.35), daylight gets about t_open / T_day of a full exposure, which is the rule's assumption.
- **Does not cover regime (b).** For plates of regime (b), daylight time exposure with flash fill (S367 p.122, Cassell
  p.49), daylight is exposed for about T_day and the flash only fills. On such plates the far field would print as a
  full daylight exposure, not at 1/27.
- **Hinges on a G fact per plate.** The r18 regime of each plate decides which case applies (R003 "open flash with
  daylight share", R111 "flash plus some daylight"). One rule for all flash plates is a modelling choice the sources
  do not force.

### Lamp state
**Current:** lamps off by day. This is supported (S001 p.404, Clewell, S386, S389). Lamps were lit by day only on dark
days, or below about 2-3 fc of daylight (S389). There is no Ford statement for the old shop.

## 6. Conflicts for the chief architect (not resolved here)

- **C1. Exposure length.**
  - Reading A: Bennett's tables give skylit workshops 10-20 s at f/16, which is 3-6 s at f/8 on 200 H&D, in the best
    light (S320 p.231; S368 p.49). The model's T_day of 27 s builds on this.
  - Reading B: practice "often" kept skylit factory exposures to "a second or two" (S368 p.35, 1917).
  - The two differ by a factor of about 3-10 after the stop and plate conversion (estimate). Reading B may mean faster
    lenses, underexposure accepted for record work, or brighter factories than Bennett's row. The source does not say
    which.
- **C2. What the flash does on a factory plate.**
  - Reading A: flash replaces a long exposure; shutter closed after the flash (S368 p.35; S367 p.132; S320 p.235
    short exposure).
  - Reading B: flash fills shadows inside a daylight time exposure (S367 p.122; Cassell p.49 in hist_r14 E11).
  - Both are period practice. D220 applies Reading A to every flash plate.
- **C3. Deck and wall reflectance.**
  - Reading A: maintained white is 0.53-0.70 (S387 0.60 design; S392 0.53-0.70 in a dusty factory; S388 limewash
    0.665 new).
  - Reading B: a boarded sawtooth slope is "far from white", and smoke-covered surfaces are about 0.10 (S388, S392).
  - The model's deck 0.178 and queued wall 0.40 follow Reading B together with Bell's soiling factor (S329).
- **C4. Glass of the machine-shop sawtooth.**
  - Reading A: the model and the ledger assume ribbed wired glass (`mat.env.glass_wired`).
  - Reading B: S001 p.24 states ribbed wire glass only for two craneways and the auto shed, and "double strength"
    glass for walls. It states no type for the sawtooth.
- **C5. Sawtooth orientation.**
  - Reading A: the model has the south-east block's glazing facing plant east (low confidence; `sunPatchJudgement`).
  - Reading B: in the 1912 Iron Age section the west machine shop's steep faces point toward the Main Building side of
    the drawing.
  - The drawing's viewing direction is unknown and it shows another block, so it neither confirms nor contradicts
    Reading A. It is recorded so that nobody reads it as either.

## 7. Not found (searched)

- **Highland Park light level or daylight factor.** Searched S001 OCR ("light", "foot-candle", "window", "glass",
  "skylight"), Iron Age 1912 (S362), and archive.org full text ("Highland Park" with "foot-candles", "daylight").
- **Transmission of ribbed or wired glass, or of double-strength glass, 1905-1920.** Searched archive.org full text
  ("wire glass" and "ribbed glass" with "per cent of the light"); the Johns Hopkins lectures 1911 (S389); Clewell 1919
  (S390). Only diffusion results and the 10 % for plain glass were found.
- **Whitewash or paint at Ford, and oily wood floor reflectance.** Searched S001, S147, archive.org full text.
- **Lamps in the old machine shop.** Searched S001 OCR; archive.org full text for Ford with tungsten, Cooper Hewitt or
  arc lamps (hits were Model T headlamps and unrelated 1915-16 Electrical Review items).
- **Spooner & Wells technique, or Ford photo department practice.** Searched web summaries only. The SNAC record and
  The Henry Ford blog pages timed out, and the finding aid was not read.
- **Departmental Committee First Report (1915) itself.** Not on archive.org; read only through S385 and S386.

## 8. Rights

- **US public domain** (all used as text, quoted briefly): S001, S362, S367, S368, S384 (US government), S385, S386,
  S387, S388, S389, S390, S391 (US government).
- **UK status** of S385, S386 and S388 is open (authors' death years not established), so they are only cited and
  quoted briefly.
- **S392** (GE, about 1928): renewal not checked; cited briefly.
- **S393, S394, S395**: catalogue metadata, a blog and an in-copyright book; cited only, nothing copied.
- **Images.** No image was copied into the repository. The local American Machinist and S001 page images are already
  in the repository and were viewed, not altered.
