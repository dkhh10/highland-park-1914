"""Light pass 46: main | branch plate pairs, floor crops (bottom 40 % of the plate, main above, branch below) and numbers.
  python3.13 pairs46.py <main dir> <branch dir> <out dir>"""
import glob, json, os, sys
import numpy as np
from PIL import Image
M, B, O = sys.argv[1:4]
os.makedirs(os.path.join(O, "pairs"), exist_ok=True); os.makedirs(os.path.join(O, "floor"), exist_ok=True)
res = {}
for f in sorted(glob.glob(os.path.join(B, "*.png"))):
    rel = os.path.basename(f); g = os.path.join(M, rel)
    if not os.path.exists(g):
        continue
    A = Image.open(g).convert("RGB"); Bi = Image.open(f).convert("RGB")
    a = np.asarray(A).astype(int); b = np.asarray(Bi).astype(int)
    d = np.abs(a - b).max(-1)
    H = a.shape[0]; y0 = int(H * 0.6)
    fa, fb, fd = a[y0:], b[y0:], d[y0:]
    sb = json.load(open(f[:-4] + ".json")); sm = json.load(open(g[:-4] + ".json"))
    L = lambda s: ((s.get("lighting") or {}).get("bake") or {})
    name = rel[:-4]
    res[name] = {"meanMain": round(a.mean(), 2), "meanBranch": round(b.mean(), 2), "pctOver10": round(100 * (d > 10).mean(), 3), "maxDiff": int(d.max()),
                 "floorCropMeanMain": round(fa.mean(), 2), "floorCropMeanBranch": round(fb.mean(), 2), "floorCropPctOver10": round(100 * (fd > 10).mean(), 3),
                 "floorCropPctOver3": round(100 * (fd > 3).mean(), 3),
                 "bakeMain": L(sm).get("status"), "bakeBranch": L(sb).get("status"), "layoutBranch": (L(sb).get("layout") or {}).get("digest"),
                 "bgBakeBranch": ((sb.get("lighting") or {}).get("bgBake") or {}).get("status"),
                 "floorReflGapBranch": [x for x in sb.get("gaps", []) if "floor reflection" in x]}
    w = 1000
    h = int(w * A.height / A.width)
    out = Image.new("RGB", (2 * w + 8, h), (255, 255, 255)); out.paste(A.resize((w, h)), (0, 0)); out.paste(Bi.resize((w, h)), (w + 8, 0))
    out.save(os.path.join(O, "pairs", name + ".jpg"), quality=88)
    ca, cb = A.crop((0, y0, A.width, A.height)), Bi.crop((0, y0, Bi.width, Bi.height))
    cw = 1600; ch = int(cw * ca.height / ca.width)
    out = Image.new("RGB", (cw, 2 * ch + 8), (255, 255, 255)); out.paste(ca.resize((cw, ch)), (0, 0)); out.paste(cb.resize((cw, ch)), (0, ch + 8))
    out.save(os.path.join(O, "floor", name + "_floor.jpg"), quality=90)
json.dump(res, open(os.path.join(O, "pairs", "pairs.json"), "w"), indent=1)
for k, v in res.items():
    print(k, {x: v[x] for x in ("meanMain", "meanBranch", "pctOver10", "floorCropMeanMain", "floorCropMeanBranch", "floorCropPctOver10", "bakeBranch", "layoutBranch")})
