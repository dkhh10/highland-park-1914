# Credits and licences of the showpiece assets

One row per third-party asset that a shipped file is derived from.

## Men (`assets/stage/men/`)

| Asset | Author | Licence | Link | Used for |
|---|---|---|---|---|
| MakeHuman base mesh hm08, macro targets, default rig and weights | MakeHuman team | CC0 1.0 | https://github.com/makehumancommunity/makehuman | Bodies, hands, skin weights |
| MakeHuman system skins (young, middle-aged, old light-skinned male) | MakeHuman team | CC0 1.0 | https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html | Fine skin colour detail of face, throat, arms, hands |
| ICT-FaceKit (light): generic mesh, identity modes, landmarks | USC Institute for Creative Technologies | MIT, copyright (c) 2020 USC Institute for Creative Technologies | https://github.com/ICT-VGL/ICT-FaceKit | Heads of invented people (random identity coefficients) |
| his face from near (`assets/stage/face/caught.bin`, D630) | own work, drawn in Blender Cycles from the crowd's head 5: ICT-FaceKit mesh, eyes and expressions (MIT), MakeHuman skin maps (CC0), own pores, hairs and cloth | as its parts | world/blender/stage/face | The man in the scene "caught"; invented, no portrait |
| CMU Graphics Lab Motion Capture Database, trials 08_01, 18_08, 35_01, 40_10, 62_01, 62_07, 62_24, 62_25 and 115_08, in the BVH conversion by B. Hahne (cgspeed) | Carnegie Mellon University | Free for all uses, results may be redistributed | http://mocap.cs.cmu.edu , https://github.com/una-dinosauria/cmu-mocap | Trunk and leg motion of the clips |
| CMU Graphics Lab Motion Capture Database, trials 19_08, 77_02, 82_08, 111_28 and 113_21, same conversion (fetched 2026-12-26); 18_08 again | Carnegie Mellon University | Free for all uses, results may be redistributed | http://mocap.cs.cmu.edu , https://github.com/una-dinosauria/cmu-mocap | The ways of waiting (`waitclips.py`) |
| Poly Haven textures rough_linen, poly_wool_herringbone, hessian_380, stretch_poplin | colormass, Rico Cilliers | CC0 1.0 | https://polyhaven.com/a/rough_linen (and the other names) | Weave of shirts, wool, apron duck |
| Poly Haven texture denim_fabric_06 | Greg Zaal, Rico Cilliers | CC0 1.0 | https://polyhaven.com/a/denim_fabric_06 | Weave of the brace web |
| Poly Haven texture fabric_leather_02 | Rob Tuytel | CC0 1.0 | https://polyhaven.com/a/fabric_leather_02 | Boot leather grain |

Requested acknowledgement: "The data used in this project was obtained from mocap.cs.cmu.edu. The
database was created with funding from NSF EIA-0196217."

The MIT licence text of ICT-FaceKit must ship with the site (site credits page).

Licence of ICT-FaceKit:

```
MIT License

Copyright (c) 2020 USC Institute for Creative Technologies

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Hall (`assets/stage/hall/`)

All scans come from Poly Haven (https://polyhaven.com), licence **CC0 1.0** (public domain dedication;
https://polyhaven.com/license). Page of each asset: `https://polyhaven.com/a/<name>`. Resized, retoned and
packed by `world/blender/stage/hall/textures.py` and `props.py`; CC0 asks for no credit, we give it anyway.

| Used as | Asset | Author |
|---|---|---|
| limewash grain, painted steel, smooth surfaces | painted_plaster_wall | Amal Kumar |
| board-marked concrete | wood_textured_concrete | Dimitrios Savva |
| brick, limewashed and bare | red_brick_03 | Rob Tuytel |
| floor, dusting | concrete_floor_02 | Rob Tuytel |
| dust, sweepings, yard | garage_floor | Jenelle van Heerden |
| floor, sidewalk | concrete_floor_worn_001 | Dimitrios Savva, Rico Cilliers |
| street paving | brick_pavement_04 | Charlotte Baglioni |
| stock iron | rusty_metal_04 | Amal Kumar |
| planks | old_planks_02 | Rob Tuytel |
| timber | plywood | Rob Tuytel |
| coats, caps, hats | poly_wool_herringbone | colormass, Rico Cilliers |
| rags, waste, aprons | rough_linen | colormass, Rico Cilliers |
| barrel | wine_barrel_01 | James Ray Cock |
| bucket | wooden_bucket_01 | James Ray Cock |
| stool | wooden_stool_01 | Kuutti Siitonen |
| ladder | wooden_ladder | Miroslav Turura |
| vice | bench_vice_01 | Yann Kervran, Antanas Kep |
| broom | wooden_broom | Balen |
| spade | rusted_spade_01 | Blemonade |
| pipe wrench | pipe_wrench | Will Evarts |
| low table | WoodenTable_01 | Ethan Place |
| jug | metal_jug | Anzor Lezhava |
| hammer | cross_pein_hammer | Tics |
| lantern | Lantern_01 | Rajil Jose Macatangay |

Everything else in the hall (geometry, clothes and rags, street, cars, stains, noise, painted marks, chalk, notices, light) is made by the
scripts in `world/blender/stage/hall/`.

## Cars and line equipment (`world/stage/cars`, `assets/stage/cars`)

All geometry and all textures are our own: written as code in `world/blender/stage/cars/` (`geo.py`, `car.py`, `plant.py`, `textures.py`).
No scanned material, model or photograph of others is shipped. Shapes and sizes were read from public-domain books
(Page, *The Model T Ford Car*, 1915; Arnold and Faurote, *Ford Methods and the Ford Shops*, 1915); archive photographs were looked at
for shape only and are not in the repository. List of sources: `docs/showpiece/facts_cars.md`.

| Tool in the build | Licence |
|---|---|
| Blender (geometry kernel, occlusion rays) | GPL-3, not shipped |
| basis_universal (`basisu`, KTX2 encoder) | Apache-2.0, not shipped; transcoder already in the project |
| meshoptimizer (via gltf-transform) | MIT |

## Sound (`assets/stage/audio/`)

All recordings are CC0 1.0 (public domain dedication), read from the licence field of each Internet Archive
item on 22 Dec 2026. They belong to the sound effects collections of the USC School of Cinematic Arts
(Red Library, Gold Tapes, Sunset Editorial), digitised and released by Craig Smith; overview:
https://archive.org/details/sound-effect-libraries-red-gold-sunset-editorial. The original recordists are
not named there. Everything was cut, filtered, levelled and partly slowed by `tools/stage_audio_build.ts`;
the recordings themselves are not in this repository. No recording is of Highland Park.

| Heard as | Recording | Item (archive.org/details/...) |
|---|---|---|
| Model T: crank, start, one idle | R04-24 Model T Crank and Start | Red_Library_Cars_3 |
| Model T: idles, driving away | Model T Ford Car steady idle; Model T Ford drives away | SSE_Library_VEHICLES |
| hammer, parts set down | Metal hits against metal foley; Blacksmith hitting anvil; Heavy metal objects crashing on stone floor | SSE_Library_METAL |
| wrench, nut started | Misc metal hitting metal | SSE_Library_METAL |
| tightening, tools, sheet metal, wrench | R08-55, R15-07, R16-36, R27-37, R27-39 | Red_Library_Metal |
| squeak | R16-29 Squeaky Wheel | Red_Library_Metal |
| taps on split pins; brace | R28-41 Hammer, Metal Stakes; R18-01 Large Ratchet | Red_Library_Tools |
| wheel, parts bin | R15-08 Noisy Metal Item Dropping | Red_Library_Foley_Props_3 |
| chain hoist | R26-19 Foley Chains | Red_Library_Foley_Props_4 |
| chain links, slack | Hitting chain with metal object | SSE_Library_CHAINS |
| truck wheels, knocks | R20-26, R29-10, R29-11 | Red_Library_Carts |
| steps | R10-50 Footsteps on Hard Stone; R30-17 Slow Hard Footsteps | Red_Library_Footsteps_2, Red_Library_Footsteps_4 |
| murmur | G29-46, G29-47; R05-07, R08-01; Group of men murmur | GOLD_TAPE_28_29_30_Crowds, Red_Library_Crowds_Men, SSE_Library_CROWDS |
| street | R26-15 Horses and Wagons on Hard Surface | Red_Library_Wagons |

Made by the script, no recording: drive hum, shop next door, water, bodies of heavy blows, ring of axle and frame,
reverberation of the hall.

## Supper table (`assets/stage/table/`), gate (`assets/stage/gate/`), rope

The table is a picture drawn in Blender by `world/stage/table/blender/`. Scans from Poly Haven, all CC0 1.0:

| Asset | Author |
|---|---|
| painted_wooden_chair_02 | Kirill Sannikov |
| hamburger_buns (the bread) | Alexander Shulha |
| painted_plaster_wall | Amal Kumar |
| wood_floor_worn | Dimitrios Savva |
| kitchen_wood, brown_leather | Rob Tuytel |
| poly_wool_herringbone | colormass, Rico Cilliers |

Everything else on the table, and the gate and the rope scene, is our own work from the men, hall and cars above.

## Music (`assets/stage/music/`)

| Piece | What it is | Licence |
|---|---|---|
| music_1, **the one in the film** | our own piece (`tools/music/make.py`), played on single notes of VSCO 2 Community Edition, recorded by Sam Gossner and Simon Dalzell (Versilian Studios, Ivy Audio), https://github.com/sgossner/VSCO-2-CE | samples CC0 1.0 (S457); piece ours |
| music_2, not in the film | Holst, First Suite in E flat, Chaconne; United States Marine Band, cond. Frederick Fennell, 1997; with our additions | recording: work of the US government (S455) |
| music_3, not in the film | Bach, Prelude BWV 850, Kimiko Ishizaka, Open Well-Tempered Clavier; with our additions | CC0 1.0 (S456) |

## Voices (`assets/stage/voice/`)

Computer voices, no person: Kokoro-82M (https://huggingface.co/hexgrad/Kokoro-82M), Apache-2.0, run on this Mac; each voice is a mean of two
of the model's own. The model is not shipped.

## Words quoted in the film

| Words | From | Rights |
|---|---|---|
| The worker's wife | Letter to Henry Ford, 23 January 1914, The Henry Ford, 64.167.1.94 (S437) | **Unpublished manuscript of an unknown writer, public-domain status not confirmed.** Three short, sourced quotations; no picture of the letter. Ask the museum before wide publication. |
| "Under no circumstances will we accept any more orders ..." | Ford's letter to dealers, printed in The Watchman and Southron, 14 May 1913, p. 5 (S432) | Public domain in the United States (published before 1931) |

## Lettering

Didot and Gill Sans as macOS has them; only the picture of the letters is in the film, no font file ships. Another machine shows its own fonts on the page.

## Rights check of the film (2027-01-01)

Went through scene by scene: table, hall of both years, men, face, cars, rope, gate, figures, sound, voices, music. No archive photograph, scan or film is in
the picture, and no recording of unknown rights in the sound. Open: the letter, above. Ford's name is used to tell history; the film is not by or for the company and the credits say so.
