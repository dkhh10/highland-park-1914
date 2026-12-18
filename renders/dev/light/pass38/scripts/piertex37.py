"""Light pass 37 item 3: the east pier face's texels (sash_walk pier, plant X 745 ft, Y 52 ft, facing -X) in the raw
instance bake against offline encodes with different light filters (enc37.py). Mean luminance per texel row.
  <blender python> -I piertex37.py <rawdir> <encdir> [<encdir> ...]"""
import os, sys
import numpy as np
import OpenImageIO as oiio
REC = np.array([0.2126, 0.7152, 0.0722]); FT = 0.3048
raw = sys.argv[1]
D = np.load(os.path.join(raw, "inst_AB_DIFFUSE.npy"), mmap_mode="r"); P = np.load(os.path.join(raw, "inst_AB_POSITION.npy"), mmap_mode="r")
N = np.load(os.path.join(raw, "inst_AB_NORMAL.npy"), mmap_mode="r"); H = D.shape[0]
X, Y = 226.5, 52 * FT  # pier_e looks +x from 222.87 m (glTF), plant Y 52 ft
ys, xs = np.nonzero((np.abs(P[..., 1] - Y) < 1.0) & (np.abs(P[..., 0] - X) < 4.0))
sel = [(y, x) for y, x in zip(ys, xs) if D[y, x, 3] > 0.5 and N[y, x, 0] * 2 - 1 < -0.9]
print("texels", len(sel), "x range", min(P[y, x, 0] for y, x in sel), max(P[y, x, 0] for y, x in sel))
encs = []
for d in sys.argv[2:]:
    i = oiio.ImageInput.open(os.path.join(d, "shop_se.inst.lm.exr")); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "float").reshape(sp.height, sp.width, sp.nchannels); i.close()
    encs.append(a[::-1])  # bottom-up like the raw arrays
rows = {}
for y, x in sel:
    z = round(float(P[y, x, 2]), 2)
    rows.setdefault(y, []).append((x, z))
print("row   z(m)   raw      " + "  ".join(f"{os.path.basename(d):>9s}" for d in sys.argv[2:]))
for y in sorted(rows, key=lambda r: np.mean([z for _, z in rows[r]])):
    xx = [x for x, _ in rows[y]]; z = np.mean([z for _, z in rows[y]])
    r = float(np.mean([D[y, x, :3] @ REC for x in xx]))
    e = [float(np.mean([en[y, x, :3] @ REC for x in xx])) for en in encs]
    print(f"{y:5d} {z:5.2f}  {r:8.2e}  " + "  ".join(f"{v:9.2e}" for v in e))
