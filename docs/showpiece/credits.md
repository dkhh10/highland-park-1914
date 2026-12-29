# Credits and licences of the showpiece assets

One row per third-party asset that a shipped file is derived from.

## Men (`assets/stage/men/`)

| Asset | Author | Licence | Link | Used for |
|---|---|---|---|---|
| MakeHuman base mesh hm08, macro targets, default rig and weights | MakeHuman team | CC0 1.0 | https://github.com/makehumancommunity/makehuman | Bodies, hands, skin weights |
| MakeHuman system skins (young, middle-aged, old light-skinned male) | MakeHuman team | CC0 1.0 | https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html | Fine skin colour detail of face, throat, arms, hands |
| ICT-FaceKit (light): generic mesh, identity modes, landmarks | USC Institute for Creative Technologies | MIT, copyright (c) 2020 USC Institute for Creative Technologies | https://github.com/ICT-VGL/ICT-FaceKit | Heads of invented people (random identity coefficients) |
| CMU Graphics Lab Motion Capture Database, trials 08_01, 18_08, 35_01, 40_10, 62_01, 62_07, 62_24, 62_25 and 115_08, in the BVH conversion by B. Hahne (cgspeed) | Carnegie Mellon University | Free for all uses, results may be redistributed | http://mocap.cs.cmu.edu , https://github.com/una-dinosauria/cmu-mocap | Trunk and leg motion of the clips |
| CMU Graphics Lab Motion Capture Database, trials 19_08, 77_02, 82_08, 111_28 and 113_21, same conversion (fetched 2026-12-26); 18_08 again | Carnegie Mellon University | Free for all uses, results may be redistributed | http://mocap.cs.cmu.edu , https://github.com/una-dinosauria/cmu-mocap | The ways of waiting (`waitclips.py`) |
| CMU Graphics Lab Motion Capture Database, trials 26_11, 62_05, 69_71, 69_73, 69_75, 70_05, 74_08, 79_25, 81_10, 115_02, 115_06, 134_06, 137_40, 143_11 and 143_13, same conversion (fetched 2026-12-23) | Carnegie Mellon University | Free for all uses, results may be redistributed | http://mocap.cs.cmu.edu , https://github.com/una-dinosauria/cmu-mocap | Being tried for the handling clips (lift, set down, roll, push); the ones not used will be struck off |
| Poly Haven textures rough_linen, poly_wool_herringbone, hessian_380, stretch_poplin | colormass, Rico Cilliers | CC0 1.0 | https://polyhaven.com/a/rough_linen (and the other names) | Weave of shirts, wool, apron duck |
| Poly Haven texture denim_fabric_06 | Greg Zaal, Rico Cilliers | CC0 1.0 | https://polyhaven.com/a/denim_fabric_06 | Weave of the brace web |
| Poly Haven texture fabric_leather_02 | Rob Tuytel | CC0 1.0 | https://polyhaven.com/a/fabric_leather_02 | Boot leather grain |

Requested acknowledgement: "The data used in this project was obtained from mocap.cs.cmu.edu. The
database was created with funding from NSF EIA-0196217."

The MIT licence text of ICT-FaceKit must ship with the site (site credits page).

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

## Voices of the story (`assets/stage/voice/`)

Both voices are synthetic, made on our own computer by `tools/voice.sh` with **Kokoro-82M** v1.0. Licence read on 29 Dec 2026.

| Part | Author | Licence | Link |
|---|---|---|---|
| Speech model Kokoro-82M v1.0 and all its voices (they are part of the model's repository and have no licence of their own) | hexgrad | Apache-2.0; the model page says it can be used "anywhere from production environments to personal projects" | https://huggingface.co/hexgrad/Kokoro-82M , voices: https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md |
| The same weights as ONNX, revision 1939ad2a | onnx-community | Apache-2.0 | https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX |
| Architecture StyleTTS 2 | Li et al. | MIT | https://github.com/yl4579/StyleTTS2 |

Not shipped, used while making the files: misaki (Apache-2.0), kokoro-onnx (MIT), onnxruntime (MIT), spaCy with en_core_web_sm (MIT), espeak-ng (GPL-3).

Each voice of ours is a mean of two of the model's voices (`tools/voice/voices.json`), so it is nobody's in particular. The model page
states that it was trained on public-domain and permissively licensed audio and on synthetic speech of closed commercial systems, without
"custom voice clones". It does not say what any single voice was made from: whether one of them resembles somebody cannot be read off the page.

## Kitchen table (`assets/stage/table/`)

The files shipped are pictures rendered by ourselves and the outlines of the things in them; all else in the room is modelled by `world/stage/table/blender/`.

| Part | Author | Licence | Link |
|---|---|---|---|
| Poly Haven model painted_wooden_chair_02 (chair) | Kirill Sannikov | CC0 1.0 | https://polyhaven.com/a/painted_wooden_chair_02 |
| Poly Haven model hamburger_buns (made larger and cut: the loaf) | Alexander Shulha | CC0 1.0 | https://polyhaven.com/a/hamburger_buns |
| Poly Haven texture painted_plaster_wall | Amal Kumar | CC0 1.0 | https://polyhaven.com/a/painted_plaster_wall |
| Poly Haven texture wood_floor_worn | Dimitrios Savva | CC0 1.0 | https://polyhaven.com/a/wood_floor_worn |
| Poly Haven texture kitchen_wood | Rob Tuytel | CC0 1.0 | https://polyhaven.com/a/kitchen_wood |
| Poly Haven texture poly_wool_herringbone | colormass, Rico Cilliers | CC0 1.0 | https://polyhaven.com/a/poly_wool_herringbone |
