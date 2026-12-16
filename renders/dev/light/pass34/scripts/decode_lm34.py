"""Light pass 34: pass 33's decode_lm.py with OpenImageIO (Blender's python has no PIL): re-create
build/light/shop_se.<atlas>.lm.png (RGBA, 8 bit) from the shipped atlases for the baked preview.
  /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I renders/dev/light/pass34/scripts/decode_lm34.py
"""
import json
import os

import numpy as np
import OpenImageIO as oiio

rec = json.load(open("assets/light/shop_se.lightmap.json"))
os.makedirs("build/light", exist_ok=True)
for k in ("floor", "shell", "inst", "bg"):
    a = rec["atlases"][k]
    inp = oiio.ImageInput.open(a["file"])
    s = inp.spec()
    px = inp.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)
    inp.close()
    if s.nchannels == 3:
        px = np.concatenate([px, np.full(px.shape[:2] + (1,), 255, np.uint8)], -1)
    out = oiio.ImageOutput.create(f"build/light/shop_se.{k}.lm.png")
    out.open(f"build/light/shop_se.{k}.lm.png", oiio.ImageSpec(s.width, s.height, 4, "uint8"))
    out.write_image(np.ascontiguousarray(px))
    out.close()
    print(k, a["file"], s.nchannels, (s.width, s.height), "encoding:", a.get("encoding"))
print("written to build/light")
