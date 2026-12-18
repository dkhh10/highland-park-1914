"""Light pass 38 item 1: decompose the floor's probe-specular error at a coarse-probe position from a path-traced
radiance panorama (pano38.py).

For floor points near the probe seen from each camera (view direction v, normal +y), with GGX alpha = r^2:
  EX    exact single-scatter reflection  sum_{upper} L(l) f(v, l) (n.l) dW   (Smith height-correlated V, Schlick F0 0.04)
  ZF    runtime model, exact radiance:   [sum_{sphere} L(l) K_s(l.d) dW] x DFG(NV, a)      (no band limit)
  ZP    runtime model, pano's own L2:     L2 of the panorama, zonal bands, max(0), x DFG
  RT    runtime model as shipped:         shipped probe SH (trilinear weights 1 at a grid probe), zonal bands, x DFG
d = the GGX dominant direction (lit.ts, Lagarde & de Rousiers), K_s the normalised Phong lobe of exponent
s = 0.5 / a^2 - 0.5 (the zonal lobe lit.ts shSpecBands encodes). RT / EX is the error the runtime makes at this
position; ZF / EX the split-sum and horizon part; ZP / ZF the L2 band limit; RT / ZP the probe bake (incl. the
scene difference between the probe bake and the PT scene).
Also: E/pi on the six axes from the panorama against the shipped faces (the bake check), and the radiance profile
by elevation in the view's azimuth.
  python3 ana38.py <pano.npz> <cam:X,Y,Z_ft> [<cam:...> ...] [--r 0.55,0.7,0.85] [--probe ix,iy,iz]
"""
import base64
import json
import math
import os
import sys

import numpy as np

A = sys.argv[1:]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../.."))
FT = 0.3048
REC = np.array([0.2126, 0.7152, 0.0722])
RS = [float(v) for v in A[A.index("--r") + 1].split(",")] if "--r" in A else [0.55, 0.7, 0.85]
if "--r" in A:
    i = A.index("--r"); A = A[:i] + A[i + 2:]
PANO, CAMS = A[0], A[1:]

z = np.load(PANO)
cam_b = z["cam_blender"]
H, W = z["Combined_R"].shape
L = np.stack([z["Combined_R"], z["Combined_G"], z["Combined_B"]], -1).astype(np.float64)
# directions: equirect, derived from the position pass where it hits; fitted mapping for all pixels
P = np.stack([z["Position_X"], z["Position_Y"], z["Position_Z"]], -1).astype(np.float64)
hit = np.abs(P).sum(-1) > 1e-6
db = P - cam_b
db /= np.maximum(np.linalg.norm(db, axis=-1, keepdims=True), 1e-9)
dw_hit = np.stack([db[..., 0], db[..., 2], -db[..., 1]], -1)      # Blender -> glTF world
# mapping: column -> azimuth, row -> elevation (row 0 = top). Fit lon = a0 + a1 (col + .5)/W on hits
rows, cols = np.mgrid[0:H, 0:W]
u = (cols + 0.5) / W
vv = (rows + 0.5) / H
lat = (0.5 - vv) * math.pi
lat_hit = np.arcsin(np.clip(dw_hit[..., 1], -1, 1))
err_lat = np.abs(lat_hit - lat)[hit]
lon_hit = np.arctan2(dw_hit[..., 2], dw_hit[..., 0])
best = None
for sgn in (1, -1):
    for off in np.linspace(-math.pi, math.pi, 73):
        lon = off + sgn * 2 * math.pi * u
        e = np.abs(np.angle(np.exp(1j * (lon - lon_hit))))[hit]
        m = float(np.median(e))
        if best is None or m < best[0]:
            best = (m, sgn, off)
# refine the offset
m0, sgn, off = best
for it in range(3):
    lon = off + sgn * 2 * math.pi * u
    off += float(np.median(np.angle(np.exp(1j * (lon_hit - lon)))[hit]))
lon = off + sgn * 2 * math.pi * u
e = np.abs(np.angle(np.exp(1j * (lon - lon_hit))))[hit]
D = np.stack([np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon)], -1)
dW = np.cos(lat) * (2 * math.pi / W) * (math.pi / H)
print(f"pano {os.path.basename(PANO)} {W}x{H} state {z['state']} probescene {bool(z['probescene'])} samples {int(z['samples'])}")
print(f"  mapping fit: lat err p50 {np.degrees(np.median(err_lat)):.2f} p99 {np.degrees(np.percentile(err_lat, 99)):.2f} deg; lon err p50 {np.degrees(np.median(e)):.2f} p99 {np.degrees(np.percentile(e, 99)):.2f} deg; hits {hit.mean():.3f}; solid angle {dW.sum() / (4 * math.pi):.4f} x 4pi")
Dw = D.reshape(-1, 3)
Lw = L.reshape(-1, 3)
dWw = np.repeat(dW.reshape(-1), 1)


def sh9(d):
    x, y, zz = d[:, 0], d[:, 1], d[:, 2]
    return np.stack([np.full_like(x, 0.282095), 0.488603 * y, 0.488603 * zz, 0.488603 * x,
                     1.092548 * x * y, 1.092548 * y * zz, 0.315392 * (3 * zz * zz - 1), 1.092548 * x * zz, 0.546274 * (x * x - y * y)], 1)


Y9 = sh9(Dw)
sh_pano = np.einsum("k,kl,kc->lc", dWw, Y9, Lw)          # (9, 3) radiance L2 of the panorama
# shipped probe SH at this position (grid probe)
PJ = json.load(open(os.path.join(ROOT, "assets/light/shop_se.probes.json")))
nx, ny, nz = PJ["dims"]
X, Yp, Zp = [float(v) for v in z["plant_ft"]]
ix = round((X - PJ["origin_ft"]["X"]) / PJ["step_ft"]); iy = round((Yp - PJ["origin_ft"]["Y"]) / PJ["step_ft"])
iz = int(np.argmin(np.abs(np.array(PJ["Z_ft"]) - Zp)))
pi_ = ix + nx * (iy + ny * iz)
halfs = np.frombuffer(base64.b64decode(PJ["sh"]["data"]), dtype="<f2").astype(np.float64)
sh_rt = halfs[pi_ * 27:(pi_ + 1) * 27].reshape(9, 3)
faces_rt = np.array(PJ["data"]).reshape(-1, 6, 3)[pi_]
WIN = PJ["sh"].get("specWindow", {}).get("sigma", [1, 1, 1])
print(f"  probe index {pi_} (ix {ix} iy {iy} iz {iz}) at {PJ['origin_ft']['X'] + ix * PJ['step_ft']},{PJ['origin_ft']['Y'] + iy * PJ['step_ft']},{PJ['Z_ft'][iz]} ft")
# bake check: E/pi on the six axes
AX = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)
cosw = np.clip(Dw @ AX.T, 0, None)                         # (k, 6)
E_pano = np.einsum("k,ka,kc->ac", dWw, cosw, Lw) / math.pi
lumf = lambda a: a @ REC
print("  E/pi on axes (+x -x +y -y +z -z), lum: pano " + " ".join(f"{v:.4f}" for v in lumf(E_pano)))
print("                                    shipped faces " + " ".join(f"{v:.4f}" for v in lumf(faces_rt)) + "   ratio " + " ".join(f"{a / max(b, 1e-9):.2f}" for a, b in zip(lumf(faces_rt), lumf(E_pano))))
print("  L2 lum coeffs pano    " + " ".join(f"{v:+.4f}" for v in lumf(sh_pano)))
print("  L2 lum coeffs shipped " + " ".join(f"{v:+.4f}" for v in lumf(sh_rt)))


def shEval(c, d, h1, h2):
    Yd = sh9(d[None, :])[0]
    hb = np.array([1, h1, h1, h1, h2, h2, h2, h2, h2])
    return (Yd * hb) @ c


def V_smith(NL, NV, a):
    a2 = a * a
    gv = NL * np.sqrt(NV * NV * (1 - a2) + a2)
    gl = NV * np.sqrt(NL * NL * (1 - a2) + a2)
    return 0.5 / np.maximum(gv + gl, 1e-9)


def D_ggx(NH, a):
    a2 = a * a
    t = NH * NH * (a2 - 1) + 1
    return a2 / (math.pi * t * t)


# fine sphere for DFG (independent of the pano grid)
def fib(n):
    i = np.arange(n) + 0.5
    phi = math.pi * (3 - math.sqrt(5)) * i
    y = 1 - 2 * i / n
    r = np.sqrt(1 - y * y)
    return np.stack([r * np.cos(phi), y, r * np.sin(phi)], 1)


FIB = fib(400000)
FIBW = 4 * math.pi / len(FIB)
N = np.array([0.0, 1.0, 0.0])


def brdf_terms(v, a, dirs):
    """f/F's base (D V NL) and Fresnel weight (1-VH)^5 per direction (upper hemisphere only)."""
    NL = dirs @ N
    NV = float(v @ N)
    h = dirs + v
    h /= np.maximum(np.linalg.norm(h, axis=-1, keepdims=True), 1e-9)
    NH = np.clip(h @ N, 0, 1)
    VH = np.clip(h @ v, 0, 1)
    base = np.where(NL > 0, D_ggx(NH, a) * V_smith(np.clip(NL, 0, 1), NV, a) * np.clip(NL, 0, 1), 0.0)
    return base, (1 - VH) ** 5


F0 = 0.04
# ring emulation (light pass 38 candidate): radiance per azimuth sector x elevation band (sector means), the
# lobe taken as azimuth-constant at the reflection azimuth (sector values interpolated linearly), band weights
# W_b = integral of f cos over the band (all azimuths)
NSEC = int(os.environ.get("P38_NSEC", "12"))
EB = [float(v) for v in os.environ.get("P38_EB", "0,6,15,30,50,90").split(",")]
el_w = np.degrees(np.arcsin(np.clip(Dw[:, 1], -1, 1)))
az_w = np.arctan2(Dw[:, 2], Dw[:, 0]) % (2 * math.pi)
sec = np.floor(az_w / (2 * math.pi) * NSEC).astype(int) % NSEC
RING = np.zeros((NSEC, len(EB) - 1, 3))
for i in range(NSEC):
    for b in range(len(EB) - 1):
        m = (sec == i) & (el_w >= EB[b]) & (el_w < EB[b + 1] + (1e-6 if b == len(EB) - 2 else 0))
        RING[i, b] = (Lw[m] * dWw[m, None]).sum(0) / max(dWw[m].sum(), 1e-12)
el_f = np.degrees(np.arcsin(np.clip(FIB[:, 1], -1, 1)))
def ring_eval(phi, fF):
    x = (phi % (2 * math.pi)) / (2 * math.pi) * NSEC - 0.5
    i0 = int(math.floor(x)) % NSEC; t = x - math.floor(x); i1 = (i0 + 1) % NSEC
    R = (1 - t) * RING[i0] + t * RING[i1]
    tot = np.zeros(3)
    for b in range(len(EB) - 1):
        m = (el_f >= EB[b]) & (el_f < EB[b + 1] + (1e-6 if b == len(EB) - 2 else 0))
        tot += R[b] * float((fF[m] * FIBW).sum())
    return tot
# band study: complex SH up to l = 8 of the panorama and of the BRDF (Parseval: integral L B = sum_lm L_lm conj(B_lm))
from scipy.special import sph_harm_y
LMAX = 8
def shc(d):
    th = np.arccos(np.clip(d[:, 1], -1, 1)); ph = np.arctan2(d[:, 2], d[:, 0])   # polar axis = world up
    return {(l, m): sph_harm_y(l, m, th, ph) for l in range(LMAX + 1) for m in range(-l, l + 1)}
YP = shc(Dw)
Lc = {k: (np.conj(v) * dWw) @ (Lw @ REC) for k, v in YP.items()}
YF = shc(FIB)
band_rows = []
ring_rows = []
out = []
for camarg in CAMS:
    nm, xyz = camarg.split(":")
    C = np.array([float(t) for t in xyz.split(",")])
    for dx, dy in ((0, 0), (-6, 0), (6, 0), (0, -6), (0, 6)):
        Q = np.array([X + dx, Yp + dy, 0.0])
        vp = C - Q                                           # plant ft
        v = np.array([vp[0], vp[2], -vp[1]]); v /= np.linalg.norm(v)   # glTF world
        NV = float(v[1])
        R = 2 * NV * N - v
        dist = float(np.linalg.norm(vp)) * FT
        for r in RS:
            a = r * r
            bF, fw = brdf_terms(v, a, FIB)
            Adfg = float(((bF * (1 - fw)) * FIBW).sum()); Bdfg = float(((bF * fw) * FIBW).sum())
            dfg = F0 * Adfg + Bdfg
            bP, fwP = brdf_terms(v, a, Dw)
            f = bP * (F0 + (1 - F0) * fwP)
            EX = (Lw * (f * dWw)[:, None]).sum(0)
            tN = 1 - (1 - a) * (math.sqrt(1 - a) + a)
            d = (1 - tN) * R + tN * N; d /= np.linalg.norm(d)
            s = max(0.5 / max(a * a, 1e-8) - 0.5, 0)
            cs = np.clip(Dw @ d, 0, None)
            K = (s + 1) / (2 * math.pi) * cs ** s
            ZF = (Lw * (K * dWw)[:, None]).sum(0) / max(float((K * dWw).sum()), 1e-9) * dfg
            h1, h2 = (s + 1) / (s + 2) * WIN[1], s / (s + 3) * WIN[2]
            ZP = np.maximum(shEval(sh_pano, d, h1, h2), 0) * dfg
            RT = np.maximum(shEval(sh_rt, d, h1, h2), 0) * dfg
            # horizon variant: the lobe's directions below the floor replaced by nothing, renormalised
            up = (Dw @ N) > 0
            ZH = (Lw * (K * dWw * up)[:, None]).sum(0) / max(float((K * dWw * up).sum()), 1e-9) * dfg
            l = lambda q: float(q @ REC)
            # proposed: the BRDF x cos projected on SH L2 (exact for L2 radiance)
            fF = bF * (F0 + (1 - F0) * fw)
            Bl = np.einsum("k,kl->l", fF * FIBW, sh9(FIB))
            XP = Bl @ np.maximum(sh_pano, -1e9)
            XR = Bl @ sh_rt
            RG = ring_eval(math.atan2(R[2], R[0]), fF)
            ring_rows.append((nm, dx, dy, r, l(RG) / l(EX)))
            Bc = {k: (np.conj(v) * fF * FIBW).sum() for k, v in YF.items()}
            band_rows.append((nm, dx, dy, r, [float(np.real(sum(Lc[k] * np.conj(Bc[k]) for k in Lc if k[0] <= lm))) / l(EX) for lm in (2, 3, 4, 6, 8)]))
            out.append((nm, dx, dy, dist, NV, r, l(EX), l(ZF), l(ZH), l(ZP), l(RT), dfg, l(XP), l(XR)))
print(f"  {'view':5s} {'dx':>4s} {'dy':>4s} {'dist m':>6s} {'NV':>5s} {'r':>4s}  {'EX':>8s}  ZF/EX  ZH/EX  ZP/ZF  RT/ZP  RT/EX | XP/EX  XR/XP  XR/EX  DFG")
for nm, dx, dy, dist, NV, r, EX, ZF, ZH, ZP, RT, dfg, XP, XR in out:
    print(f"  {nm:5s} {dx:4d} {dy:4d} {dist:6.1f} {NV:5.3f} {r:4.2f}  {EX:8.5f}  {ZF / EX:5.2f}  {ZH / EX:5.2f}  {ZP / max(ZF, 1e-12):5.2f}  {RT / max(ZP, 1e-12):5.2f}  {RT / EX:5.2f} | {XP / EX:5.2f}  {XR / max(XP, 1e-12):5.2f}  {XR / EX:5.2f}  {dfg:.4f}")
print(f"  ring emulation ({NSEC} sectors, bands {EB}): RG/EX " + " ".join(f"{nm}{dx:+d}{dy:+d}r{r:.2f}:{v:.2f}" for nm, dx, dy, r, v in ring_rows))
print("  band study: exact BRDF on the panorama's SH to l = 2, 3, 4, 6, 8, over EX")
for nm, dx, dy, r, v in band_rows:
    print(f"  {nm:5s} {dx:4d} {dy:4d} r {r:.2f}  " + "  ".join(f"{x:5.2f}" for x in v))
# radiance by elevation in each view's reflection azimuth (+-15 deg), luminance: pano and the two L2 reconstructions
el = np.degrees(np.arcsin(np.clip(Dw[:, 1], -1, 1)))
az = np.degrees(np.arctan2(Dw[:, 2], Dw[:, 0]))
Lum = Lw @ REC
rp = np.maximum(Y9 @ (sh_pano @ REC), 0); rr = np.maximum(Y9 @ (sh_rt @ REC), 0)
bins = [(-10, 0), (0, 3), (3, 6), (6, 10), (10, 20), (20, 40), (40, 90)]
for camarg in CAMS:
    nm, xyz = camarg.split(":")
    C = np.array([float(t) for t in xyz.split(",")])
    azr = math.degrees(math.atan2(-(Yp - C[1]), X - C[0]))   # world z = -plant Y: direction camera -> probe
    m0 = np.abs(((az - azr + 180) % 360) - 180) < 15
    print(f"  {nm} reflection azimuth {azr:.0f} deg: elevation bin  pano / L2 pano / L2 shipped (luminance)")
    for a, b in bins:
        m = m0 & (el >= a) & (el < b)
        w_ = dWw[m]
        print(f"    {a:4d}..{b:3d}  {(Lum[m] * w_).sum() / w_.sum():.5f}  {(rp[m] * w_).sum() / w_.sum():.5f}  {(rr[m] * w_).sum() / w_.sum():.5f}")
np.save(PANO.replace(".npz", "_ana.npy"), np.array([o[3:] for o in out]))
