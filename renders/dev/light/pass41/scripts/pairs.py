"""Light pass 37: + ceiling_R111, ceiling_R001, pier_e. Light pass 35d/35e: plate pairs and crops, main | 35d side by side (8 px gap), with mean grey and the share of pixels
changed by more than 0.02 (8-bit grey / 255). Crop boxes as 35c's crops (located in 35c's main plates by template
match): tarp_R001 y40 x200 210x520 shown 2x; ceiling_R004 y0 x300 330x996; farwall_R004 y332 x500 230x996.
  <blender python> -I pairs.py <mainPlates> <newPlates> <mainCrops> <newCrops> <outDir>"""
import json, os, sys
import numpy as np
import OpenImageIO as o
MP, NP, MC, NC, OUT = sys.argv[1:6]
os.makedirs(OUT, exist_ok=True)


def rd(f):
    i = o.ImageInput.open(f); s = i.spec()
    a = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3]; i.close()
    return a


def wr(f, a):
    out = o.ImageOutput.create(f); sp = o.ImageSpec(a.shape[1], a.shape[0], 3, "uint8"); sp.attribute("CompressionQuality", 92)
    out.open(f, sp); out.write_image(np.ascontiguousarray(a)); out.close()


def side(a, b):
    g = np.full((a.shape[0], 8, 3), 255, np.uint8)
    return np.concatenate([a, g, b], 1)


def stats(a, b):
    ga, gb = a.mean(-1) / 255, b.mean(-1) / 255
    return {"meanGreyMain": round(float(ga.mean()), 4), "meanGreyNew": round(float(gb.mean()), 4),
            "changedShare": round(float((np.abs(ga - gb) > 0.02).mean()), 4)}


res = {}
cams = {"R001": "A", "R002": "B", "R003": "B", "R004": "B", "R108": "A", "R110": "B", "R111": "B", "R112": "B"}
img = {}
for c, s in cams.items():
    f = f"{c}_{s}_t1800_photo1914.png"
    a, b = rd(os.path.join(MP, f)), rd(os.path.join(NP, f))
    img[c] = (a, b)
    res[c] = stats(a, b)
    wr(os.path.join(OUT, f"pair_{c}.jpg"), side(a, b))
for nm, c, y, x, h, w, sc in (("tarp_R001", "R001", 40, 200, 210, 520, 2), ("ceiling_R004", "R004", 0, 300, 330, 996, 1),
                               ("farwall_R004", "R004", 332, 500, 230, 996, 1),
                               # light pass 37: ceiling crops in R111 and R001 (the top quarter of the plate: glazing, roof, shafting)
                               ("ceiling_R111", "R111", 0, 0, 250, 9999, 1), ("ceiling_R001", "R001", 0, 0, 250, 9999, 1)):
    a, b = (im[y:y + h, x:x + w] for im in img[c])
    res[nm] = stats(a, b)
    if sc > 1:
        a, b = (np.repeat(np.repeat(im, sc, 0), sc, 1) for im in (a, b))
    wr(os.path.join(OUT, f"{nm}.jpg"), side(a, b))
# light pass 35e: the near floor (lower 38 % of the plate: the floor 2 to 6 m from the camera, cmp34's near band)
for nm, c in (("nearfloor_R111", "R111"), ("nearfloor_R001", "R001")):
    a, b = (im[int(im.shape[0] * 0.62):] for im in img[c])
    res[nm] = stats(a, b)
    wr(os.path.join(OUT, f"{nm}.jpg"), side(a, b))
for nm in ("sash_walk", "sash_walk_s", "pier_e"):
    fa = [f for f in os.listdir(os.path.join(MC, nm)) if f.endswith(".png")]
    if not fa:
        continue
    a, b = rd(os.path.join(MC, nm, fa[0])), rd(os.path.join(NC, nm, fa[0]))
    res[nm] = stats(a, b)
    wr(os.path.join(OUT, f"{nm}.jpg"), side(a, b))
json.dump(res, open(os.path.join(OUT, "pairs.json"), "w"), indent=1)
for k, v in res.items():
    print(f"{k:14s} mean grey {v['meanGreyMain']:.3f} -> {v['meanGreyNew']:.3f}  changed {100 * v['changedShare']:.1f} %")
