"""Light pass 41, task 1: the pale near man at R111/R112 (bg.man.north_piston_bench.01).
Inputs: runtime captures (rt37.ts, full) of main with the normal crowd (RTD) and with ?crowddiag=white (RTW: the men
lit with albedo 1, so (men_f1 - men_f0) / FS on him is the flash E/pi directly); the path trace with the camera-only
proxy capsule at his placement (pt37.py --man, PTD); the main plate sidecar and PNG (PHD).
Prints per view: flash E/pi on him (runtime white man, path-trace capsule, analytic point source), the exposure the
runtime used against the dose rule, where his shirt lands on the negative, and how much of it prints at paper white.
  <blender python> -I man41.py <RTD> <RTW> <PTD> <PHD> VIEW [VIEW ...]"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0]
ARG = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(src)
RTD, RTW, PTD, PHD = ARG[:4]
VIEWS = ARG[4:]
LAMP = json.load(open(os.path.join(ROOT, "world/lighting/flash_lamp.json")))["perCamera"]
MAN = json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))
man = [p for p in MAN["men"] + MAN["placements"] if p.get("id") == "bg.man.north_piston_bench.01"][0]
FT = 0.3048
out = {}
for v in VIEWS:
    R = {}
    rj = json.load(open(os.path.join(RTD, f"{v}.json"))); ex = rj["exposure"]; fs = rj["fs"]
    wj = json.load(open(os.path.join(RTW, f"{v}.json"))); exw = wj["exposure"]
    cap = lambda d, k, e: inv(load_png(os.path.join(d, f"{v}_{k}.png")), e)[0]
    m0, m1, b1 = cap(RTD, "men_f0", ex), cap(RTD, "men_f1", ex), cap(RTD, "bare_f1", ex)
    w0, w1, wb1 = cap(RTW, "men_f0", exw), cap(RTW, "men_f1", exw), cap(RTW, "bare_f1", exw)
    H, W = m0.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    box = (xx >= 0.0 * W) & (xx < 0.30 * W) & (yy >= 0.40 * H) & (yy < 0.95 * H)
    # his pixels: the white-man frame differs from the bare frame there
    diff = (np.abs(w1 - wb1).max(-1) > 0.25 * np.abs(wb1).max(-1) + 1e-4) & box
    Eflash = ((w1 - w0) / fs) @ ORTHO          # E/pi on him (albedo 1), ortho
    Eday = (w0 @ ORTHO)                         # daylight E/pi (albedo 1)
    rad_fl = ((m1 - m0) / fs) @ ORTHO          # his real radiance under the flash
    alb = np.where(Eflash > 1e-6, rad_fl / np.maximum(Eflash, 1e-9), np.nan)
    # shirt: the brightest half of his pixels by albedo (cloth, not braces or skin)
    a_ = alb[diff]; thr_a = np.nanmedian(a_)
    shirt = diff & (alb >= thr_a)
    R["pixels"] = {"man": int(diff.sum()), "shirt": int(shirt.sum())}
    q = lambda a, m: [float(np.nanpercentile(a[m], p)) for p in (10, 50, 90)]
    R["rt_flash_E_over_pi_p10_50_90"] = q(Eflash, shirt)
    R["rt_day_E_over_pi_p50"] = float(np.nanmedian(Eday[shirt]))
    R["rt_albedo_ortho_p10_50_90"] = q(alb, shirt)
    # path trace capsule
    pt = os.path.join(PTD, f"pt_{v}_day.npz")
    if os.path.exists(pt):
        day = np.load(pt); full = np.load(os.path.join(PTD, f"pt_{v}_full.npz"))
        rgb = lambda d: np.stack([d["Combined_R"], d["Combined_G"], d["Combined_B"]], -1).astype(np.float64)
        Pp = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1)
        Nn = np.stack([day["Normal_X"], day["Normal_Y"], day["Normal_Z"]], -1)
        cam = day["cam"]; valid = np.abs(Pp).sum(-1) > 1e-6
        mx, my = man["at"]["X"] * FT, man["at"]["Y"] * FT
        cap_m = valid & (np.hypot(Pp[..., 0] - mx, Pp[..., 1] - my) < 0.24) & (Pp[..., 2] > 1.0) & (Pp[..., 2] < 1.5)
        lamp = np.array(LAMP[v]["lamp_m"])
        tl = lamp - Pp; dl = np.linalg.norm(tl, axis=-1)
        cosl = np.clip(np.einsum("ijk,ijk->ij", Nn, tl) / np.maximum(dl, 1e-9), 0, None)
        front = cap_m & (cosl > 0.05)
        fl = ((rgb(full) - rgb(day)) @ ORTHO) / 0.5   # capsule albedo 0.5
        I = float(day["flashEnergy"]) / (4 * math.pi) if "flashEnergy" in day.files else float("nan")
        I = float(full["flashEnergy"]) / (4 * math.pi)
        ana = I * cosl / (math.pi * dl ** 2)
        R["pt_capsule_flash_E_over_pi_p10_50_90"] = q(fl, front)
        R["pt_capsule_analytic_p10_50_90"] = q(ana, front)
        R["pt_over_analytic_mean"] = float(fl[front].mean() / ana[front].mean())
        R["pt_capsule_day_E_over_pi_p50"] = float(np.median(((rgb(day)) @ ORTHO)[front] / 0.5))
        R["lamp_to_man_m"] = float(np.median(dl[front]))
        R["intensity_pt"] = I
        R["flashSubjectE_pt"] = float(day["flashSubjectE"])
    # analytic at his placement facing the lamp (upper bound of cos), shirt height 1.0-1.5 m
    lamp = np.array(LAMP[v]["lamp_m"])
    I_rt = rj["lighting"]["flashIntensity"]
    pts = [np.array([man["at"]["X"] * FT, man["at"]["Y"] * FT, z]) for z in (1.0, 1.25, 1.5)]
    R["analytic_facing_E_over_pi_at_1.0_1.25_1.5m"] = [I_rt / (math.pi * float(np.sum((lamp - p) ** 2))) for p in pts]
    R["intensity_rt"] = I_rt
    # exposure: the plate sidecar against the dose rule
    pj = [f for f in os.listdir(PHD) if f.startswith(f"{v}_") and f.endswith("_photo1914.json")]
    side = json.load(open(os.path.join(PHD, pj[0])))
    ph = side.get("lighting", {}).get("photo", {})
    fE = float(ph.get("flashE", 0))
    rule_ex = THR * 10 ** P["exposure"]["flash"]["subjectWhite_x"] * math.pi / fE if fE > 0 else float("nan")
    R["photo"] = {"exposure": ph.get("exposure"), "rule": ph.get("rule"), "flashE": fE, "dose_rule_exposure": rule_ex,
                  "dSubject_m_from_I": math.sqrt(I_rt / fE) if fE > 0 else None}
    # where the shirt lands: x = log10(albedo x (E_flash + E_day) x exposure / threshold) (photo scale = exposure / pi per E/pi... the
    # runtime's scene value is radiance in E/pi units, the photo exposure multiplies radiance)
    e_ = float(ph.get("exposure") or rule_ex)
    rad = alb * (Eflash + Eday)
    xs = np.log10(np.maximum(rad[shirt] * e_, 1e-12) / THR)
    R["shirt_x_over_threshold_p10_50_90"] = [float(np.nanpercentile(xs, p)) for p in (10, 50, 90)]
    R["latitude_end_x"] = LL
    R["white_subject_x"] = P["exposure"]["flash"]["subjectWhite_x"]
    Dsh = density(10 ** np.array(R["shirt_x_over_threshold_p10_50_90"]) * THR)
    R["shirt_density_p10_50_90"] = [float(x) for x in Dsh]
    R["density_at_latitude_end"] = float(density(np.array(THR * NEG["straightLineRatio"])))
    R["print_fit"] = {"fitHi": ph.get("fitHi"), "fitLp": ph.get("fitLp")}
    # the printed plate (PNG): share of his shirt at the print stage's white
    phs = [f for f in os.listdir(PHD) if f.startswith(f"{v}_") and f.endswith("_photo1914.png")]
    img = load_png(os.path.join(PHD, phs[0])) @ np.array([1 / 3, 1 / 3, 1 / 3])
    img = img / float(np.mean(P["printTone"]["rgb"]))
    Hp, Wp = img.shape
    ys = np.clip(((np.arange(Hp) + 0.5) * H / Hp).astype(int), 0, H - 1); xs_ = np.clip(((np.arange(Wp) + 0.5) * W / Wp).astype(int), 0, W - 1)
    sh_p = shirt[ys][:, xs_]
    med, ms = medium_of(v)
    R["plate"] = {"medium": med, "paperWhite": ms["paperWhite"], "shirt_mean": float(img[sh_p].mean()), "shirt_at_white_share": float((img[sh_p] >= ms["paperWhite"] - 0.006).mean()),
                  "frame_p99": float(np.percentile(img, 99)), "shirt_std": float(img[sh_p].std())}
    out[v] = R
    print(v, json.dumps(R, indent=1))
json.dump(out, open(os.path.join(ROOT, "build/p42/man41.json"), "w"), indent=1)
