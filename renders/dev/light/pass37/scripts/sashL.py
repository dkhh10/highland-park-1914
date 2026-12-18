"""Light pass 35d: the walk-distance sash view (east wall, sash_walk), baked light of the runtime (lmdiag35d debug 2, decoded L,
E/pi in the bake's unit) against the path trace's diffuse light (Diffuse Direct + Indirect, same unit; pt35d without
adaptive sampling) on the wall face nearest the camera, by region: dado (0.15-1.0 m), pier (sill to 2.5 m, 2.5 to 4 m)
in thirds of the pier's width, and the wall either side below the sill. Runtime L is block-averaged onto the path
trace's pixels; only pixels where both have a value count.
  <blender python> -I sashL.py <pt.npz> <view> <lmdir:label> [<lmdir:label> ...]"""
import os, sys
import numpy as np
import OpenImageIO as oiio


def _full(a):
    """Light pass 35e: only fully covered debug pixels: b == 255 (b > 127 let MSAA-blended edge pixels in, D-mat-ceiling-albedo
    item 3) and no 4-neighbour whose high code byte differs by more than 6 (log2 0.56; an edge between two lit surfaces blends the
    log codes too)."""
    r = a[..., 0].astype(float)
    ok = a[..., 2] >= 254.5
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ok &= np.abs(np.roll(np.roll(r, dy, 0), dx, 1) - r) <= 6
    return ok

ptf, view = sys.argv[1:3]
REC = np.array([0.2126, 0.7152, 0.0722])
d = np.load(ptf)
g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1)
Lpt = (g3("Diffuse Direct") + g3("Diffuse Indirect")) @ REC
gx = lambda k: np.stack([d[f"{k}_X"], d[f"{k}_Y"], d[f"{k}_Z"]], -1)
P = gx("Position"); N = gx("Normal"); cam = d["cam"]
EAST = view in ("sash_walk", "pier_e")    # light pass 36: the dedicated pier views
fwd = np.array([1.0, 0, 0]) if EAST else np.array([0, -1.0, 0])
side = np.array([0, 1.0, 0]) if EAST else np.array([1.0, 0, 0])
valid = np.abs(P).sum(-1) > 1e-6
depth = (P - cam) @ fwd
facing = (N @ -fwd) > 0.9
near = np.percentile(depth[facing & valid], 5)
wall = facing & valid & (depth < near + 0.05)
h, w = Lpt.shape
z = P[..., 2]
s = P @ side
above = wall & (z > 1.3) & (z < 4.0)
cols = np.where(above.any(0))[0]
# the pier: the wall face above the sill nearest the image centre (contiguous columns)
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


def decode(png):
    i = oiio.ImageInput.open(png); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "uint8").reshape(sp.height, sp.width, sp.nchannels)[..., :3].astype(float); i.close()
    tt = (a[..., 0] + a[..., 1] / 255.0) / 255.0
    return np.where(_full(a), 2.0 ** (tt * 24 - 20), np.nan)


def down(a):
    H, W = a.shape
    ys = ((np.arange(h) + 0.5) * H / h).astype(int); xs = ((np.arange(w) + 0.5) * W / w).astype(int)
    acc = np.zeros((h, w)); n = np.zeros((h, w))
    for dy in (-0.25, 0.25):
        for dx in (-0.25, 0.25):
            v = a[np.clip((ys + dy * H / h).astype(int), 0, H - 1)][:, np.clip((xs + dx * W / w).astype(int), 0, W - 1)]
            acc += np.nan_to_num(v); n += np.isfinite(v)
    return np.where(n == 4, acc / 4, np.nan)


rts = []
for arg in sys.argv[3:]:
    lmd, lab = arg.split(":")
    rts.append((lab, down(decode(os.path.join(lmd, f"{view}_L_auto.png")))))
print(f"{view}: pier columns {pier.min()}-{pier.max()} of {w}; wall depth {near:.2f} m")
print(f"{'region':40s} {'n':>5s} {'PT E/pi':>10s} " + " ".join(f"{lab + ' RT/PT':>12s}" for lab, _ in rts))
for nm, m in regions.items():
    if not m.any():
        continue
    both = m & np.all([np.isfinite(r) for _, r in rts], 0)
    pt = Lpt[both].mean()
    print(f"{nm:40s} {int(both.sum()):5d} {pt:10.3e} " + " ".join(f"{r[both].mean() / pt:12.2f}" for _, r in rts))
