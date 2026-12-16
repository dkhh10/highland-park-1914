"""Light pass 31 part 3: path trace against runtime on the SAME pixels. The path trace's own floor
mask and distance (Position and Material Index passes) select pixels; the runtime captures of the
same view (build/p33/rt/<view>_*.png, 2x the width) are read at those pixels (2x2 block mean).
Runtime linear values: inverse of the colour mapping at the held exposure; specular = base - nospec.
  <blender python> build/p33/compare2.py R004 W04 R111   -> table on stdout, build/p33/compare2.json
"""
import json
import os
import sys

import numpy as np
import OpenImageIO as oiio

ROOT = os.getcwd()
RTDIR = os.environ["RTDIR"]
OUTJ = os.environ["OUTJ"]
W = np.array([0.2126, 0.7152, 0.0722])
GAIN, SHOULDER = 1.1397609988749466, 1.287912947452943

# Light pass 33 step E: the runtime's coarse SH (copied from diag_far.py: trilinear fetch, cosine bands, max(0))
import base64
PROBES = os.environ.get("PROBES", "assets/light/shop_se.probes.json")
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




BANDS = [("near", 2.0, 6.0), ("mid", 6.0, 15.0), ("far", 15.0, 40.0)]


def read(path):
    i = oiio.ImageInput.open(path)
    s = i.spec()
    px = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3].astype(np.float64)
    i.close()
    return px


def inv(img, ex):
    m = img / 255.0
    m = np.where(m <= 0.04045, m / 12.92, np.power((m + 0.055) / 1.055, 2.4))
    m = np.minimum(m, 0.999)
    return (m / (GAIN - m / SHOULDER) / ex) @ W


def down(a, h, w):
    H, Wd = a.shape[:2]
    ys = (np.arange(h)[:, None] + 0.5) * H / h
    xs = (np.arange(w)[None, :] + 0.5) * Wd / w
    out = np.zeros((h, w))
    for dy in (-0.5, 0.0):
        for dx in (-0.5, 0.0):
            out += a[np.clip((ys + dy * H / h).astype(int), 0, H - 1), np.clip((xs + dx * Wd / w).astype(int), 0, Wd - 1)]
    return out / 4


res = {}
for view in sys.argv[1:]:
    ex = json.load(open(os.path.join(RTDIR, f"{view}.json")))["exposure"]
    R = {k: read(os.path.join(RTDIR, f"{view}_{k}.png")) for k in ("base", "nospec", "base_nogtao", "nospec_nogtao", "bakedL", "albedo")}
    seeds = sorted(int(fn.split("_s")[1].split(".")[0]) for fn in os.listdir(os.path.join(ROOT, os.environ.get("P33_REF", "build/p33/ref"))) if fn.startswith(f"ref_{view}_s") and fn.endswith(".npz"))
    print(f"\n== {view}: runtime exposure {ex:.3f}, path-trace seeds {seeds}; per band: PT seed1 / seed2 | RT (GTAO on) | RT no GTAO")
    res[view] = {}
    PTs = []
    for s in seeds:
        d = np.load(os.path.join(ROOT, os.environ.get("P33_REF", "build/p33/ref") + f"/ref_{view}_s{s}.npz"))
        h, w = d["Combined_R"].shape
        cam = d["cam"]
        P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
        valid = np.abs(P).sum(-1) > 1e-6
        floor = (np.abs(d["Material Index_X"] - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & valid
        dist = np.linalg.norm(P - cam, axis=-1)
        diff = sum(W[i] * d[f"Diffuse Color_{c}"] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB"))
        glos = sum(W[i] * d[f"Glossy Color_{c}"] * (d[f"Glossy Direct_{c}"] + d[f"Glossy Indirect_{c}"]) for i, c in enumerate("RGB"))
        irr = sum(W[i] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB"))
        alb = sum(W[i] * d[f"Diffuse Color_{c}"] for i, c in enumerate("RGB"))
        PTs.append(dict(floor=floor, dist=dist, diff=diff, glos=glos, irr=irr, alb=alb, valid=valid))
    h, w = PTs[0]["diff"].shape
    rt = {}
    for k in ("base", "nospec", "base_nogtao", "nospec_nogtao"):
        rt[k] = down(inv(R[k], ex), h, w)
    B = R["bakedL"]
    isL = B[..., 2] > 127
    Lr = np.where(isL, np.power(2.0, ((B[..., 0] * 255 + B[..., 1]) / 255 / 255) * 24 - 20), np.nan)
    rt["bakedL"] = down(np.nan_to_num(Lr, nan=0.0), h, w)
    rt["albedo"] = down(np.power(R["albedo"] / 255.0, 2.2) @ W, h, w)
    m0 = PTs[0]
    for name, a, b in BANDS + [("farfield", 30.0, 1e9)]:
        if name == "farfield":
            m = m0["valid"] & ~m0["floor"] & (m0["dist"] >= a)
        else:
            m = m0["floor"] & (m0["dist"] >= a) & (m0["dist"] < b)
        if not m.any():
            continue
        row = {"n": int(m.sum())}
        row["pt_diff"] = [float(p["diff"][m].mean()) for p in PTs]
        row["pt_gloss"] = [float(p["glos"][m].mean()) for p in PTs]
        row["pt_irr"] = [float(p["irr"][m].mean()) for p in PTs]
        row["pt_alb"] = float(m0["alb"][m].mean())
        for g, (bk, nk) in (("rt", ("base", "nospec")), ("rt0", ("base_nogtao", "nospec_nogtao"))):
            dd, tt = float(rt[nk][m].mean()), float(rt[bk][m].mean())
            row[f"{g}_diff"], row[f"{g}_gloss"], row[f"{g}_total"] = dd, tt - dd, tt
        row["rt_irr"] = float(rt["bakedL"][m].mean())
        row["rt_alb"] = float(rt["albedo"][m].mean())
        row["pt_share"] = [g / (dd + g) for dd, g in zip(row["pt_diff"], row["pt_gloss"])]
        row["rt_share"] = row["rt_gloss"] / row["rt_total"]
        row["rt0_share"] = row["rt0_gloss"] / row["rt0_total"]
        row["pt_total"] = [dd + g for dd, g in zip(row["pt_diff"], row["pt_gloss"])]
        res[view][name] = row
        print(f"  {(name if name != 'farfield' else 'farfield (legacy: specLm-0 capture over PT diffuse; probe specular of probe-lit surfaces still in; see \"farfield corrected\")'):8s} n {row['n']:6d} | diffuse PT {row['pt_diff'][0]:.3e}/{row['pt_diff'][-1]:.3e} RT {row['rt_diff']:.3e} (RT/PT {row['rt_diff'] / np.mean(row['pt_diff']):.3f})"
              f" | irr PT {row['pt_irr'][0]:.4f} RT bake {row['rt_irr']:.4f} | albedo PT {row['pt_alb']:.4f} RT {row['rt_alb']:.4f}"
              f" | gloss share PT {row['pt_share'][0]:.3f}/{row['pt_share'][-1]:.3f} RT {row['rt_share']:.3f} RT0 {row['rt0_share']:.3f}"
              f" | gloss PT {np.mean(row['pt_gloss']):.3e} RT {row['rt_gloss']:.3e} (x{row['rt_gloss'] / np.mean(row['pt_gloss']):.2f})")
    # Light pass 33 step E: the far-field comparison like with like. The column above divides the
    # "specular off" capture by the path trace's diffuse, but specLm 0 removes specular on
    # lightmapped surfaces only: probe-lit surfaces keep their probe specular in the numerator. Here,
    # with the key light off in the runtime (the key's light is taken out of the probes and the bake,
    # so its absence leaves the total within 1 %, and without it probe-lit diffuse is exactly albedo x
    # SH irradiance), GTAO off, and emitting path-trace pixels left out:
    #   total:   runtime total / path-trace (diffuse + glossy)
    #   diffuse: lightmapped pixels from the specLm 0 capture (measured, specular really off); probe-lit
    #            pixels reconstructed as captured albedo x the runtime's SH irradiance (same coefficients,
    #            trilinear fetch, cosine bands and max(0) as lit.ts probeIrr) at the path trace's point
    #            and normal, since no runtime switch removes probe specular on probe-lit surfaces without
    #            a code change. Reported against path-trace diffuse.
    if all(os.path.exists(os.path.join(RTDIR, f"{view}_{k}.png")) for k in ("base_nokey_nogtao", "nospec_nokey_nogtao")) and "Normal_X" in d.files:
        tk = down(inv(read(os.path.join(RTDIR, f"{view}_base_nokey_nogtao.png")), ex), h, w)
        dk = down(inv(read(os.path.join(RTDIR, f"{view}_nospec_nokey_nogtao.png")), ex), h, w)
        isLd = down(isL.astype(float), h, w) > 0.5
        em = sum(W[i] * d[f"Emission_{c}"] for i, c in enumerate("RGB")) if "Emission_R" in d.files else np.zeros((h, w))
        m = m0["valid"] & ~m0["floor"] & (m0["dist"] >= 30.0) & (em < 1e-5)
        P0 = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)[m] / FT
        N0 = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1)[m]
        N0 = N0 / np.maximum(np.linalg.norm(N0, axis=-1, keepdims=True), 1e-9)
        irr = sh_irr(tri(P0[:, 0], P0[:, 1], P0[:, 2]), N0)
        recon = rt["albedo"][m] * irr
        lm = isLd[m]
        dif = np.where(lm, dk[m], recon)
        ptd = np.mean([p["diff"][m] for p in PTs], axis=0)
        ptg = np.mean([p["glos"][m] for p in PTs], axis=0)
        ff = {"n": int(m.sum()), "lightmapped_share": float(lm.mean()),
              "total_RT_PT": float(tk[m].sum() / (ptd + ptg).sum()),
              "diffuse_RT_PT": float(dif.sum() / ptd.sum()),
              "probe_lit_total_RT_PT": float(tk[m][~lm].sum() / (ptd + ptg)[~lm].sum()) if (~lm).any() else float("nan"),
              "probe_lit_diffuse_RT_PT": float(recon[~lm].sum() / ptd[~lm].sum()) if (~lm).any() else float("nan"),
              "lightmapped_total_RT_PT": float(tk[m][lm].sum() / (ptd + ptg)[lm].sum()) if lm.any() else float("nan"),
              "lightmapped_diffuse_RT_PT": float(dk[m][lm].sum() / ptd[lm].sum()) if lm.any() else float("nan"),
              "probe_lit_reconstruction_over_specoff_capture": float(recon[~lm].sum() / dk[m][~lm].sum()) if (~lm).any() else float("nan"),
              "legacy_specoff_over_PT_diffuse": float(dk[m].sum() / ptd.sum())}
        res[view]["farfield_corrected"] = ff
        print(f"  farfield corrected (non-emitting, key off, GTAO off) n {ff['n']} | total RT/PT {ff['total_RT_PT']:.3f} | diffuse RT/PT {ff['diffuse_RT_PT']:.3f}"
              f" | probe-lit total {ff['probe_lit_total_RT_PT']:.3f} diffuse {ff['probe_lit_diffuse_RT_PT']:.3f} | lightmapped total {ff['lightmapped_total_RT_PT']:.3f} diffuse {ff['lightmapped_diffuse_RT_PT']:.3f}"
              f" | lightmapped share {ff['lightmapped_share']:.2f} | legacy specoff/PT diffuse {ff['legacy_specoff_over_PT_diffuse']:.3f} | probe-lit recon/specoff {ff['probe_lit_reconstruction_over_specoff_capture']:.3f}")
    for nm in ("mid", "far"):
        if nm in res[view] and "near" in res[view]:
            r, n = res[view][nm], res[view]["near"]
            pt = [a / b for a, b in zip(r["pt_total"], n["pt_total"])]
            print(f"  {nm}/near floor total: PT {pt[0]:.3f}/{pt[-1]:.3f}  RT {r['rt_total'] / n['rt_total']:.3f}  RT no GTAO {r['rt0_total'] / n['rt0_total']:.3f}")
json.dump(res, open(OUTJ, "w"), indent=1)
