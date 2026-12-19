"""Light pass 39: haze decomposition of a cmp37 band (far wall, ceiling, floor bands), runtime against the path trace.
Per pixel of the PT's band mask (cmp37's masks):
  PT  : in-scatter Lin = Volume Direct + Volume Indirect (day); surface S = (day - Lin) / T_pt, T_pt along the camera
        ray through the PT's haze (light_pass.py add_haze: layers 0.01 m - layerSplit, layerSplit - top; extinction
        per Cycles = density x scatter colour + density x (1 - absorption colour); absorption colour from --pt-abs).
  RT  : S = bare_f0_nohaze; Lin = bare_f0 - T_rt x S, T_rt by the runtime's own march (lit.ts hazeFogNode: 6 midpoint
        steps, smoothstep heightFalloff, top_ft).
Glass fix as cmp37 on both RT captures. Luminance: photo1914 orthochromatic weights.
  python haze39.py <ptdir> <rtdir> VIEW [VIEW ...] [--pt-abs 0.8] [--band "far wall"]
"""
import json, math, os, sys
import numpy as np
import OpenImageIO as oiio

ROOT = os.getcwd()
a = sys.argv[1:]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
PT_ABS = float(opt("--pt-abs", "0.8"))
BANDS = opt("--band", "far wall,ceiling,floor near,floor mid,floor far").split(",")
pos = [x for i, x in enumerate(a) if not x.startswith("--") and (i == 0 or not a[i - 1].startswith("--"))]
PTD, RTD, VIEWS = pos[0], pos[1], pos[2:]
P = json.load(open(os.path.join(ROOT, "world/src/photo1914.params.json")))
ORTHO = np.array(P["orthochromaticResponse"]["weights_linearRGB"])
H = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))["haze"]
FT = 0.3048


def colour_map():
    c = P["colourPreview"]["displayCurve"]
    s = c["white"]["displaySrgb"]
    m2 = s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4
    mg = c["midGrey"]
    aa = (1 / mg["displayLinear"] - 1 / m2) / (1 / mg["x"] - 1 / c["white"]["x"])
    b = 1 / mg["displayLinear"] - aa / mg["x"]
    return 1 / aa, aa / b


GAIN, SHOULDER = colour_map()
srgb_dec = lambda v: np.where(v <= 0.04045, v / 12.92, np.power((v + 0.055) / 1.055, 2.4))


def load_png(p):
    i = oiio.ImageInput.open(p); s = i.spec()
    px = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3]; i.close()
    return px.astype(np.float64) / 255.0


def inv(img, ex):
    m = np.minimum(srgb_dec(img), 0.999)
    return m / (GAIN - m / SHOULDER) / ex


def down(x, h, w):
    Hh, Ww = x.shape[:2]
    ys = (np.arange(h) + 0.5) * Hh / h; xs = (np.arange(w) + 0.5) * Ww / w
    o = 0
    for dy in (-0.25, 0.25):
        for dx in (-0.25, 0.25):
            yi = np.clip((ys + dy * Hh / h).astype(int), 0, Hh - 1); xi = np.clip((xs + dx * Ww / w).astype(int), 0, Ww - 1)
            o = o + x[yi][:, xi]
    return o / 4


def sig_rt(zm):
    yft = zm / FT
    t = np.clip((yft - H["heightFalloff"]["from_ft"]) / (H["heightFalloff"]["to_ft"] - H["heightFalloff"]["from_ft"]), 0, 1)
    s = H["extinction_per_m"]["floor"] + (H["extinction_per_m"]["roof"] - H["extinction_per_m"]["floor"]) * t * t * (3 - 2 * t)
    return np.where(yft > H["top_ft"], 0, s)


def sig_pt(zm):
    sc = float(np.dot(ORTHO, H["color_linear"]))
    k = H["singleScatterAlbedo"] * sc + (1 - H["singleScatterAlbedo"]) * (1 - PT_ABS)
    s = np.where(zm < H["layerSplit_ft"] * FT, H["extinction_per_m"]["floor"], H["extinction_per_m"]["roof"])
    return np.where((zm > 0.01) & (zm < H["top_ft"] * FT), s * k, 0)


def tau(cam, Pp, sig, n):
    d = np.linalg.norm(Pp - cam, axis=-1)
    t = 0
    for i in range(n):
        z = cam[2] + (Pp[..., 2] - cam[2]) * (i + 0.5) / n
        t = t + sig(z) * d / n
    return t


out = {}
for view in VIEWS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    h, w = day["Combined_R"].shape
    g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
    pt = g3("Combined"); vol = g3("Volume Direct") + g3("Volume Indirect")
    gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
    cam = day["cam"]; Pp = gx("Position"); Nn = gx("Normal"); mi = day["Material Index_X"]
    valid = np.abs(Pp).sum(-1) > 1e-6
    dist = np.linalg.norm(Pp - cam, axis=-1)
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
    masks = {nm: floor & (dist >= lo) & (dist < hi) for nm, lo, hi in (("floor near", 2, 6), ("floor mid", 6, 15), ("floor far", 15, 40))}
    masks["far wall"] = valid & ~floor & (np.abs(Nn[..., 2]) < 0.3) & (dist >= 25) & (Pp[..., 2] < 6.0)
    masks["ceiling"] = valid & (Pp[..., 2] > 3.0)
    rj = json.load(open(os.path.join(RTD, f"{view}.json"))); ex = rj["exposure"]
    cap = {k: inv(load_png(os.path.join(RTD, f"{view}_{k}.png")), ex) for k in ("bare_f0", "bare_f0_nohaze")}
    g16p, g32p = os.path.join(RTD, f"{view}_bare_f0_glass16.png"), os.path.join(RTD, f"{view}_bare_f0_glass32.png")
    if os.path.exists(g16p):
        b16, b32 = load_png(g16p), load_png(g32p)
        gm = np.abs(b16 - b32).max(-1) > 1.5 / 255
        G16, G32 = inv(b16, ex), inv(b32, ex)
        fixed = G32 + 31 * (G16 - G32)
        # glass is unlit by haze in the runtime's captures? the fog applies to it too: the fixed value is the hazed glass
        for k in cap:
            cap[k] = np.where(gm[..., None], fixed, cap[k])
    rt = down(cap["bare_f0"], h, w); rtn = down(cap["bare_f0_nohaze"], h, w)
    Trt = np.exp(-tau(cam, Pp, sig_rt, 6))[..., None]
    Tpt = np.exp(-tau(cam, Pp, sig_pt, 64))[..., None]
    L = lambda x, m: float((x[m] @ ORTHO).mean())
    R = {}
    for nm in BANDS:
        m = masks[nm]
        if not m.any():
            continue
        r = {"n": int(m.sum()), "dist_med": float(np.median(dist[m])), "z_med": float(np.median(Pp[..., 2][m])),
             "pt_total": L(pt, m), "rt_total": L(rt, m),
             "pt_Lin": L(vol, m), "rt_Lin": L(rt - Trt * rtn, m),
             "pt_S": L((pt - vol) / Tpt, m), "rt_S": L(rtn, m),
             "T_pt": float(Tpt[..., 0][m].mean()), "T_rt": float(Trt[..., 0][m].mean())}
        r["ratio_total"] = r["rt_total"] / r["pt_total"]
        r["ratio_Lin"] = r["rt_Lin"] / max(r["pt_Lin"], 1e-12)
        r["ratio_S"] = r["rt_S"] / r["pt_S"]
        r["pt_vol_share"] = r["pt_Lin"] / r["pt_total"]
        r["rt_Lin_share"] = r["rt_Lin"] / r["rt_total"]
        r["rt_share_cmp37"] = 1 - L(rtn, m) / L(rt, m)
        R[nm] = r
    out[view] = R
    print(view)
    for nm, r in R.items():
        print(f"  {nm:10s} n {r['n']:6d} d {r['dist_med']:5.1f} z {r['z_med']:4.1f} | total {r['ratio_total']:.3f} | Lin rt/pt {r['ratio_Lin']:.3f} (pt share {r['pt_vol_share']:.3f}, rt {r['rt_Lin_share']:.3f}, cmp37-def {r['rt_share_cmp37']:.3f}) | S rt/pt {r['ratio_S']:.3f} | T pt {r['T_pt']:.3f} rt {r['T_rt']:.3f}")
if "--json" in a:
    json.dump(out, open(opt("--json", None), "w"), indent=1)

# ---- split of one band by material and by height of the end point (--split BAND)
if "--split" in a:
    band = opt("--split", "far wall")
    view = VIEWS[0]
    idm = json.load(open([os.path.join(PTD, f) for f in os.listdir(PTD) if f.startswith("idmap_")][0]))["material"]
    inv_m = {v: k for k, v in idm.items()}
    m = masks[band]
    Linp = (vol @ ORTHO); Linr = ((rt - Trt * rtn) @ ORTHO)
    mm = mi[m].round().astype(int)
    print(f"split {view} {band}: material, n, Lin pt, Lin rt, ratio, total ratio")
    for v in sorted(set(mm.tolist()), key=lambda v: -(mm == v).sum())[:12]:
        k = m & (np.abs(mi - v) < 0.5)
        print(f"  {inv_m.get(v, v)!s:40s} {k.sum():6d} {Linp[k].mean():.5f} {Linr[k].mean():.5f} {Linr[k].mean() / Linp[k].mean():.3f} {(rt[k] @ ORTHO).mean() / (pt[k] @ ORTHO).mean():.3f}")
    z = Pp[..., 2]
    for lo, hi in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6)):
        k = m & (z >= lo) & (z < hi)
        if k.sum() > 50:
            print(f"  z {lo}-{hi} m n {k.sum():6d} d {np.median(dist[k]):5.1f}  Lin pt {Linp[k].mean():.5f} rt {Linr[k].mean():.5f} ratio {Linr[k].mean() / Linp[k].mean():.3f}; per metre pt {(Linp[k] / dist[k]).mean():.6f} rt {(Linr[k] / dist[k]).mean():.6f}")
    for lo, hi in ((25, 30), (30, 35), (35, 40), (40, 50), (50, 80), (80, 200)):
        k = m & (dist >= lo) & (dist < hi)
        if k.sum() > 50:
            print(f"  d {lo}-{hi} m n {k.sum():6d} z {np.median(z[k]):4.1f}  Lin pt {Linp[k].mean():.5f} rt {Linr[k].mean():.5f} ratio {Linr[k].mean() / Linp[k].mean():.3f}")
if "--xsplit" in a:
    m = masks[opt("--xsplit", "far wall")]
    Linp = (vol @ ORTHO); Linr = ((rt - Trt * rtn) @ ORTHO)
    Xft = Pp[..., 0] / FT; Yft = Pp[..., 1] / FT; z = Pp[..., 2]
    print("camera ft", cam / FT)
    for lo, hi in ((600, 800), (493, 600), (483, 493), (427, 483), (268, 427), (-500, 268)):
        for zl, zh in ((0, 2.4), (2.4, 6)):
            k = m & (Xft >= lo) & (Xft < hi) & (z >= zl) & (z < zh)
            if k.sum() > 30:
                print(f"  X {lo:4d}-{hi:4d} ft z {zl}-{zh} m: n {k.sum():6d} d {np.median(dist[k]):6.1f} Y {np.median(Yft[k]):6.1f} Lin pt {Linp[k].mean():.5f} rt {Linr[k].mean():.5f} ratio {Linr[k].mean() / Linp[k].mean():.3f} | Lin share pt {Linp[k].sum() / Linp[m].sum():.3f}")
