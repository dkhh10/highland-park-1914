"""Light pass 35c: per pixel of one asset in the runtime capture (rect code -> instance), the texel the runtime
SHOULD read: the path trace's hit point (Position pass) taken into the instance's local frame, nearest lod0
triangle, its UV2 -> atlas (bilinear in the linear EXR); against the runtime's decoded L at that pixel and the
path trace's diffuse light. Prints a table per triangle group.
 <blender python> -I pixcheck.py <ptdir> <lmdir> <lightmap.json> <atlas.exr> <tris.json> <inst.json> VIEW KEY ASSET"""
import json, math, os, sys
from collections import defaultdict
import numpy as np
import OpenImageIO as oiio
PTD, LMD, LMJ, EXR, TJ, IJ, view, key, A = sys.argv[1:10]
src = open(os.path.join(os.path.dirname(__file__), "lmattr.py")).read().split("res = {}")[0]
sys.argv = [sys.argv[0], PTD, LMD, LMJ, "/dev/null"]
g = {}; exec(src, g)
meta = json.load(open(LMJ)); STs = meta["instances"][A]["lightmapST"]; W, H = meta["atlases"]["inst"]["px"]
rect2i = {(round(st[2] * W), round(st[3] * H)): i for i, st in enumerate(STs)}
T = json.load(open(TJ)); INST = json.load(open(IJ))
TP = np.array([t["p"] for t in T]); TU = np.array([t["uv"] for t in T])
def grp(t):
    n = np.round(np.array(t["n"]) * 2) / 2
    return f'{t["mat"]} n({n[0]:g},{n[1]:g},{n[2]:g})'
G = [grp(t) for t in T]
im = oiio.ImageInput.open(EXR); s = im.spec(); A_ = im.read_image(0, 0, 0, 3, "float").reshape(s.height, s.width, 3); im.close()
LUM = A_ @ np.array([0.2126, 0.7152, 0.0722]); AH, AW = LUM.shape
def bil(u, v):
    x = u * AW - 0.5; y = v * AH - 0.5
    x0 = int(math.floor(x)); y0 = int(math.floor(y)); fx = x - x0; fy = y - y0
    q = lambda yy, xx: LUM[min(max(yy, 0), AH - 1), min(max(xx, 0), AW - 1)]
    return (q(y0, x0) * (1 - fx) + q(y0, x0 + 1) * fx) * (1 - fy) + (q(y0 + 1, x0) * (1 - fx) + q(y0 + 1, x0 + 1) * fx) * fy
d = np.load(os.path.join(PTD, f"pt_{view}_day.npz")); h, w = d["Combined_R"].shape
Lpt = sum(np.stack([d[f"Diffuse {q}_R"], d[f"Diffuse {q}_G"], d[f"Diffuse {q}_B"]], -1).astype(np.float64) for q in ("Direct", "Indirect")) @ g["REC"]
Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
Lrt = np.nanmedian(np.stack(g["pick"](g["decL"](g["png"](os.path.join(LMD, f"{view}_L_{key}.png"))), h, w)), 0)
codes = g["pick"](g["png"](os.path.join(LMD, f"{view}_rect_{key}.png")), h, w); c = codes[0]
same = np.all([np.all(cc == c, -1) for cc in codes], 0)
FT = 0.3048
acc = defaultdict(lambda: [0, 0.0, 0.0, 0.0, 0.0])
Nn = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1); cam = d["cam"]
far = 0
for y in range(h):
    for x in range(w):
        if not same[y, x] or not np.isfinite(Lrt[y, x]) or np.abs(Pp[y, x]).sum() < 1e-6:
            continue
        r_, g_, b_ = c[y, x]
        i = rect2i.get((int(r_ + 256 * (b_ & 15)), int(g_ + 256 * (b_ >> 4))))
        if i is None:
            continue
        t = INST[i]
        P = Pp[y, x] - np.array([t["X"] * FT, t["Y"] * FT, t["Z"] * FT])
        a = -math.radians(t["rotZ"]); ca, sa = math.cos(a), math.sin(a)
        Pl = np.array([ca * P[0] - sa * P[1], sa * P[0] + ca * P[1], P[2]]) / [t["sx"], t["sy"], t["sz"]]
        q = np.array([Pl[0], Pl[2], -Pl[1]])   # Blender local -> glTF local
        # nearest triangle (distance to plane within the triangle's box, coarse)
        best = None; bd = 0.05
        for k in range(len(T)):
            p0, p1, p2 = TP[k]
            n = np.cross(p1 - p0, p2 - p0); nn = np.linalg.norm(n)
            if nn < 1e-12: continue
            n /= nn; dist = abs(np.dot(q - p0, n))
            if dist > bd: continue
            v0, v1, v2 = p1 - p0, p2 - p0, q - p0
            d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
            den = d00 * d11 - d01 * d01
            bv = (d11 * d20 - d01 * d21) / den; bw = (d00 * d21 - d01 * d20) / den; bu = 1 - bv - bw
            if min(bu, bv, bw) < -0.02: continue
            bd = dist; best = (k, bu, bv, bw)
        if best is None:
            far += 1; continue
        k, bu, bv, bw = best
        uv = TU[k][0] * bu + TU[k][1] * bv + TU[k][2] * bw
        st = STs[i]
        Lexp = bil(uv[0] * st[0] + st[2], uv[1] * st[1] + st[3])
        e = acc[G[k]]
        # facing: the triangle's normal in world (glTF local -> Blender local -> rotZ) against the view ray
        nl = np.array(T[k]["n"]); nb = np.array([nl[0] / t["sx"], -nl[2] / t["sy"], nl[1] / t["sz"]]); a2 = math.radians(t["rotZ"])
        nw = np.array([math.cos(a2) * nb[0] - math.sin(a2) * nb[1], math.sin(a2) * nb[0] + math.cos(a2) * nb[1], nb[2]]); nw /= np.linalg.norm(nw)
        vd = Pp[y, x] - cam; vd /= np.linalg.norm(vd)
        e[0] += 1; e[1] += Lrt[y, x]; e[2] += Lexp; e[3] += Lpt[y, x]; e[4] += float(np.dot(nw, vd) < 0)
print(view, key, A, "pixels without a triangle within 5 cm:", far)
for gname, (n, sr, se, sp, ff) in sorted(acc.items(), key=lambda kv: -kv[1][0]):
    if n < 15: continue
    print(f"{gname:44s} n{n:6d}  runtime {sr/n:.5f}  expected(EXR at hit) {se/n:.5f}  pathtrace {sp/n:.5f}  rt/exp {sr/se:.2f}  exp/pt {se/sp:.2f}  front-facing share {ff/n:.2f}")
