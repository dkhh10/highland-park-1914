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
BACKGROUND_BUILD = "build/assets/prop/background_build.json"


def raw_dir(root, cls):
    """Absolute directory of the raw exports of one asset class."""
    return os.path.join(root, RAW_ASSETS, cls)


def raw_glb(root, aid):
    """Absolute path of the raw export of an asset id (class = first id segment)."""
    return os.path.join(raw_dir(root, aid.split(".")[0]), aid + ".glb")
