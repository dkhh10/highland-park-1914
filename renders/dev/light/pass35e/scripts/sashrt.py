"""Light pass 35d: the walk-distance sash views, runtime radiance (rt35d.ts colour capture <view>_bare_f0.png at its held
exposure, inverted through the colour curve exactly as cmp34.py does) against the path trace's Combined pass (same
unit), luminance (Rec.709), by the regions of sashL.py: dado 0.15-1.0 m, pier sill-2.5 m and 2.5-4 m, each in thirds of
the pier's width and beside the pier. Works for any tree (no lightmap debug needed), so main, 35c and 35d alike.
  <blender python> -I sashrt.py <pt.npz> <view> <rtdir:label> [...]"""
import json, os, sys
import numpy as np
sys.argv, args = sys.argv[:1] + ["", "", "", ""], sys.argv
ROOT = os.getcwd()
src = open(os.path.join(ROOT, "renders/dev/light/pass34/scripts/cmp34.py")).read()
G = {"__name__": "cmp34lib"}
exec(compile(src.split("\nres = {}\n")[0], "cmp34", "exec"), G)   # functions only (inv, load_png, down)
ptf, view = args[1:3]
REC = np.array([0.2126, 0.7152, 0.0722])
d = np.load(ptf)
Lpt = np.stack([d["Combined_R"], d["Combined_G"], d["Combined_B"]], -1).astype(float) @ REC
gx = lambda k: np.stack([d[f"{k}_X"], d[f"{k}_Y"], d[f"{k}_Z"]], -1)
P = gx("Position"); N = gx("Normal"); cam = d["cam"]
fwd = np.array([1.0, 0, 0]) if view == "sash_walk" else np.array([0, -1.0, 0])
side = np.array([0, 1.0, 0]) if view == "sash_walk" else np.array([1.0, 0, 0])
valid = np.abs(P).sum(-1) > 1e-6
depth = (P - cam) @ fwd
facing = (N @ -fwd) > 0.9
near = np.percentile(depth[facing & valid], 5)
wall = facing & valid & (depth < near + 0.05)
h, w = Lpt.shape
z = P[..., 2]; s = P @ side
above = wall & (z > 1.3) & (z < 4.0)
cols = np.where(above.any(0))[0]
runs = np.split(cols, np.where(np.diff(cols) > 1)[0] + 1)
pier = min(runs, key=lambda r: abs(r.mean() - w / 2))
pm = np.zeros_like(above); pm[:, pier] = True
s0, s1 = np.percentile(s[above & pm], [1, 99])
t = (s - s0) / (s1 - s0)
regions = {}
for nm, lo, hi in (("dado 0.15-1.0 m", 0.15, 1.0), ("pier sill-2.5 m", 1.15, 2.5), ("pier 2.5-4.0 m", 2.5, 4.0)):
    for part, a, b in (("left", 0, 1 / 3), ("middle", 1 / 3, 2 / 3), ("right", 2 / 3, 1.0001)):
        regions[f"{nm} {part} third"] = wall & (z > lo) & (z < hi) & (t >= a) & (t < b)
    regions[f"{nm} beside the pier"] = wall & (z > lo) & (z < hi) & ((t < -0.05) | (t > 1.05))
rts = []
for arg in args[3:]:
    rd_, lab = arg.rsplit(":", 1)
    ex = json.load(open(os.path.join(rd_, f"{view}.json")))["exposure"]
    lin, _ = G["inv"](G["load_png"](os.path.join(rd_, f"{view}_bare_f0.png")), ex)
    rts.append((lab, G["down"](lin, h, w) @ REC))
print(f"{view}: pier columns {pier.min()}-{pier.max()} of {w}; wall depth {near:.2f} m")
print(f"{'region':40s} {'n':>5s} {'PT L':>10s} " + " ".join(f"{lab + ' RT/PT':>12s}" for lab, _ in rts))
out = {}
for nm, m in regions.items():
    if not m.any():
        continue
    pt = Lpt[m].mean()
    out[nm] = {"n": int(m.sum()), "pt": float(pt), **{lab: float(r[m].mean() / pt) for lab, r in rts}}
    print(f"{nm:40s} {int(m.sum()):5d} {pt:10.3e} " + " ".join(f"{r[m].mean() / pt:12.2f}" for _, r in rts))
# relative contrast: middle third against the mean of the outer thirds, per tree (1 = no strip)
for nm in ("pier sill-2.5 m", "pier 2.5-4.0 m"):
    mids = {lab: out[f"{nm} middle third"][lab] / ((out[f"{nm} left third"][lab] + out[f"{nm} right third"][lab]) / 2) for lab, _ in rts}
    ptm = out[f"{nm} middle third"]["pt"] / ((out[f"{nm} left third"]["pt"] + out[f"{nm} right third"]["pt"]) / 2)
    print(f"{nm}: middle / outer thirds  PT {ptm:.2f}  " + "  ".join(f"{k} {v * ptm:.2f}" for k, v in mids.items()))
