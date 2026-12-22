# Credits and licences of the showpiece assets

## Hall (`assets/stage/hall/`)

All scans come from Poly Haven (https://polyhaven.com), licence **CC0 1.0** (public domain dedication;
https://polyhaven.com/license). Page of each asset: `https://polyhaven.com/a/<name>`. Resized, retoned and
packed by `world/blender/stage/hall/textures.py` and `props.py`; CC0 asks for no credit, we give it anyway.

| Used as | Asset | Author |
|---|---|---|
| limewash | white_rough_plaster | Rob Tuytel |
| board-marked concrete | concrete_layers_02 | Rob Tuytel |
| cast concrete | concrete_wall_007 | Dario Barresi, Rico Cilliers, Charlotte Baglioni |
| floor, worn | concrete_floor_02 | Rob Tuytel |
| floor, plain | garage_floor | Jenelle van Heerden |
| floor, oil-soaked | damaged_concrete_floor | Rob Tuytel |
| floor, cracked | cracked_concrete_02 | Charlotte Baglioni |
| limewashed brick | whitewashed_brick | Charlotte Baglioni |
| facade brick | red_brick_03 | Rob Tuytel |
| painted steel | green_metal_rust | Rob Tuytel |
| rust | rusty_metal_04 | Amal Kumar |
| planks | old_planks_02 | Rob Tuytel |
| timber | rough_wood | Rob Tuytel |
| belts | brown_leather | Rob Tuytel |
| cloth | hessian_230 | colormass, Rico Cilliers |
| smooth surfaces | painted_plaster_wall | Amal Kumar |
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

Everything else in the hall (geometry, stains, noise, painted marks, chalk, notices, light) is made by the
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
