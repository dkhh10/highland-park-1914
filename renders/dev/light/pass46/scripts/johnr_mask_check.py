"""Light pass 46: does the John R floor mask the current inputs generate equal the shipped one? Regenerates the mask with
light_johnr.py's own floor_mask() (numpy only, no Blender) from build/light_johnr/scene.json (npx tsx
world/tools/prep_johnr_bake.ts) and compares its pixels (mask_pixels) with the shipped webp's decoded RGB.
    <blender python> renders/dev/light/pass46/scripts/johnr_mask_check.py
"""
import hashlib, json, os
import numpy as np
from PIL import Image
ROOT = os.getcwd()
src = open(os.path.join(ROOT, "world/blender/light_johnr.py")).read()
head = src.split("# ------------------------------------------------------------------ finalize")[0]
G = {"__name__": "jr"}
exec(compile(head, "light_johnr.py", "exec"), G)
scene = json.load(open(os.path.join(ROOT, "build/light_johnr/scene.json")))
px = G["mask_pixels"](G["floor_mask"](scene))
f = os.path.join(ROOT, "assets/light/johnr_fa.floor_mask.webp")
shipped = np.ascontiguousarray(np.asarray(Image.open(f).convert("RGB"), dtype=np.uint8))
print(json.dumps({"regenerated": hashlib.sha256(px.tobytes()).hexdigest(), "shipped": hashlib.sha256(shipped.tobytes()).hexdigest(),
                  "equal": bool(px.shape == shipped.shape and (px == shipped).all()), "shape": list(px.shape),
                  "differing_texels": int((px != shipped).any(-1).sum()) if px.shape == shipped.shape else None,
                  "file_sha256": hashlib.sha256(open(f, "rb").read()).hexdigest()}))
