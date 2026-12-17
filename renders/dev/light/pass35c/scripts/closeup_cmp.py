"""Light pass 35c: close-up renders (closeup.py) against the bake: per shot, pixels whose Position lies on one
lod0 triangle of instance INST of ASSET (5 mm), the render's diffuse light (direct, indirect) against the shipped
bake's EXR texel at the same point (bilinear).
 <blender python> -I closeup_cmp.py <closeupdir> <atlas.exr> <lightmap.json> <tris.json> <inst.json> ASSET INST shot [shot...]"""
import json, math, os, sys
import numpy as np
import OpenImageIO as oiio
CD, EXR, LMJ, TJ, IJ, A, INST = sys.argv[1:8]
SH = sys.argv[8:]
INST = int(INST)
st = json.load(open(LMJ))["instances"][A]["lightmapST"][INST]
t = json.load(open(IJ))[INST]; T = json.load(open(TJ))
TP = np.array([x["p"] for x in T]); TU = np.array([x["uv"] for x in T])
im = oiio.ImageInput.open(EXR); s = im.spec(); AT = im.read_image(0, 0, 0, 3, "float").reshape(s.height, s.width, 3); im.close()
LUM = AT @ np.array([0.2126, 0.7152, 0.0722]); AH, AW = LUM.shape
REC = np.array([0.2126, 0.7152, 0.0722]); FT = 0.3048
def bil(u, v):
    x = u * AW - 0.5; y = v * AH - 0.5; x0 = int(math.floor(x)); y0 = int(math.floor(y)); fx = x - x0; fy = y - y0
    q = lambda yy, xx: LUM[min(max(yy, 0), AH - 1), min(max(xx, 0), AW - 1)]
    return (q(y0, x0) * (1 - fx) + q(y0, x0 + 1) * fx) * (1 - fy) + (q(y0 + 1, x0) * (1 - fx) + q(y0 + 1, x0 + 1) * fx) * fy
def local(P):
    P = P - np.array([t["X"] * FT, t["Y"] * FT, t["Z"] * FT]); a = -math.radians(t["rotZ"]); ca, sa = math.cos(a), math.sin(a)
    Pl = np.array([ca * P[0] - sa * P[1], sa * P[0] + ca * P[1], P[2]]) / [t["sx"], t["sy"], t["sz"]]
    return np.array([Pl[0], Pl[2], -Pl[1]])
RAW = None
rf = os.path.join(CD, f"bake_{A}_{INST}.npy")
if os.path.exists(rf):
    rr = np.load(rf); RAWC = rr[..., 3] > 0.5; RAW = (rr[..., :3] @ REC)
def rawat(u, vg):
    """raw single-instance bake (rows bottom-up), nearest covered texel within 1 texel of the point"""
    n = RAW.shape[0]; x = u * n - 0.5; y = (1 - vg) * n - 0.5
    best = None
    for yy in (int(math.floor(y)), int(math.floor(y)) + 1):
        for xx in (int(math.floor(x)), int(math.floor(x)) + 1):
            if 0 <= yy < n and 0 <= xx < n and RAWC[yy, xx]:
                dd = (yy - y) ** 2 + (xx - x) ** 2
                if best is None or dd < best[0]: best = (dd, RAW[yy, xx])
    return np.nan if best is None else best[1]
for sh in SH:
    for hz in ("haze", "nohaze"):
        f = os.path.join(CD, f"cu_{sh}_{hz}.npz")
        if not os.path.exists(f): continue
        d = np.load(f)
        g3 = lambda k: np.stack([d[k + "_R"], d[k + "_G"], d[k + "_B"]], -1) @ REC
        Dd, Di = g3("Diffuse Direct"), g3("Diffuse Indirect")
        P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
        rows = []
        for y in range(P.shape[0]):
            for x in range(P.shape[1]):
                q = local(P[y, x]); best = None; bd = 0.005
                for k in range(len(T)):
                    p0, p1, p2 = TP[k]; n = np.cross(p1 - p0, p2 - p0); nn = np.linalg.norm(n)
                    if nn < 1e-12: continue
                    n /= nn; dist = abs(np.dot(q - p0, n))
                    if dist > bd: continue
                    v0, v1, v2 = p1 - p0, p2 - p0, q - p0
                    d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
                    den = d00 * d11 - d01 * d01; bv = (d11 * d20 - d01 * d21) / den; bw = (d00 * d21 - d01 * d20) / den; bu = 1 - bv - bw
                    if min(bu, bv, bw) < -0.01: continue
                    bd = dist; best = (k, bu, bv, bw)
                if best is None: continue
                k, bu, bv, bw = best
                uv = TU[k][0] * bu + TU[k][1] * bv + TU[k][2] * bw
                rows.append((k, Dd[y, x], Di[y, x], bil(uv[0] * st[0] + st[2], uv[1] * st[1] + st[3]), rawat(uv[0], uv[1]) if RAW is not None else np.nan))
        if not rows:
            print(sh, hz, "no pixel on the asset"); continue
        r = np.array([x[1:] for x in rows]); ks = sorted(set(x[0] for x in rows))
        print(f"{sh:8s} {hz:6s} px {len(rows):4d} tris {ks[:4]} n {[round(v,2) for v in T[ks[0]]['n']]}  render direct {r[:,0].mean():.5f} indirect {r[:,1].mean():.5f} total {r[:,0].mean()+r[:,1].mean():.5f}  bake {r[:,2].mean():.5f}  bake/render {r[:,2].mean()/(r[:,0].mean()+r[:,1].mean()):.2f}  rawSingleBake {np.nanmean(r[:,3]):.5f} (n {int(np.isfinite(r[:,3]).sum())})")
