"""Light pass 39 item 2: a floor band of one view split by N.V and by plan position: runtime probe specular (bare_f0 -
bare_f0_nospec), its parts (floor table: main minus the floorRefl 0 capture; specular occlusion: bare_f0_noocc), and
the PT glossy. python near39.py <ptdir> <rt main> <rt nofr> VIEW [band]"""
import json, os, sys
import numpy as np
sys.argv, A = sys.argv[:1], sys.argv[1:]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "haze39.py")).read().split("out = {}")[0].replace("a = sys.argv[1:]", "a = []").replace("PTD, RTD, VIEWS = pos[0], pos[1], pos[2:]", ""))
PTD, RTM, RTN, view = A[:4]
band = A[4] if len(A) > 4 else "floor near"
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
h, w = day["Combined_R"].shape
g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
cam = day["cam"]; Pp = gx("Position"); Nn = gx("Normal"); mi = day["Material Index_X"]
valid = np.abs(Pp).sum(-1) > 1e-6
dist = np.linalg.norm(Pp - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
lo, hi = {"floor near": (2, 6), "floor mid": (6, 15), "floor far": (15, 40)}[band]
m = floor & (dist >= lo) & (dist < hi)
gl = (g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color")
df = (g3("Diffuse Direct") + g3("Diffuse Indirect")) * g3("Diffuse Color")
nv = ((cam - Pp) / np.maximum(dist[..., None], 1e-6))[..., 2]


def cap(d, k):
    ex = json.load(open(os.path.join(d, f"{view}.json")))["exposure"]
    return down(inv(load_png(os.path.join(d, f"{view}_{k}.png")), ex), h, w) @ ORTHO


f0 = cap(RTM, "bare_f0"); ns = cap(RTM, "bare_f0_nospec"); no = cap(RTM, "bare_f0_noocc"); fr0 = cap(RTN, "bare_f0")
spec = f0 - ns; spec_nofr = fr0 - ns; spec_noocc = no - ns
G = gl @ ORTHO; D = df @ ORTHO
print(f"{view} {band}: n {m.sum()}  day rt/pt {f0[m].mean() / (g3('Combined') @ ORTHO)[m].mean():.3f}")
print("  bin              n    pt glossy  rt spec  ratio | no table ratio | unoccluded ratio | diffuse rt/pt")
def row(lbl, k):
    if k.sum() < 30: return
    print(f"  {lbl:14s} {k.sum():6d} {G[k].mean():.6f} {spec[k].mean():.6f} {spec[k].mean() / G[k].mean():.3f} | {spec_nofr[k].mean() / G[k].mean():.3f} | {spec_noocc[k].mean() / G[k].mean():.3f} | {ns[k].mean() / D[k].mean():.3f}")
row("all", m)
for a_, b_ in ((0.1, 0.2), (0.2, 0.25), (0.25, 0.3), (0.3, 0.4), (0.4, 0.5), (0.5, 0.7)):
    row(f"N.V {a_}-{b_}", m & (nv >= a_) & (nv < b_))
Yft = Pp[..., 1] / FT; Xft = Pp[..., 0] / FT
for a_, b_ in ((130, 140), (140, 145), (145, 150), (150, 155), (155, 160), (160, 165), (165, 175), (175, 200)):
    row(f"Y {a_}-{b_}", m & (Yft >= a_) & (Yft < b_))
for a_, b_ in ((520, 530), (530, 535), (535, 540), (540, 545), (545, 550), (550, 560)):
    row(f"X {a_}-{b_}", m & (Xft >= a_) & (Xft < b_))
GC = g3("Glossy Color") @ ORTHO; GLt = (g3("Glossy Direct") + g3("Glossy Indirect")) @ ORTHO
print("  PT glossy colour and glossy light by Y:")
for a_, b_ in ((145, 150), (150, 155), (155, 160), (160, 165)):
    k = m & (Yft >= a_) & (Yft < b_)
    if k.sum() > 30:
        print(f"   Y {a_}-{b_}: colour {GC[k].mean():.4f} light {GLt[k].mean():.5f}  N.V {nv[k].mean():.3f} X {np.median(Xft[k]):.1f}")
def rawpng(p):
    i = oiio.ImageInput.open(p); s = i.spec(); px = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels); i.close()
    return px.astype(np.float64)
aop = os.path.join(RTM, f"{view}_bakedAO.png")
if os.path.exists(aop):
    AOr = rawpng(aop)
    ao = down(AOr[..., 0] / 255.0, h, w)
    Lr = rawpng(os.path.join(RTM, f"{view}_bakedL.png"))
    t = Lr[..., 0] + Lr[..., 1] / 255.0
    Lb = down(np.power(2.0, t / 255 * 24 - 20), h, w)
    print("  runtime baked AO and L by Y (PT glossy light / RT spec ratio = target occlusion):")
    for a_, b_ in ((140, 145), (145, 150), (150, 152.5), (152.5, 155), (155, 157.5), (157.5, 160), (160, 165), (165, 175)):
        k = m & (Yft >= a_) & (Yft < b_)
        if k.sum() > 30:
            print(f"   Y {a_}-{b_}: n {k.sum():5d} AO {ao[k].mean():.3f} (p10 {np.percentile(ao[k], 10):.2f}) L {Lb[k].mean():.5f}  PT/RT spec {G[k].mean() / spec[k].mean():.3f}  PT/RT(no table) {G[k].mean() / spec_nofr[k].mean():.3f}")
