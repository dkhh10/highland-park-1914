# Light pass 16: which daylight openings reproduce the order of tones in the plates?

Run date 2026-12-13, branch `light-pass16` (from `main` f8d61fb, hist-r15 merged). An experiment,
not a fix. Nothing shipped was changed: `world/layout/plant.json`, cameras, `shop_se.json`,
`world/src/`, lightmaps and probes are untouched. Variants were made in memory, inside one Blender
process. Scripts and raw passes are in `build/pass16/` (git-ignored): `pt16.py` (path trace) and
`analyse.py` (measurements, sheets). Deliverables: `renders/dev/light/pass16/sheet_R001.jpg`,
`sheet_R108.jpg`, `sheet_R004.jpg`, `ratios.json`. Not read: `eval_private/` and the July 1914
magneto photos.

## 0. Method

- **Scene.** The `light_pass.py` render scene: shell, env instances, dressing, background layer,
  the magneto line of the camera's state, and the CIE overcast sky of `shop_se.json`
  (`bakes[0]`). Men are the bake-17 proxy capsules of `world/lighting/probe_men.json` (29 in
  State A, 14 in State B, 1.68 m tall, albedo 0.18, back faces transparent).
- **Daylight only.** The flash is off at every camera and the lamps are off. Haze is off.
- **Render settings.** Cycles on Metal. Every variant uses the same settings: 128 samples,
  640 px wide, bounces and clamp from `shop_se.json` `lightPaths`.
- **What is measured.** Every number is measured on the undenoised "Noisy Image" pass, as linear
  Rec.709 luminance in the sky model's relative units. The OIDN-denoised image is used only for
  the sheets. Repeated renders agree to about 1-2 % on every region (compare E with E-cwb at
  R108, where the craneway has no effect).
- **Peak memory.** 3.87 GB footprint. One Cycles process at a time.
- **Render time.** 31 to 51 s per render. 12 renders in total.
- **Regions.** The proxies have no faces, caps or sleeves, so each is defined by geometry:
  - "faces": the head zone above 1.40 m, facing the lens (n·v > 0.5, n_z < 0.5).
  - "cap tops": the crown above 1.40 m (n_z > 0.8).
  - "sleeves": 0.95 to 1.35 m, facing the lens, |n_z| < 0.4.
  - Only men within 15 m of the lens count.
  - Flywheels: line objects named `*flywheel*`. Upper faces have n_z > 0.7. Rims count if
    |n_z| < 0.4 and they face the lens.
  - Bench tops: other line objects facing up, between 0.55 and 1.15 m.
  - "floor near": within 1.5 m of a man and 15 m of the lens.
  - "floor far": more than 20 m from the lens. R001 sees almost none (2 px).
  - "far roof band": above 3.5 m and more than 18 m away. Its glass share is measured from the
    material index.
- **Tone mapping on the sheets.** The same for every variant of one camera: x = 1.5 · L / p90,
  where p90 is the 90th percentile of V0's frame luminance. Then x/(1+x), then sRGB. The
  photo chain is not used.
- **Variant mapping.**
  - **V0** = as built: glass faces plant E.
  - **V1** = every one of the 351 south-east tiles turned 180 deg about its own centre: glass
    faces plant W. Turning the tiles leaves a 0.7-ft slot at the block's west edge (X 483,
    where no neighbour's gutter now lies). A roofing strip closes it.
  - **V2 = V0 and V3 = V1.** The audit (section 1) finds nothing in Craneway No. 1 that S001
    p.419 contradicts in a way that changes light in the shop.
  - **V4 = V0 by construction.** The model has no sun.
  - **Diagnostic in place of V2.** The craneways' glazing is made opaque black (`-cwb`): ridge
    zone, clerestories, both craneways. This measures what K1's "second source" is worth in the
    model.

## 1. Part A: audit of what the model has

| Item | Model value | Source id / status |
|---|---|---|
| **South-east block, glazing side** | plant E. **Not read from `glazingFaces`**: `world/src/instances.ts` hard-codes rotZ -90 (glass to +X) for every N-S block. Setting `glazingFaces: "W"` in `plant.json` would change nothing until that code reads the field. | `estimate` (plant.json `glazingFaces_src`) |
| Ridge direction SE block | N-S | `#s001_47_strips` (S001 leaf 47) |
| Tooth pitch | 20 ft | `#s001_47_strips` |
| Valley / ridge height | 13 ft (range 11-15) / 20 ft (17-23) | `#magloc_heights` |
| Glass slope; glass height | 70 deg from horizontal. Glass runs from 13.6 to 19.6 ft (valley + 0.6, ridge - 0.4). Face about 7.4 ft long. | `estimate` |
| Glazing material, sawtooth | `mat.env.glass_wired`: transmission 0.6 x meanScale 0.5, so the mean total is **0.30**. 85 % of it diffuse, with per-pane dirt. | type: S001 p.24 applies to craneways only, extended by `estimate`; transmission `estimate` |
| West half / NE block | E-W ridges, glass plant N | `estimate` |
| **Craneway No. 1 roof** | Gable, eaves 42 ft, ridge 52 ft. Ribbed wire glass over the middle third (`glass_wired`, 0.30). **No monitor or lantern.** | S001 p.24 (type, P, low); heights and extent `estimate` from R039 (p.419) |
| Craneway No. 1 sides | Clerestory sash (`glass_window`, mean 0.45) from 31 to 41 ft on both sides. Solid painted band from 20 ft (shop ridge) to 31 ft. **Open from the floor up to the shop roof.** Crane rail at 30 ft. | `estimate` (R039) |
| Craneway sides open to the shop, geometry | **Yes**, confirmed by ray casts. From R108, a level ray west crosses both open craneway sides and ends on the Building A east sash at X 267.6. | the craneway bay asset adds no wall below the shop roof |
| Same, as R001 sees it | Above about 10 deg elevation, the first tooth's valley beam (bottom 11.5 ft, at X 483.2) closes the view to the craneway. At eye level, a background stock rack (`prop.bg.rack_stock`, X 492.8) blocks it. The craneway roof glass at 42-52 ft is not visible from R001. | ray casts, `build/pass16/log_main.txt` "AUDIT" lines |
| Craneway sides open in the bake | Yes. The bake and these renders use the same `env.craneway.bay` instances (a baked asset, `bakeSettings.atlases.inst`). | `bake_all.sh` / `light_pass.py` |
| Craneway No. 2 | The same bay asset, rotated, at Y 568-621. About 420 ft north of R001. | footprint S106 |
| Block outer-wall sash | South wall (Manchester wing north face, Y 30): 2-storey bays with 14x10 sash, sill 42 in. East (John R west face, X 741): 4-storey bays with 16x11.5 and 16x8.5 sash. There is a room card behind them, so little light enters. | `estimate` (S001 p.24 "75 per cent glass" for exterior walls; whether these were outside walls is not known) |
| Sky model | **CIE standard overcast**: zenith 1.0, horizon 1/3, ground 0.12, colour (0.94, 0.97, 1.0). | `shop_se.json` `bakes[0]` (`estimate`: chosen because no plate shows sun patches) |
| Sun | **Disabled**. Recorded "for the record": 1914-01-15, 10:00 solar time, altitude 20.6 deg, true azimuth 150 deg. **One bake serves both states.** No sun exists for State A (Sept 1913) or B (April 1914). The runtime has no sun either (`world.ts` 314). | `shop_se.json` `bakes[0].sun` |
| True-north offset | Plant north 15 deg west of true. Plan arrows give 13 deg (hist_r15). Modern coordinates give about 27 deg. | `architecture.md` §1.2 |
| Runtime key light | Azimuth -6 deg from plant east, elevation 48 deg, share 0.5. It was derived from the east-glazing bake, so it would have to be re-derived after any flip. | `shop_se.json` `keyLight` |

**What a 12-degree change does (not applied).** The plant-frame sun azimuth is the true azimuth
plus the offset. At the recorded hour (true azimuth 150), the sun's plant azimuth moves from 165
to 177 deg, nearly due plant south.

My own rough figures, which the model does not use:
- 15 Sept, 10:00 solar: altitude about 42 deg, true azimuth about 138.
- 15 April, 10:00 solar: altitude about 48 deg, true azimuth about 132.

In both cases the plant-frame azimuth turns 12 deg further from plant east. Sun on east-facing
glass ends about 50 min of solar time earlier, and sun on west-facing glass starts that much
earlier. None of this enters the model while the sky stays overcast.

**What S001 p.419 and leaf 47 contradict in the model (from the historian's readings; I did not
see the scans):**
- **Leaf 47:** it shows N-S strips over the SE block. The model agrees. Leaf 47 says nothing
  about the glazing side.
- **p.419 agrees with the model on:** a glazed ridge, clerestories on both sides above the crane
  girders, and lower sides open to the shop.
- **p.419 against the model, first point:** p.419 shows open X-braced framing below the
  clerestories. The model has a **solid band from 20 to 31 ft** there. This is a contradiction
  in form. It does not bear on the shop's light: in our geometry that band stands above the shop
  roof, so opening it would open the craneway to the sky over the roofs, not to the shop.
- **p.419 against the model, second point:** p.419 shows no shop roof lower than the crane
  girders. The model's 10-ft gap between the shop ridge (20 ft) and the rail (30 ft) is an
  `estimate`.
- **Two further points:**
  - The model has no X-bracing.
  - The rail, eaves and ridge heights (30, 42, 52 ft) are estimates.

Because nothing here changes the light at R001 in a way the source supports, **V2 = V0**.

## 2. Part B: measurements (linear luminance, no photo chain)

Units are relative, and the means are over n pixels (see `ratios.json`). V2 = V0 and V3 = V1.

### R001 (State A, looking ENE)

| Region | V0 (E) | V1 (W) | V0 cwb | V1 cwb |
|---|---|---|---|---|
| faces | 0.00045 | 0.00101 | 0.00045 | 0.00099 |
| lens-facing sleeves | 0.00038 | 0.00076 | 0.00037 | 0.00074 |
| cap tops | 0.00149 | 0.00184 | 0.00149 | 0.00182 |
| flywheel upper faces | 0.00244 | 0.00129 | 0.00243 | 0.00127 |
| flywheel rims to lens | 0.00057 | 0.00092 | 0.00056 | 0.00089 |
| bench tops | 0.00097 | 0.00027 | 0.00096 | 0.00027 |
| floor near men | **0.00153** | **0.00029** | 0.00153 | 0.00029 |
| floor far | n/a (2 px) | n/a | n/a | n/a |
| far roof band | 0.00747 | 0.00314 | 0.00747 | 0.00314 |
| band: glass share / glass mean / rest | 7.5 % / 0.0757 / 0.00197 | 0 / - / 0.00314 | same as V0 | same as V1 |

### R108 (State A, looking ENE; daylight only)

| Region | V0 | V1 | V0 cwb | V1 cwb |
|---|---|---|---|---|
| faces | 0.00048 | 0.00096 | 0.00047 | 0.00095 |
| sleeves | 0.00041 | 0.00067 | 0.00040 | 0.00066 |
| cap tops | 0.00170 | 0.00220 | 0.00169 | 0.00219 |
| flywheel upper | 0.00077 | 0.00045 | 0.00077 | 0.00045 |
| flywheel rims | 0.00038 | 0.00049 | 0.00038 | 0.00048 |
| bench tops | 0.00093 | 0.00029 | 0.00093 | 0.00028 |
| floor near | 0.00155 | 0.00038 | 0.00155 | 0.00038 |
| floor far | 0.00197 | 0.00077 | 0.00197 | 0.00077 |
| far roof band | 0.01109 | 0.00289 | 0.01109 | 0.00289 |
| band glass share | 14.4 % | 0 | 14.4 % | 0 |

### R004 (State B, looking W)

| Region | V0 | V1 | V0 cwb | V1 cwb |
|---|---|---|---|---|
| faces | 0.00248 | 0.00133 | 0.00248 | 0.00133 |
| sleeves | 0.00136 | 0.00022 | 0.00136 | 0.00022 |
| cap tops (n 49) | 0.01228 | 0.01139 | 0.01228 | 0.01139 |
| flywheel upper | n/a (4 px) | n/a | n/a | n/a |
| flywheel rims (racks) | 0.00109 | 0.00053 | 0.00109 | 0.00052 |
| bench tops | 0.00068 | 0.00158 | 0.00068 | 0.00157 |
| floor near | **0.00056** | 0.00143 | 0.00056 | 0.00142 |
| floor far | 0.00216 | 0.00221 | 0.00155 | 0.00153 |
| far roof band | 0.00306 | 0.00883 | 0.00300 | 0.00871 |
| band glass share | 0.5 % | 8.7 % | 0.5 % | 8.7 % |

### Ratios against the plate

The plate ratios come from R001 print values (hist_r13 §1.2, §2.2; hist_r15 §1.1), converted
through the pass-15 chain backwards:
1. Print value to paper reflectance (photographic print: white 0.918, black 0.012; paper black
   value srgb(1/25)).
2. Reflectance ratio to scene ratio: scene ratio = (reflectance ratio)^(1/G), with
   G = log10(25) x 0.8 / lp. The paper scale lp is unknown inside [0.7, 2.0].

This holds for the straight part of the curves only. The **order** is firm. The ratio is a span
over the readings' ranges and the paper bounds, not a fit.

| Ratio | Plate R001 | R001 V0 | R001 V1 | R108 V0 | R108 V1 | R004 V0 | R004 V1 |
|---|---|---|---|---|---|---|---|
| face / floor near | > 1. **4.2 to 21** (mid 11). Faces 0.6-0.7, floor 0.08-0.14 | **0.29** | 3.48 | 0.31 | 2.53 | 4.43 | 0.93 |
| flywheel rim / upper face | about 1. **1.04 to 1.12** (0.85 / 0.82) | **0.23** | 0.71 | 0.49 | 1.09 | n/a | n/a |
| face / cap top | not readable (caps dark cloth, tops "lit") | 0.30 | 0.55 | 0.28 | 0.44 | 0.20 | 0.12 |
| sleeve / cap top | not read | 0.26 | 0.41 | 0.24 | 0.31 | 0.11 | 0.02 |
| floor near / floor far | not read | n/a | n/a | 0.79 | 0.49 | 0.26 | 0.65 |
| far roof band / face | < 1. **0.21 to 0.73** (0.39-0.43 vs 0.6-0.7) | **16.6** | 3.1 | 23.6 | 3.0 | 1.23 | 6.6 |
| floor near / darkest other surface | <= 1 (floor darkest lit) | 4.03 | 1.07 | 4.08 | 1.31 | 0.82 | 6.5 |

Errors against the plate's middle values, as factors on R001:
- face/floor: V0 is 38x too low (span 14x to 70x). V1 is 3.2x too low (1.2x to 5.9x; just below
  the span's low end).
- rim/top: V0 is 4.6x too low. V1 is 1.5x too low.
- band/face: V0 is 41x too high (23x to 79x). V1 is 7.8x too high (4.3x to 15x).

### Glass in frame (material index; top half split in thirds L / C / R)

| Camera | Plate | V0 | V1 |
|---|---|---|---|
| R108 | sloping glass ahead and above across the top, lower edge rising to the right; on the sheet it reads heaviest at top left and centre | **17 % of the top half** (L 9 %, C 20 %, R 22 %), centroid x 0.58, y 0.09: ahead and above | **none** (0 %) |
| R001 | far top band a grey plane, no glass | 0.4 % of the top half (top right edge, x 0.71). Glass is 7.5 % of the far-band pixels at 38x the band's other pixels | none |
| R004 | no glazed faces seen | 0.07 % (a sliver, right) | **8 % of the top half** (L 5 %, C 11 %, R 8 %) |

## 3. Which plate facts each variant reproduces

"Camera-side light" has an absolute and a relative reading:
- **Absolute:** lens-facing / upward-facing of the same object ≥ 0.7 (plate R001 about 1.0).
- **Relative:** whether this variant lights the lens-facing surfaces more than the other one.

| Variant | Plate | camera-side light | floor darkest lit surface | no glass in far roof band | glass ahead and above (R108) | ratio errors (R001) |
|---|---|---|---|---|---|---|
| V0 (= V2, = V4) | R001 | **no** (rim/top 0.23, face/cap 0.30; lens-facing surfaces among the darkest) | **no** (floor 4.0x the darkest other surface; brighter than faces, benches, rims) | **no** (7.5 % glass, 38x brighter than the rest) | - | face/floor x38 low; rim/top x4.6 low; band/face x41 high |
| V0 | R004 | absolute no (face/cap 0.20); **relative yes** (faces 1.9x, sleeves 6x, rims 2x V1) | **yes** (0.82) | **yes** | - | no plate values |
| V0 | R108 | not testable (flash plate) | - | - | **yes** | - |
| V1 (= V3) | R001 | absolute **partial** (rims 0.71 yes, faces/cap 0.55 no); relative yes (faces 2.2x V0) | **nearly** (1.07x bench tops; below everything else) | **yes** | - | face/floor x3.2 low; rim/top x1.5 low; band/face x7.8 high |
| V1 | R004 | **no** (sleeves 0.02 of caps; lens-facing darker than V0) | **no** (6.5x) | **no** (8 % of top half) | - | - |
| V1 | R108 | not testable | - | - | **no** | - |

Craneway diagnostic (K1's "second source"):
- **R001:** blocking all craneway glazing changes faces by under 1 % (V0) and 2 % (V1), sleeves
  by 3 %, and the floor by 0 %.
- **R004:** looking west toward the craneway, only the far floor (> 20 m) changes, by 28 %.
  Craneway light reaches about 40 ft into the shop and no further.

**In this geometry, Craneway No. 1 is not a source at R001.** The first tooth's valley beam
(11.5-12.5 ft at X 483) and the background racks shut it out.

## 4. Result

- **Most consistent by count of plate facts: V0.** It reproduces 4 of 7 facts: R108 glass,
  and R004's floor and no-glass plus camera-side light in the relative sense. It reproduces
  none of the 3 at R001.
  - V1 reproduces 2 at R001 and half of a third. It contradicts R108 (no glass at all where the
    plate shows a roof of glass) and all three facts at R004.
- **Most consistent with the one legible daylight plate (R001): V1.** It is the only variant
  that gets R001's order nearly right: floor at the bottom, no glass in the far band, lens-facing
  surfaces raised 2x.
  - It still leaves the far roof band 3x brighter than faces, where the plate has it at 0.2 to
    0.7. It leaves lens-facing surfaces at 0.55-0.71 of upward-facing ones, where the plate has
    about 1.0.
  - So even V1 does not fully reproduce R001. Something besides the glazing side is also wrong
    at R001. Candidates are the roof band's light paint (`steel_roof_light` 0.46, `deck_paint`
    0.57, D076) or a source on the camera's side that the model lacks.
- **The model reproduces the historian's knot (G2, G3) quantitatively.**
  - Under one sawtooth orientation, R001 and R108 cannot both match: they share a heading, so
    one sees glass and the other is lit from behind.
  - R001 and R004 cannot both match: they look in opposite directions.
  - The craneway does not resolve it (K1 fails in the model).
  - Within the discrete variants tested, no glazing side reconciles the three plates.
  - The remaining options are hist_r15's K3 (R001/R108 heading or flow reversed for State A),
    a different roof over R108 (G2 b), or a per-plate place or date difference (G2 c). None of
    these was tested here.
- **Confidence.**
  - High that the measured orders and ratios hold for this model: they are geometric, and
    stable to 1-2 % between renders.
  - Medium that V1 is the orientation R001 alone implies.
  - Low that either glazing side is historically correct: the evidence splits by plate as the
    historian found.

## 5. Not done, not verifiable, caveats

- **Proxy men, not posed runtime men.** The `capture.ts` export needs the viewer, and no export
  existed. "Faces", "caps" and "sleeves" are capsule zones of grey albedo 0.18. Absolute
  face/floor values depend on that albedo. The orders depend only on geometry and light.
- **No sun variant (V4).** The model has no sun, so none of the back-light is direct sun; all
  of it is diffuse sky through the glazing. A sunny variant was not asked for and was not run.
- **Lamps off and haze off throughout.** Lamps-on was not measured. Bake 17 tables
  (`build/bake17/tables/R001_pre+nolamps_vs_nohaze.txt`) hold their earlier share.
- **R001 far floor** is not in frame beyond 20 m (2 px), so near/far floor at R001 is not
  measured. The plate has no reading for it either.
- **R004 flywheel upper faces** are not in frame (4 px): the wheels on the racks stand vertical.
- **V1 changes only the tiles.** The runtime key light, probes and lightmaps (all derived from
  the east glazing) were not touched. A real flip would need `instances.ts` to read
  `glazingFaces` (it currently ignores it), then bake 18.
- **Neither scan was seen by me.** The p.419 and leaf 47 readings are the historian's.
- **Glazing mean transmission** (0.30 wired, 0.45 window) is an estimate. It scales both variants
  alike and does not change the orders.

## 5. Follow-up: K3 at R001 (V5, V5b) and the floor reflectance the plate implies

### 5.1 What was moved

V5 and V5b are made in memory, in one Cycles process (peak 3.84 GB), with the same settings,
zones and tone rule as sections 2 and 3. The glazing stays as built (plant E). V0 and V1 were
rendered again in the same run and reproduce the section 2 values exactly.

- **Pivot.** A vertical axis at X 560.77 ft, the middle of the State A line objects' bounding
  box (X 520.12 to 601.42), and Y 151.5 ft (the `magneto_A.json` transport axis).
- **Turned 180 deg with the line:** 178 line objects (slide bays and end, flywheels, troughs,
  bench, skids, finished rack, trucks, totes), the 29 State A proxy men, the State-A tarpaulin
  band, and 23 State-A dressing objects (`screen_canvas`, `pipe_hung` A0, line pipe, trough,
  WIP, draped cloth).
- **Left in place:** plant-wide shafting, columns, AB dressing and the background layer. None
  of these is line-specific in the model.
- **Camera.** It turns with the line to X 593.29, Y 155.69. It now stands on the north side
  looking WSW (plant west, toward Craneway No. 1), 110.3 ft from the craneway's east column line
  (X 483). The frame keeps its composition: men at left, line running away to the right.
- **V5b.** Line, men, furniture and camera are then slid 65.04 ft west, which puts the camera
  back at R001's plant X 528.25, 45.3 ft from the craneway column line.
  - R001's position along the line as registered is 8.13 ft from the line's west (upstream,
    1913 flow) end and 73.17 ft from its east end.
  - V5 keeps the camera 8.13 ft from the end that is upstream after the turn (now the east end).
  - Sliding line and camera together cannot change that distance. V5b changes only where the
    pair stands in the plant: the camera is then 73.17 ft from the east end of the line's
    original extent.

**Collisions and block exit.** These come from bounding-box tests against columns, the AB
dressing and the background layer. I moved nothing to clear them.

- **V5.** Nothing leaves the block. There are 15 box overlaps:
  - the turned State-A `pipe_hung` and `screen_canvas` cross columns and shafting pulleys
    (columns 344 and 356 at X 582);
  - the hand platform truck overlaps column 341 at X 523, Y 141;
  - the east end of the line pipe and trough overlaps AB totes and a parts barrel at X 595-597,
    Y 143-144.
  - Box overlaps of long thin items may be partly false; the column hits are real.
- **V5b.** The line's west end comes to X 455.1, so **75 line objects stand inside Craneway
  No. 1**, outside the block. There are 28 overlaps, among them AB parts crates at X 513 and
  barrels at X 514-519 sitting in the line. One crate shows in frame (`sheet_R001_k3.jpg`).
  Proxy men A.16 and A.17 overlap the stock rack at X 492.
  - **V5b is not a buildable layout.** Its numbers are reported as measured, with that caveat.

### 5.2 Measurements at R001 (linear luminance)

| Region | Plate | V0 | V1 | V5 (K3) | V5 cwb | V5b | V5b cwb |
|---|---|---|---|---|---|---|---|
| faces | 0.6-0.7 print | 0.00045 | 0.00101 | 0.00103 | 0.00103 | 0.00114 | 0.00113 |
| lens-facing sleeves | lit | 0.00038 | 0.00076 | 0.00089 | 0.00089 | 0.00100 | 0.00099 |
| cap tops | lit | 0.00149 | 0.00184 | 0.00180 | 0.00180 | 0.00232 | 0.00229 |
| flywheel upper faces | 0.82 | 0.00243 | 0.00129 | 0.00140 | 0.00140 | 0.00201 | 0.00200 |
| flywheel rims to lens | 0.85 | 0.00057 | 0.00092 | 0.00112 | 0.00112 | 0.00169 | 0.00162 |
| bench tops | - | 0.00096 | 0.00027 | 0.00030 | 0.00030 | 0.00041 | 0.00040 |
| floor near men | 0.08-0.14 | 0.00153 | 0.00029 | 0.00039 | 0.00039 | 0.00048 | 0.00047 |
| floor far (> 20 m) | - | n/a | n/a | 0.00108 | 0.00085 | n/a | n/a |
| far roof band | 0.39 | 0.00747 | 0.00314 | 0.00593 | 0.00584 | 0.01012 | 0.00901 |

| Ratio | Plate | V0 | V1 | V5 | V5b |
|---|---|---|---|---|---|
| face / floor near | 4.2 to 21 (mid 11) | 0.29 | 3.48 | **2.64** | 2.38 |
| flywheel rim / upper face | 1.04 to 1.12 | 0.23 | 0.71 | **0.80** | 0.84 |
| far roof band / face | 0.21 to 0.73 | 16.6 | 3.1 | **5.8** | 8.9 |
| floor near / darkest other surface | <= 1 | 4.03 | 1.07 | **1.30** (bench tops darker) | 1.17 |
| face / cap top | not readable | 0.30 | 0.55 | 0.57 | 0.49 |
| glass share of the far roof band | 0 | 7.5 % | 0 | **0.5 %** | 15 % |
| glass share of the frame's top half; centroid | none at top right | 0.4 %; (0.71, 0.02) | 0 | **0.03 %; (0.80, 0.14)** | 1.4 %; (0.75, 0.04) |

**Where the glass is.**
- V5: a few pixels of the west half's north-facing sawtooth glass at X 402-416, 15-17 ft high,
  seen obliquely through the craneway, about 180 ft away.
- V5b: the same west-half glass (X 398-426, 1288 px, 15-19 ft) and the Building A east-face sash
  at X 268, 35-40 ft high (774 px).
- No craneway glass (ridge zone or clerestory) is in frame in either.

**Craneway diagnostic.** Blocking the craneway glazing:
- V5: changes faces, sleeves, flywheels and the near floor by under 1 %, the far floor (toward
  the craneway) by 21 %, and the roof band by 1.5 %.
- V5b: changes faces by 1 %, rims by 4 %, and the roof band by 11 %.

The craneway is not the source of the camera-side light here either.

**Plate facts.**

| Variant | camera-side light (absolute) | floor darkest lit | no glass in far band | glass ahead at R108 | R004 |
|---|---|---|---|---|---|
| V0 | no | no | no | yes | matches |
| V1 | partial (rims 0.71) | nearly (1.07) | yes | **no** | **no** |
| V5 (K3) | partial, best rims (0.80; faces/caps 0.57) | no, second darkest (1.30; bench tops darker) | **yes** (0.5 %, distant, oblique) | **no** for R108 as now registered (R108 would need the same turn: it would then look west and see back slopes; not rendered) | matches (State B untouched) |
| V5b | partial (0.84) | nearly (1.17) | **no** (15 %) | as V5 | matches, but the line leaves the block |

**Errors against the plate's middle values (R001):**
- face/floor: V5 4.2x low (span 1.6x to 7.8x); V1 3.2x; V5b 4.6x.
- rim/top: V5 1.35x low; V1 1.5x; V5b 1.29x.
- band/face: V5 14x high (8x to 27x); V1 7.8x; V5b 22x.

### 5.3 Background of the frame, against the plate

The proxy capsules cover 74-75 % of the top 35 % of the frame in V5 and V5b (and similarly in
V0 and V1), so the background shows only between and above them. What the frame sees beyond the
men, by position and material passes:

- **V5.**
  - Upper left: a small patch of the Craneway No. 1 interior, about 110 to 165 ft away (536 px,
    mean luminance 0.010). The craneway opening below the shop roof is in view. Its clerestory
    and roof glass are not.
  - Top right: the far shop back slopes and deck undersides out to X 483, then the west half
    beyond the craneway (1340 px, 0.011), including the few pixels of north-facing glass.
  - Building A's sash is not in frame.
  - The stock rack at X 492.8 stands in the line of sight to the craneway, at about 100 ft.
  - The brightest part of the top band is at the **right** (top 30 %: left 0.0015, middle
    0.0009, right 0.0177).
- **V5b.**
  - Through the open craneway: the west half (glass and deck) and Building A's sash dominate the
    top right (12,900 px, mean 0.016).
  - The craneway interior is 2,300 px. Its clerestory glass is again not in frame.
  - Top-band brightness is highest in the middle (left 0.0012, middle 0.0057, right 0.0040).
- **Plate, by eye.** A bright hazy field with shafting, pulleys and hangers at upper **left**
  and centre (print 0.53-0.61, behind the large pulleys). A uniform grey plane with girders and
  no glass bands at top right (0.39).
  - V5 matches "no glass at top right" but puts its bright band at the right, not the left.
  - V5b puts glass and Building A's sash at the top right, which the plate does not show.
  - Neither reproduces a bright upper-left field.
  - That field may also be hidden by our proxies, which are taller in frame than the plate's
    stooping men. This is not settled here.

### 5.4 Floor reflectance: shipped, and what the plate's face/floor ratio would imply

- **Shipped floor under R001:** `mat.env.wood_plank`, shipped albedo texture
  (`assets/tex/mat.env.wood_plank.albedo.webp`), linear mean RGB 0.082 / 0.052 / 0.029.
  - **meanY 0.057** (D076 recorded 0.054). In the plate's band (orthochromatic weights 0, 0.024,
    0.976) it is **0.029**.
  - The slot has no `meanY` target; D076 left it "inside the range".
  - The path trace's Diffuse Color pass on the floor near the men gives Y 0.051 (V0, V1),
    0.060 (V5) and 0.054 (V5b); in the plate band 0.035, 0.035, 0.037 and 0.027.
  - These are the texture under the men. The runtime floor terms (oil mask, film) are not in the
    path trace.
- **Skin in the plate band:** **0.20** for light skin (medium 0.16; full range 0.12 to 0.24).
  Source: S326 (NIST forearm reflectance) and S327 (face factor 0.8), as combined in
  `docs/research/hist_r12.md` §2.5. The capsule zones have albedo 0.18.
- **Method.** Irradiance face / floor in the plate band is taken from each render: faces
  L/0.18, floor L/albedo. Then the implied floor reflectance is
  skin x (E_face/E_floor) / (plate face/floor).

| Lighting | E_face / E_floor (band) | implied floor reflectance, skin 0.20, plate 11 (4.2 to 21) | span with skin 0.12-0.24 |
|---|---|---|---|
| V0 | 0.053 | **0.001** (0.0025 to 0.0005) | 0.0003 to 0.003 |
| V1 | 0.88 | **0.016** (0.042 to 0.0085) | 0.005 to 0.050 |
| V5 | 0.77 | **0.014** (0.037 to 0.0075) | 0.0045 to 0.044 |
| V5b | 0.56 | **0.010** (0.027 to 0.0054) | 0.003 to 0.032 |

Reading:
- Under V0's lighting, the plate's face/floor ratio needs a floor of reflectance about 0.001 in
  the blue band. That is ten times darker than black cloth (0.012, S329) and not a physical
  wood floor. **V0's light, not the floor's paint, is what fails.**
- Under V1 and V5, the shipped floor's band value (0.029 to 0.035) lies inside the implied span,
  toward the plate's low (4.2) end. A floor about half as reflective in the blue (0.014 to 0.016)
  would sit at the plate's middle.
- This is a consistency figure for the historian, not a value to set. It rests on capsule "faces"
  and on the chain's straight-line inverse.

### 5.5 Result of the follow-up

- **V5 compared with V1 at R001.**
  - V5 matches V1 on the far band (no glass) and slightly beats it on rim/top (0.80 against 0.71).
  - It is a little worse on face/floor (2.6 against 3.5) and on the floor being darkest (1.30
    against 1.07).
  - It is clearly worse on the roof band against faces (5.8 against 3.1): looking west under east
    glazing, the frame is full of the lit undersides of the back slopes.
- **What K3 keeps elsewhere.** Glazing stays east, so R004 keeps its match. R108 contradicts K3
  as long as R108 looks east; under K3 it would have to turn too and would then see no glass.
- **Plate facts, counted on R001 and R004 only (R108 excluded by construction):**
  - V5 reproduces R004's three facts plus R001's no-glass, with camera-side light partial and
    floor-darkest not met.
  - V1 reproduces R001's no-glass and, nearly, floor-darkest, with camera-side light partial, and
    fails all three at R004.
- **V5b** is not buildable: the line enters Craneway No. 1 and runs through AB crates. It also
  brings glass into the top right.
- **Overall.** On R001 alone, V1 and V5 are close, and neither reaches the plate's
  lens-facing ≈ upward-facing or the band below faces. Taking R004 into account, V5 is the more
  consistent of the two. Its cost is R108: under K3 it must look west and its glass would have to
  be another roof, which is reading (b) of G2.
- **Confidence.**
  - Measured orders: high.
  - That V5 is the most consistent of the variants tested on R001 + R004: medium-low. Its margin
    over V1 rests on R004 (a low-medium plate) and on R108's reading.
- **Not done.** R108 and R004 were not rendered under V5 (R108 would need its own turn; the brief
  covered R001 only).
- **Ray tracing in the log.** The `K3RAY` lines in `build/pass16/log_k3.txt` are not used: several
  report hits 1 ft from the lens, which suggests a stale camera transform at the moment of the ray
  cast. The background account above uses the render's own position and material passes instead.
- **A first V5 run was discarded.** Objects placed by location had stale world matrices when the
  originals were stored, so they were moved to wrong places. Fixed with a view-layer update before
  storing. No result from that run is used.
