# Light of the hall: what is baked, what is live, how to use it

Owner: hall builder (`world/stage/hall/`). Readers: core, men, cars, sound (none), critics.
Data: `assets/stage/hall/light/light.json`, `lm_<year>.webp`, `probes_<year>.bin`. Generator:
`world/blender/stage/hall/bake.py`.

## 1. One sentence

The core draws **the direct sun** (one shadow-casting `DirectionalLight`); the hall draws **everything
else**: sky through the windows, sun that has bounced at least once, glare scattered by dirty glass. The
sum is the full light. No other ambient, hemisphere or environment light may be added, or light is counted twice.

| Path of the light | Who | In the bake? |
|---|---|---|
| sun, through a window, straight onto a surface | core, `DirectionalLight` with shadow | no |
| the same light after its first bounce (floor patch lights the ceiling) | hall | yes |
| sky through the windows, any number of bounces | hall | yes |
| sun on John R Street, bounced in through the windows | hall | yes |
| daylight of the machine shop through the west sash | hall | yes |
| sun scattered forward by the dirt on the panes | hall | yes (diffuse share of the glass) |
| lamps | nobody: unlit by day (`docs/research/air_and_lamps.md`) | no |
| shading by men, cars and trucks | core (GTAO or SSGI); they are not in the bake | no |

## 2. What the other modules have to do: nothing

`hall.init()` adds one light object, `HallAmbientLight`, to `ctx.scene`. It registers its own light node
with the renderer. Every material with standard lighting (`MeshStandardNodeMaterial`,
`MeshPhysicalNodeMaterial`, also skinned and instanced ones) then receives

- **diffuse**: the irradiance of the probe grid at the fragment's world position and normal;
- **specular**: the hall seen in the reflection direction. The ray is cut with the room's box and looks up
  the bright window wall, the dark west wall, soffit and floor, blurred by the material's roughness.

Rules for the core: do not set `scene.environment`, do not add ambient or hemisphere lights. Screen-space reflections may replace the
specular part where they find a hit. GTAO should multiply ambient light only. Materials that must opt out
set `material.userData.noHallLight = true` before their first render.

## 3. The core's sun

- Direction: `sunPosition({ dayOfYear, solarHour: 8.5 })` and `sunDirectionWorld()` of
  `world/src/lighting/sun.ts`, 15 September 1913 and 15 April 1914. The bake uses exactly these.
- Intensity: `light.json` `sun.intensity` = **7.0**, colour `sun.colour`. This is the sun **inside** the
  hall: 10 units on a plane facing the sun outside, times 0.70 for the glass (clean sheet 0.87 at this
  angle, S390 with Fresnel, x 0.80 dirt, S404 "polluted atmosphere" 12-24 %).
  1 unit is about 6,000 lux (estimate: 60,000 lux direct sun through city haze at 29 to 34 degrees).
- If the core uses another intensity, the hall multiplies all its light by `ctx.sun.intensity / 7.0`, so the balance of sun
  and room never changes. Change exposure, not the ratio.
- The panes themselves do **not** cast shadows; sash bars, piers, walls and slab do. The 0.70 is in the intensity.
- Exterior geometry is unlit by the sun of the scene: its materials compute sky and sun themselves, with shadow and occlusion on the street from
  `street.webp` (`street_shade.py`). Only the street also looks into the core's wide shadow map, for the car that drives out. Panes of the
  buildings show a room behind them (ceiling, posts, the windows of the far side), worked out in the shader: estimate.
- **Dull surfaces.** From roughness 0.74 the room is not looked up at all, the surface takes the mean of its surroundings (irradiance / pi); faded
  in from 0.62. Saves about half a millisecond with cars and men in the picture.
- **Relief.** How far a bump may lighten or darken under a probe is softened (power 0.6, 0.62 to 1.4): one probe direction makes relief too harsh
  in the dim west bay. Estimate.
- **West sash.** The machine shop behind it is drawn along the line of sight (sawtooth roof with glass to the north, posts, shafting, machines in
  haze). In reflections it is an even 0.05, shut at the three shafts; the baked light is unchanged.
- **Lobe.** A surface of roughness r gathers from a cone 2.2 r^2 wide per metre of the way (GGX falls to half at 0.64 r^2 from its
  normal, twice that in the reflection, to either side). Until round 4 it was 1.1: dull concrete mirrored the windows with edges, and
  that lay on the shaded floor like smoke. The bright ring of sky around the sun is spread by the same cone (`skySoft` in `sky.ts`).
- **What stands between.** For the floor only, the share of the windows is taken down by what is in the way (`free` in `ambient.ts`):
  three rays of the cone, one place on each, others in every frame, tested against the core's near sun shadow map, where men, trucks and cars stand too. A place
  counts as filled up to 0.5 m behind what the sun meets there (estimate). It works within 9 m of the windows and 18 m of the visitor;
  piers and sills come from the analytic window wall. Not on WebGL2, where the map has no raw depths.
- **Things on the way.** Below 1.7 m, from 6 m on, each metre of the way to the windows takes a seventh of their mirror image (`clearWay` in
  `ambient.ts`, estimate): racks, cars and men stand there. Without it the dado of the west wall shone in patches.
- **Floor reflections that end behind something** count as stopped, with the colour seen there (`veiled` in `core/pipeline.ts`). Taken for "nothing met", they
  let the window shine through and lay round feet, pipes and rails like frost. Only floor pixels are averaged with each other.
- **Haze** glows with the mean of the baked probes over pi, by distance from the windows, times the light at the visitor's place. Until 26 December it
  had a constant floor of 0.02, about 2.5 times too bright in the west: a grey veil that was most of the light on the floor of the stores.
- **`hall/place.ts`** gives the core the mean irradiance at the visitor's head, for the eye.
- **Roughness of the slab** (estimates): dusty 0.6 to 0.75, truck lanes 0.12 less, oil 0.44 to 0.60, fresh drips 0.42, standing water 0.035.
- The reflected room light on the floor is grey, not coloured: the core's floor reflections take the hall's share away again as
  one grey number, and a coloured share would leave its hue behind (`hallGreyShine` in `ambient.ts`).
- From above, with the roof open, the street, yard and sky are drawn at 0.28 of their light (`setHeight` in `exterior.ts`): the eye is adapted to the
  room, and the paths of light must stay the brightest thing. This is a view of a model, not a physical one; at eye height the factor is 1.

## 4. Probe grid, for code that wants to sample it directly

`probes_<year>.bin`: little-endian half floats, four blocks (red, green, blue, axes), each `nx*ny*nz*4` values in the
order x fastest, then y, then z of the **world** frame. The four values of a probe and channel are
`(c, gx, gy, gz)`: irradiance on a surface with unit normal n is

    E(n) = max(0, c * (1 + qx*n.x^2 + qy*n.y^2 + qz*n.z^2) + gx*n.x + gy*n.y + gz*n.z)     same unit as DirectionalLight.intensity

The fourth block holds `(qx, qy, qz, 0)`, one set for all three colours: by how much the mean of the two opposite directions of an
axis lies over or under the mean of all six. Without it (before 23 December, round 4) `E` came out below zero for faces turned away from the
windows, and the men there were black, although the bake had measured light on them. Now such a face at 1.5 m gets 0.077 (1913) and
0.078 (1914) of the light on the opposite face, as baked. The sun that comes back from the floor is in the bake. Reflections use the first three blocks only.

so diffuse outgoing radiance is `albedo * E / PI`, as three.js does for lights and light maps. `light.json`
`probes` holds `n: [nx, ny, nz]`, `min` and `max` (world position of the first and the last probe centre).
CPU helper: `sampleProbes(probes, x, y, z)` in `world/stage/hall/probes.ts`.

## 5. Light maps

`lm_<year>.webp` (2048 x 2048, grey) and `lmc_<year>.webp` (1024 x 1024, colour) hold irradiance without the direct sun for
floor, soffit, walls, columns and shafts: `E = 2 * colour * pow(grey, gamma) * range`, both numbers in `light.json`. Only the hall's own materials read it.

## 6. Values used in the bake

| Input | Value | Source |
|---|---|---|
| glass, sky light | 0.72 x 0.91 (hemispherical) | `reflectance_and_glazing.md` section 6 (S390, S404), S404 |
| glass, share scattered by dirt | 0.05 | estimate |
| limewashed soffit, walls, columns, in use for three years | 0.51 | estimate: whitewash 0.665 (S388) x 0.77 (S392: factory paint keeps 0.65 to 0.86); "light-painted" columns (R016, R017), no Ford value; the soffit is baked at x 0.92 of that for soot (estimate) |
| dark dado | 0.07 | S391 "dark walls 5 to 10 per cent" |
| concrete floor, oiled | 0.13 mean | estimate: concrete 0.31 (S403) x 0.44 soiling (S329) |
| street and yard | 0.20 | estimate |
| panes of the west sash (borrowed light of the machine shop) | radiance 0.05, about 300 cd/m2 | estimate: shop at 1,000 to 1,500 lux (`air_and_lamps.md` 2.1 gives a few hundred to a few thousand), surfaces at 0.35, part of the roof glass in view |
| clear sky with city haze | CIE clear sky, polluted (type 13); 14,000 lux horizontal without sun | estimate; CIE S 011 / ISO 15469 |

Status: format fixed 2026-12-22. Numbers in the tables are what `light.json` states; the file wins.

## Measured bake (23 Dec, round 3, 192 samples, Metal, `-t 4`)

About 4 to 5 min per year in four resumable steps (1914: 84 + 52 + 63 + 29 s). `bake_pack.py`
takes outliers to the local median and widens its filter where grain exceeds structure; the dark west side needs it.
Baked again in round 3 because the west bay of 1914 holds more stock; wall, floor and soffit reflectances are unchanged. The floor's new
lanes and oil are laid over the slab in the shader and are not in the bake; its mean reflectance of 0.13 was not measured again.
Mean irradiance at 1.5 m height without direct sun, in lux (probe grid, 1 unit = 6,000 lux), from the west wall to the windows:

| X, ft | 743 | 756 | 769 | 782 | 795 | 808 |
|---|---|---|---|---|---|---|
| 1913 | 150 | 150 | 250 | 380 | 870 | 2,140 |
| 1914 | 180 | 130 | 200 | 280 | 670 | 1,780 |

## Another hour: the evening shift of 1914 (D591)

For the story's day only. Two more layers, each with a light map (`lm_1914_eve`, `lmc_1914_eve`, `lm_1914_lamp`) and probes (`probes_1914_eve`, `probes_1914_lamp`; in one grid, lamps in the far half of z). `hours.clock` (hours.ts) is the hour, null the morning. `uSky` and `uLamp` weigh them; `place.open` opens the picture. No direct sun comes in after noon, so the core's sun is off. Make: `bake.py` steps `lm_eve pr_eve lm_lamp pr_lamp` (about 5 min), then `bake_pack.py --evening`.

Since D595 `uLamp` is only what the room sends back of the lamps; `uBulb` is what comes straight from them, reckoned per point by `underLamps` (lamps.ts). While it burns, the near sun shadow map looks straight down (core/sunshadow.ts, `DOWN`) and gives their shadows. `place.deep` switches off the help for dark places.
