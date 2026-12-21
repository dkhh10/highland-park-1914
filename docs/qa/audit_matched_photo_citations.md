# Audit: citations of the 8 matched check-4 photos in parameter and config files

Date: 2026-12-21. Auditor: independent QA critic (Opus 5.5). Read-only audit of `main` at cf139de0.
No scorer, browser, Blender or vitest run. No file under `eval_private/`, `docs/predictions/`,
`docs/research/kpi_evidence_chassis.md` or `docs/research/d001_evidence.md` was opened or grepped.

Matched photos and their files (from `world/cameras/*.json`):

| View | photoFile |
|---|---|
| R001 | `NARA_1633486_magneto-line-1913.jpg` (S107) |
| R002 | `S001_leaf132_magneto-line-west-end.jpg` |
| R003, R004 | `S001_leaf133_magneto-line-middle-and-east-end.jpg` |
| R108 | `S001_leaf040_magneto-team-work.jpg` |
| R110 | `S001_leaf128_piston-rod-bench-south-looking-east.jpg` |
| R111, R112 | `S001_leaf130_piston-rod-north-bench-two-views.jpg` |

Search pattern: `\bR(001|002|003|004|108|110|111|112)\b`, `1633486`, `leaf ?(132|133|040|128|130)`,
and the file-name stems. R006 (leaf 308) is not a matched view and was not counted. Not every hit
uses one of these spellings. For example, "the seven S001 plates" names no R-id, and I found it
only by reading. So other uncited plate fits may exist; this audit does not prove there are none.

Classes are as in the brief. **(G)** geometry and identity evidence (allowed). **(A)** an appearance
value read off, fitted to, or changed by a check against a matched photo (forbidden under D217
ruling 2). **(M)** mixed or unclear.

---

## 1. Summary

### 1.1 Count by class (active parameters, distinct key paths or parameter families)

| Class | Active items | Of which dormant (no effect on the 8 views today) |
|---|---|---|
| A | 26 | 2 (`lamps.globeCap_midIn`, `mat.env.canvas_dark`) |
| M | 33 | 3 (two fit instruments, the crowd stagger pattern) |
| G | everything else: about 3,600 raw occurrences, mostly `photoRef`/`photo` tags on placements | — |

Withdrawn records that are still on disk but marked as not read are listed in §4. They are A by
content: `shop_se.json` `flash.perCamera_withdrawn`, `flash.pan_withdrawn`, `haze.perCamera_withdrawn`,
`haze.extinction_pass11/12`, and `photo1914.params.json` `withdrawn.exposureKey` and `withdrawn.characteristicCurve`.
I did not check that the code never reads them. D082 says a test enforces this for the exposure key.

### 1.2 Count by file

"Lines" is the number of lines matching the pattern (grep -c). In dressing_se and background_se,
lines carry several tags (occurrences: 1,550 and 1,054).

| File | Lines | A | M | G / other |
|---|---|---|---|---|
| world/lighting/shop_se.json | 76 | 5 (1 dormant) | 8 | lampsPerDome, glazing side, duct mention, probe-man size (runtime-measured), bake notes; about 25 lines are withdrawn records |
| world/lighting/flash_fit_surfaces.json | 10 | 0 | 1 (fit instrument, dormant) | — |
| world/lighting/flash_lamp.json | 6 | 0 | 1 (perCamera lamp positions inherit the side readings) | clearance rule |
| world/materials/library.json | 34 | 12 (1 dormant) | 10 | plank direction/width locators, rag (S001 text), belts locator, duck weave |
| world/materials/tone_regions.json / .ts | 8 / 1 | 0 | 1 (fit instrument, dormant) | — |
| world/src/photo1914.params.json | 26 | 6 | 1 | paper.printRange note, adaptation stability test |
| world/layout/plant.json | 24 | 0 | 0 (tone words fold into library items) | about 20 G (planks, columns, knee braces, tarpaulin extents, pulley sizes, lamps) |
| world/layout/magneto_A / B / B_early.json | 131 / 62 / 70 | 0 | 0 | all G (bays, troughs, sides, stands, belts) |
| world/layout/dressing_se.json | 517 | 0 | 2 | about 500 placements G (object presence and position) |
| world/layout/background_se.json | 1,022 | 1 | 3 | groups and men: presence and positions G |
| world/layout/crowd_stagger.json | 3 | 0 | 2 (h27 posture rule active; line patterns dormant) | — |
| assets/char/char.worker.variants.json | 8 | 0 | 0 | garment kinds G; weights from the census (D203) |
| assets/char/tex/tex.char.atlas.json | 1 | 0 | 0 | "qualitative reference only", not read |
| world/crowd/costume_mix.json | 1 | 0 | 0 | an exclusion statement |
| world/src/*.ts (16 files) | about 50 | 0 | 2 | critic-note provenance comments (allowed by D217 r2) |
| world/blender/char_style.py | 33 | 1 | 1 | retired-weight records, critic-note fixes |
| world/blender/build_env.py | 32 | 1 | 1 | geometry |
| world/blender/build_magneto.py, make_magneto_layout.py, build_background.py, char_*.py, light_pass.py, others | about 400 | 0 | 0 | geometry, garment shape, critic-note fixes from sources |
| sim/params/*.json, sim/scenarios/magneto_B.json | 65 | — | — | KPI side, see §5: all operation-level evidence |

Outside the brief's scope, seen only in passing:
- `assets/manifest.json` (489 lines, generated photoRefs, G).
- `world/tools/*.ts` (make_background.ts, pack_*.ts: G).
- Repo-root `tools/`, which still holds the plate-fit tools: `flash_fit.ts`, `flash_clip_fit.ts`,
  `haze_fit.ts`, `haze_fit12.ts`, `light_absolute.ts`, `light_zone_*.ts`.
- `world/layout/clutter_se.json` is not on main. On branch `mach-clutter` its 19 mentions are
  D217 r6 exclusion statements.

---

## 2. Full table of (A) and (M) items

"Plate-free" = a replacement source found in `docs/sources.md`, `docs/decisions.md` or
`docs/research/` (minus the excluded files). "none found" means I found none.

### 2.1 Lighting: `world/lighting/shop_se.json`, `flash_lamp.json`, `flash_fit_surfaces.json`

| # | Cl | Key path | Current value | Photo | What the citation says | Plate-free replacement |
|---|---|---|---|---|---|---|
| L1 | A | `haze.extinction_per_m.floor` (`extinction_src.floor`) | 0.003 /m (range 0.001–0.005) | R001 | "Kept. R001 bench-height dark lift (pipe legs, black caps and coats at 4-10 m, committed camera R001.json …): extinction about 0.0002 to 0.004 per m" | Partial: `air_and_lamps.md` §3.3 physical bracket 0.001–0.02 /m (Mie efficiency × mist concentration, S363 NIOSH, 1913 concentration not sourced); S142/S359/S330 qualitative only. No Highland Park measurement (§3.1 "Not found"). D220 r2 already asks for this. |
| L2 | A | `haze.extinction_per_m.roof` | 0.008 /m (range 0.003–0.015) | R001 | "R001 top sixth (girder plane about 19-29 m away): darks lifted to 0.13-0.29, read as haze alone extinction about 0.003 to 0.012 per m" | As L1. The 0.003–0.015 range itself comes from the R001 reading. |
| L3 | A | `haze.layerSplit_ft`, `haze.top_ft`, `haze.heightFalloff` (from/to) and `haze.src` | 8 ft; 20 ft; smoothstep 4→14 ft | R001, R108, R004 | `haze.src`: "Matched to R001 (NARA 1633486), R108 and R004 (pass 3: measured …) … Denser near the roof: the upper third of R001 and R108 is the haziest." `extinction_src.conditions`: "the stratification (roof about 2-4 x the floor) has no source". | None found. D220 r2 covers only the two extinction values, not the layer structure. |
| L4 | A | `bakeSettings.aoDistance_m` | 0.6 m (was 1.0) | R001 | "at 1.0 m whole bays under the benches and the line darken, which reads as dirt where the photographs show worn but lit floor (R001 right half)" | Partial: the same entry's physical argument ("grime collects … within about half a metre"). No source. |
| L5 | A (dormant) | `lamps.globeCap_midIn` | 4 | R108 | "Estimate, by eye against R108 (the lamps nearest the camera)". It applies only when `lamps.on` is true, and that is false. | None found. No effect today. |
| L6 | M | `haze.singleScatterAlbedo` | 0.5 | R004, R108, R110, R111, R112 (zones), R001 | "0.5 is the middle of the physical range for the mixture, not the value that fits the plates best (0.35 does)". The trials were scored on tone_regions zones of the matched plates. `extinction_src.conditions`: "the plate constrains the scattering coefficient". | Partial: aerosol optics in the same entry (black carbon 0.2–0.3, dust 0.85–0.95, oil ≈1), which the entry says are "not in docs/sources.md". |
| L7 | M | `haze.anisotropy_g`, `haze.color_linear` (within `haze.src`) | 0.35; [0.96, 0.95, 0.92] | R001, R108, R004 | Both sit in the `haze.src` block "Matched to R001, R108 and R004". The g value has its own physical reason (forward-scattering dust). | None found. |
| L8 | M | `bakes[0]` sky choice (`overcast_forenoon`, `sun.enabled` false) | CIE overcast, no sun | R001, R108 | "The 1913 and spring-1914 magneto photographs show diffuse roof light and no sun patches (photo_index.md R001, R108)" | Partial: `sunPatchJudgement` candidate 1 (wired glass diffuses the beam, soot film on skylights) is physical reasoning that holds without a plate. |
| L9 | M | `lamps.on` (`on_src`) | false | R001 | "R001 … the bulbs under the nearest dome print 0.26-0.30, darker than the air behind them (0.38)". Lamp state read from tone. | Yes, partial: S001 p.404 clusters are "night lighting" with switches (new buildings, 1914), and period practice is lamps on only on dark days (`air_and_lamps.md` §2.3, D165). |
| L10 | M | `bakeSettings.probes.Z_ft` (15 ft level) | [1, 5, 11, 15] ft | R001, R108 | "printed dark where R001 and R108 show milky glazing light under the roof". The level is a sampling choice with a geometric reason. | Geometric reason in the same entry (inside the sawtooth, above the girders). No source needed. |
| L11 | M | `flash.perCamera.<id>.flash` | R001, R004 false; R002, R003, R108, R110, R111, R112 true | all 8 | Exposure regime read off each plate (historian r11, "S001 addition" / "S107 addition"; D067 r3). It is a fact about how each photo was made, but it is read from frontal lighting and black backgrounds in the test images. Five of eight views depend on it (D220). | None found for any single plate. S001 text gives no exposure data. Period practice (S320, S321, S364) only makes flash plausible for interiors. |
| L12 | M | `flash.perCamera.<id>.side_m` and `sideReading`; `flash.pan.side_m` | −0.6 m (left) on all six flash views | R003, R108, R110, R112 (R002, R111 default) | Light-source side from cast shadows: "nose and cap-brim shadows fall image-right" (R108), "upright piston rods … throw their shadows image-right" (R110), etc. Confidence none to medium. | Distance only: S321 par. 523 "on one side of the camera". Side (sign): none found. |
| L13 | M | `flash.rule.charge` / `dose_k_perM2` (`charge_src`) | 10 / 0.5602 per m² | R001, R004 | T_day lower bound "time exposures with blurred hands … 'of the order of a second or more' (S107 addition) and 'seconds' (S001 addition, R004): at least about 1 s". The value itself comes from the t = 250 N²/(E S) rule (5–35 s, taken 10). | Yes: D220 r1, k = 3.0 from S320 p.231 (Bennett's skylight-workshop table). Ruled but not on main: main still holds 0.5602. |
| L14 | M | `flash_lamp.json` `perCamera.<id>.lamp_m` | runtime-derived positions | R002–R112 | Written by tools/flash_lamp.ts from the rule. They inherit the side sign of L12. | Follows L12. |
| L15 | M (dormant) | `flash_fit_surfaces.json` (whole file) | rectangles per plate, roles fit/holdout | all 8 | A fit instrument: "surface rectangles for the shared flash-pan fit … role fit: used to choose the shared geometry and the plate's charge". No live parameter uses its output: the per-plate charges and the fitted pan were withdrawn at bake 16 (D067). `tools/flash_fit.ts` still exists. | Not applicable. Recommend quarantine (§6). |

### 2.2 Materials: `world/materials/library.json`, `tone_regions.*`

| # | Cl | Key path | Current value | Photo | What the citation says | Plate-free replacement |
|---|---|---|---|---|---|---|
| T1 | A | `slots[1]` `mat.env.wood_plank` `meanY`, `params.colors`, `params.oil` (`src.colour`) | meanY 0.0594; colours [0.42,0.34,0.25] / [0.27,0.21,0.15] | R001, R004, R108 (+R006) | Pass 4 "brightness against the photographs": "in the four photographs whose floor is in view the floor prints at or above the near-field median (R004 0.145 vs 0.133 … R108 0.260 vs 0.186, R001 right half 0.110 vs 0.078) where the render had it at 0.6-1.3". Planks raised to about 0.07. Pass 23 then fixed meanY so that the room mean stays at that level (D097 r2). | Yes: D076 table "dark oiled wood 0.05–0.20" (S329 Bell 1912, hist_r13 table 1.3). Under D076's rule the value would be the geometric middle, 0.10. D076 kept 0.054 as "inside", so the plate-raised level survived. |
| T2 | A | `grimeModel.floorMask.litter.cover` (`litter.pass2`, `src`) | 0.12 | R001 | "The R001 plate … a few scattered pieces … and no carpet of specks: cover 0.22 -> 0.12"; "cover by eye from R001's floor round the troughs" | None found. |
| T3 | A | `grimeModel.floorMask.dust` {color, strength, mottle, oilBind} | [0.07,0.068,0.063], 0.3, 0.9, 0.7 | R001 | "What the R001 plate … shows beside the trough row … so the film is partial (strength 0.3) and patchy (mottle 0.9)"; trials "darkened and made patchier by eye" | None found. |
| T4 | A | `grimeModel.floorMask.cause.troughUnder` {margin_ft, soft_ft}; `cause.legFoot.r_ft` | 0.8 ft, 1.2 ft; 0.45 ft | R001 | "R001 shows the floor at the foot of the near troughs as the darkest boards … (read by eye; margin 0.8 ft and soft 1.2 ft)"; "R001 shows the pipe-leg flanges sitting in dark rings" | None found. |
| T5 | A | `grimeModel.floorMask.pattern` {band.oil, band.beyondFootprint_m, aisle.from_m/to_m, aisle.wear, aisle.northSide, tracks.oilEdge} | 0.55; 0.4 m; 1.0–2.0 m; 0.9; both sides; 0.0 | R001 (via hist_r18) | "hist_r18.md sec. 3.4 ('about 0.3 to 0.5 m each side of the line's footprint', by eye on R001)"; "R001: 'aisle 1 to 2 m off the line'"; oil edges dropped because "R001 shows [the aisle] lighter, greyer and less contrasty". D098 is titled "floor pattern from the plates". | None found. |
| T6 | A | `grimeModel.macro.amplitude`, `macro.large.amplitude` | 0.24, 0.16 | R001 | "Amplitudes by eye against the mottled floor of R001." | None found. |
| T7 | A | `grimeModel.edgeWear` {lighten, target, widths} | metal 0.45 / other 0.25; edgeFrom 0.15, edgeTo 0.6 | R001 | "R001: the flywheel rims, rail edges and trough lips read light against dark bodies … Widths and strengths by eye." | None found. |
| T8 | A | `slots[14]` `mat.env.canvas` `params.color` (`src.colour`); `plant.json` `tarpaulins.value` | [0.52,0.49,0.44] | R001 (R003) | "R001's tarpaulin at upper left prints mid grey, darker than the glazing beyond it (pass 2: 0.60 -> 0.52, dirtier)". plant.json: "mid-grey (R003) to pale (R001) canvas". | Partial: S329 (clean white 0.70–0.82, soiling factors ×0.444–0.500). Nothing specific to canvas. |
| T9 | A | `aliases.mat.parts_bulk.tint` | [0.56,0.56,0.55] | R001, R108 | "The R001 and R108 plates show the heaps as a continuous field of pieces with narrow dark gaps, a little brighter than the trough walls. The mound … tint 0.56" | Partial: S319 optical constants give the metal's F0, not the heap's effective albedo. |
| T10 | A | `aliases.mat.parts_heap_steel.roughnessAdd` | +0.2 | R001 | "soft small highlights, which is what the plates show (R001 near trough: highlights on rims and edges, faces mid grey)" | None found. |
| T11 | A | `slots[20]` `mat.mach.brass` (color, dark, oil, roughness, tarnish) | [0.6,0.47,0.27], tarnish 0.75, roughness 0.42–0.68 | R001 | "R001's trough contents print as dark metal with small soft highlights. Darker, oilier, rougher, with a tarnish film" | None found. |
| T12 | A (dormant) | `slots[15]` `mat.env.canvas_dark` (`src.colour`) | [0.19,0.17,0.15], meanY 0.0156 | R108 | "Tone from the plate: the hanging's field in R108 prints 0.94 x the plate's near-field median (world/materials/tone_regions.ts patch …)". Used by `env.shop.hanging_dark`, which has no placement on main (removed by D067 r2). | Not needed while unused. |
| T13 | M | `slots[2]` `mat.env.steel_dark` (columns) | colour [0.27,0.26,0.25], meanY 0.05 | R108, R112 (R004 against) | The category "dark (graphite or black) from the plates (R108, R112)"; the value is the middle of the S329 range (D076 r2). Conflict K1 is open. | Contradicting: D076 r3 says columns are "light in R004 and in a 1915 view". The only unmatched view points to light paint. |
| T14 | M | `slots[3]` `mat.env.steel_roof_light` (girders, purlins) | meanY 0.3 + soiling | R004 (R001) | "'light-painted' beam and purlin grid (R004) … S147 Factory Facts p.11 (1915): ceiling and roof members light" | Yes: S147 p.11 (unmatched). |
| T15 | M | `slots[4]` `mat.env.deck_paint`; `plant.json roof.deck.value` | meanY 0.4 × soiling 0.444 (bake18mat, S329) | R004, R001 | Light category from R004, and pass 2 used "R001 … upper-third median 0.41". The current value comes from S329 (bake18mat). D220 r3 has a further wall-soiling change queued. | Yes: S147 (category), S329/S330 (soiling). |
| T16 | M | `slots[18]` `mat.mach.cast_iron_machined` | colour 0.756, dark 0.45 | R001 | Pass 11 was triggered by "R001 machined disc -2.2 stops; plate: bright bare iron". `color_src` is now S319 (Johnson & Christy). | Yes: S319, already the cited source. |
| T17 | M | `slots[21]` `mat.mach.painted_pipe` | colour 0.21, bareChips 0.01, oilRuns 0.5 | R001 | "reads black in R001"; "Pass 5 … bare-iron chips … By eye from R001". Mean from the S329 range (D076). | Mean: S329. Chips and runs: none found. |
| T18 | M | `slots[22]` `mat.mach.oiled_wood` | meanY 0.10 | R110–R112 | "oiled wood (R110-R112 benches mid-dark under flash)"; value is the middle of S329's 0.05–0.20 | Yes: S329 / hist_r13 range. |
| T19 | M | `slots[6]` `mat.env.glass_wired` pane shares | paneDirt [0.4,1], panePainted 0.035, paneBroken 0.015 | R108 (+R006) | "Shares are estimates by eye from R108, R006" | Partial: R006 (leaf 308) is unmatched. D220: glass is cancelled by exposure, so the visual weight is low. |
| T20 | M | `slots[19]` magnet_steel; `slots[13]` enamel_dome | — | R001 | "the magnets read dark in R001"; "they read light in R001" | None found. Qualitative only. |
| T21 | M | `grimeModel.heightGrime.floorSplash_m`, `handWear` | 0.9 m; hand band 0.7–1.8 m | R004, R001 | "the plates show column and leg feet dark (R004 columns, R001 pipe legs). Estimate by reasoning"; "band and cover by reasoning, not fitted" | Reasoning only. No source. |
| T22 | M | `grimeModel.floorMask.stain`, `.strands`, `.oilRoughness` | stain near 0.85 / strength 0.8; strands low 0.45 / amp 1.1; oilRoughness 0 | R001 | "R001's floor beside the line shows dark irregular patches … amplitudes by reasoning, not fitted"; "R001's floor right of the line shows light and dark streaks"; "the R001 plate prints the soaked strip … as the darkest floor" | None found. |
| T23 | M (dormant) | `tone_regions.json` / `tone_regions.ts` | zone rectangles per plate | all 8 | A plate-versus-render zone instrument; "Not a scorer input". Its readings fed L6, T12 and the withdrawn flash charges. | Not applicable. Quarantine (§6). |

### 2.3 Photo mode: `world/src/photo1914.params.json`

| # | Cl | Key path | Current value | Photo | What the citation says | Plate-free replacement |
|---|---|---|---|---|---|---|
| P1 | A | `printStage.media.photographicPrint.paperWhite` / `.paperBlack` | 0.918 / 0.012 | R001 | "paper white = 99.5th percentile, paper black = 0.5th percentile of the whole print (Rec. 709 luma of the 8-bit scan)". This sets R001's render to R001's own measured output range. | Partial: `paper.printRange` 1:25 (D080 r4, S320, range 1:15–1:50) would give paperBlack from paperWhite without the plate. No unmatched NARA print has been measured. |
| P2 | A | `printStage.media.halftonePage.paperWhite` | 0.501 | R002, R003, R004, R108 (+R006) | Light pass 6: "paperWhite is now the brightest the halftone plates themselves print … 99.5th percentile of Rec. 709 luma inside each matched camera's current photoCrop". | Yes, partial: `paperBare` 0.757, the bare page beside the plates, which includes unmatched leaf 308. Unmatched S001 halftone interiors (R006 leaf 308; the census pages) could be measured the same way. |
| P3 | A | `printStage.paperBlackByPage` | leaf132 0.055, leaf133 0.027, leaf040 0.050, leaf128 0.060, leaf130 0.016 | R002, R003/R004, R108, R110, R111/R112 | "the lowest over the page's matched plates (leaf 133: R003 0.027 …)". Per page means per view in practice: leaf 132 is only R002, 040 only R108, 128 only R110. | Partial: `halftonePage.paperBlack` 0.05 includes leaf 308 (R006, unmatched, 0.055). |
| P4 | A | `reproductionBlur.byMedium.halftonePage.sigma_w` | 0.00075 (0.75 per mille) | R002, R003, R004, R108, R110, R111, R112 | "Automated search over the plate areas of the seven S001 plates (527 clean, isolated steps …): 5th sharpest 1.92 per mille (R112 …)". `photo_process_plates.md` §3 confirms the seven are exactly the matched S001 views. | None on file. The same script (`scripts/06_interior_edges.mjs`) could run on unmatched S001 leaves. |
| P5 | A | `reproductionBlur.byMedium.photographicPrint.sigma_w` | 0.000273 | R001 | "Automated search over the whole R001 scan (1221 clean, isolated steps)" | None found. |
| P6 | A | `reproductionBlur.byPage.S001_leaf132_.sigma_w` | 0.002122 | R002 | "R002's own interior steps … 37 clean steps" | None found. A per-view value. |
| P7 | M | `printTone.rgb` | [1.0, 0.985, 0.95] | R001 | "NO SOURCE … R001 (NARA print) is nearly neutral, the S001 scans are grey-pink from the page" | None found. Low weight if check 4 compares in grey. |

### 2.4 Layout, crowd and Blender constants

| # | Cl | File / key path | Current value | Photo | What the citation says | Plate-free replacement |
|---|---|---|---|---|---|---|
| B1 | A | `background_se.json` group `r003_bench` (6 men, one 8 × 2.5 ft bench, State B) | 6 men | R003 | "behind the line, from the fixtures … up to the hung sheets …, a dark mass of men and benches with no open floor (machinery pass 13 plate reading)". A density fill from the test photo, the kind D199 retired for the piston benches. | Partial: S001 text staffing for the State B magneto line. None found for benches behind the line. |
| B2 | M | `background_se.json` groups `bench_load_ab`, `bench_stand`, `bench_stock` | seeded counts (make_background.ts sections 8, 11, 19) | R110, R111, R112 | Kinds come from S001 text (G). The density impression ("packed in clusters", "dark and crowded", "a packed mass of open big-end eyes") comes from the matched plates. Counts are "seeded estimates". This is the D217 r6 case. | Yes, on branch `mach-clutter` (unmerged): re-sourced from unmatched S001 p.120 leaf 143 (R114, R115) under D217 r6. |
| B3 | M | `background_se.json` group `north_bench` | 12 men | R001 | Bench presence is G ("men at benches beyond the line facing the camera"). The count of 12 is not explained. | Partial: S001 pp.106–109 bench form and staffing per bench. |
| B4 | M | `background_se.json` group `r004_pipes` | lattice members, drop pipes | R004 | "the top 40 % of the plate is a dense lattice of thin horizontal members at many levels" | None found. |
| B5 | M | `dressing_se.json` `dimensions.jackShaft.perSegment`, `dimensions.lineBayShaft` | [2, 4] per 20 ft; X 582–627 | R004, R110–R112, R001, R108 | Added on "QA round 09: overhead density 1.4-1.5 short". The objects are G evidence, but how many were added was driven by a density statistic against the plates. | Partial: unmatched R038, R040, R113, R118 (machine-shop shafting) are cited alongside. |
| B6 | M | `dressing_se.json` `dimensions.coats` / `prop.clothing.coats_on_hook` | light garments | R108 | "light-coloured garments hang on the line frame" (tone word on a G object) | None found. Low weight. |
| B7 | A | `build_env.py` `screen_canvas()` material, used by placement `dress.screen01` (State A) | `mat.env.canvas` (was canvas_dark) | R108 | "Pass 9 (D031 item 3): material mat.env.canvas … instead of mat.env.canvas_dark: measured against R108, roof zone 0.65 -> 1.05 (plate 1.14) and the field under it 0.55 -> 0.81 (plate 0.94)". The screen itself is low confidence and its position is not fixed (D067 r2). | None found. |
| B8 | M | `build_env.py` `panel_pale()` (`dress.panel01`) | `mat.env.canvas` | R004 | "pale canvas panel" read from R004 (tone word on a G object) | None found. Low weight. |
| B9 | M | `crowd_stagger.json` `postureRule.h27` (bent turn −25°, variants) | active (D203 r8) | R001, R108 | "plates R001 and R108 read by eye"; kept as "estimate: no non-scored evidence" | Partial: `caps_posture_count.md` bench posture shares (D196 r2); S001 p.111 low-rail stoop. |
| B10 | M (dormant) | `crowd_stagger.json` `lines.*.pattern` | not used: world.ts turns it off in A and B | R001, R108 | The "D015 pattern, which was read off the scored plates R001 and R108" | Not needed. |
| B11 | A | `char_style.py` `SHIRT_LIGHT` washed whites and cream (#c2c5c8, #bcc1c7, #c4bfb2) and their albedo level | about 0.52–0.56 linear (light pass 9) | R001 | "light pass 9 (D038 item 3): the light quarter raised from about 0.44 to 0.52-0.56 linear … where the R001 plate prints a light sleeve (0.90)". D038 item 3: "the R001 plate shows at least 2.6 printed. To the crowd builder: light shirts to about 0.55 linear". Shares were re-checked on non-scored counts (r34); the albedo level was not. | Partial: S329 white cloth/paper 0.70–0.82 clean, × soiling 0.444–0.500 (≈0.31–0.41). Census tone classes (`costume_census.md`) for shares. |
| B12 | M | `char_style.py` `JACKET` palette | six dark tones | "every plate" | "jackets and waistcoats print dark in every plate" | Yes: costume census (54 unmatched photos, D217) jacket tones. |
| B13 | M | `world/src/workerVariant.ts` `COAT_TONE_MAX` | 1.22 | R001, R108 | The code comment still says "Range from the plates … R001 NARA 1633486, grey 30.7 / 21.8 / 18.7 … R108 … 73 against 49". D203 r7 re-sourced the value to non-scored garment pairs (1.27–1.47). The comment is stale. | Yes: D203 r7 non-scored pairs. Fix the comment. |
| B14 | M | `world/src/workerVariant.ts` `SKIN_VARY.relief` | [1.0, 1.8] | R001 | "the plates' near faces at R001 differ visibly in how deep the eye sockets and cheek hollows print; not measured" | None found. Low weight. |

---

## 3. Ranked (A) items by likely visual weight across the 8 views

Weights are my judgement, using D215's frame shares (people 30–50 % in five views, far field
20–40 % of deep views, floor and wear 15–25 %) and D218's finding that surface detail is mostly
lost in the print at matched distance. I measured nothing.

1. **P1–P3 print stage black and white points.** Whole frame, all 8 views. Every render is mapped
   onto the matched photo's own measured range (R001 whole-print percentiles; 99.5th percentile
   inside the matched crops; per-page blacks that are effectively per view). This plays the same
   structural role as the exposure key D080 withdrew.
2. **P4–P6 reproduction blur.** Whole frame, all 8 views, low intensity. Measured on scene edges of
   the test images, including one per-view value (R002).
3. **L1–L3 haze extinction and layering.** Far field of the deep views: R001, R004 and R002 as
   daylight-lit far zones, R108, R111 and R112 behind the flash. This is the D215 item-3 lever.
4. **T1 plank floor albedo level.** Near floor at R001, R003, R004, R108 and R111. It is also the
   bounce source that lights the men's fronts in the bake, so it reaches beyond the floor pixels.
5. **B11 white-shirt albedo level.** People dominate five views. Washed whites and cream are about
   18 % of light-shirt draws by weight, and the near men are what the critic notices first.
6. **L4 AO distance 0.6 m.** Baked into floor and grime AO under every bench and line, all views.
7. **T8 tarpaulin canvas colour.** The upper left of R001, the sheet band of R003, and R108.
8. **T2–T6 floor grime** (litter cover, dust film, trough-foot soak, aisle band, macro mottle).
   Mainly R001's near field, then R004 and R108. Per D218 these are mostly lost in the print.
9. **B1 r003_bench men.** R003 only, mid-field "dark mass".
10. **T9–T10 trough-heap tint and roughness.** The near troughs at R001 and R108, which are the
    brightest foreground on R001.
11. **B7 screen material.** The upper frame of R108 only.
12. **T7 edge wear.** Rims, lips and rails, all views, small.
13. **T11 brass.** Screws in the troughs, tiny.
14. **L5 globe cap, T12 canvas_dark.** Dormant, zero effect today.

Several M items outweigh most of these A items and need a ruling as much as the A items do:
- L11–L13, flash regime, flash side and charge: five of the eight views are flash plates, and D220
  calls the flash/daylight ratio the main near/far contrast lever.
- L9, lamps off (a re-bake input).
- L6, haze albedo.
- L8, overcast sky.
- T13, column paint dark against the only unmatched evidence (light).

---

## 4. Notes on prior decisions

**Rulings already in force on photo fits:**
- D065 r1: no lighting or material value is changed to move the plate ratios.
- D080 finding 1: "its exposure key was a fit"; key withdrawn.
- D082 r1: "no parameter is to be moved to bring the ratios back".
- D049 r1: the R001 per-camera haze was withdrawn as a fit.
- D067 r3: per-plate flash charges withdrawn.
- D165 r3: roof haze 0.012 relabelled as fitted before D082.
- D196, D199, D203: crowd weights, bench density and face greys from scored plates retired.
- D217 r2: matched-photo notes may say what is wrong, never what the target is.
- D217 r6: clutter densities must not rest on matched photos.
- D220 r2: haze extinction must lose its R001 basis.

**Where the current files contradict them:**

1. **D017 r2 versus the current print stage.** D017 r2 allowed paper white and black "from measured
   page values per source … not tuned per camera". Light pass 6 moved `halftonePage.paperWhite` from
   the bare page (0.757, kept as `paperBare`) to the 99.5th percentile inside the matched crops
   (0.501). Light pass 8 made `paperBlackByPage` the lowest value over each page's matched plates.
   Four of the five page entries map to a single view (or a pair from one page). That is per-camera
   in effect, against D017 r2 and D215 r2 item 5 ("must never be tuned per photo"). The
   photographic-print white and black are percentiles of R001 itself, which is the same structure
   D080 withdrew for the exposure key.
2. **D153 r1 versus the current reproduction blur.** D153 r1 justified the blur as "measured on the
   page frame and not on scene content; it is not fitted to a picture". The current values (light
   pass 29, accepted in D156) come from the sharpest interior scene steps of the matched images.
   This drops D153's own safeguard. One value (`byPage.S001_leaf132_`) belongs to one view.
3. **D082 / D065 versus library.json passes 2–4 (2026-12-10 to 12).** The plank floor level (T1),
   canvas colour (T8), litter, dust, soak margins, macro, edge wear, brass and heap tint (T2–T11)
   were set against R001/R108 prints before D082. D076 moved only the materials outside their ranges
   and kept the planks ("unchanged (inside)"), so the plate-raised level survived. D098 ("floor
   pattern from the plates") accepted T5 after D082. None of these was re-audited when D082 or
   D217 r2 came in.
4. **D165 r3's test was narrower than D217's.** D165 accepted the haze values as coming "from evidence
   that uses no render of the twin". That excluded twin renders but not readings of the matched
   plates. D220 r2 now catches the two extinction values. The layer split, top and falloff (L3) and
   the `haze.src` "Matched to R001, R108 and R004" block are not named in D220 and carry the same basis.
5. **D038 item 3 (a lead ruling) is itself a plate fit.** It still stands. "The R001 plate shows at
   least 2.6 printed. To the crowd builder: light shirts to about 0.55 linear." It was never
   withdrawn, and B11 still sits at that level. It conflicts with D082 and D217 r2.
6. **D203 r7 versus code text.** `COAT_TONE_MAX` was re-sourced to non-scored pairs, but the
   `workerVariant.ts` comment still gives the R001/R108 patch greys as the range (B13). That is a
   guardrail-2 traceability fault, not a value fault.
7. **D203 r8 versus D217 r2.** `postureRule.h27` stays on R001/R108 readings, marked "no non-scored
   evidence". Under D217 r2's wording that is the case "rests only on a matched photo"; D217 r6 says
   to cut back or re-source such items. Not yet done.
8. **D067 r2 / D076 K1.** The screen kept as a placeholder (B7) had its material changed to fit the
   R108 roof zone (pass 9, D031 item 3, which predates D067). The column paint stays "dark" from
   R108/R112 while the only unmatched view (1915) and R004 show it light (T13).
9. **D220 r1 is not on main.** `flash.rule.dose_k_perM2` is still 0.5602 and charge 10. The plate-free
   k = 3.0 (S320 p.231) waits on the light-depth49 branch and its blind comparison.
10. **Fit instruments left in place.** `flash_fit_surfaces.json`, `tone_regions.*` and the
    repo-root `tools/` fit scripts (`flash_fit.ts`, `flash_clip_fit.ts`, `haze_fit.ts`,
    `haze_fit12.ts`, `light_absolute.ts`, `light_zone_*.ts`) are dormant but runnable. Nothing stops
    the next agent from using them again. "fit" in the file name was the red flag the brief named,
    and it holds.

---

## 5. sim/params citations of the 8 photos (KPI side)

Every hit is in the magneto slice (the calibration slice) plus one in motor_B. None carries a KPI
value. All are operation-level or layout evidence of the kind guardrail 1 allows.

| File | Parameter ids | What is read from the photo | Class |
|---|---|---|---|
| magneto_A.json | `magneto.A.workers.side_of_line` (one_side) | men only on the far side in R001/R108 | staffing: allowed |
| | `magneto.A.station.spacing` 21.2 in, `work.min_pitch` 15.13 in, `line.pipe_leg_spacing` 5.04 ft | head and wheel counts and leg positions in R001; spacing set by the D015 rule; the R001 inch reading is "not the basis" | layout: allowed |
| | `station.buffer_capacity` 1, `station.max_effective_men` 1 | wheels between men, one man per place (R001, R108) | operation-level: allowed |
| | `parts.bin_layout`, `parts.bin_capacity_sets` 150, `flywheel_stock.capacity/initial` 40, `tool.rundown`, `flywheel.pins_preinstalled` | troughs, compartments, wheels at the receiving end, bit braces, bare wheel (R001) | operation-level: allowed |
| | `flywheel.rim_thickness`, `flywheel.diameter` | R001 photo ratios recorded and explicitly not used | none |
| magneto_B.json and sensitivity copies | `magneto.B.workers.side_of_line`, `stations.side_14`, `B_early.stations.side_18` | men per side counted on R002, R003, R004 | staffing: allowed |
| | `station.zone_length` 36 in, `station.max_effective_men` 2, `tool.rundown`, `flywheel_stock.*` 40 | R003 two men at centre, R004 racks | operation-level: allowed |
| magneto_stocks.json | `magneto.both.stock.compartments.rule`, op02 set observation, `A/B.stock.finished.rack_capacity` 45 | trough compartments (R001), magnet ring on the second wheel (R001), racks (R004) | operation-level: allowed |
| motor_B.json | `motor.B.pb.vise_spacing` 60 in | S001 p.109 text (leaf 132), not the photo | text: allowed |
| sim/scenarios/magneto_B.json | `magneto_B.one_side` sensitivity basis | D022 note | record |

Observation, not a finding: the same three 1914 plates (R002–R004) supply both the State B staffing
sides (check 1 input) and three of the check-4 test views. That is legitimate input evidence, but a
check-4 critic should know that the men's sides in those views are not independent of the photos.

---

## 6. Ranked fixes per builder role (from this audit only)

**Lighting and materials**
1. Replace P1–P3. Derive paperBlack from paperWhite / printRange (D080 r4). Take halftone white and
   black from the bare page or from unmatched S001 plates (leaf 308 is on file). Drop per-page blacks.
2. Re-measure P4–P6 on unmatched S001 leaves, or go back to D153 r1's frame-border rule. Drop the
   per-view R002 entry.
3. Haze (D220 r2): re-derive the extinction values from `air_and_lamps.md` §3.3's physical bracket,
   and either source the layer structure (L3) or mark it as a bare estimate with no plate basis.
4. T1: apply D076's geometric-middle rule to the planks (0.10 in 0.05–0.20), or justify 0.0594
   without the pass-4 plate readings. This needs a re-bake, so queue it with D220 r3.
5. L4, T2–T11: re-justify each value from sources or unmatched photos, or mark it "estimate, no
   plate basis" with its range. Re-set any value whose only basis was an R001/R108 reading.
6. Quarantine `flash_fit_surfaces.json`, `tone_regions.*` and the root `tools/*fit*` scripts, for
   example by moving them under an `archive/` path with a header naming D217 r2.

**Crowd / character**
1. B11: re-derive the light-shirt albedo level from S329 plus soiling, and propose withdrawing
   D038 item 3 to the lead.
2. B9: re-source `postureRule.h27` from `caps_posture_count.md`, or cut it back (D217 r6).
3. B13: fix the stale `COAT_TONE_MAX` comment to cite D203 r7.

**Environment / machinery**
1. B1: remove or re-source `r003_bench` (the density fill from R003).
2. B7: put the screen material back to a sourced choice, or remove the low-confidence screen.
3. B2, B5: merge the `mach-clutter` re-sourcing. Re-justify the jack-shaft and line-bay shaft
   counts from the unmatched R038/R040/R113/R118 views.

**Lead (decisions)**
1. Rule on the M items L11–L13 (flash regime, side and charge read from the test plates), L9
   (lamps.on) and T13 (column paint against the unmatched evidence).
2. Record that D017 r2 and D153 r1 no longer describe what the files do (§4 items 1–2).

---

## 7. What this audit did not do

- I did not open any photo or render, and I did not check any value numerically.
- I did not verify that withdrawn blocks are unread at runtime.
- I sampled `dressing_se.json` and `background_se.json` by key path and asset kind (all 33 groups'
  `why` texts and a sample of placement reasons per asset), not line by line.
- I did not trace every one of the roughly 400 Blender-script hits. I read the appearance-related
  ones (grep on tone, colour, dark, pale, density and similar words) and the
  `char_style.py` and `build_env.py` hits in full.
- `world/tools/` and repo-root `tools/` were outside the brief. I list them only.
