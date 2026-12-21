# Reflectances and glazing of the machine shop (D235 C3, C4, C5)

Historian, branch `hist-c3c4`, 2026-12-21. This is a sources-only study for D237 ruling 3. The model's working-plane
daylight factor is 1.19 % median (p10-p90 0.66-1.70 %). C3 (reflectances) and C4 (glazing transmission) are to be
settled on their own evidence. No code, render, bake or GPU work was done.

**Rules kept.**
- No matched check-4 plate (R001-R004, R108, R110-R112) was opened. No tone or brightness was read from any
  photograph.
- `eval_private/`, `docs/predictions/` and the two excluded research files were not read or grepped.
- Nothing was downloaded into the repository. Archive.org OCR and page images, and one BRE PDF, were read in the
  session scratchpad.
- "Page image" means I read the printed page. "OCR" means I read the djvu text only.

**Guardrail 1.** Each value below rests on its own source. None was chosen to move the daylight factor toward the
2-10 % band. Section 6 states how each recommendation would move the daylight factor, so that the reviewer can
check this. That direction was not used to pick any value.

**Ledger.** New ids S396-S406 and an S001 addition, under "Added by historian hist-c3c4" in `docs/sources.md`.

## 0. Which building, which roof (from the project's own sources first)

| Fact | Source | Date | Confidence |
|---|---|---|---|
| The matched magneto views stand in the one-storey, steel-framed machine shop. 1913: R001, motor-assembling department. 1914: the chain line was rebuilt where it stood. On the Feb 1914 plan this is the south-east block (X 483-741, Y 30-568). | `magneto_location.md` §1-2 (T1-T10, plans S106, S001 leaf 47) | 1913-14 | medium |
| "Roofs ... flat except on the machine shop and foundry, which are saw-toothed" | S001 pp.23-24, leaves 44-45 (page images re-read) | 1914-15 | high |
| The whole south-east block is hatched "SAW-TOOTH ROOF OVER MACHINE SHOP", with no second floor over it. Ridges run N-S in this block and E-W in the west half and the NE block. The pitch is about 20 ft. | S001 leaf 47, measured in `magneto_location.md` §2.1 | Feb 1914 | medium |
| The glazed faces of the SE block's teeth face plant **east** | S343-S346, `hist_r16.md` §1-2 (four DPL construction photographs, Oct 1911 to Jan 1912); `plant.json` blocks[1] | 1911-12 | medium-high |

**Answer.** The views are under a **sawtooth** roof: steep glazed faces and long opaque back slopes. It is not a
monitor roof, and not a flat roof with side sash only. It is a roof-lit, one-storey building. Its "walls" are mostly
the faces of the buildings around it: the Manchester wing to the south, Factory H to the east, and Craneways No. 1
and No. 2 to the west and north (`plant.json` southWall, northWalls).

## 1. C3: what the surfaces were

### 1.1 Roof deck: reinforced concrete on Hy-Rib, plastered underneath (new)

| Fact | Source | Date | Confidence |
|---|---|---|---|
| "Roofs are generally of reinforced concrete covered with built-up roofing, flat except on the machine shop and foundry, which are saw-toothed." The sentence groups the sawtooth roofs with the concrete ones. It does not exempt them. | S001 p.23 foot to p.24, leaves 44-45 (page image) | 1914-15 | high (wording), medium (that the sawtooth deck is meant) |
| Photograph captioned "Saw Tooth Roofs, Ford Motor Co., Detroit. Hy-Rib Concrete Roofs and Sidings." The index lists it as "Saw-tooth Roofs. Ford Motor Co ... 78". | S396 Kahn System Standards (Trussed Concrete Steel Co., 1913), p.78 and index p.126 (page images) | published 1913 | high (caption) |
| The same view, re-captioned "Hy-Rib Concrete Roofs and Sidings, Ford Motor Co., Detroit. Albert Kahn, Architect." Kahn designed Highland Park, not the Piquette plant, so the view is Highland Park. | S398 Truscon, Hy-Rib and Metal Lath (1919), p.23 (page image) | view by 1913 | high (Highland Park), medium (block) |
| Which block is in that view: steel-sash teeth, ridges running toward a four-storey RC building with stair towers behind, and light concrete end walls with windows. The glazed faces turn to the left of the frame. If the building behind is Factory H, the view is the **north-east block** (E-W ridges, glass to plant north). It cannot be the SE block, whose ridges run parallel to H. | my reading of S398 p.23 (and S396 p.78) | | low-medium |
| SE block, 2 Jan 1912: "deck slabs on the back slopes" (S345). "Planked back slopes" (S346). Read in `hist_r16` for glazing side only. | S345, S346 via `hist_r16.md` §2.1 | 1912 | low (for the material) |
| Hy-Rib roof practice: "Hy-Rib sheets are placed over purlins, concrete applied and under surface plastered." Specification: plaster the underside "to a thickness of 3/8 to 1/2 inch" with Portland cement 5, sand 12, lime paste 1. Caption: "Under side of Hy-Rib Roof, partly plastered ... Only one coat of Cement Plaster necessary." | S397 Hy-Rib Handbook (1915), p.23 (OCR), p.35 (OCR caption), p.41 (page image) | 1915 | high (practice), medium (that Ford's was plastered) |
| Ford's Gas Producer Building also had "Hy-Rib Sidings" | S397 p.52 caption (OCR); S396 index | 1913-15 | high (wording) |
| The colour of the shop's deck, walls or columns; whitewash or paint at Ford in 1913-14 | **not found.** Searched S001 OCR (earlier runs), S396, S397, S398, the 1912 Iron Age article (S362 OCR: "steel supporting columns ... carrying saw-tooth roofs at one story hight", nothing on finish), archive.org full text, and one web search | | |

**Reading.**
- The Highland Park sawtooth roofs that a source names were **thin reinforced concrete on Hy-Rib steel sheathing**.
  This rests on S396 and S398, and on S001's "generally of reinforced concrete". In Hy-Rib practice the underside was
  a thin **grey Portland-cement-lime plaster** (S397). It was not wood plank.
- That the **SE block** was built the same way is an inference: same architect, same contractor's product, the same
  year (late 1911), and S345's "deck slabs". Confidence low-medium.
  - Against it: S346 "planked back slopes". Hy-Rib sheets before concreting are ribbed steel strips. In a 1,400 px
    print they may look like planking.
  - A full-resolution re-read of S345 and S346 would settle this. The DPL site refused automated access in this
    run (HTTP 403).
- **No source says the plaster was whitewashed or painted.** The 1914 "light-painted" girder evidence (S147, 1915)
  is about steel members, not the deck.
- **Consequence for D235 C3.** Reading B rested on Ritchie's "boarded long slope ... generally far from white"
  (S388, UK). It does not apply to Highland Park as far as the sources go. Reading A ("maintained white paint") has
  no Ford evidence either. The evidence points to a **third reading: bare grey cement plaster, soiled.**

### 1.2 Walls, columns, floor

| Surface | Evidence | Confidence |
|---|---|---|
| Walls of the one-storey shops | "brick or concrete side walls" (S001 p.23, leaf 44, page image); "Hy-Rib Concrete ... Sidings" on a Ford sawtooth shop (S396 p.78, S398 p.23). The SE block has few walls of its own (§0). | high (text); which wall where: low |
| Columns | Steel (S001 p.23; S362). Paint: light, per S147 Factory Facts 1915 (already ruled, D224 ruling 3). Nothing new. | low (unchanged) |
| Floor | "wood over tar rock or cinders, on a six-inch concrete bottom" (S001 p.23, leaf 44, page image). Nothing new on its tone. | high (material) |

## 2. C3: reflectance values for these surfaces

| Surface, state | Value | Source, page | Confidence |
|---|---|---|---|
| Concrete, smooth, clean (measured, visible) | 0.31-0.32 (sphere reflectometer); a chip of shelter wall 0.368 | S403 Davis et al. 1959, pp.12, 20-21 (OCR) | medium-high (measurement); modern, US |
| Unpainted concrete walls in use, washed a week before, "large areas ... resembling whitewash" | 0.247-0.636 | S403 p.21 (OCR) | medium |
| Grey cement-lime plaster (Hy-Rib underside) | **no direct measurement found.** The nearest is concrete, above. | | |
| White paint near a factory ceiling, metallic and graphitic dust, mean over 20 months | 0.529-0.699 (new mean 0.811), i.e. 0.65-0.86 of new | S392 Table 4 (ledgered) | medium |
| Clean / dirty pairs: plain deal 0.45 to 0.20 (x0.444); yellow-painted wall 0.40 to 0.20 (x0.50) | x0.44-0.50 | S329 p.49 (ledgered) | medium |
| Smoke-covered surface | "possibly only 10 per cent" | S392 (ledgered) | medium |
| Whitewash, new | 0.665 | S388 p.242 (ledgered) | medium |
| White-painted sawtooth ceiling, design value | 0.60 | S387 pp.619-620 (ledgered) | high (wording) |
| Modern design defaults (for scale only): internal ceilings 0.7, walls 0.5, floors 0.2. Maximum for white paint indoors 0.8; light wood floors 0.4 | | S404 BRE GN50 (2026), p.2, Tables 1-2 | modern guidance; not a period fact |

**Derived (estimates, arithmetic only).**
- Soiled grey cement plaster or concrete = clean 0.30-0.37 (S403) x retention 0.44-0.86 (S329 low, S392 high) =
  **0.13-0.32**.
  - The retention factors were measured on white paint and on deal. On a grey surface the same film of dark dirt
    lowers the reflectance by a smaller share. So the upper half of the range is at least as likely as the lower.
  - If the Hy-Rib was left unplastered (S397 shows "partly plastered" roofs), the underside is steel ribs with
    mortar between them. No number was found for that. It would be darker than plaster.
- Whitewashed (no Ford evidence): new 0.665 (S388); maintained 0.53-0.70 (S392); smoke-covered about 0.10 (S392).

## 3. C4: what glass was in the sash and roof lights

| Fact | Source | Date | Confidence |
|---|---|---|---|
| Walls: "about 75 per cent of glass, double strength, in steel sash" | S001 p.24, leaf 45 (page image) | 1914-15 | high |
| Two of the four craneway roofs and the auto shed: "nearly 100 per cent ribbed wire glass" | S001 p.24, leaf 45 (page image) | 1914-15 | high |
| Machine-shop sawtooth glass type | **not stated** in S001, S362, S396, S397 or S398 | | high (absence) |
| Fenestra (Detroit Steel Products) shows "Office Building and Shops of the Ford Motor Co., Detroit" (Albert Kahn): the Woodward front of Highland Park | S399 Fenestra Solid Steel Windows (1916), p.12-11 (page image) | 1916 | high (that Fenestra sash was used somewhere on the plant) |
| "1/4 inch ribbed or 1/4 inch wire ribbed glass is recommended for use in T. and L. Monitor sash" (their sawtooth and monitor sash) | S399 p.1-55, item 29 (page image) | 1916 | high (wording) |
| Sawtooth examples of the period: "The short leg of the saw tooth is glazed with ribbed wire glass" (L. & N. R.R. shops); a reinforced-concrete sawtooth with "Ribbed glass ... in the glazed tooth" (Ingersoll-Sargent). Skylight glass "should preferably be wire glass". "Factory ribbed" glass with 21 ribs per inch is "distinctly the most effective"; ribbed wire glass is "about 20 per cent less effective" (that is diffusion at depth, not transmission) | S400 Ketchum 1912, pp.187-188, 299-302 (OCR) | 1912 | medium |
| "Wire glass, also known as ribbed glass, should be used ... for practically all factory and mill windows"; for skylights wire glass is "a practical necessity"; open-mesh wires "cause so little reduction in light as to warrant no mention"; rough surfaces collect dirt, which is "more to blame for the reduction of transmitted light in some cases than the translucent nature of the glass itself" | S402 IES Code of Lighting for factories, reprinted in Public Health Reports 34 no.4 (24 Jan 1919), pp.109-111 (OCR) | 1919 (code text; first issue date not checked) | medium-high (wording) |

**Reading.**
- The machine-shop sawtooth glazing type is still **not documented**.
- The best-supported **estimate** is 1/4 in **ribbed wire glass**:
  - the same plant used it on its craneway roofs (S001);
  - the sash maker's own recommendation for sawtooth sash was ribbed or ribbed wire (S399);
  - sawtooth practice of 1912 used it (S400);
  - wire glass in roof glazing was a fire and safety norm (S402, S400).
- The alternative is plain "factory ribbed" glass without wire (S399 item 29 allows it).
- Clear sheet glass in the teeth is the least likely: it is not recommended for roof sash in any source read.
- Confidence medium-low.

## 4. C4: transmission, clean and dirty

| Quantity | Value | Source | Confidence |
|---|---|---|---|
| Plain window glass, normal incidence | absorbs "about 10 per cent", so about 0.90 | S390 p.69 (ledgered) | medium-high |
| Figured glasses, light through the sample as "Per Cent. of Clear" (model-room test of a testing laboratory, report no. 28482). 1/4 in wire glasses: Maze 82, Factrolite 88, Pentecor 90 (glazed horizontally) and 94 (vertically). 1/4 in ribbed glass (no wire) 96 (glazed vertically) and 99 (horizontally). 3/16 Syenite 87; 1/8 hammered rough 104. | S401 Mississippi Glass Co. catalogue (1920), pp.18-19 (page images) | 1920 (test date not printed) | medium (maker's own brochure; laboratory not named on the leaf; geometry of the transmission test not described) |
| Ribbed **wire** glass itself | not in S401's table; **no period figure found** | | |
| Diffuse (sky) transmittance against normal incidence | x0.91 for glazing in general | S404 GN50 p.2 | modern guidance |
| Dirt on glass: building type "Polluted atmosphere" loses 12-24 % against clean glass. Exposure multipliers x1 vertical, **x2 inclined**, x3 horizontal; "weathered or corroded" x3 | S404 GN50 pp.2-3, extracting BS EN 17037:2018 Tables NA.2-NA.4 | modern (2018 / 2026) | medium for modern maintained buildings; low as a 1913 analogue |
| Moderately dirty vertical glass, UK official tables: 20 per cent deduction | S405 RIBA Journal 53 no.7 (May 1946), OCR | 1946, UK | low-medium |
| Dirty glass "may absorb 20 to 30 per cent unless frequently cleaned" | S406 Light and Lighting 45 no.8 (Aug 1952), OCR | 1952, UK | low-medium |
| Period: dirt is a large, real loss, but no factor was measured on one installation (foundry 0.38 % against 5.8 % is two different shops). "Whatever glass is used, cleanliness is essential." | S386 p.125, S387 p.621 (ledgered) | 1918 | medium (qualitative only) |
| How often Ford washed the shop's roof glass in 1913-14 | **not found.** S120 (1922): windows washed, a cleaning staff, not dated 1913-14 | | |

**Derived (estimates).**
- **Clean ribbed wire glass, normal incidence** = 0.90 x 0.82-0.94 = **0.74-0.85** (S390 x S401 wire figured
  glasses). Plain factory ribbed: 0.90 x 0.96-0.99 = 0.86-0.89.
  - The model's own note ("roughly 0.75-0.8 clean") sits inside the wire-glass range. It is now sourced rather
    than assumed.
- **Dirt factor for 70°-sloped roof glass in a coal-smoke city** = 1 - (12-24 %) x 2 = **0.52-0.76** (S404, modern).
  - A "weathered" multiplier (x3) gives 0.28-0.64.
  - Period Detroit, with a coal-fired power house next to the shop and rough ribbed outer faces (S402), points to
    the lower part of the range. No period number fixes it.
- **In-service mean transmission** = 0.74-0.85 x 0.40-0.76 = **0.30-0.65**.
  - The model's current 0.30 (`mat.env.glass_wired`) is the **lowest end** of this range.
  - The model's 0.30 rests on an unsourced "roughly halve it" applied to about 0.6 clean.
- **Side windows** (double-strength clear sheet, vertical): 0.90 x (1 - 12-24 %) = **0.68-0.79**. The model has 0.45.
  The SE block has few exterior windows of its own (§0), so this matters less for the matched views.

## 5. C5: which way the roof glazing faced

**Settled for the SE block, and not by this run.** The glazing faces plant east (true ENE), from four construction
photographs, 21 Oct 1911 to 2 Jan 1912 (S343-S346, `hist_r16.md`, D086 ruling 1). Confidence medium-high.

- The 1912 Iron Age section (S362, Fig. 3) shows another block. D235 rightly said it neither confirms nor
  contradicts.
- New, weak: the S396 / S398 Ford photograph shows teeth glazed toward plant north. If my identification as the NE
  block holds, that agrees with `plant.json` (NE block glass N).
- Context: the IES code (S402 p.111) states that sawtooth windows normally "face the north to exclude the sunshine".
  East glazing at Highland Park is therefore non-standard. It admits forenoon sun, which is why the diffusing glass
  in §3 matters for sun patches (`shop_se.json` sunPatchJudgement).
- Nothing found reopens C5.

## 6. Recommended model inputs (all `estimate` unless marked)

| Input (current) | Recommended | Range | Basis | Confidence | Direction on the model's daylight factor (not used to choose) |
|---|---|---|---|---|---|
| `mat.env.deck_paint`, effective deck underside (0.178) | **0.20**, re-labelled "grey cement plaster on Hy-Rib concrete, soiled" (not whitewash) | 0.13-0.32 | S001 p.23-24; S396 p.78; S398 p.23; S397 pp.23, 41; S403; S329; S392 | material low-medium; value low | about neutral (0.178 is inside the range) |
| Deck hue | neutral-to-warm grey (cement plaster plus soot and oil film), not "soiled white" | | S397 mix; existing soiling tint reasoning | low | none |
| Wall above the dado (0.40 queued, 0.507 shipping) | If concrete or Hy-Rib siding: as the deck, **0.20**. If brick: not sourced in this run. The queued 0.40 is supported by neither reading. | 0.13-0.40 | S001 p.23; S396; S398; S403 | low | down, small (few walls in the SE block) |
| `mat.env.glass_wired` type | ribbed wire glass, 1/4 in (unchanged), now with the evidence chain of §3 | alternative: factory ribbed, no wire | S001 p.24 (craneways); S399; S400; S402 | medium-low | none |
| `glass_wired` clean transmittance (about 0.6 x 0.5 mean scale) | **0.80** normal incidence | 0.74-0.85 | S390 x S401 | medium-low | up |
| `glass_wired` dirt factor (implicit about 0.4-0.5) | **0.60** | 0.40-0.76 | S404 (BS EN 17037 NA, polluted, inclined); S402, S386, S387 qualitative | low | up |
| `glass_wired` mean in-service transmittance (0.30) | **0.48** | 0.30-0.65 | product of the two rows above | low | up |
| `mat.env.glass_window` mean (0.45) | **0.72** | 0.60-0.79 | S001 p.24 (double strength); S390; S404 | low-medium | up, small for the SE block |
| Floor (0.21 wood block; 0.054 plank in the magneto bay) | no change | | nothing new | | |
| Columns and steel members | no change (D224) | | nothing new | | |

**Notes for the lighting agent (not values).**
- Check whether the renderer's glass "transmission" is a normal-incidence value or a hemispherical one. If it is
  hemispherical, multiply the clean figure by about 0.91 (S404). Do not apply this twice.
- Check that sash bars, if they are modelled as geometry, are not also inside the transmission number. S404's
  framing factors (0.5-0.7) are for unmodelled frames only.
- The painted-out and broken pane shares (3.5 %, 1.5 %) were set by eye from plates including R108 (matched). Under
  D217 they need re-sourcing. That is outside this study.

**What the evidence does not support.** A whitewashed or white-painted deck at 0.53-0.70 has no Ford evidence. I
do not recommend it, even though it would raise the daylight factor most.

## 7. Do the period 2-10 % and 1.5 % figures apply to this building?

- **Same type, yes, with caveats.** The 2-10 % ("very uniform") is for roof-lit buildings in a UK survey, with
  roof-lit mid-points of 2.3 % excluding foundries (S385 pp.372, 388; S386 p.124). The SE block is a one-storey,
  roof-lit sawtooth shop. That is the type the figure describes.
- **The 1.5 % is "engineering machine shops, at the point of work"** (S385 p.389, range 0.23-5.2 %). The table
  does not say these shops were roof-lit. Its column alignment in the OCR is uncertain (hist-daylight). The figure
  includes shading by shafting, belts and machines at the work. It is the closer analogue to a measurement taken
  under the magneto line's shafting, but its lighting type is unknown.
- **Caveats.**
  1. These are UK measurements, 1913-15, under UK skies and UK smoke.
  2. They are outcomes of glass, dirt, reflectances and geometry together, as found. They test the model; they
     are not an input.
  3. Highland Park's teeth faced east, not north, and were steep with about 7 ft of glass per 20 ft pitch (an
     estimate in `plant.json`). The UK survey does not report orientation or glazing ratio.
  4. The daylight factor's reference is the unobstructed outside illumination (horizontal). The model's figure
     must use the same reference to be comparable.
- **Bottom line.** The model's 1.19 % is a little under the machine-shop point-of-work mid-point and about half the
  roof-lit mid-point. These figures are a fair type check. They are not a target.

## 8. Gaps and what would close them

1. **SE block deck material.** Re-read S345 and S346 at full resolution: Hy-Rib or concrete slabs against plank on
   the back slopes. The DPL site refused automated access in this run.
2. **Identity of the S396 / S398 view.** Compare it with S343-S348 and the 1917 postcard (S005) to fix the block.
3. **Underside finish.** Plastered or bare Hy-Rib, and whitewashed or not. Engineering Record or Iron Age 1911-12
   construction notes on the Ford additions, the Trussed Concrete Steel job lists, and The Henry Ford's plant
   engineering construction photographs (finding aid not read) are the candidates.
4. **Ribbed wire glass transmission, period.** No 1905-1920 figure found. Candidates: Transactions of the IES
   1910-1916, Bureau of Standards technologic papers, the Pennsylvania Wire Glass catalogue.
5. **Ford glass-cleaning practice, 1913-14.** Not found.
6. **Grey cement plaster reflectance.** Only concrete was measured (S403). No period figure was found for any
   cement or concrete surface.

## 9. Rights

- **US public domain** (pre-1927 US publications or US government works): S001, S362, S396 (1913), S397 (1915),
  S398 (1919), S399 (1916), S400 (1912), S401 (1920), S402 (1919), S403 (US AEC/DTIC 1959, government work).
- **In copyright, cited only:** S404 (BRE Global 2026), S405 (RIBA Journal 1946, UK), S406 (Light and Lighting
  1952, UK).
- **Images:** the S396 / S398 Ford photograph is in US public-domain publications. It was viewed in the scratchpad
  and not copied into the repository. No DPL or THF image was opened in this run.
