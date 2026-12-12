# Lighting diagnosis after round 10: why the matched renders miss the plates in opposite directions

Branch `light-diag1`, base `main` f347b66. Analysis only: no value in `world/lighting/`,
`world/materials/`, any shader, asset or scorer file was changed. Every experiment below ran with
runtime `diag()` overrides or a Blender script in the git-ignored `build/diag1/`; none is a project
value. No Cycles lightmap bake was run. Flash and haze are frozen (D052) and stay frozen; where
this note reports what a flash or haze change *would* do, that is a sensitivity, not a proposal.

## 0. Summary

1. **The misses are not one global exposure or tone error.** In every camera the near field
   (the zone the exposure is keyed on) prints within 0.85 to 0.95 of the plate. What differs is the
   contrast between the near field and the upper third. In linear light (plate inverted through the
   print curve and its medium), top third over near field is: R001 plate 3.83 vs render 1.39
   (render 1.5 stops too dark up top), R112 plate 0.85 vs 1.44 and R002 1.04 vs 1.79 (render 0.8
   stops too bright up top), R004, R110, R111 within 0.1 stop, R003 and R108 0.3 to 0.4 stop dark.
   Because exposure is set by the near field, a wrong top/near contrast shows up as a wrong frame
   median in opposite directions.
2. **What sets the top/near contrast in the render** is (a) what sits in the upper third and at
   what distance, (b) the haze in-scatter along long sightlines, and (c) the flash, which lights
   near men and parts but not the far field. Glazing transmission, lamp output and whitewash on
   the overhead change almost nothing (glazing, lamps) or change every camera the same way
   (whitewash), so they cannot produce misses of opposite sign.
3. **The strongest single fact:** R001 and R108 are the same room, 3 m apart, looking the same way
   (yaw 25.5 vs 22.7 deg). The angular band that is R001's top third (-2.9 to +7.9 deg elevation)
   is R108's band y 0.26 to 0.51. In the plates that band is **3.83 x** the near field in R001 and
   **0.91 x** in R108. Same space, same angles, a factor of 4.2 between the two photographs. No
   material, glazing or ceiling value can make the model fit both; the difference lies in the
   photographs (exposure regime, flash, or a hanging/scene change between the two dates).
4. **A code defect was found:** the runtime 1914 photo pass keys exposure on the scene colour
   before GTAO, but prints the colour after GTAO, so every printed near field sits 5 to 15 percent
   below its key (`world/src/photo1914.ts`, near-field median read from `this.colour`, output
   `colour.rgb.mul(this.aoFactor())`). Measured: near field prints 0.85 to 0.95 of the plate with AO,
   0.95 to 1.21 with GTAO off. It darkens all eight uniformly, so it is not the cause of the
   opposite misses, but it biases every scored number.

## 1. Method

- **Runtime decomposition** (`build/diag1/decomp.ts`): each matched view (seed 1, t 1800 s, tier
  high) was captured as scored, then at a fixed exposure (`photoTest`, print off, grain off) with
  the light terms removed one after another: flash, haze, glazing seen directly (glassScale 0),
  runtime lamps and globe radiance, key light; plus one capture with the crowd hidden and all light
  on. What remains after the last step is the baked lightmap and probe light. Linear planes were
  stored and re-printed on the CPU through the same exposure rule (near-field median, per-camera
  key, log-logistic curve, print medium) so each variant gives a predicted render/plate ratio.
  Brackets x1/8, x1, x8 were combined to keep lamp globes and glazing out of clipping.
- **Shares** are of the zone *mean* linear light; mean shares are dominated by small bright areas
  (glazing, globes), so the re-printed *median* table is what the scorer sees. Both are given.
- **Blender split** (`build/diag1/blend_split.py`, path traced, 32 spp, 1/3 resolution, no flash,
  no haze, no men; one process, peak memory 2.78 GB): all light; lamps only; sky only; sky with the
  wall sash blackened (roof glazing only); diffuse bounces 1; and overhead steel raised from
  steel_dark (0.22/0.16/0.13) to a whitewash-like 0.51/0.48/0.40. Shares are zone *medians*,
  orthochromatic.
- **What the camera sees** (`build/diag1/picks.ts`): a 32 x 10 pick grid per zone giving material
  and distance, the medium distance per zone and the share beyond 20 m.
- **Sensitivities** (`build/diag1/scenarios.ts`): flash x0, x0.5, x2; haze x0, x2, x4; glazing x0.5,
  x2; lamps off; and the AO-correct key. Plus R002 and R004 with a flash at charge 16 (R003's).
- Plates: only the project's own reference crops for R001 to R004 and R108, R110 to R112 were
  opened. The July 1914 magneto photographs were not opened. No downloads, no web requests.

Caveats measured, not guessed: the scored capture on f347b66 differs from round 10 for R002 (frame
1.80 vs 1.64, top 1.47 vs 1.27) and R112 (1.17 vs 1.27, top 1.71 vs 1.83) because of merges after
round 10; the tables use f347b66. Re-print vs the real scored capture agree by construction for
the full variant (scaled to it); the other variants inherit the CPU print's lack of lens blur,
halation and grain (a few percent). During the run the disk filled (132 MiB free, other worktrees
106 GB) and the first bracket rule under-read clipped globes; both were corrected and the run
repeated.

Supporting images: `renders/dev/light/diag1/pair_<cam>.jpg` (plate left, scored render right,
greyscale), `renders/dev/light/diag1/terms_reprint.jpg` (rows R001, R108, R002, R112: plate, then
the render re-printed as scored, without flash, without flash and haze, with the crowd hidden).

## 2. Overview table

| Camera | plate top/near (linear) | render top/near (linear) | render minus plate, stops | round 10 frame / top | f347b66 frame / top | near printed render/plate, AO on / off |
|---|---|---|---|---|---|---|
| R001 | 3.83 | 1.39 | -1.46 | 0.42 / 0.24 | 0.41 / 0.25 | 0.85 / 0.95 |
| R002 | 1.04 | 1.79 | +0.78 | 1.64 / 1.27 | 1.80 / 1.47 | 0.93 / 1.21 |
| R003 | 1.24 | 0.96 | -0.37 | 0.81 / 0.76 | 0.80 / 0.71 | 0.94 / 1.00 |
| R004 | 1.00 | 0.99 | -0.01 | 0.92 / 0.97 | 0.94 / 0.94 | 0.94 / 1.00 |
| R108 | 1.00 | 0.81 | -0.32 | 0.81 / 0.72 | 0.83 / 0.76 | 0.89 / 0.95 |
| R110 | 0.53 | 0.57 | +0.09 | 1.12 / 1.04 | 1.06 / 0.99 | 0.91 / 0.98 |
| R111 | 1.15 | 1.15 | +0.01 | 0.87 / 0.91 | 0.87 / 0.91 | 0.95 / 0.95 |
| R112 | 0.85 | 1.44 | +0.76 | 1.27 / 1.83 | 1.17 / 1.71 | 0.95 / 1.05 |

What the upper third contains in the render (pick grid; share of picks, distance):

| Camera | top: median distance, share beyond 20 m | top: main materials |
|---|---|---|
| R001 | 8 m, 28 % | men 40 % at 4 m, steel_dark 27 % at 23 m, canvas 17 % at 7 m |
| R002 | 16 m, 28 % | steel_dark 32 % at 19 m, men 22 %, canvas_dark 9 %, glass_wired 6 % |
| R003 | 8 m, 14 % | canvas_dark 31 % at 6.5 m, canvas 29 % at 9 m, men 16 % |
| R004 | 13.5 m, 21 % | steel_dark 55 % at 14 m, deck_paint 26 % at 14 m |
| R108 | 6 m, 7 % | canvas 57 % at 5.7 m, steel_dark 23 % at 12 m, glass_wired 8 % |
| R110 | 15 m, 36 % | floor 27 % at 16 m, men 24 %, machines 14 % at 22 m |
| R111 | 15 m, 34 % | steel_dark 54 % at 14 m, machines 12 %, glass_wired 7 % |
| R112 | 15 m, 35 % | steel_dark 44 % at 18 m, machines 17 % at 13 m, interior_dark 5 % at 51 m |

## 3. Decomposition per camera (runtime)

The first table per camera gives each term's share of the zone's mean linear light (near field =
x 0.15 to 0.85, y 0.5 to 0.95, the exposure key zone). The "Baked" row is everything static (the
Cycles lightmaps and probes: sky through roof glazing and wall sash, lamps, every bounce); its
split is in section 4. The second table re-prints the render through the scored exposure rule
while removing terms cumulatively, so each row shows what the scorer would report.

#### R001

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | +58 | +80 | +21 | +56 |
| Haze (in-scatter minus extinction) | +1 | +1 | +1 | +1 |
| Glazing seen directly (sky through glass) | +29 | 0 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | +1 | +1 | +1 | +1 |
| Key light (dynamic objects) | +1 | +2 | +13 | +6 |
| Baked lightmap and probes (static light on surfaces) | +10 | +17 | +64 | +36 |
| Crowd (light the men add, negative: they hide brighter things) | +43 | +63 | -5 | +22 |
| Zone mean / near-field median (linear) | 3.49 | 4.87 | 1.18 | 2.42 |
| Zone median / near-field median, render (plate) | 1.39 (3.83) | 1.52 (1.80) | 0.84 (1.04) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 0.41 | 0.25 | 0.64 | 0.62 |
| - flash | 0.26 | 0.11 | 0.29 | 0.79 |
| - haze | 0.19 | 0.06 | 0.28 | 0.79 |
| - glazing seen | 0.19 | 0.05 | 0.28 | 0.79 |
| - runtime lamps | 0.18 | 0.05 | 0.27 | 0.79 |
| - key light | 0.17 | 0.05 | 0.26 | 0.81 |
| as scored, crowd hidden | 0.32 | 0.15 | 0.50 | 0.66 |

#### R002

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | 0 | 0 | 0 | 0 |
| Haze (in-scatter minus extinction) | -7 | +2 | +1 | +2 |
| Glazing seen directly (sky through glass) | +98 | 0 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | 0 | +3 | +2 | +4 |
| Key light (dynamic objects) | +2 | +29 | +25 | +23 |
| Baked lightmap and probes (static light on surfaces) | +8 | +66 | +71 | +71 |
| Crowd (light the men add, negative: they hide brighter things) | -1 | -17 | -12 | -23 |
| Zone mean / near-field median (linear) | 15.81 | 3.81 | 2.03 | 1.89 |
| Zone median / near-field median, render (plate) | 1.79 (1.04) | 3.94 (0.91) | 1.94 (1.09) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 1.80 | 1.47 | 2.93 | 1.52 |
| - flash | 1.80 | 1.47 | 2.93 | 1.52 |
| - haze | 1.49 | 0.77 | 2.93 | 1.53 |
| - glazing seen | 1.29 | 0.67 | 2.93 | 1.53 |
| - runtime lamps | 1.29 | 0.68 | 3.01 | 1.58 |
| - key light | 1.19 | 0.66 | 2.37 | 1.28 |
| as scored, crowd hidden | 1.39 | 1.04 | 2.25 | 1.20 |

#### R003

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | +51 | +49 | +11 | +28 |
| Haze (in-scatter minus extinction) | +5 | +1 | +2 | +2 |
| Glazing seen directly (sky through glass) | +1 | 0 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | +2 | +1 | +1 | +1 |
| Key light (dynamic objects) | +2 | +2 | -1 | +1 |
| Baked lightmap and probes (static light on surfaces) | +40 | +47 | +87 | +69 |
| Crowd (light the men add, negative: they hide brighter things) | +21 | +32 | -11 | -2 |
| Zone mean / near-field median (linear) | 1.57 | 2.03 | 0.96 | 1.23 |
| Zone median / near-field median, render (plate) | 0.96 (1.24) | 1.27 (1.36) | 0.92 (1.12) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 0.80 | 0.71 | 0.83 | 0.79 |
| - flash | 0.67 | 0.49 | 0.61 | 0.89 |
| - haze | 0.64 | 0.45 | 0.60 | 0.90 |
| - glazing seen | 0.64 | 0.45 | 0.60 | 0.90 |
| - runtime lamps | 0.64 | 0.44 | 0.60 | 0.90 |
| - key light | 0.59 | 0.41 | 0.54 | 0.88 |
| as scored, crowd hidden | 0.70 | 0.58 | 0.67 | 0.77 |

#### R004

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | 0 | 0 | 0 | 0 |
| Haze (in-scatter minus extinction) | +10 | -56 | +2 | +1 |
| Glazing seen directly (sky through glass) | 0 | +101 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | +0 | +1 | +1 | +0 |
| Key light (dynamic objects) | +5 | +3 | +9 | +9 |
| Baked lightmap and probes (static light on surfaces) | +84 | +52 | +89 | +89 |
| Crowd (light the men add, negative: they hide brighter things) | 0 | -3 | -4 | -10 |
| Zone mean / near-field median (linear) | 1.29 | 2.85 | 1.02 | 1.26 |
| Zone median / near-field median, render (plate) | 0.99 (1.00) | 1.15 (1.03) | 0.89 (1.03) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 0.94 | 0.94 | 1.06 | 0.83 |
| - flash | 0.94 | 0.94 | 1.06 | 0.83 |
| - haze | 0.86 | 0.78 | 0.95 | 0.84 |
| - glazing seen | 0.86 | 0.78 | 0.93 | 0.84 |
| - runtime lamps | 0.86 | 0.78 | 0.92 | 0.84 |
| - key light | 0.84 | 0.76 | 0.90 | 0.84 |
| as scored, crowd hidden | 0.86 | 0.80 | 1.00 | 0.77 |

#### R108

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | +2 | +16 | +2 | +11 |
| Haze (in-scatter minus extinction) | -7 | +16 | +2 | +2 |
| Glazing seen directly (sky through glass) | +103 | 0 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | +1 | +2 | +1 | +2 |
| Key light (dynamic objects) | 0 | +12 | +20 | +14 |
| Baked lightmap and probes (static light on surfaces) | +1 | +53 | +74 | +71 |
| Crowd (light the men add, negative: they hide brighter things) | 0 | +2 | -3 | -3 |
| Zone mean / near-field median (linear) | 15.99 | 1.28 | 1.20 | 1.35 |
| Zone median / near-field median, render (plate) | 0.81 (1.00) | 0.86 (0.92) | 1.04 (0.96) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 0.83 | 0.76 | 0.84 | 0.96 |
| - flash | 0.70 | 0.39 | 0.77 | 0.99 |
| - haze | 0.51 | 0.32 | 0.49 | 1.00 |
| - glazing seen | 0.44 | 0.30 | 0.49 | 1.00 |
| - runtime lamps | 0.43 | 0.26 | 0.49 | 1.00 |
| - key light | 0.41 | 0.26 | 0.46 | 0.94 |
| as scored, crowd hidden | 0.76 | 0.66 | 0.85 | 0.87 |

#### R110

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | +5 | +3 | 0 | 0 |
| Haze (in-scatter minus extinction) | +27 | +4 | +1 | +2 |
| Glazing seen directly (sky through glass) | 0 | 0 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | +1 | +2 | +2 | +3 |
| Key light (dynamic objects) | +18 | +26 | +39 | +38 |
| Baked lightmap and probes (static light on surfaces) | +49 | +65 | +57 | +57 |
| Crowd (light the men add, negative: they hide brighter things) | -19 | -29 | -14 | -15 |
| Zone mean / near-field median (linear) | 0.74 | 0.81 | 0.84 | 0.96 |
| Zone median / near-field median, render (plate) | 0.57 (0.53) | 0.77 (0.71) | 0.80 (0.69) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 1.06 | 1.00 | 1.03 | 1.09 |
| - flash | 1.05 | 0.94 | 1.02 | 1.09 |
| - haze | 0.96 | 0.64 | 1.00 | 1.09 |
| - glazing seen | 0.96 | 0.64 | 1.00 | 1.09 |
| - runtime lamps | 0.96 | 0.64 | 1.00 | 1.09 |
| - key light | 1.20 | 0.75 | 1.28 | 1.20 |
| as scored, crowd hidden | 1.20 | 1.14 | 1.19 | 1.13 |

#### R111

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | +4 | +56 | +7 | +40 |
| Haze (in-scatter minus extinction) | -7 | +4 | +3 | +2 |
| Glazing seen directly (sky through glass) | +99 | 0 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | 0 | +1 | +1 | +1 |
| Key light (dynamic objects) | +0 | +8 | +18 | +11 |
| Baked lightmap and probes (static light on surfaces) | +3 | +31 | +70 | +46 |
| Crowd (light the men add, negative: they hide brighter things) | 0 | +17 | -15 | +5 |
| Zone mean / near-field median (linear) | 13.56 | 1.76 | 0.78 | 1.31 |
| Zone median / near-field median, render (plate) | 1.15 (1.15) | 1.29 (1.12) | 0.74 (1.04) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 0.87 | 0.91 | 1.02 | 0.73 |
| - flash | 0.93 | 1.13 | 0.63 | 1.00 |
| - haze | 0.66 | 0.53 | 0.58 | 1.02 |
| - glazing seen | 0.58 | 0.43 | 0.58 | 1.02 |
| - runtime lamps | 0.58 | 0.43 | 0.57 | 1.02 |
| - key light | 0.57 | 0.42 | 0.54 | 0.96 |
| as scored, crowd hidden | 0.80 | 0.82 | 0.88 | 0.80 |

#### R112

| Term (share of the zone's mean linear light, %) | top | middle | bottom | near field |
|---|---|---|---|---|
| Flash | +5 | +50 | +5 | +30 |
| Haze (in-scatter minus extinction) | -9 | +5 | +4 | +3 |
| Glazing seen directly (sky through glass) | +97 | 0 | 0 | 0 |
| Lamps, runtime (lamp lights on dynamic objects, globe radiance) | +1 | +1 | +2 | +2 |
| Key light (dynamic objects) | +1 | +6 | +12 | +7 |
| Baked lightmap and probes (static light on surfaces) | +6 | +39 | +78 | +59 |
| Crowd (light the men add, negative: they hide brighter things) | 0 | +13 | -19 | -18 |
| Zone mean / near-field median (linear) | 12.66 | 2.01 | 0.92 | 1.30 |
| Zone median / near-field median, render (plate) | 1.44 (0.85) | 1.46 (1.03) | 0.87 (1.03) | 1 |

Printed render / plate under the scored exposure rule, removing the terms one after another (CPU re-print, scaled to the scored capture):

| Variant | frame | top | middle | bottom |
|---|---|---|---|---|
| as scored (main f347b66) | 1.17 | 1.71 | 1.36 | 0.76 |
| - flash | 1.30 | 2.14 | 0.85 | 1.06 |
| - haze | 0.88 | 0.87 | 0.76 | 1.07 |
| - glazing seen | 0.78 | 0.68 | 0.76 | 1.07 |
| - runtime lamps | 0.79 | 0.69 | 0.76 | 1.07 |
| - key light | 0.72 | 0.61 | 0.66 | 1.09 |
| as scored, crowd hidden | 0.97 | 1.32 | 1.13 | 0.78 |


## 4. Split of the static (baked) light, Blender path tracing

Zone median of each variant over the zone median with all static light. "Sky through roof
glazing" = sky with the wall sash blackened; "sky through wall sash" = sky minus that; "lamps" =
1 minus sky only; "beyond the first bounce" = 1 minus the render with one diffuse bounce. The last
column is the factor the zone median changes by when the overhead steel is given a whitewash-like
albedo (the "white" test; deck_paint already carries 0.74/0.72/0.66).

Readings:
- Static light at every camera is sky through the **roof glazing**: 0.89 to 1.00 of every zone
  median. The wall sash adds 0 to 3 percent; baked lamp light 0 to 10 percent (most in R002's top,
  0.10, and R112's, 0.07, where globes are in view). Light beyond the first bounce is 1 to 9
  percent, except R108's top (0.57, the underside of the canvas hanging, lit only by bounce; noisy
  at 32 spp).
- Hence ceiling and upper-wall reflectance only matter where the camera sees the overhead. Making
  the overhead steel whitewash-light multiplies the top-third median by 2.9 (R001), 4.0 (R002), 1.4
  (R003), 4.4 (R004), 2.3 (R108), 2.0 (R110), 4.5 (R111), 3.5 (R112). Same sign everywhere.
- Static-only top/near (median): R001 0.43, R002 0.26, R003 0.63, R004 0.95, R108 0.17, R110 0.23,
  R111 0.28, R112 0.47. Without haze and flash every top third is darker than its near field; the
  runtime values in section 2 (R112 1.44, R002 1.79) are reached only with haze and the glazing in
  view.

| Camera | zone | sky through roof glazing | sky through wall sash | lamps (1 - sky) | beyond the first bounce (1 - db1) | steel at deck-paint albedo (x) |
|---|---|---|---|---|---|---|
| R001 | top | 0.96 | 0.01 | 0.04 | 0.09 | 2.86 |
| R001 | mid | 0.99 | 0.00 | 0.01 | 0.01 | 1.20 |
| R001 | bot | 1.00 | 0.00 | -0.00 | 0.01 | 1.09 |
| R001 | near | 0.99 | 0.00 | 0.00 | 0.01 | 1.11 |
| R002 | top | 0.89 | 0.00 | 0.10 | 0.09 | 4.01 |
| R002 | mid | 1.00 | -0.00 | 0.00 | 0.01 | 1.06 |
| R002 | bot | 0.99 | 0.00 | 0.01 | 0.02 | 1.06 |
| R002 | near | 0.98 | 0.00 | 0.01 | 0.01 | 1.05 |
| R003 | top | 0.96 | 0.02 | 0.02 | 0.06 | 1.38 |
| R003 | mid | 0.97 | 0.00 | 0.03 | 0.04 | 1.27 |
| R003 | bot | 0.98 | 0.00 | 0.01 | 0.06 | 1.23 |
| R003 | near | 0.99 | 0.00 | 0.01 | 0.06 | 1.23 |
| R004 | top | 0.99 | 0.00 | 0.01 | 0.03 | 4.37 |
| R004 | mid | 0.94 | 0.03 | 0.03 | 0.02 | 1.74 |
| R004 | bot | 0.99 | 0.00 | 0.00 | 0.02 | 1.26 |
| R004 | near | 0.98 | 0.01 | 0.01 | 0.04 | 1.33 |
| R108 | top | 0.96 | 0.02 | 0.02 | 0.57 | 2.29 |
| R108 | mid | 0.97 | 0.00 | 0.03 | 0.05 | 1.83 |
| R108 | bot | 1.00 | 0.00 | 0.00 | 0.02 | 1.09 |
| R108 | near | 1.00 | 0.00 | 0.00 | 0.01 | 1.13 |
| R110 | top | 0.97 | 0.01 | 0.02 | 0.05 | 1.96 |
| R110 | mid | 1.00 | 0.00 | 0.00 | 0.02 | 1.08 |
| R110 | bot | 0.99 | 0.00 | 0.00 | 0.02 | 1.06 |
| R110 | near | 0.99 | 0.00 | 0.01 | 0.02 | 1.06 |
| R111 | top | 0.96 | -0.00 | 0.04 | 0.05 | 4.52 |
| R111 | mid | 0.99 | 0.00 | 0.01 | 0.01 | 1.22 |
| R111 | bot | 0.99 | 0.00 | 0.01 | 0.04 | 1.10 |
| R111 | near | 1.00 | -0.00 | 0.00 | 0.02 | 1.09 |
| R112 | top | 0.93 | 0.00 | 0.07 | 0.05 | 3.52 |
| R112 | mid | 0.98 | 0.00 | 0.02 | 0.02 | 1.25 |
| R112 | bot | 0.99 | 0.00 | 0.01 | 0.02 | 1.10 |
| R112 | near | 0.99 | 0.00 | 0.01 | 0.02 | 1.11 |



## 5. What each photograph says about its exposure

Readings of the project's reference crops only (the plates the scorer uses). "Flash" means light
from the camera direction: frontal lighting on faces and shirts, steep fall-off with distance,
hard-edged shadows thrown away from the camera, a near-black background.

| Plate | Medium | Flash? | Time exposure signs | Brightest region and what it is | Blown? | Notes |
|---|---|---|---|---|---|---|
| R001 (NARA, State A) | photographic print, not halftone | **Weak evidence.** Light comes from above and the far side: cap tops and the tops of flywheels are lit, the camera-facing backs and rims are in shade; shadows are soft; no hard shadows behind figures. | some hand blur | the milky far field and a light ceiling plane, top right; a light tarp at the left | no (top median 0.41, white 0.92) | Pendant domes do not glow visibly. Reads as a daylight time exposure, perhaps with a weak fill. The project fit gives it the second-highest flash charge (28). |
| R108 (S001 leaf 40, State A) | halftone | **Yes**, frontal on faces | motion-blurred hands | the glazed roof band at the very top, with rafters | no | A large dark field behind the men in the band where R001 is bright. |
| R002 (S001 leaf 132) | halftone | **Yes**: white aprons and shirts lit frontally, near-black background | none seen | men's aprons, mid frame | no | The project gives it **charge 0** (no flash). The render shows a long, open, bright aisle with glazing; the plate shows no open aisle. |
| R003 | halftone | yes, moderate | none seen | near figures and bench | no | Looks roughly N/W, away from the glazing; dark overhead. |
| R004 | halftone | none visible (charge 0 fits) | n/a | a light-painted beam grid, top | no | Looks W, away from the glazing. The only plate whose top and near field the model already matches (+/-0.01 stop). |
| R110 | halftone | not decidable from the crop (fitted charge 3) | none seen | floor and benches (camera pitched down 19 deg) | no | Dark cluttered top. |
| R111 | halftone | yes | none seen | a bright multi-pane window, top right | window near white | Very dark surroundings. |
| R112 (S001, moire) | halftone | **Yes, clearly**: light shirts lit frontally, steep fall-off, black background | none seen | near shirts; a light horizontal duct top right; a disc reflector top centre | no | **Top third is dense dark clutter at short range: heads, machines; no glazing, no glowing globes.** Horizon about y 0.27, so pitch about -10 deg (model -9: pitch is right). |

No plate shows evidence of dodging or retouching in the zones measured (the halftone screens are
uniform). The halftone tone transfer (white 0.501, black per page) is not what separates R112
from R004 or R110, which use the same transfer and match.

## 6. Candidate causes and verdicts

| # | Candidate cause | Test | Verdict |
|---|---|---|---|
| 1 | **Content of the upper third differs** between model and plate (sightline length, hangings, view direction) | pick grid (section 2), term tables, R001/R108 same-band test | **Supported, main cause.** Where the render's top looks down a long hall toward the glazing (R112: median 15 m, 35 % beyond 20 m; R002 16 m; R111 15 m) haze in-scatter and seen glazing lift the top; R112 without haze prints top 0.87, without haze and glazing 0.68. R112's plate top is short-range dark clutter. In R001 the render top is men at 4 m, canvas at 7 m and dark steel; the plate top is a bright misty far field. |
| 2 | **Photographic exposure regime per plate** (flash vs daylight time exposure) and the fitted flash charges | plate reading (section 5), flash x0/x0.5/x2, R002/R004 at charge 16 | **Supported for R001, R002, R108.** R001 and R108 plates, same room and band, differ 4.2 x in band/near: a property of the photographs. Flash charges are fitted per plate and contradict the evidence in two plates (R001 28 vs weak evidence; R002 0 vs clear flash). But flash alone cannot repair either: R001 with flash 0 drops to 0.26/0.11; R002 at charge 16 rises to 1.95/1.78 because the frozen pan geometry (lower cutoff 34 deg) puts its low near-field bench outside the cone (flash adds 3 % to its near field vs 23 % in R004). |
| 3 | Photo-mode exposure normalisation (per-camera key, `photo1914_exposure.json`) | near-field print vs plate; source of the values | **Mechanism, not cause.** The per-camera key (photo1914.params.json keyValueByCamera, D038) is by definition one number fitted on each plate's near field, so it can only move the whole frame; it does so correctly to within 0.85 to 0.95 (all eight). `photo1914_exposure.json` holds the Blender light pass's exposureScale per camera (the same rule in Blender, where render and plate near fields agree exactly); it is not read by the runtime scored path. Both are fits, but fits of the near field; they transfer any top/near contrast error into the frame median, with opposite sign for opposite contrast errors. |
| 4 | **GTAO keying defect** (key on pre-AO colour, print post-AO) | captures with GTAO off; AO-consistent key scenario | **Supported, uniform.** Near field prints 0.85 to 0.95 of target with AO vs 0.95 to 1.21 without. Fixing it lifts every camera by 1 to 22 percent: helps R001, R003, R108, R111; worsens R002, R110, R112. Not a cause of the opposite signs. |
| 5 | Orthochromatic response applied wrongly | code read (weights 0 / 0.024 / 0.976, S161 40:1:0), identical in Blender and runtime; Blender render and plate near fields match | **Refuted** as the asymmetric cause. It is the same on every camera and acts on near field and top alike. |
| 6 | Wrong roof construction over some cameras (sawtooth vs flat slab vs craneway glass) | plant.json, sources (S001 p.23-24: flat roofs except machine shop and foundry, saw-toothed; Feb 1914 plan hatches the whole SE block "SAW-TOOTH ROOF OVER MACHINE SHOP"); camera positions | **Refuted for the model as built:** all eight cameras stand in the SE sawtooth block (X 483 to 741); none is under a flat slab or the craneway glass (X 427 to 483). Six look east toward the glazed faces (R001, R108, R002, R110, R111, R112), R003 and R004 look away. The glazing-faces-east choice is itself an estimate from R108 (low-medium); `magneto_location.md` says R001's overhead is "an opaque plane with girders" seen the other way, which conflicts with R001 looking east under the glazed faces. **Open**, see section 8. |
| 7 | Ceiling / upper-wall reflectance (whitewash) and dirt | Blender "white" test | **Refuted as the asymmetric cause.** Overhead steel at whitewash albedo multiplies every top third by 1.4 to 4.5 (R001 x2.9, which is close to what R001 lacks, but also R112 x3.5, R004 x4.4, R111 x4.5, which are already right or too bright). And R108's plate, seeing the same overhead at the same angles, is 0.91 x its near field, not 3.8 x. |
| 8 | Glazing transmission or dirt | glassScale x0.5 / x2 at runtime; Blender sky split | **Refuted.** x0.5 or x2 of the seen glazing changes any frame or top ratio by at most 0.03. The baked glazing light scales the near field and the top together, so the keyed exposure cancels it. |
| 9 | Lamp output, lamps lit or not | lamps off at runtime; Blender lamps-only | **Refuted.** Lamps off changes ratios by at most 0.04. Baked lamp light is 0 to 1 percent of near-field medians and at most 10 percent of a top median. Whether the lamps were lit in a given plate cannot be read from these crops (no glowing globes visible in R001, R112), and it does not matter to the medians. |
| 10 | Far piers darker after the LOD fix (D064) | pick grid | **Refuted** for the medians: no pier material appears among the top-third picks of any camera above 1 percent; the far party wall (interior_dark) is 4 to 5 percent of R111 and R112 tops at 50 m. |
| 11 | Camera pose error in the top third | pose records, plate horizon, picks | **R001: refuted** (resected, rms 13.65 px of 3916; plate and render show the same rail and trough). **R112: supported as likely, unproven.** Its direction "NE, chosen to fit an estimated background bench" is low confidence; its pitch agrees with the plate horizon (-9 vs about -10 deg); the plate's top is short-range clutter and a duct while the render looks 15 m+ down an open bay. R110 and R111 bench positions are also unknown (low) but their contrast matches. |
| 12 | Haze level or in-scatter source | haze x0 / x2 / x4 | **Contributes, cannot be the fix.** Haze is the largest single top-third term in R002, R112, R110, R004. Doubling it helps R001 (0.41 to 0.48) and R108 (0.83 to 0.90) but pushes R002 to 2.03/1.99, R112 to 1.37/2.55, R111 top to 1.38. Its sign follows sightline length, which is cause 1. Frozen (D052). |
| 13 | Crowd: men's clothing and placement in the top third | crowd hidden | **Minor, mixed.** Hiding the men lowers R001 (0.41 to 0.32) and R112 (1.17 to 0.97); raises R110 (1.07 to 1.20). Men at 4 m fill 40 % of R001's top in the render. |

## 7. Changes that follow from the causes

Values are not picked to make a ratio come out; each change is the one the cause implies, with
its predicted effect on all eight cameras (scored frame / top, from the runtime scenarios). None
was applied.

### 7.1 Key the exposure on the printed (post-AO) signal (correctness)

Cause 4. Source: D038 defines the key as "near-field median equals the key"; the code violates its
own definition. Change: read the near-field median after `aoFactor()` (or apply the AO before the
readback). Confidence that this is a defect: high.

| | R001 | R002 | R003 | R004 | R108 | R110 | R111 | R112 |
|---|---|---|---|---|---|---|---|---|
| now | 0.41 / 0.25 | 1.80 / 1.47 | 0.80 / 0.71 | 0.94 / 0.94 | 0.83 / 0.75 | 1.07 / 1.00 | 0.87 / 0.91 | 1.17 / 1.71 |
| AO-consistent key | 0.50 / 0.29 | 1.92 / 1.56 | 0.87 / 0.78 | 0.95 / 0.96 | 0.92 / 0.81 | 1.10 / 1.05 | 0.95 / 0.99 | 1.26 / 1.82 |

It moves R002, R110 and R112 further away. Make it anyway, and score it as a measurement fix, not
an improvement.

### 7.2 Re-derive R112's view direction from the plate's own features

Cause 1 and 11. Source: the photograph (duct at top right, disc reflector at top centre, horizon
y 0.27, near clutter) and the existing pose note in `world/cameras` (direction "NE chosen to fit
an estimated background bench", low). Change: a resection or a direction search scored on
feature alignment only (not on tone). Predicted effect: only R112 changes. Bounds from the term
table: if the corrected direction sees a short, dark sightline like the plate's, R112's top falls
toward the no-haze, no-glazing value (top 0.68, frame 0.78); if it still looks down an open bay it
stays near 1.2 / 1.7. Size and sign beyond those bounds cannot be predicted without the pose.

### 7.3 Classify each plate's exposure regime from photographic evidence, and record it

Cause 2. Source: the photographs (section 5). Change: write the regime per plate (flash, daylight
time exposure, mixed) as sourced metadata, with the evidence, before any flash value is touched
again. This is a proposal to reopen D052 for two plates, not a value. Predicted effects of what
the evidence implies, using the frozen pan geometry:

| | R001 | R002 | R003 | R004 | R108 | R110 | R111 | R112 |
|---|---|---|---|---|---|---|---|---|
| now | 0.41 / 0.25 | 1.80 / 1.47 | 0.80 / 0.71 | 0.94 / 0.94 | 0.83 / 0.75 | 1.07 / 1.00 | 0.87 / 0.91 | 1.17 / 1.71 |
| R001 no flash (weak evidence) | 0.26 / 0.11 | | | | | | | |
| R002 flash at R003's charge 16 | | 1.95 / 1.78 | | | | | | |

Both evidence-led changes move their camera **away** from the plate. That is the important
result: the R001 and R002 misses are not flash-level misses. R001's plate is bright in the top
third because of what the photograph recorded there (a bright misty far field, likely a daylight
time exposure), and the model's top third, which holds men at 4 m, a canvas hanging at 7 m and dark
steel, cannot produce it at any flash level. R002's miss sits in its middle third (render 2.93 x
the plate): an open, sky-lit plank aisle at 5 m against a dark-painted bench in the near field,
where the plate shows a crowded, flash-lit scene. Again scene content, cause 1.

## 8. What cannot be decided here, and what evidence would decide it

1. **R001 vs R108: different time, or different exposure?** The 4.2 x difference in the same band
   is in the photographs. If the canvas hanging behind R108's men was absent when R001 was taken
   (THF dates R001 April to summer 1913; R108 is undated State A), the hanging belongs to one date
   only. Decides it: a dated third photograph of the magneto line looking east, or the THF
   negative record for R108's original.
2. **Glazing direction over the magneto line.** `magneto_location.md` reads R001's overhead as an
   opaque plane (looking away from the glazing) while the model has R001 looking east under
   east-facing glazing (estimate from R108). If the glazing faced west, R001 and R108 would look
   at the opaque faces and their tops would be lit by bounce only, darker still in the model.
   Decides it: a plan or section of the SE block sawtooth (Moritz Kahn / Albert Kahn drawings), or
   a photograph with the sun visible through the sawtooth.
3. **R112's direction.** Needs either the bench layout of that department or a second photograph
   of the same benches.
4. **Whether the haze in-scatter is too high along long, roof-level sightlines toward the glazing.**
   The source is held at the 15 ft probe above 15 ft. No plate in the set looks down a long open bay
   at roof level toward the glazing with a known exposure; such a plate would decide it.
5. **Flash in R001.** A high-resolution scan of the NARA print would show whether there is any
   frontal catchlight or a second shadow; the project's crop is too soft to tell.

## 9. Conflicts found

- R001 flash charge 28 (fit) vs the plate's weak flash evidence; R002 charge 0 (fit) vs clear
  flash in its plate. Both charges are fits (D052), not readings.
- The frozen flash pan (lower cutoff 34 deg) cannot light a low near field (R002), so a flash
  that is visible in a plate may be impossible to reproduce there.
- `magneto_location.md` ("opaque plane" over R001) vs plant.json glazing facing east with R001
  looking east.
- R108's dark field (the reason canvas_dark exists) vs R001's bright band at the same angles.
- The GTAO keying defect in `world/src/photo1914.ts` biases every scored photo-mode number by
  5 to 15 percent downward since GTAO was enabled in the photo mode.

## 10. Files

- This note: `docs/research/light_diag_r10.md`.
- Images: `renders/dev/light/diag1/pair_R001.jpg` to `pair_R112.jpg`, `terms_reprint.jpg`.
- Scripts and raw numbers (not committed, `build/` is git-ignored): `build/diag1/decomp.ts`,
  `analyse.ts`, `scenarios.ts`, `picks.ts`, `probe_flash.ts`, `probe_an.ts`, `band.ts`,
  `blend_split.py`, `tables.py`; results in `build/diag1/analysis.json`, `scenarios.json`,
  `picks.json`, `blender/stats.json`, `rt/summary.json`, `rt_probe/summary.json`.
