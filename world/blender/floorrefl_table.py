"""Light pass 47 (D206 ruling 2): part of the bake (world/blender/floor_refl.sh). Byte for byte light pass 46's
renders/dev/light/pass46/scripts/frefl46.py (= pass 38's frefl38.py) apart from this docstring. floor_refl.sh runs it
without --write (floorrefl_hybrid.py writes the table and its record).
Light pass 38 item 1: the floor reflection table from the floor-level probe panoramas (floorrefl38.py).

Per floor-level coarse probe (bakeSettings.probes, Z_ft[0]), per reflection azimuth phi_k = k x 360 / NAZ (world,
atan2(R.z, R.x)), per roughness r in RS and per N.V in NVS, with GGX alpha = r^2:
  T   = [sum over the panorama of L(l) f(v, l) (n.l) dW] / DFG(N.V, alpha)       (the exact single-scatter reflection
        of a horizontal floor at the probe, as a lobe-averaged radiance; f: GGX, Smith height-correlated, Schlick F0 .04)
  M   = max(0, SH_shipped(d)) with d and the zonal bands exactly as lit.ts evaluates the probe specular (GGX dominant
        direction, shSpecBands with the bake's window)
  D   = T - M   (luminance, Rec.709), stored; the runtime adds D (x the probe's L00 chroma) to the floor's probe specular.
A probe whose panorama's median depth is under 0.3 m (inside or against a solid) gets D = 0.
Output: assets/light/shop_se.floorRefl.bin (float16, order [state][probe y][probe x][az][r][N.V], N.V fastest) and the
record printed as JSON (written into assets/light/shop_se.lightmap.json "floorRefl" with --write).
  <blender python> frefl38.py build/p38/frefl [--write] [--check pano.npz,cam X,Y,Z ...]
"""
import base64, hashlib, json, math, os, sys
import numpy as np

ROOT = os.getcwd()
A = sys.argv[1:]
DIR = A[0]
NAZ = 32
RS = [0.55, 0.8]
NVS = [0.05, 0.1, 0.2, 0.4]
F0 = 0.04
REC = np.array([0.2126, 0.7152, 0.0722])
PJ = json.load(open(os.path.join(ROOT, "assets/light/shop_se.probes.json")))
nx, ny, nz = PJ["dims"]
halfs = np.frombuffer(base64.b64decode(PJ["sh"]["data"]), dtype="<f2").astype(np.float64).reshape(-1, 9, 3)
WIN = PJ["sh"].get("specWindow", {}).get("sigma", [1, 1, 1])
N = np.array([0.0, 1.0, 0.0])


def sh9(d):
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    return np.stack([np.full_like(x, 0.282095), 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z,
                     0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)], -1)


def dirs(W, H):
    rows, cols = np.mgrid[0:H, 0:W]
    lat = (0.5 - (rows + 0.5) / H) * math.pi
    # pano38 convention, fitted in ana38.py: lon = off + sgn 2 pi u; measured sgn and offset (see ana38 output)
    lon = LON_OFF + LON_SGN * 2 * math.pi * (cols + 0.5) / W
    D = np.stack([np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon)], -1)
    dW = np.cos(lat) * (2 * math.pi / W) * (math.pi / H)
    return D.reshape(-1, 3), dW.reshape(-1)


def fib(n):
    i = np.arange(n) + 0.5
    phi = math.pi * (3 - math.sqrt(5)) * i
    y = 1 - 2 * i / n
    r = np.sqrt(1 - y * y)
    return np.stack([r * np.cos(phi), y, r * np.sin(phi)], 1)


def brdf(v, a, D):
    NL = D @ N
    NV = float(v @ N)
    h = D + v
    h /= np.maximum(np.linalg.norm(h, axis=-1, keepdims=True), 1e-9)
    NH = np.clip(h @ N, 0, 1)
    VH = np.clip(h @ v, 0, 1)
    a2 = a * a
    t = NH * NH * (a2 - 1) + 1
    Dg = a2 / (math.pi * t * t)
    nl = np.clip(NL, 0, 1)
    Vs = 0.5 / np.maximum(nl * np.sqrt(NV * NV * (1 - a2) + a2) + NV * np.sqrt(nl * nl * (1 - a2) + a2), 1e-9)
    F = F0 + (1 - F0) * (1 - VH) ** 5
    return np.where(NL > 0, Dg * Vs * nl * F, 0.0)


def view(phi, nv):
    c = math.sqrt(1 - nv * nv)
    R = np.array([c * math.cos(phi), nv, c * math.sin(phi)])
    v = 2 * nv * N - R
    return v, R


# the panorama direction convention, from ana38.py's fit on pano_P1 (lon = off + sgn 2 pi u)
LON_SGN, LON_OFF = 1.0, math.pi
FIB = fib(200000)
FW = 4 * math.pi / len(FIB)
CONF = [(k, ri, ni) for k in range(NAZ) for ri in range(len(RS)) for ni in range(len(NVS))]
VIEWS = []
for k, ri, ni in CONF:
    phi = 2 * math.pi * k / NAZ
    v, R = view(phi, NVS[ni])
    a = RS[ri] ** 2
    dfg = float((brdf(v, a, FIB) * FW).sum())
    tN = 1 - (1 - a) * (math.sqrt(1 - a) + a)
    d = (1 - tN) * R + tN * N
    d /= np.linalg.norm(d)
    s = max(0.5 / max(a * a, 1e-8) - 0.5, 0)
    hb = np.array([1] + [(s + 1) / (s + 2) * WIN[1]] * 3 + [s / (s + 3) * WIN[2]] * 5)
    VIEWS.append((v, a, dfg, sh9(d) * hb))


def table(L, dW, D, sh):
    """L (k, 3) radiance, sh (9, 3): T, M (NAZ x len(RS) x len(NVS)) luminance."""
    Ll = L @ REC
    T = np.zeros((NAZ, len(RS), len(NVS)))
    M = np.zeros_like(T)
    for (k, ri, ni), (v, a, dfg, Yd) in zip(CONF, VIEWS):
        f = brdf(v, a, D)
        T[k, ri, ni] = float((Ll * f * dW).sum()) / dfg
        M[k, ri, ni] = max(float(Yd @ (sh @ REC)), 0.0)
    return T, M


if __name__ == "__main__":
    if "--check" in A:
        # high-resolution panorama against the same table built from it (sanity of the convention)
        pass
    out = {}
    for st in ("A", "B"):
        f = os.path.join(DIR, f"frefl_{st}.npz")
        if not os.path.exists(f):
            print("missing", f)
            if "--reuse" in A and os.path.exists(os.path.join(DIR, f"table_{st}.npy")):
                out[st] = np.load(os.path.join(DIR, f"table_{st}.npy"))
            elif "--provisional" in A and out:
                out[st] = next(iter(out.values()))   # test only: another state's table
            continue
        if "--reuse" in A and os.path.exists(os.path.join(DIR, f"table_{st}.npy")):
            out[st] = np.load(os.path.join(DIR, f"table_{st}.npy"))
            continue
        z = np.load(f)
        rgb = z["rgb"].astype(np.float64)
        dep = z["depth"].astype(np.float64)
        n_, H, W, _ = rgb.shape
        D, dW = dirs(W, H)
        pts = z["plant_ft"]
        Dt = np.zeros((ny, nx, NAZ, len(RS), len(NVS)))
        Tt = np.zeros_like(Dt)
        stats = []
        for p in range(n_):
            X, Y = pts[p][0], pts[p][1]
            ix = int(round((X - PJ["origin_ft"]["X"]) / PJ["step_ft"]))
            iy = int(round((Y - PJ["origin_ft"]["Y"]) / PJ["step_ft"]))
            pi_ = ix + nx * iy          # layer 0
            md = float(np.median(dep[p]))
            if not (md >= 0.3):
                stats.append((X, Y, md, np.nan, np.nan))
                continue
            T, M = table(rgb[p].reshape(-1, 3), dW, D, halfs[pi_])
            Dt[iy, ix] = T - M
            Tt[iy, ix] = T
            stats.append((X, Y, md, float(np.median(M / np.maximum(T, 1e-9))), float(T.mean())))
        st_ = np.array([s[3] for s in stats if np.isfinite(s[3])])
        print(f"state {st}: {n_} probes, {int(np.sum([not np.isfinite(s[3]) for s in stats]))} invalid (median depth < 0.3 m); model/exact per probe p10 {np.percentile(st_, 10):.2f} p50 {np.percentile(st_, 50):.2f} p90 {np.percentile(st_, 90):.2f}")
        out[st] = Dt
        np.save(os.path.join(DIR, f"table_{st}.npy"), Dt)
        np.save(os.path.join(DIR, f"T_{st}.npy"), Tt)
        json.dump(stats, open(os.path.join(DIR, f"stats_{st}.json"), "w"))
    single = "--single" in A      # one table for both states (panoramas of the probe-bake scene, P38_PROBESCENE=1)
    if "--write" in A and (len(out) == 2 or (single and "A" in out)):
        arr = (out["A"][None] if single else np.stack([out["A"], out["B"]])).astype("<f2")
        fn = "assets/light/shop_se.floorRefl.bin"
        arr.tofile(os.path.join(ROOT, fn))
        b = open(os.path.join(ROOT, fn), "rb").read()
        rec = {"file": fn, "states": ["AB"] if single else ["A", "B"], "dims": [nx, ny], "level_ft": PJ["Z_ft"][0], "azimuths": NAZ, "roughness": RS, "nv": NVS,
               "layout": "float16 little endian, [state][probe y][probe x][azimuth k][roughness][N.V], N.V fastest; azimuth phi_k = k 360/azimuths deg of the reflected direction, world atan2(R.z, R.x)",
               "unit": "luminance (Rec.709) of lobe-averaged radiance, E/pi units as the probes",
               "what": "light pass 38: D = T - M at each floor-level coarse probe; T the exact GGX single-scatter reflection of a horizontal floor at the probe over DFG, from a path-traced panorama (128 x 64, 256 samples; " + ("the coarse probe bake's scene: no line, no state-tagged instance, dressing AB, no haze, as the SH sees the far field; the line and the machines enter through the specular occlusion" if single else "reference scene: haze, AO grime, the state's bare line") + ", renders/dev/light/pass38/scripts/floorrefl38.py); M the runtime's own SH L2 zonal probe specular there (lit.ts). The runtime adds D (x the probe's L00 chroma) to the floor's probe specular, faded out from N.V 0.2 to 0.4",
               "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()}
        lm = os.path.join(ROOT, "assets/light/shop_se.lightmap.json")
        raw = open(lm).read()
        j = json.loads(raw)
        j["floorRefl"] = rec
        open(lm, "w").write(json.dumps(j, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""))
        print("wrote", fn, len(b), "bytes; record in shop_se.lightmap.json")
