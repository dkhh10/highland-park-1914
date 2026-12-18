"""Light pass 35e (lead's crate check): the R004 flywheel stacks (prop.bg.rack_flywheel, bg atlas; the probe-lit
prop.bg.rack_flywheel_fill is left out by the runtime's debug-L coverage) against the path trace.
Pixels: path-trace position on the stacks (X 176.3-178.6 m, Z 0.1-2.6 m, Y 46-52 m, right of 0.6 W), fully covered debug
pixels on every runtime side given. Rows of the stack region are split by the path trace's own diffuse light into 'gap'
rows (row mean < 0.6 x the 9-row running median) and 'lit' rows (> 0.9 x). Reports baked L / PT diffuse light and colour
RT / PT Combined (cmp34 inversion), per class.
  <blender python> -I stacks.py <ptdir> <view> <lmdir:rtdir:label> [...]"""
import os, sys, json
import numpy as np
import OpenImageIO as oiio
sys.argv, ARGS = [sys.argv[0], sys.argv[1], "/nonexistent", "/nonexistent", "/dev/null", sys.argv[2]], sys.argv
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../pass34/scripts/cmp34.py")).read().split("\nres = {}")[0]
exec(src)
PTD, VIEW = ARGS[1], ARGS[2]
REC = np.array([0.2126, 0.7152, 0.0722])

def _full(a):
    r = a[..., 0].astype(float); ok = a[..., 2] >= 254.5
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ok &= np.abs(np.roll(np.roll(r, dy, 0), dx, 1) - r) <= 6
    return ok

def decode(png):
    i = oiio.ImageInput.open(png); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "uint8").reshape(sp.height, sp.width, sp.nchannels)[..., :3].astype(float); i.close()
    t = (a[..., 0] + a[..., 1] / 255.0) / 255.0
    return np.where(_full(a), 2.0 ** (t * 24 - 20), np.nan)

d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(float)
Lpt = (g3("Diffuse Direct") + g3("Diffuse Indirect")) @ REC
Cpt = g3("Combined") @ ORTHO
Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
h, w = Lpt.shape
valid = np.abs(Pp).sum(-1) > 1e-6
xx = np.arange(w)[None, :].repeat(h, 0)
yy = np.arange(h)[:, None].repeat(w, 1)
# the path-trace scene shows a low flywheel pile in front of the stacks where the runtime draws the line's pin bench
# (frame y > 0.62, stackfig.py): only the stacks above the bench top are compared
YMAX = float(os.environ.get("STACK_YMAX", "0.60"))
stack = valid & (Pp[..., 0] > 176.3) & (Pp[..., 0] < 178.6) & (Pp[..., 2] > 0.1) & (Pp[..., 2] < 2.6) & (Pp[..., 1] > 46) & (Pp[..., 1] < 52) & (xx > 0.6 * w) & (yy < YMAX * h)
sides = []
for s in ARGS[3:]:
    lmd, rtd, lab = s.split(":")
    L = decode(os.path.join(lmd, f"{VIEW}_L_auto.png")); H, W = L.shape
    Lr = L[((np.arange(h) + .5) * H / h).astype(int)][:, ((np.arange(w) + .5) * W / w).astype(int)]
    rj = json.load(open(os.path.join(rtd, f"{VIEW}.json")))
    lin, _ = inv(load_png(os.path.join(rtd, f"{VIEW}_bare_f0.png")), rj["exposure"])
    sides.append((lab, Lr, down(lin, h, w) @ ORTHO))
m = stack.copy()
for _, Lr, _ in sides:
    m &= np.isfinite(Lr)
# row classes from the path trace's diffuse light (rows of the stack region)
Nz = np.abs(d["Normal_Z"])
# recess: per image column, how far a stack pixel lies behind the column's front-most stack surface (camera looks -X;
# a column cuts every disc of a stack at the same place, so the rims share one front X and the gaps lie behind it)
X = Pp[..., 0]
front = np.full(w, np.nan)
for c in range(w):
    col = X[:, max(0, c - 1):c + 2][stack[:, max(0, c - 1):c + 2]]
    if col.size >= 5:
        front[c] = np.percentile(col, 90)
rec = front[None, :] - X
geo = {"rims (within 1 cm of front)": m & (rec < 0.01), "gaps (> 3 cm behind front)": m & (rec > 0.03)}
print(f"{VIEW}: by geometry (path-trace position: recess behind the front; unbiased by the path trace's noise)")
for nm, mm in geo.items():
    print(f"  {nm:34s} n {int(mm.sum()):5d} " + " ".join(f"{lab}: L/PT {Lr[mm].sum() / Lpt[mm].sum():.2f} col/PT {Cr[mm].sum() / Cpt[mm].sum():.2f}" for lab, Lr, Cr in sides))
a, b = geo["rims (within 1 cm of front)"], geo["gaps (> 3 cm behind front)"]
print("  rim / gap-face contrast, diffuse light: PT %.2f " % (Lpt[a].mean() / Lpt[b].mean()) + " ".join(f"{lab} {Lr[a].mean() / Lr[b].mean():.2f}" for lab, Lr, _ in sides))
print("  rim / gap-face contrast, colour:        PT %.2f " % (Cpt[a].mean() / Cpt[b].mean()) + " ".join(f"{lab} {Cr[a].mean() / Cr[b].mean():.2f}" for lab, _, Cr in sides))
print("by path-trace rows (biased toward the path trace's own noise; for orientation only):")
rows = np.where(m.sum(1) >= 3)[0]
prof = np.array([Lpt[r][m[r]].mean() for r in rows])
med = np.array([np.median(prof[max(0, i - 4):i + 5]) for i in range(len(prof))])
cls = {"gap rows": rows[prof < 0.6 * med], "lit rows": rows[prof > 0.9 * med], "all": rows}
print(f"{VIEW}: stack pixels {int(m.sum())}, rows {len(rows)} (gap {len(cls['gap rows'])}, lit {len(cls['lit rows'])})")
print(f"{'class':10s} {'n':>6s} " + " ".join(f"{lab+' L/PT':>12s} {lab+' col/PT':>12s}" for lab, _, _ in sides))
for nm, rr in cls.items():
    mm = np.zeros_like(m); mm[rr] = m[rr]
    cells = []
    for lab, Lr, Cr in sides:
        cells.append(f"{Lr[mm].sum() / Lpt[mm].sum():12.2f} {Cr[mm].sum() / Cpt[mm].sum():12.2f}")
    print(f"{nm:10s} {int(mm.sum()):6d} " + " ".join(cells))
# contrast: lit rows / gap rows on each side
g, l = cls["gap rows"], cls["lit rows"]
def ratio(A):
    mg = np.zeros_like(m); mg[g] = m[g]; ml = np.zeros_like(m); ml[l] = m[l]
    return A[ml].mean() / A[mg].mean()
print("lit/gap contrast, diffuse light: PT %.2f " % ratio(Lpt) + " ".join(f"{lab} {ratio(Lr):.2f}" for lab, Lr, _ in sides))
print("lit/gap contrast, colour:        PT %.2f " % ratio(Cpt) + " ".join(f"{lab} {ratio(Cr):.2f}" for lab, _, Cr in sides))
