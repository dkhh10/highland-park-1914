/**
 * Where the generators put their intermediate files: raw Blender exports, instance lists and
 * build reports. All of them live under build/ (git-ignored), outside the trees the leakage scan
 * reads (sim/, ui/, world/, assets/; decision D017 item 5), so a coincidental number in an
 * intermediate can never trip it. Only shipped files go under assets/.
 *
 * The Python twin is world/blender/build_paths.py: keep both in step (world/test/build_paths.test.ts
 * compares them). Paths are relative to the repository root.
 */
import { join } from 'node:path';

/** Raw exports per asset class: build/assets/<class>/<assetId>.glb (was assets/<class>/src/). */
export const RAW_ASSETS = 'build/assets';
/** Instance list of plant.json, written by world/tools/expand_instances.ts. */
export const ENV_INSTANCES = 'build/assets/env/env_instances.json';
/** Instance list of dressing_se.json, written by world/tools/expand_instances.ts. */
export const DRESSING_INSTANCES = 'build/assets/env/dressing_instances.json';
/** Triangles per environment asset and LOD, written by world/blender/build_env.py. */
export const ENV_TRIS = 'build/assets/env/tris.json';
/** UV2 (lightmap) report of the environment assets, written by world/blender/build_env.py. */
export const ENV_UV2_REPORT = 'build/assets/env/uv2_report.json';
/** Slice 2: John R instance list (world/tools/expand_johnr.ts) and build report (world/blender/build_johnr.py). */
export const JOHNR_INSTANCES = 'build/assets/env/johnr_instances.json';
export const JOHNR_BUILD = 'build/assets/env/johnr_build.json';
/** Background-layer build report, written by world/blender/build_background.py. */
export const BACKGROUND_BUILD = 'build/assets/prop/background_build.json';
/** Character pipeline working files (garment drape cache, generated texture sources, build reports). */
export const CHAR_BUILD = 'build/assets/char';
export const CHAR_GARMENT_CACHE = 'build/assets/char/garments';
export const CHAR_TEX_BUILD = 'build/assets/char/tex';
/** MakeHuman CC0 source data, read in place ($HP_MAKEHUMAN_DIR first, then these two). */
export const MAKEHUMAN_DIR = 'build/assets/char/makehuman';
export const MAKEHUMAN_LEGACY_DIR = 'assets/char/src/makehuman';

/** Absolute path of the raw export of an asset id (class = first id segment). */
export const rawGlb = (root: string, id: string) => join(root, RAW_ASSETS, id.split('.')[0], `${id}.glb`);
