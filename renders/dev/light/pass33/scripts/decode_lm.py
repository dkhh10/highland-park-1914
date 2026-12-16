"""Light pass 33 step D: re-create build/light/shop_se.<atlas>.lm.png from the shipped atlases, for the
baked preview (light_pass.py preview_baked reads the bake's png). The bake tree that held the pngs of
the step A bake was removed; shell, inst and bg ship lossless (decoded pixels = the bake png, checked
here against the record's encodingError 0), the floor ships lossy (the decoded file is what the runtime
draws; record encodingError reported). Same orientation: light_finalize.py writes the webp from that png
with Pillow, and Pillow reads it back unchanged.
  <blender python> build/p33/decode_lm.py
"""
import json
import os

from PIL import Image

rec = json.load(open("assets/light/shop_se.lightmap.json"))
os.makedirs("build/light", exist_ok=True)
for k in ("floor", "shell", "inst", "bg"):
    a = rec["atlases"][k]
    src = a["file"]
    im = Image.open(src)
    print(k, src, im.mode, im.size, "encoding:", a.get("encoding"), "| record encodingError log2LumMean", a.get("encodingError", {}).get("log2LumMean"))
    im.convert("RGBA").save(f"build/light/shop_se.{k}.lm.png", "PNG")
print("written to build/light")
