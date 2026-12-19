"""Light pass 37: cmp34 with the glazing reconstructed where the colour capture clips it (89-93 % of the glass
pixels at byte 255 in R111, R001, W02): rt37.ts captures bare_f0_glass16 and _glass32 (diag glassScale 1/16, 1/32,
exposure held); per full-resolution pixel the glass term is 32 x (G16 - G32) where the two captures differ by more than
one byte in any channel, and every capture takes G32 + 31/32 x that term there (glass is unlit by flash, haze, GTAO and
the probe specular: identical in every capture). Light pass 34: runtime photo mode against a Cycles path trace of the bake scene photographed the same
way. Both sides scene-linear in the bake's unit (overcast zenith 1): the path trace from its EXR passes
(pt34.py), the runtime from colour-mode captures at a held exposure inverted through the colour curve
(rt34.ts). The path trace's own Position / Normal / Material Index passes select the pixels of each band;
the runtime is read at the same pixels (block mean, its capture is 2x the width).

Bands: floor near 2-6 m, mid 6-15 m, far 15-40 m (floor material, z < 0.15 m); far wall (vertical faces,
|n_z| < 0.3, 25 m and beyond, below 6 m); ceiling (everything above 3.0 m: girder underside 10 ft and up);
nearest man's shirt (R111: the path trace's camera-only proxy capsule, front half at 1.0-1.5 m, against
the runtime's shirt cells of the dense pick).

Photo chain applied offline to both sides with the runtime's own rule (photo1914.params.json, mirrors
photo1914ref.ts): orthochromatic luminance x vignette; exposure by the flash dose chain where the view
has flash (thr x 10^subjectWhite_x x pi / flashSubjectE), else the shadow percentile at the threshold;
negative, print fit (1st / 99th percentile, highlight key), paper, print stage of the medium. No grain,
no blur (band means). Percentiles over all pixels (the runtime point-samples 64 x 36).

  <blender python> -I renders/dev/light/pass34/scripts/cmp34.py <ptdir> <rtdir> <photodir> <out.json> VIEW [VIEW ...]
"""
import json
import math
import os
import sys

import numpy as np
import OpenImageIO as oiio

ROOT = os.getcwd()
PTD, RTD, PHD, OUTJ = sys.argv[1:5]
VIEWS = sys.argv[5:]
P = json.load(open(os.path.join(ROOT, "world/src/photo1914.params.json")))
ORTHO = np.array(P["orthochromaticResponse"]["weights_linearRGB"])
REC = np.array([0.2126, 0.7152, 0.0722])


def colour_map():
    c = P["colourPreview"]["displayCurve"]
    s = c["white"]["displaySrgb"]
    m2 = s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4
    mg = c["midGrey"]
    a = (1 / mg["displayLinear"] - 1 / m2) / (1 / mg["x"] - 1 / c["white"]["x"])
    b = 1 / mg["displayLinear"] - a / mg["x"]
    return 1 / a, a / b


GAIN, SHOULDER = colour_map()


def srgb_dec(v):
    return np.where(v <= 0.04045, v / 12.92, np.power((v + 0.055) / 1.055, 2.4))


def srgb_enc(x):
    x = np.clip(x, 0, None)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def load_png(path):
    i = oiio.ImageInput.open(path)
    s = i.spec()
    px = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3]
    i.close()
    return px.astype(np.float64) / 255.0


def inv(img, ex):
    m = srgb_dec(img)
    clip = m >= 0.999
    m = np.minimum(m, 0.999)
    return m / (GAIN - m / SHOULDER) / ex, clip.any(-1)


def down(a, h, w):
    """block mean of a (H, W[, C]) onto (h, w) at the same fractional positions."""
    H, Wd = a.shape[:2]
    ys = (np.arange(h) + 0.5) * H / h
    xs = (np.arange(w) + 0.5) * Wd / w
    out = 0
    for dy in (-0.25, 0.25):
        for dx in (-0.25, 0.25):
            yi = np.clip((ys + dy * H / h).astype(int), 0, H - 1)
            xi = np.clip((xs + dx * Wd / w).astype(int), 0, Wd - 1)
            out = out + a[yi][:, xi]
    return out / 4


# ---- photo chain (photo1914ref.ts) ----
NEG, PAP = P["negative"], P["paper"]
THR = NEG["midIn"] / math.sqrt(NEG["straightLineRatio"])
LL = math.log10(NEG["straightLineRatio"])


def sp(u, w):
    a = u / w
    return w * (np.maximum(a, 0) + np.log1p(np.exp(-np.abs(a))))


def density(E):
    x = np.log10(np.maximum(E, 1e-9) / THR)
    return NEG["gamma"] * (sp(x, NEG["toeWidth_log"]) - sp(x - LL, NEG["shoulderWidth_log"]))


def print_fit(dlo, dhi):
    lo, hi = PAP["scaleBounds_log"]
    hk = PAP["highlightKey"]
    dkey = min(dhi, float(density(np.array(THR * NEG["straightLineRatio"])))) if hk["capAtLatitude"] else dhi
    tk = hk["tKey_toeFraction"] * PAP["toeFraction"]
    lp = min(hi, max(lo, (dkey - dlo) / (1 - tk)))
    return dkey + tk * lp, lp


def paper(D, dhi, lp):
    tau = PAP["toeFraction"]
    k = 1 / (1 - tau / 2)
    t = np.clip((dhi - D) / lp, 0, None)
    f = np.where(t >= 1, 1.0, np.where(t < tau, k * t * t / (2 * tau), k * (t - tau / 2)))
    return srgb_enc(np.power(10.0, -math.log10(PAP["printRange"]) * f))


def medium_of(view):
    cf = os.path.join(ROOT, f"world/cameras/{view}.json")
    name = os.path.basename(json.load(open(cf)).get("photoFile", "")) if os.path.exists(cf) else ""
    med = P["printStage"]["default"]
    for pre, m in P["printStage"]["bySource"].items():
        if name.startswith(pre):
            med = m
    ms = dict(P["printStage"]["media"][med])
    for pre, bk in P["printStage"].get("paperBlackByPage", {}).items():
        if name and name.startswith(pre):
            ms["paperBlack"] = bk
    return med, ms


EXCL = None


def photo(lin, view, flashE):
    """lin H x W x 3 -> printed value (after print stage), exposure, rule, fit."""
    H, W = lin.shape[:2]
    y = lin @ ORTHO
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
    r = np.hypot((xx + 0.5) / W * 2 - 1, ((yy + 0.5) / H * 2 - 1) * H / W) / math.hypot(1, H / W)
    y = y * (1 - P["vignette"]["strength"] * r ** P["vignette"]["power"])
    # percentiles on 64 x 36 block means (the runtime reads a 64 x 36 grid; block means keep the path
    # trace's sampling noise, 128 spp with black and firefly pixels, out of the percentiles)
    gy, gx = 36, 64
    ym = np.where(EXCL, np.nan, y) if EXCL is not None else y
    yb = ym[: H // gy * gy, : W // gx * gx].reshape(gy, H // gy, gx, W // gx)
    yb = np.nanmean(yb, (1, 3))
    yb = yb[np.isfinite(yb)]
    if flashE > 0:
        scale = THR * 10 ** P["exposure"]["flash"]["subjectWhite_x"] * math.pi / flashE
        rule = "flash"
    else:
        scale = THR / max(float(np.percentile(yb, P["exposure"]["shadowPercentile"])), 1e-9)
        rule = "shadow"
    qlo, qhi = PAP["fitPercentiles"]
    dhi, lp = print_fit(float(density(np.array(scale * np.percentile(yb, qlo)))), float(density(np.array(scale * np.percentile(yb, qhi)))))
    v = paper(density(y * scale), dhi, lp)
    med, ms = medium_of(view)
    vb = float(srgb_enc(np.array(1.0 / PAP["printRange"])))
    v = np.clip(ms["paperBlack"] + (ms["paperWhite"] - ms["paperBlack"]) * (v - vb) / (1 - vb), 0, 1)
    return v, {"exposure": scale, "rule": rule, "fitHi": dhi, "fitLp": lp, "p5": float(np.percentile(y, 5)), "medium": med, "paperWhite": ms["paperWhite"]}


def white_at(v, view):
    med, ms = medium_of(view)
    return v >= ms["paperWhite"] - 0.004


# Light pass 43 (D195 ruling 3): the haze share is reported GROSS, like the path trace's Volume / Combined.
# The runtime's gross in-scatter is haze - nohaze x T, T = exp(-int sigma ds) along each path-trace pixel's ray
# (camera to its Position) through the runtime's extinction profile (world/lighting/shop_se.json haze: floor ..
# roof by smoothstep from_ft .. to_ft, 0 above top_ft; hazeFogNode), as haze42.py does. The old net share
# (1 - nohaze / haze, net of the surface's extinction) stays as rt_haze_share_net.
_HZ = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))["haze"]
_SF, _SR = _HZ["extinction_per_m"]["floor"], _HZ["extinction_per_m"]["roof"]
_F0, _F1, _TOP = _HZ["heightFalloff"]["from_ft"], _HZ["heightFalloff"]["to_ft"], _HZ["top_ft"]


def haze_T_rt(Pp, cam, valid):
    """Runtime haze transmittance camera -> Pp per pixel (64-step mean of sigma(z) x distance)."""
    FT_ = 0.3048
    dist_ = np.linalg.norm(Pp - cam, axis=-1)
    s_ = (np.arange(64) + 0.5) / 64
    zft = (cam[2] + (Pp[..., 2:3] - cam[2]) * s_) / FT_
    t_ = np.clip((zft - _F0) / (_F1 - _F0), 0, 1)
    t_ = t_ * t_ * (3 - 2 * t_)
    sig = np.where(zft > _TOP, 0.0, _SF + (_SR - _SF) * t_)
    return np.where(valid, np.exp(-sig.mean(-1) * dist_), 1.0)


res = {}
for view in VIEWS:
    R = {"view": view}
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    fullp = os.path.join(PTD, f"pt_{view}_full.npz")
    full = np.load(fullp) if os.path.exists(fullp) else None
    h, w = day["Combined_R"].shape
    rgb = lambda d: np.stack([d["Combined_R"], d["Combined_G"], d["Combined_B"]], -1).astype(np.float64)
    pt_day = rgb(day)
    pt_full = rgb(full) if full is not None else pt_day
    pt_fl = pt_full - pt_day
    cam = day["cam"]
    Pp = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1)
    Nn = np.stack([day["Normal_X"], day["Normal_Y"], day["Normal_Z"]], -1)
    mi = day["Material Index_X"]
    valid = np.abs(Pp).sum(-1) > 1e-6
    dist = np.linalg.norm(Pp - cam, axis=-1)
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
    man_pt = (np.abs(mi - 900) < 0.5) & valid
    wf = os.path.join(RTD, f"{view}.who.json")
    if man_pt.any() and os.path.exists(wf):
        # the material-index pass leaves part of the capsule at 0: take it by position (capsule radius
        # 0.22 m lateral, 1.68 m tall, at the nearest runtime man, who34.ts; world x, -z -> Blender X, Y)
        wp_ = json.load(open(wf))["men"][0]["pos"]
        man_pt = valid & (np.hypot(Pp[..., 0] - wp_[0], Pp[..., 1] + wp_[2]) < 0.24) & (Pp[..., 2] < 1.70) & (Pp[..., 2] > 0.02)
    masks = {}
    for nm, a, b in (("floor near", 2, 6), ("floor mid", 6, 15), ("floor far", 15, 40)):
        masks[nm] = floor & (dist >= a) & (dist < b)
    masks["far wall"] = valid & ~floor & ~man_pt & (np.abs(Nn[..., 2]) < 0.3) & (dist >= 25) & (Pp[..., 2] < 6.0)
    masks["ceiling"] = valid & ~man_pt & (Pp[..., 2] > 3.0)
    # runtime
    rj = json.load(open(os.path.join(RTD, f"{view}.json")))
    ex = rj["exposure"]
    fs = rj["fs"]
    caps = {}
    for k in ("men_f0", "men_f1", "bare_f0", "bare_f1", "bare_f0_nohaze", "bare_f0_nogtao", "bare_f0_nospec", "bare_f1_nospec"):
        f = os.path.join(RTD, f"{view}_{k}.png")
        if os.path.exists(f):
            lin_, clip_ = inv(load_png(f), ex)
            caps[k] = (lin_, clip_)
    g16p, g32p = os.path.join(RTD, f"{view}_bare_f0_glass16.png"), os.path.join(RTD, f"{view}_bare_f0_glass32.png")
    if os.path.exists(g16p) and os.path.exists(g32p) and os.environ.get("CMP37_NOGLASSFIX") != "1":
        b16, b32 = load_png(g16p), load_png(g32p)
        G16, G32 = inv(b16, ex)[0], inv(b32, ex)[0]
        gm = (np.abs(b16 - b32).max(-1) > 1.5 / 255)
        gterm = np.where(gm[..., None], 32 * (G16 - G32), 0)
        fixed = G32 + gterm * 31 / 32
        for k in list(caps):
            caps[k] = (np.where(gm[..., None], fixed, caps[k][0]), caps[k][1] & ~gm)
        R["glassFix"] = {"pixels": int(gm.sum()), "g16_clipped_share": float((b16[gm].max(-1) >= 0.999).mean()) if gm.any() else 0.0}
    RH, RW = caps["bare_f0"][0].shape[:2]
    rd = {k: down(v[0], h, w) for k, v in caps.items()}
    rclip = {k: down(v[1].astype(np.float64), h, w) for k, v in caps.items()}
    has_fl = "bare_f1" in rd
    rt_day = rd["bare_f0"]
    rt_fl = (rd["bare_f1"] - rd["bare_f0"]) / fs if has_fl else np.zeros_like(rt_day)
    rt_full = rt_day + rt_fl
    # flashSubjectE (runtime: photo render sidecar; path trace: camera_setup mirror)
    pj = [f for f in os.listdir(PHD) if f.startswith(f"{view}_") and f.endswith("_photo1914.json")]
    side = json.load(open(os.path.join(PHD, pj[0]))) if pj else {}
    ph_info = side.get("lighting", {}).get("photo", {})
    fE_rt = float(ph_info.get("flashE", 0.0) or 0.0)
    fE_pt = float(day["flashSubjectE"])
    if fE_rt == 0 and has_fl:
        # no photo sidecar: the runtime's flashSubjectE is I / d_L^2 with the same I and d_L as
        # camera_setup (R111: runtime I 2.981 = Cycles power 37.463 / 4 pi)
        fE_rt = fE_pt
        R["flashSubjectE_runtime_from"] = "path trace value (same definition); no photo sidecar"
    R["flashSubjectE"] = {"runtime": fE_rt, "pathtrace": fE_pt}
    R["runtimePhotoActual"] = ph_info
    R["clippedShare_bare"] = float(rclip["bare_f0"][valid].mean())
    if has_fl:
        R["clippedShare_bare_f1"] = float(rclip["bare_f1"][valid].mean())
    lum = lambda a, m: float((a[m] @ ORTHO).mean()) if m.any() else float("nan")
    lumR = lambda a, m: float((a[m] @ REC).mean()) if m.any() else float("nan")
    # photo chain on both, like with like (no men on either side): the path trace's proxy capsule is
    # left out of the exposure and print-fit percentiles of both (blocks wholly on it are dropped)
    EXCL = man_pt | ~valid   # and pixels without a position (capsule edges at 128 spp)
    v_pt, i_pt = photo(pt_full, view, fE_pt)
    v_rt, i_rt = photo(rt_full, view, fE_rt)
    R["chain"] = {"pathtrace": i_pt, "runtime_bare": i_rt}
    # runtime with men (what the plate render prints), offline chain, and the actual photo PNG
    if "men_f0" in rd:
        men_full = rd["men_f0"] + ((rd["men_f1"] - rd["men_f0"]) / fs if "men_f1" in rd else 0)
        v_men, i_men = photo(men_full, view, fE_rt)
        R["chain"]["runtime_men"] = i_men
    else:
        v_men = None
    phs = [f for f in os.listdir(PHD) if f.startswith(f"{view}_") and f.endswith("_photo1914.png")]
    v_act = down(load_png(os.path.join(PHD, phs[0])) @ np.array([1 / 3, 1 / 3, 1 / 3]), h, w) if phs else None
    # print tone: the actual PNG carries printTone (1, 0.985, 0.95); its channel mean is 0.978 x v
    tone = float(np.mean(P["printTone"]["rgb"]))
    rows = {}
    for nm, m in masks.items():
        if not m.any():
            continue
        row = {"n": int(m.sum()),
               "lin_ortho": {"pt_day": lum(pt_day, m), "rt_day": lum(rt_day, m), "pt_flash": lum(pt_fl, m), "rt_flash": lum(rt_fl, m), "pt_total": lum(pt_full, m), "rt_total": lum(rt_full, m)},
               "lin_rec709_total": {"pt": lumR(pt_full, m), "rt": lumR(rt_full, m)},
               "print": {"pt": float(v_pt[m].mean()), "rt_bare": float(v_rt[m].mean()),
                         "rt_men_offline": float(v_men[m].mean()) if v_men is not None else None,
                         "rt_actual_png": float(v_act[m].mean() / tone) if v_act is not None else None},
               "white_share": {"pt": float(white_at(v_pt, view)[m].mean()), "rt_bare": float(white_at(v_rt, view)[m].mean())}}
        L = row["lin_ortho"]
        row["ratio_rt_pt"] = {k: (L[f"rt_{k}"] / L[f"pt_{k}"] if L[f"pt_{k}"] > 1e-9 else None) for k in ("day", "flash", "total")}
        if "bare_f0_nohaze" in rd:
            # light pass 43: gross share (comparable with pt_volume_share_day); the net share kept apart
            row["rt_haze_share_net"] = 1 - lum(rd["bare_f0_nohaze"], m) / max(lum(rd["bare_f0"], m), 1e-12)
            Tm = haze_T_rt(Pp.astype(np.float64), np.asarray(cam, np.float64), valid)
            gross = rd["bare_f0"] - rd["bare_f0_nohaze"] * Tm[..., None]
            row["rt_haze_share"] = lum(gross, m) / max(lum(rd["bare_f0"], m), 1e-12)
            row["rt_haze_share_gross"] = row["rt_haze_share"]
            row["rt_haze_T_mean"] = float(Tm[m].mean())
            if "Volume Direct_R" in day.files:
                pt_vol = sum(ORTHO[i] * (day[f"Volume Direct_{c}"] + day[f"Volume Indirect_{c}"]) for i, c in enumerate("RGB"))
                row["pt_volume_share_day"] = float(pt_vol[m].mean()) / max(lum(pt_day, m), 1e-12)
        g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
        pdif = (g3(day, "Diffuse Direct") + g3(day, "Diffuse Indirect")) * g3(day, "Diffuse Color")
        pgl = (g3(day, "Glossy Direct") + g3(day, "Glossy Indirect")) * g3(day, "Glossy Color")
        row["pt_day_split"] = {"diffuse": lum(pdif, m), "glossy": lum(pgl, m)}
        if "bare_f0_nospec" in rd:
            rdif = rd["bare_f0_nospec"]
            rsp = rd["bare_f0"] - rdif
            row["day_split"] = {"rt_nospec": lum(rdif, m), "rt_probe_spec": lum(rsp, m),
                                "ratio_diffuse": lum(rdif, m) / max(lum(pdif, m), 1e-12), "ratio_spec_vs_glossy": lum(rsp, m) / max(lum(pgl, m), 1e-12)}
        if "bare_f0_nogtao" in rd:
            row["rt_gtao_factor"] = lum(rd["bare_f0"], m) / max(lum(rd["bare_f0_nogtao"], m), 1e-12)
        rows[nm] = row
    # shirt. The runtime men are not pickable (instanced, skinned), so the shirt pixels are those of the
    # path trace's proxy capsule (placed at the nearest man's runtime position, who34.ts) at 1.0-1.5 m,
    # front faces, where the runtime frame with men differs from the bare frame, brightest half of
    # those (the white cloth, not the braces). Irradiance from the path trace: capsule radiance x pi /
    # capsule albedo (E/pi below). The runtime shirt albedo is not measurable here (the albedo debug view
    # leaves the men unlit-black or shaded), so the flash term is used as the meter: the runtime flash is
    # I cos / d^2 with the path trace's I (same definition), so alb_rt = rt flash radiance / PT flash
    # E/pi. With it, the runtime's daylight E/pi on the shirt follows from its day radiance.
    if man_pt.any() and "men_f1" in rd:
        vcam = cam - Pp
        front = (np.einsum("ijk,ijk->ij", Nn, vcam) > 0)
        mpt = man_pt & front & (Pp[..., 2] >= 1.0) & (Pp[..., 2] <= 1.5)
        alb_pt = 0.5
        diffm = np.abs(rd["men_f1"] - rd["bare_f1"]).max(-1) > 0.15 * np.abs(rd["bare_f1"]).max(-1) + 1e-5
        cand = mpt & diffm
        y1 = rd["men_f1"] @ ORTHO
        sel = cand & (y1 >= np.median(y1[cand])) if cand.any() else cand
        pdy, pfl = lum(pt_day, mpt) / alb_pt, lum(pt_fl, mpt) / alb_pt
        r0, r1 = lum(rd["men_f0"], sel), lum(rd["men_f1"], sel)
        rfl_rad = (r1 - r0) / fs
        alb_rt = rfl_rad / pfl if pfl > 0 else float("nan")
        rdy = r0 / alb_rt
        sh = {"n_pt_px": int(mpt.sum()), "n_rt_px": int(sel.sum()), "pt_capsule_albedo": alb_pt, "man_dist_m": float(np.median(dist[mpt])),
              "pt_E_over_pi": {"day": pdy, "flash": pfl, "total": pdy + pfl, "flash_share": pfl / (pdy + pfl)},
              "rt_shirt_albedo_ortho_from_flash": alb_rt, "rt_day_E_over_pi": rdy, "ratio_day_rt_pt": rdy / pdy,
              "rt_radiance_ortho": {"day": r0, "flash": rfl_rad}}
        # where the shirt prints with the flash-plate exposure of each side: x = log10(alb E/pi x exposure / threshold)
        for side_, E, ex_ in (("pt", pdy + pfl, i_pt["exposure"]), ("rt", rdy + pfl, i_rt["exposure"])):
            sh[f"x_log10_over_threshold_{side_}"] = math.log10(max(alb_rt * E * ex_, 1e-12) / THR)
            v_ = paper(density(np.array(alb_rt * E * ex_)), i_pt["fitHi"] if side_ == "pt" else i_rt["fitHi"], i_pt["fitLp"] if side_ == "pt" else i_rt["fitLp"])
            sh[f"print_before_stage_{side_}"] = float(v_)
        sh["print_white_before_stage"] = float(paper(np.array(1e9), i_rt["fitHi"], i_rt["fitLp"]))
        if v_act is not None:
            act_full = down(load_png(os.path.join(PHD, phs[0])) @ np.array([1 / 3, 1 / 3, 1 / 3]) / tone, h, w)
            med, ms = medium_of(view)
            sh["rt_actual_png_white_share"] = float((act_full[sel] >= ms["paperWhite"] - 0.006).mean())
            sh["rt_actual_png_mean"] = float(act_full[sel].mean())
        rows["nearest man shirt"] = sh
    R["bands"] = rows
    res[view] = R
    # side by side: path trace printed | runtime (bare) printed, same chain, no grain or blur
    pimg = os.environ.get("CMP34_PAIRS")
    if pimg:
        def blur3(a, k=1):
            c_ = np.cumsum(np.cumsum(np.pad(a, ((k + 1, k), (k + 1, k)), mode="edge"), 0), 1)
            n_ = 2 * k + 1
            return (c_[n_:, n_:] - c_[:-n_, n_:] - c_[n_:, :-n_] + c_[:-n_, :-n_]) / n_ ** 2
        sbs = np.concatenate([blur3(v_pt), np.ones((h, 4)), v_rt], 1)
        sbs = (np.clip(sbs, 0, 1) * 255).astype(np.uint8)
        fn = os.path.join(pimg, f"{view}_pathtrace_vs_runtime_print.png")
        o_ = oiio.ImageOutput.create(fn)
        o_.open(fn, oiio.ImageSpec(sbs.shape[1], sbs.shape[0], 1, "uint8"))
        o_.write_image(np.ascontiguousarray(sbs[..., None]))
        o_.close()
    print(f"\n== {view}: exposure PT {i_pt['exposure']:.2f} ({i_pt['rule']}, p5 {i_pt['p5']:.3e}) | RT bare {i_rt['exposure']:.2f} (p5 {i_rt['p5']:.3e})"
          + (f" | RT men {R['chain']['runtime_men']['exposure']:.2f}" if 'runtime_men' in R['chain'] else "")
          + f" | RT actual {ph_info.get('exposure', float('nan')):.2f} ({ph_info.get('rule')}) | flashE RT {fE_rt:.5f} PT {fE_pt:.5f}")
    for nm, row in rows.items():
        if nm == "nearest man shirt":
            print("  shirt:", json.dumps(row))
            continue
        r = row["ratio_rt_pt"]
        f = lambda v: "  -  " if v is None else f"{v:5.2f}"
        print(f"  {nm:11s} n {row['n']:6d} | RT/PT lin day {f(r['day'])} flash {f(r['flash'])} total {f(r['total'])} | print PT {row['print']['pt']:.3f} RT {row['print']['rt_bare']:.3f}"
              f" RTmen {row['print']['rt_men_offline'] if row['print']['rt_men_offline'] is None else round(row['print']['rt_men_offline'], 3)} actual {row['print']['rt_actual_png'] if row['print']['rt_actual_png'] is None else round(row['print']['rt_actual_png'], 3)}"
              + f" | PT glossy share {row['pt_day_split']['glossy'] / max(row['lin_ortho']['pt_day'], 1e-12):.2f}"
              + (f" | day diffuse RT/PT {row['day_split']['ratio_diffuse']:.2f} probe-spec/PT-glossy {row['day_split']['ratio_spec_vs_glossy']:.2f}" if 'day_split' in row else "")
              + f" | haze gross RT {row.get('rt_haze_share', float('nan')):.2f} (net {row.get('rt_haze_share_net', float('nan')):.2f}) PT {row.get('pt_volume_share_day', float('nan')):.2f} | GTAO x{row.get('rt_gtao_factor', float('nan')):.2f}")
json.dump(res, open(OUTJ, "w"), indent=1)
