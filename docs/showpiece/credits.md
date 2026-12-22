# Credits and licences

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
