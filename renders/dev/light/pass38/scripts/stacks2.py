"""Light pass 35e (lead's crate check, other views): stacked background props (prop.box.tote stacks, prop.crate.parts,
prop.bg.rack_flywheel, prop.bg.rack_stock, prop.bg.tote_assemblies) in a view: path-trace pixels within each placement's
footprint (+-0.7 m, Z 0-2.4 m), fully covered runtime debug pixels; baked L / PT diffuse light and colour RT / PT
Combined, all pixels and split into side faces (|Nz| < 0.3) and top faces (Nz > 0.7).
  <blender python> -I stacks2.py <ptdir> <view> <lmdir:rtdir:label> [...]"""
import os, sys, json
import numpy as np
import OpenImageIO as oiio
sys.argv, ARGS = [sys.argv[0], sys.argv[1], "/nonexistent", "/nonexistent", "/dev/null", sys.argv[2]], sys.argv
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../pass34/scripts/cmp34.py")).read().split("\nres = {}")[0])
PTD, VIEW = ARGS[1], ARGS[2]
REC = np.array([0.2126, 0.7152, 0.0722]); FT = 0.3048
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../../.."))
def _full(a):
    r = a[..., 0].astype(float); ok = a[..., 2] >= 254.5
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ok &= np.abs(np.roll(np.roll(r, dy, 0), dx, 1) - r) <= 6
    return ok
def decode(png):
    i = oiio.ImageInput.open(png); sp_ = i.spec()
    a = i.read_image(0, 0, 0, sp_.nchannels, "uint8").reshape(sp_.height, sp_.width, sp_.nchannels)[..., :3].astype(float); i.close()
    t = (a[..., 0] + a[..., 1] / 255.0) / 255.0
    return np.where(_full(a), 2.0 ** (t * 24 - 20), np.nan)
lay = json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))
STACK = ("prop.box.tote", "prop.crate.parts", "prop.bg.rack_flywheel", "prop.bg.rack_stock", "prop.bg.tote_assemblies")
d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(float)
Lpt = (g3("Diffuse Direct") + g3("Diffuse Indirect")) @ REC
Cpt = g3("Combined") @ ORTHO
Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1); Nz = d["Normal_Z"]
h, w = Lpt.shape
valid = np.abs(Pp).sum(-1) > 1e-6
m = np.zeros((h, w), bool); used = {}
for p in lay["placements"]:
    if p["asset"] not in STACK:
        continue
    x, y = p["at"]["X"] * FT, p["at"]["Y"] * FT
    mm = valid & (np.abs(Pp[..., 0] - x) < 0.7) & (np.abs(Pp[..., 1] - y) < 0.7) & (Pp[..., 2] > 0.02) & (Pp[..., 2] < 2.4)
    if mm.sum() >= 30:
        used[p["id"]] = int(mm.sum()); m |= mm
sides = []
for s in ARGS[3:]:
    lmd, rtd, lab = s.split(":")
    L = decode(os.path.join(lmd, f"{VIEW}_L_auto.png")); H, W = L.shape
    Lr = L[((np.arange(h) + .5) * H / h).astype(int)][:, ((np.arange(w) + .5) * W / w).astype(int)]
    rj = json.load(open(os.path.join(rtd, f"{VIEW}.json")))
    lin, _ = inv(load_png(os.path.join(rtd, f"{VIEW}_bare_f0.png")), rj["exposure"])
    sides.append((lab, Lr, down(lin, h, w) @ ORTHO))
    m &= np.isfinite(Lr)
print(f"{VIEW}: placements with >= 30 path-trace px: {used}")
masks = {}
for p in lay["placements"]:
    if p["id"] in used:
        x, y = p["at"]["X"] * FT, p["at"]["Y"] * FT
        masks[p["id"]] = m & (np.abs(Pp[..., 0] - x) < 0.7) & (np.abs(Pp[..., 1] - y) < 0.7) & (Pp[..., 2] > 0.02) & (Pp[..., 2] < 2.4)
for pid, mm in sorted(masks.items(), key=lambda kv: -kv[1].sum())[:6]:
    if mm.sum() >= 100:
        asset = next(p["asset"] for p in lay["placements"] if p["id"] == pid)
        print(f"  {pid:26s} {asset:24s} n {int(mm.sum()):5d} " + "  ".join(f"{lab}: L/PT {Lr[mm].sum() / Lpt[mm].sum():.2f} col/PT {Cr[mm].sum() / Cpt[mm].sum():.2f}" for lab, Lr, Cr in sides))
for nm, mm in (("all", m), ("side faces", m & (np.abs(Nz) < 0.3)), ("top faces", m & (Nz > 0.7))):
    if mm.sum() < 20:
        print(f"  {nm:10s} n {int(mm.sum())}"); continue
    print(f"  {nm:10s} n {int(mm.sum()):5d} " + "  ".join(f"{lab}: L/PT {Lr[mm].sum() / Lpt[mm].sum():.2f} col/PT {Cr[mm].sum() / Cpt[mm].sum():.2f}" for lab, Lr, Cr in sides))
