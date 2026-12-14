"""Where the generators put their intermediate files: raw Blender exports, instance lists and
build reports. All of them live under build/ (git-ignored), outside the trees the leakage scan
reads (sim/, ui/, world/, assets/; decision D017 item 5). Only shipped files go under assets/.

Twin of world/tools/build_paths.ts: keep both in step (world/test/build_paths.test.ts compares
them). Paths are relative to the repository root.
"""
import os

RAW_ASSETS = "build/assets"
ENV_INSTANCES = "build/assets/env/env_instances.json"
DRESSING_INSTANCES = "build/assets/env/dressing_instances.json"
ENV_TRIS = "build/assets/env/tris.json"
ENV_UV2_REPORT = "build/assets/env/uv2_report.json"
JOHNR_INSTANCES = "build/assets/env/johnr_instances.json"
JOHNR_BUILD = "build/assets/env/johnr_build.json"
BACKGROUND_BUILD = "build/assets/prop/background_build.json"
# character pipeline working files (raw worker glbs are raw_glb(root, id); the garment drape cache,
# the generated garment and head texture sources and the build reports live here)
CHAR_BUILD = "build/assets/char"
CHAR_GARMENT_CACHE = "build/assets/char/garments"
CHAR_TEX_BUILD = "build/assets/char/tex"
# MakeHuman CC0 source data (base mesh, targets): read in place, never copied by the build.
# Looked up in this order: $HP_MAKEHUMAN_DIR, MAKEHUMAN_DIR (where world/tools/fetch_makehuman.sh
# writes since 2026-12-10), MAKEHUMAN_LEGACY_DIR (where it wrote before).
MAKEHUMAN_DIR = "build/assets/char/makehuman"
MAKEHUMAN_LEGACY_DIR = "assets/char/src/makehuman"


def raw_dir(root, cls):
    """Absolute directory of the raw exports of one asset class."""
    return os.path.join(root, RAW_ASSETS, cls)


def raw_glb(root, aid):
    """Absolute path of the raw export of an asset id (class = first id segment)."""
    return os.path.join(raw_dir(root, aid.split(".")[0]), aid + ".glb")


def makehuman_dir(root):
    """Absolute directory of the MakeHuman source data (see MAKEHUMAN_DIR); the first candidate that
    holds base.obj, else the env path or MAKEHUMAN_DIR (so 'not available' reports a sensible path)."""
    env = os.environ.get("HP_MAKEHUMAN_DIR")
    cands = ([env] if env else []) + [os.path.join(root, MAKEHUMAN_DIR), os.path.join(root, MAKEHUMAN_LEGACY_DIR)]
    for c in cands:
        if os.path.exists(os.path.join(c, "base.obj")):
            return c
    return cands[0]
