"""Light pass 46: record the John R floor mask as a hashed bake input of the existing room bake, without a re-bake:
floorMask.sha256 (file bytes), floorMask.pixelSha256 (decoded RGB) and bakedWith[part] for floor, shell, inst, probes.
Allowed because (a) the shipped webp is byte-identical since the first room bake 6cc7857f, through the full re-bakes
4d5472bc and 4e2d0cd9 (each part computes floor_mask(SCENE) from the same build/light_johnr/scene.json in its own
process; the floor part writes the file), and (b) the current inputs regenerate the identical pixels
(johnr_mask_check.py). From then on light_johnr.py records floorMaskInput in every part's fragment.
    <blender python> renders/dev/light/pass46/scripts/record_johnr_mask.py
"""
import hashlib, json, os
import numpy as np
from PIL import Image
ROOT = os.getcwd()
P = os.path.join(ROOT, "assets/light/johnr_fa.lightmap.json")
m = json.load(open(P))
f = os.path.join(ROOT, m["floorMask"]["file"])
px = hashlib.sha256(np.ascontiguousarray(np.asarray(Image.open(f).convert("RGB"), dtype=np.uint8)).tobytes()).hexdigest()
fm = m["floorMask"]
fm["sha256"] = hashlib.sha256(open(f, "rb").read()).hexdigest()
fm["pixelSha256"] = px
fm["bakedWith"] = {p: px for p in ("floor", "shell", "inst", "probes")}
fm["bakedWithRecorded"] = "light pass 46 without a re-bake: the file is unchanged since 6cc7857f through the full re-bakes 4d5472bc and 4e2d0cd9, and the current inputs regenerate its pixels"
json.dump(m, open(P, "w"), indent=1)
print(fm["sha256"], px)
