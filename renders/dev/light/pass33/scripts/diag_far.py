"""Light pass 33 step C diagnosis: what is the far field (non-floor surfaces 30 m and more from the
camera) of R111, W02, R004, W04, and where does the runtime's excess come from?

For each runtime capture cell (build/p33/rt.ts grid, 160 columns) whose path-trace pixel is far field:
  path trace (seed mean): material, object, position, normal, irradiance E/pi (diffuse direct +
    indirect, luminance), diffuse radiance;
  runtime: lightmapped (decoded bake present) or probe-lit, diffuse radiance (specular off, GTAO off),
    hit point (geometric agreement with the path trace's point);
  coarse probe: the SH irradiance E/pi at the PATH TRACE's point along its normal (trilinear, as
    lit.ts coarseSH + probeIrr, max(0)), the distance to the nearest probe and to the nearest
    probe that is below the point's height band, the point's height.
Tables by kind, material, height band and distance to the nearest probe; ratios are ratios of means.
  RTDIR=<dir with rt/<view>.json> P33_REF=<ref dir> <blender python> build/p33/diag_far.py R111 W02 R004 W04 > out.txt
"""
import base64
import json
import os
import sys
from collections import defaultdict

import numpy as np

ROOT = os.getcwd()
REF = os.environ.get("P33_REF", "build/p33/ref")
RTDIR = os.environ["RTDIR"]
PROBES = os.environ.get("PROBES", "assets/light/shop_se.probes.json")
W = np.array([0.2126, 0.7152, 0.0722])
FT = 0.3048
Y0, Y1, Y2A, Y2B, Y2C = 0.282095, 0.488603, 1.092548, 0.315392, 0.546274

pr = json.load(open(os.path.join(ROOT, PROBES)))
nx, ny, nz = pr["dims"]
ox, oy, st = pr["origin_ft"]["X"], pr["origin_ft"]["Y"], pr["step_ft"]
ZL = np.array(pr["Z_ft"], float)
sh = np.frombuffer(base64.b64decode(pr["sh"]["data"] if isinstance(pr["sh"], dict) and "data" in pr["sh"] else pr["sh"]), dtype="<f2").astype(np.float64)
sh = sh.reshape(nz, ny, nx, 9, 3)
SHL = (sh * W).sum(-1)  # luminance coefficients [z, y, x, 9]
PX = ox + st * np.arange(nx)
PY = oy + st * np.arange(ny)


def tri(X, Y, Z):
    """trilinear SH luminance coefficients at plant feet (X, Y, Z) like the runtime texture fetch."""
    fx = np.clip((X - ox) / st, 0, nx - 1)
    fy = np.clip((Y - oy) / st, 0, ny - 1)
    fz = np.zeros_like(Z)
    for k in range(nz - 1):
        fz += np.clip((Z - ZL[k]) / (ZL[k + 1] - ZL[k]), 0, 1)
    i0, j0, k0 = np.floor(fx).astype(int), np.floor(fy).astype(int), np.floor(fz).astype(int)
    i1, j1, k1 = np.minimum(i0 + 1, nx - 1), np.minimum(j0 + 1, ny - 1), np.minimum(k0 + 1, nz - 1)
    a, b, c = (fx - i0)[:, None], (fy - j0)[:, None], (fz - k0)[:, None]
    out = 0
    for kk, wc in ((k0, 1 - c), (k1, c)):
        for jj, wb in ((j0, 1 - b), (j1, b)):
            for ii, wa in ((i0, 1 - a), (i1, a)):
                out = out + SHL[kk, jj, ii] * wa * wb * wc
    return out


def sh_irr(c, n):
    """E/pi along world normal n (cosine convolution 1, 2/3, 1/4), max(0)."""
    x, y, z = n[:, 0], n[:, 1], n[:, 2]
    b1 = (c[:, 1] * y + c[:, 2] * z + c[:, 3] * x) * Y1
    b2 = (c[:, 4] * x * y + c[:, 5] * y * z + c[:, 7] * x * z) * Y2A + c[:, 6] * (3 * z * z - 1) * Y2B + c[:, 8] * (x * x - y * y) * Y2C
    return np.maximum(c[:, 0] * Y0 + b1 * 2 / 3 + b2 / 4, 0)


def nearest_probe(X, Y, Z):
    dx = np.abs(((X - ox) / st) - np.round(np.clip((X - ox) / st, 0, nx - 1))) * st
    dx = np.where((X < PX[0]) | (X > PX[-1]), np.minimum(np.abs(X - PX[0]), np.abs(X - PX[-1])), dx)
    dy = np.abs(((Y - oy) / st) - np.round(np.clip((Y - oy) / st, 0, ny - 1))) * st
    dy = np.where((Y < PY[0]) | (Y > PY[-1]), np.minimum(np.abs(Y - PY[0]), np.abs(Y - PY[-1])), dy)
    dz = np.min(np.abs(Z[:, None] - ZL[None, :]), axis=1)
    return np.sqrt(dx * dx + dy * dy + dz * dz), np.sqrt(dx * dx + dy * dy)


imap = json.load(open(os.path.join(REF, "index_map.json")))
MAT = {int(k): v for k, v in imap["materials"].items()}
OBJ = {int(k): v for k, v in imap["objects"].items()}


def objclass(name):
    n = name.split("#")[0].split(".0")[0]
    return n[:48]


def rmean(a):
    return float(np.mean(a)) if len(a) else float("nan")


res = {}
for view in sys.argv[1:]:
    seeds = sorted(int(f.split("_s")[1].split(".")[0]) for f in os.listdir(REF) if f.startswith(f"ref_{view}_s") and f.endswith(".npz"))
    D = [np.load(os.path.join(REF, f"ref_{view}_s{s}.npz")) for s in seeds]
    d0 = D[0]
    h, w = d0["Combined_R"].shape
    cam = d0["cam"]
    P = np.stack([d0["Position_X"], d0["Position_Y"], d0["Position_Z"]], -1)
    N = np.stack([d0["Normal_X"], d0["Normal_Y"], d0["Normal_Z"]], -1)
    valid = np.abs(P).sum(-1) > 1e-6
    mi = np.rint(d0["Material Index_X"]).astype(int)
    oi = np.rint(d0["Object Index_X"]).astype(int)
    floor = (mi == 1) & (np.abs(P[..., 2]) < 0.15) & valid
    dist = np.linalg.norm(P - cam, axis=-1)
    irr = np.mean([sum(W[i] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB")) for d in D], 0)
    dif = np.mean([sum(W[i] * d[f"Diffuse Color_{c}"] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB")) for d in D], 0)
    alb = sum(W[i] * d0[f"Diffuse Color_{c}"] for i, c in enumerate("RGB"))
    glo = np.mean([sum(W[i] * d[f"Glossy Color_{c}"] * (d[f"Glossy Direct_{c}"] + d[f"Glossy Indirect_{c}"]) for i, c in enumerate("RGB")) for d in D], 0)
    em = np.mean([sum(W[i] * d[f"Emission_{c}"] for i, c in enumerate("RGB")) for d in D], 0)
    # emitter mask: the path trace's Emission pass (lamp globes, glazing panes) over a 5 x 5 pixel
    # neighbourhood (the pixel filter spreads a lit globe into its neighbours)
    from numpy.lib.stride_tricks import sliding_window_view as swv
    emx = swv(np.pad(em, 2, mode="edge"), (5, 5)).max(axis=(-1, -2))
    far_px = valid & ~floor & (dist >= 30.0)
    rt = json.load(open(os.path.join(RTDIR, f"{view}.json")))
    rows = []
    for cell in rt["cells"]:
        px, py = min(int(cell["fx"] * w), w - 1), min(int(cell["fy"] * h), h - 1)
        if not far_px[py, px]:
            continue
        p = P[py, px]
        rp = cell.get("p")
        # runtime point in plant metres: world (x, y, z) -> plant (X = x, Y = -z, Z = y)
        geo = float(np.linalg.norm(np.array([rp[0], -rp[2], rp[1]]) - p)) if rp else float("nan")
        rows.append(dict(px=px, py=py, X=p[0] / FT, Y=p[1] / FT, Z=p[2] / FT, n=N[py, px], dist=float(dist[py, px]),
                         mat=MAT.get(int(mi[py, px]), f"#{mi[py, px]}"), obj=objclass(OBJ.get(int(oi[py, px]), f"#{oi[py, px]}")),
                         pt_em=float(emx[py, px]), pt_irr=float(irr[py, px]), pt_dif=float(dif[py, px]), pt_glo=float(glo[py, px]), pt_alb=float(alb[py, px]),
                         rt_kind="lightmapped" if cell["bakedL"] is not None else ("probe" if cell["mat"] else "none"),
                         rt_mat=cell["mat"], rt_dif=cell["nospec_nogtao"], rt_dif_nokey=cell.get("nospec_nokey_nogtao", float("nan")), rt_tot_nokey=cell.get("base_nokey_nogtao", float("nan")), rt_tot=cell["base_nogtao"], rt_dif_gtao=cell["nospec"], rt_bake=cell["bakedL"], rt_alb=cell["albedo"], geo=geo))
    if not rows:
        print(f"== {view}: no far-field cells")
        continue
    X = np.array([r["X"] for r in rows]); Y = np.array([r["Y"] for r in rows]); Z = np.array([r["Z"] for r in rows])
    n = np.array([r["n"] for r in rows])
    nw = np.stack([n[:, 0], n[:, 2], -n[:, 1]], -1)  # plant normal -> world (x, y up, z = -Y)
    pirr = sh_irr(tri(X, Y, Z), nw)
    dn, dxy = nearest_probe(X, Y, Z)
    for r, a, b, c in zip(rows, pirr, dn, dxy):
        r["probe_irr"], r["dprobe_ft"], r["dprobe_xy_ft"] = float(a), float(b), float(c)
    tot_pt = sum(r["pt_dif"] for r in rows); tot_rt = sum(r["rt_dif"] for r in rows)
    print(f"\n== {view}: far-field cells {len(rows)} (path-trace far-field pixels {int(far_px.sum())}); diffuse RT(no GTAO)/PT over these cells {tot_rt / tot_pt:.2f}")
    print(f"   runtime point within 0.3 m of the path-trace point: {np.mean([r['geo'] < 0.3 for r in rows]):.2f}; within 1 m: {np.mean([r['geo'] < 1.0 for r in rows]):.2f}")

    def table(title, key, sub=None, top=None):
        sub = rows if sub is None else sub
        g = defaultdict(list)
        for r in sub:
            g[key(r)].append(r)
        items = sorted(g.items(), key=lambda kv: -sum(x["rt_dif"] for x in kv[1]))
        print(f"  -- {title}: key | cells | share of RT far diffuse | PT diffuse | RT diffuse | RT/PT | PT irr | probe irr at PT point (SH) | probe/PT | RT irr (diff/albedo) | geo<0.3m")
        for k, v in items[:top]:
            ptd = rmean([x["pt_dif"] for x in v]); rtd = rmean([x["rt_dif"] for x in v])
            pti = rmean([x["pt_irr"] for x in v]); pbi = rmean([x["probe_irr"] for x in v])
            rti = rmean([x["rt_dif"] / max(x["rt_alb"], 1e-4) for x in v])
            print(f"     {str(k):48s} {len(v):5d} {sum(x['rt_dif'] for x in v) / tot_rt:6.3f} {ptd:.2e} {rtd:.2e} {rtd / max(ptd, 1e-12):6.2f} {pti:.4f} {pbi:.4f} {pbi / max(pti, 1e-9):6.2f} {rti:.4f} {np.mean([x['geo'] < 0.3 for x in v]):.2f}")
        return g

    GLASS = ("glass", "lamp_glass")
    isem = lambda r: r["pt_em"] > 1e-5 or any(g in (r["rt_mat"] or "") for g in GLASS)
    table("by emitter (path-trace emission in 5x5 px, or runtime glass)", lambda r: "emitter" if isem(r) else "non-emitting")
    ne = [r for r in rows if not isem(r)]
    tp, tr = sum(r["pt_dif"] for r in ne), sum(r["rt_dif"] for r in ne)
    print(f"   NON-EMITTING far field: cells {len(ne)}, diffuse RT(no GTAO)/PT {tr / tp:.2f}; probe SH at PT point / PT irradiance {rmean([r['probe_irr'] for r in ne]) / rmean([r['pt_irr'] for r in ne]):.2f}")
    rows_all, rows = rows, ne
    table("non-emitting, by runtime kind", lambda r: r["rt_kind"])
    for kind in ("lightmapped", "probe", None):
        sub = [r for r in ne if kind is None or r["rt_kind"] == kind]
        if not sub:
            continue
        ptd = sum(r["pt_dif"] for r in sub); rtd = sum(r["rt_dif"] for r in sub); rtk = sum(r["rt_dif_nokey"] for r in sub)
        ptt = sum(r["pt_dif"] + r["pt_glo"] for r in sub); rtt = sum(r["rt_tot"] for r in sub); rttk = sum(r["rt_tot_nokey"] for r in sub)
        print(f"   KEY TEST non-emitting {kind or 'all'}: cells {len(sub)}; RT 'specular off' / PT diffuse: key on {rtd / ptd:.2f}, key off {rtk / ptd:.2f}; RT total / PT diffuse+glossy: key on {rtt / ptt:.2f}, key off {rttk / ptt:.2f}")
    table("by path-trace material (top 12)", lambda r: r["mat"], top=12)
    table("by path-trace object class (top 12)", lambda r: r["obj"], top=12)
    pl = [r for r in rows if r["rt_kind"] == "probe"]
    lm = [r for r in rows if r["rt_kind"] == "lightmapped"]
    hb = lambda r: ("Z<3ft" if r["Z"] < 3 else "Z 3-6" if r["Z"] < 6 else "Z 6-10" if r["Z"] < 10 else "Z 10-14" if r["Z"] < 14 else "Z>=14")
    db = lambda r: ("d<3ft" if r["dprobe_ft"] < 3 else "d 3-6" if r["dprobe_ft"] < 6 else "d 6-10" if r["dprobe_ft"] < 10 else "d>=10")
    if pl:
        table("probe-lit cells by height", hb, pl)
        table("probe-lit cells by 3-D distance to the nearest coarse probe", db, pl)
        table("probe-lit cells by normal (up / side / down)", lambda r: "up" if r["n"][2] > 0.5 else ("down" if r["n"][2] < -0.5 else "side"), pl)
        table("probe-lit cells by runtime material (top 10)", lambda r: r["rt_mat"], pl, top=10)
    if lm:
        table("lightmapped cells by height", hb, lm)
        table("lightmapped cells by runtime material (top 8)", lambda r: r["rt_mat"], lm, top=8)
        bk = rmean([x["rt_bake"] for x in lm]); pti = rmean([x["pt_irr"] for x in lm])
        print(f"  lightmapped: decoded bake E/pi {bk:.4f} against path-trace irradiance {pti:.4f} (x{bk / max(pti, 1e-9):.2f})")
    res[view] = rows_all
json.dump({v: [{k: (x.tolist() if hasattr(x, "tolist") else x) for k, x in r.items()} for r in rows] for v, rows in res.items()},
          open(os.environ.get("OUTJ", "build/p33/diag_far.json"), "w"))
