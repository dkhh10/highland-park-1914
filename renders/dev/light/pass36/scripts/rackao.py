"""Light pass 36 item 3: baked AO and light of the bg atlas over the flywheel-rack rects, old (49962bff) vs this tree,
and the runtime's AO-grime factor 1 - darken (1 - AO)^power that follows from it (library.json grimeModel.aoGrime).
Texels weighted by the rack's own UV2 coverage are not known here, so the rect is read through a mask of texels whose
alpha differs from the empty-atlas value in either file.  <blender python> -I rackao.py <old.webp> <new.webp> <old.json> <new.json>"""
import json, sys
import numpy as np
import OpenImageIO as oiio

def load(p):
    i = oiio.ImageInput.open(p); s = i.spec()
    a = i.read_image(0, 0, 0, s.nchannels, "float").reshape(s.height, s.width, s.nchannels); i.close(); return a
lib = json.load(open("world/materials/library.json"))
G = lib["grimeModel"]["aoGrime"] if "grimeModel" in lib else None
oldA, newA = load(sys.argv[1]), load(sys.argv[2])
mo, mn = json.load(open(sys.argv[3])), json.load(open(sys.argv[4]))
print("atlas", oldA.shape, newA.shape, "aoGrime", G)
for k, v in mn["background"]["placements"].items():
    if v["asset"] != "prop.bg.rack_flywheel":
        continue
    for tag, A, m in (("old", oldA, mo), ("new", newA, mn)):
        st = m["background"]["placements"][k]["lightmapST"]
        H, W = A.shape[:2]
        x0, x1 = int(round(st[2] * W)), int(round((st[2] + st[0]) * W))
        y0, y1 = int(round(st[3] * H)), int(round((st[3] + st[1]) * H))
        r = A[y0:y1, x0:x1]
        ao = r[..., 3]; L = (r[..., :3] ** 2.2).mean(-1)
        cov = (r[..., :3].max(-1) > 0.002)
        f = 1 - G["darken"] * np.clip(1 - ao[cov], 0, 1) ** G["power"]
        print(f"{k} {tag}: rect {x1-x0}x{y1-y0} covered {cov.mean():.2f} AO mean {ao[cov].mean():.3f} p10 {np.percentile(ao[cov],10):.3f} "
              f"grime factor mean {f.mean():.4f}  L mean {L[cov].mean():.4g}")
