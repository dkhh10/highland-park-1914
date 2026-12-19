"""Light pass 44: offline prototype of the reflection-visibility channel, combined with the runtime's floor specular as
the runtime would, then with pass 42's open-floor table fade; near / mid floor bands against the path trace (near42's
bins: total day RT/PT, orthochromatic, floor 2-6 m and 6-15 m).

Runtime captures (rt37.ts, diag build of this branch, RT42_SHOTS): bare_f0 (main), bare_f0_nospec (no floor specular),
s0 (lineOcc 0, table fade forced closed = main's fade, no line occlusion), s1 (lineOcc 0, fade forced open), pf (pass 42
patch: fade chosen by the floor-line occlusion factor). With S0 = s0 - nospec, S1 = s1 - nospec and a per-pixel factor
f (1 outside the rect), the table term is linear in the fade choice, so the runtime's floor specular for any f is
    spec(f) = (S0 + o (S1 - S0)) x f,   o = the fade choice (0 main, f with the open fade)
Variants: main (check: f = AO), patch (check: o = f = AO), channel only (o = 0, f = V), channel + open fade (o = f = V).
V from the vis grid (vis44.py) at the pixel, evaluated with the runtime formula, multi-bounce lift (Jimenez et al.
2016 fit) with the measured mean albedo of the hit triangles; 'exact' = the pixel's own direction (vis44 exact_*).

  <blender python> -I proto44.py <ptdir> <rtdir> <visdir> <out.json> VIEW:STATE [...]
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0]
A = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(compile(src, "cmp37.py", "exec"))
PTD, RTD, VISD, OUTJ = A[0], A[1], A[2], A[3]
VIEWS = [v.split(":") for v in A[4:]]
FT = 0.3048
SH = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
FV = json.load(open(os.path.join(ROOT, "world/lighting/floor_vis.json")))["floorLineVis"]
FL = SH["bakeSettings"]["atlases"]["floorLine"]
X0, X1 = FV["X_ft"]
Y0, Y1 = FV["Y_ft"]
EDGE = FL["edgeBlend_ft"]
RHO_ENV = os.environ.get("P44_RHO")
NV_LOWMID = [float(x) for x in os.environ.get("P44_NVLM", "0.3,0.45").split(",")]
NV_TOP = [float(x) for x in os.environ.get("P44_NVTOP", "0.6,0.8").split(",")]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bilin(img, X, Y):
    """img (H, W) rows from the rect's south edge; texel centres; X, Y in ft."""
    H, W = img.shape[:2]
    u = (X - X0) / (X1 - X0) * W - 0.5
    v = (Y - Y0) / (Y1 - Y0) * H - 0.5
    i0 = np.clip(np.floor(u).astype(int), 0, W - 1)
    j0 = np.clip(np.floor(v).astype(int), 0, H - 1)
    i1, j1 = np.clip(i0 + 1, 0, W - 1), np.clip(j0 + 1, 0, H - 1)
    fu, fv = np.clip(u - np.floor(u), 0, 1), np.clip(v - np.floor(v), 0, 1)
    if img.ndim == 3:
        fu, fv = fu[..., None], fv[..., None]
    return (img[j0, i0] * (1 - fu) * (1 - fv) + img[j0, i1] * fu * (1 - fv) + img[j1, i0] * (1 - fu) * fv + img[j1, i1] * fu * fv)


def mb(v, rho):
    a, b, c = 2.0404 * rho - 0.3324, -4.7951 * rho + 0.6417, 2.7552 * rho + 0.6903
    return np.maximum(v, ((v * a + b) * v + c) * v)


def load_ao(st):
    i = oiio.ImageInput.open(os.path.join(ROOT, f"assets/light/shop_se.floorLine_{st}.lm.webp"))
    s = i.spec()
    px = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)
    i.close()
    return px[::-1, :, 3].astype(np.float64) / 255.0     # rows from the south edge (flipY)


def ao_at(ao, X, Y):
    """floor-line AO with the atlas's own rect (floorLine X_ft / Y_ft, 1024 x 384)."""
    H, W = ao.shape
    fx0, fx1 = FL["X_ft"]
    fy0, fy1 = FL["Y_ft"]
    u = np.clip(((X - fx0) / (fx1 - fx0) * W - 0.5), 0, W - 1)
    v = np.clip(((Y - fy0) / (fy1 - fy0) * H - 0.5), 0, H - 1)
    i0, j0 = np.floor(u).astype(int), np.floor(v).astype(int)
    i1, j1 = np.minimum(i0 + 1, W - 1), np.minimum(j0 + 1, H - 1)
    fu, fv = u - i0, v - j0
    return ao[j0, i0] * (1 - fu) * (1 - fv) + ao[j0, i1] * fu * (1 - fv) + ao[j1, i0] * (1 - fu) * fv + ao[j1, i1] * fu * fv


res = {}
for view, st in VIEWS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    h, w = day["Combined_R"].shape
    g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
    cam = day["cam"]
    P_ = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1).astype(np.float64)
    mi = day["Material Index_X"]
    valid = np.abs(P_).sum(-1) > 1e-6
    dist = np.linalg.norm(P_ - cam, axis=-1)
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(P_[..., 2]) < 0.15) & valid
    vv = cam - P_
    vv /= np.maximum(np.linalg.norm(vv, axis=-1, keepdims=True), 1e-9)
    nv = np.clip(vv[..., 2], 0, 1)
    cphi, sphi = -vv[..., 0], -vv[..., 1]
    hl = np.maximum(np.hypot(cphi, sphi), 1e-6)
    cphi, sphi = cphi / hl, sphi / hl
    X, Y = P_[..., 0] / FT, P_[..., 1] / FT
    inside = (X > X0) & (X < X1) & (Y > Y0) & (Y < Y1)
    edge = np.minimum(np.minimum(X - X0, X1 - X), np.minimum(Y - Y0, Y1 - Y))
    wrect = np.where(inside, np.clip(edge / EDGE, 0, 1), 0.0)
    PD = ((g3("Diffuse Direct") + g3("Diffuse Indirect")) * g3("Diffuse Color")) @ ORTHO
    PG = ((g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color")) @ ORTHO
    PT = PD + PG
    ex = json.load(open(os.path.join(RTD, f"{view}.json")))["exposure"]
    c = lambda k: down(inv(load_png(os.path.join(RTD, f"{view}_{k}.png")), ex)[0], h, w) @ ORTHO
    main, ns, s0, s1, pf = c("bare_f0"), c("bare_f0_nospec"), c("s0"), c("s1"), c("pf")
    S0, S1 = s0 - ns, s1 - ns
    ao = ao_at(load_ao(st), X, Y)
    F = 1 + (ao - 1) * wrect
    g = np.load(os.path.join(VISD, f"grid_{st}.npz"))
    reaches = list(g["reaches"])
    rho = float(RHO_ENV) if RHO_ENV else float(g["hitAlb"][0] / max(g["hitAlb"][1], 1))

    def vch(r):
        c0, c1x, c1y = (bilin(g[f"low_{q}_{r}"], X, Y) for q in range(3))
        cm = bilin(g[f"mid_0_{r}"], X, Y)
        vl = np.clip(c0 + c1x * cphi + c1y * sphi, 0, 1)
        vb = vl + (cm - vl) * smoothstep(NV_LOWMID[0], NV_LOWMID[1], nv)
        return vb + (1 - vb) * smoothstep(NV_TOP[0], NV_TOP[1], nv)

    ex_f = os.path.join(VISD, f"exact_{view}.npz")
    vex = None
    if os.path.exists(ex_f):
        e = np.load(ex_f)
        vex = [np.ones((h, w)) for _ in range(e["V"].shape[1])]
        for r in range(e["V"].shape[1]):
            vex[r].ravel()[e["idx"]] = e["V"][:, r]
    variants = {"main": main, "patch": pf,
                "rec_main": ns + S0 * F, "rec_patch": ns + (S0 + F * (S1 - S0)) * F}
    for r, R in enumerate(reaches):
        for lbl, Vr in (("ch", vch(r)),) + ((("ex", vex[r]),) if vex is not None else ()):
            for m_, Vm in (("", Vr), ("_mb", mb(Vr, rho))):
                f = 1 + (Vm - 1) * wrect
                variants[f"{lbl}{R:.2f}{m_}"] = ns + S0 * f
                variants[f"{lbl}{R:.2f}{m_}+fade"] = ns + (S0 + f * (S1 - S0)) * f
                if R == FV["reach_m"] and m_ == "_mb":
                    # sensitivity: the fade chosen by the floor-line AO (pass 42 patch) or fully open, V as the factor
                    variants[f"{lbl}{R:.2f}{m_}+fadeAO"] = ns + (S0 + F * (S1 - S0)) * f
                    variants[f"{lbl}{R:.2f}{m_}+fade1"] = ns + S1 * f
    out = {"rho": rho, "reaches": reaches, "bands": {}}
    near = floor & (dist >= 2) & (dist < 6)
    bins = [("near", near), ("mid", floor & (dist >= 6) & (dist < 15)), ("near in rect", near & (wrect > 0.5)), ("near out rect", near & (wrect <= 0.0))]
    for yb in ((130, 140), (140, 150), (150, 155), (155, 160), (160, 175)):
        bins.append((f"near Y {yb[0]}-{yb[1]}", near & (Y >= yb[0]) & (Y < yb[1])))
    for lbl, m in bins:
        if m.sum() < 30:
            continue
        ptm = PT[m].mean()
        d = {"n": int(m.sum()), "pt_gloss_share": round(float(PG[m].mean() / ptm), 3)}
        for k, v in variants.items():
            d[k] = round(float(v[m].mean() / ptm), 3)
        # diagnosis: the factor on the open-fade specular S1 that the path trace asks for, (PT - nospec) / S1, against
        # the channel's mean V (design reach, multi-bounce) in the same band
        d["need_on_S1"] = round(float((PT[m] - ns[m]).mean() / max(S1[m].mean(), 1e-12)), 3)
        d["need_on_S0"] = round(float((PT[m] - ns[m]).mean() / max(S0[m].mean(), 1e-12)), 3)
        ri_ = reaches.index(FV["reach_m"]) if FV["reach_m"] in reaches else 1
        vm = mb(vch(ri_), rho)
        d["V_mean"] = round(float(vm[m].mean()), 3)
        d["V_mean_specw"] = round(float((vm[m] * S1[m]).sum() / max(S1[m].sum(), 1e-12)), 3)
        d["AO_mean"] = round(float(F[m].mean()), 3)
        out["bands"][lbl] = d
    if vex is not None:
        mm = (wrect > 0.5) & floor & (dist >= 2) & (dist < 15)
        ri = reaches.index(FV["reach_m"]) if FV["reach_m"] in reaches else 1
        a, b = vch(ri)[mm], vex[ri][mm]
        out["chVsExact"] = {"n": int(mm.sum()), "meanCh": round(float(a.mean()), 3), "meanEx": round(float(b.mean()), 3),
                            "mae": round(float(np.abs(a - b).mean()), 3), "corr": round(float(np.corrcoef(a, b)[0, 1]), 3)}
    res[view] = out
    print(f"== {view}:{st} rho {rho:.3f}")
    for lbl, d in out["bands"].items():
        print(f"  {lbl:16s} n {d['n']:6d} gl {d['pt_gloss_share']:.2f} | main {d['main']:.2f} rec {d['rec_main']:.2f} | patch {d['patch']:.2f} rec {d['rec_patch']:.2f} | " +
              " ".join(f"{k} {v:.2f}" for k, v in d.items() if k.startswith(("ch", "ex"))))
    if "chVsExact" in out:
        print("  channel vs exact (rect, 2-15 m):", out["chVsExact"])
json.dump(res, open(OUTJ, "w"), indent=1)
