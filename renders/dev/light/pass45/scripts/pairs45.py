"""Light pass 45: main | branch pairs and numbers. python3.13 pairs45.py <main dir> <branch dir> <out dir>"""
import glob, json, os, sys
import numpy as np
from PIL import Image
M, B, O = sys.argv[1:4]
os.makedirs(os.path.join(O, "pairs"), exist_ok=True); os.makedirs(os.path.join(O, "crops"), exist_ok=True)
res = {}
for f in sorted(glob.glob(os.path.join(B, "*.png")) + glob.glob(os.path.join(B, "crop_*/*.png"))):
    rel = os.path.relpath(f, B); g = os.path.join(M, rel)
    if not os.path.exists(g):
        continue
    a = np.asarray(Image.open(g).convert("RGB")).astype(int); b = np.asarray(Image.open(f).convert("RGB")).astype(int)
    d = np.abs(a - b).max(-1)
    sb = json.load(open(f[:-4] + ".json")); sm = json.load(open(g[:-4] + ".json"))
    L = lambda s: ((s.get("lighting") or {}).get("bake") or {})
    name = rel.replace("/", "_")[:-4]
    res[name] = {"meanMain": round(a.mean(), 2), "meanBranch": round(b.mean(), 2), "pctOver10": round(100 * (d > 10).mean(), 3),
                 "maxDiff": int(d.max()), "bakeMain": L(sm).get("status"), "bakeBranch": L(sb).get("status"),
                 "bgBakeBranch": ((sb.get("lighting") or {}).get("bgBake") or {}).get("status"),
                 "floorMaskBranch": (L(sb).get("floorMask") or {}).get("file")}
    sub = "crops" if rel.startswith("crop_") else "pairs"
    w = 1600 if sub == "crops" else 1000
    A = Image.open(g).convert("RGB"); Bi = Image.open(f).convert("RGB")
    h = int(w * A.height / A.width)
    if sub == "crops":   # main above, branch below
        out = Image.new("RGB", (w, 2 * h + 8), (255, 255, 255)); out.paste(A.resize((w, h)), (0, 0)); out.paste(Bi.resize((w, h)), (0, h + 8))
    else:
        out = Image.new("RGB", (2 * w + 8, h), (255, 255, 255)); out.paste(A.resize((w, h)), (0, 0)); out.paste(Bi.resize((w, h)), (w + 8, 0))
    out.save(os.path.join(O, sub, name + ".jpg"), quality=88)
json.dump(res, open(os.path.join(O, "pairs", "pairs.json"), "w"), indent=1)
for k, v in res.items():
    print(k, v)
