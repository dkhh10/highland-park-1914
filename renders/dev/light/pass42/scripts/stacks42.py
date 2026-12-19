"""Light pass 42 task 1: the flywheel stacks band (rack wheels and loose wheels on bg.flywheel_racks.01/.02) against the
path trace. Masks from the PT's object index (base names containing flywheel_racks / r004_stacks) and material index
(mat.cast_iron_machined*); the runtime is read at the same pixels (cmp37 inversion of the held-exposure captures).
Per mask: day luminance (orthochromatic) RT/PT, diffuse / specular split (PT passes; RT bare_f0_nospec), contrast
(p90 / p10 after a 3 x 3 masked box mean), and the split by PT normal (tops n_z > 0.7, sides |n_z| < 0.3).
  <blender python> -I stacks42.py <ptdir> <rtdir>[,<rtdir>...] VIEW [VIEW ...]
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0]
sys_argv = sys.argv
sys.argv = [sys_argv[0], "x", "x", "x", "x"]
exec(compile(src, "cmp37.py", "exec"))
sys.argv = sys_argv
PTD = sys.argv[1]
RTS = sys.argv[2].split(",")
VIEWS = sys.argv[3:]


def box3(a, m):
    a = np.where(m, a, 0.0)
    w = m.astype(np.float64)
    k = np.ones(3)
    s = sum(np.roll(np.roll(a, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
    n = sum(np.roll(np.roll(w, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
    return np.where(m, s / np.maximum(n, 1), np.nan)


out = {}
for view in VIEWS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    idf = [f for f in os.listdir(PTD) if f.startswith("idmap_") and view in f.replace(".json", "").split("_")]
    idm = json.load(open(os.path.join(PTD, idf[0])))
    h, w = day["Combined_R"].shape
    g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
    gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
    oi = day["Object Index_X"] if "Object Index_X" in day.files else None
    mi = day["Material Index_X"]
    Nn = gx("Normal")
    racks = [v for k, v in idm["object"].items() if "flywheel_racks" in k]
    loose = [v for k, v in idm["object"].items() if "r004_stacks" in k]
    import re as _re
    irons = [v for k, v in idm["material"].items() if _re.fullmatch(r"mat\.(mach\.)?cast_iron_machined(\.\d+)?", k)]
    isin = lambda a, ids: np.isin(np.rint(a).astype(int), ids)
    m_rack = isin(oi, racks) if oi is not None else np.zeros((h, w), bool)
    m_loose = isin(oi, loose) if oi is not None else np.zeros((h, w), bool)
    m_iron = isin(mi, irons)
    wheels = (m_rack & m_iron) | m_loose
    masks = {"wheels": wheels, "rack wheels": m_rack & m_iron, "loose wheels": m_loose, "rack frame": m_rack & ~m_iron,
             "wheel tops": wheels & (Nn[..., 2] > 0.7), "wheel sides": wheels & (np.abs(Nn[..., 2]) < 0.3)}
    pt = g3("Combined") @ ORTHO
    pdif = ((g3("Diffuse Direct") + g3("Diffuse Indirect")) * g3("Diffuse Color")) @ ORTHO
    pgl = ((g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color")) @ ORTHO
    pcol = (g3("Diffuse Color") @ ORTHO, g3("Glossy Color") @ ORTHO)
    R = {"n_px": {k: int(v.sum()) for k, v in masks.items()}, "racks_ids": racks, "loose_ids": loose, "iron_ids": irons}
    rts = {}
    for d in RTS:
        jf = os.path.join(d, f"{view}.json")
        if not os.path.exists(jf):
            continue
        ex = json.load(open(jf))["exposure"]
        c = lambda k: down(inv(load_png(os.path.join(d, f"{view}_{k}.png")), ex)[0], h, w) @ ORTHO
        b = c("bare_f0")
        ns = c("bare_f0_nospecall") if os.path.exists(os.path.join(d, f"{view}_bare_f0_nospecall.png")) else None
        ng = c("bare_f0_nogtao") if os.path.exists(os.path.join(d, f"{view}_bare_f0_nogtao.png")) else None
        nh = c("bare_f0_nohaze") if os.path.exists(os.path.join(d, f"{view}_bare_f0_nohaze.png")) else None
        rts[os.path.basename(d.rstrip("/"))] = (b, ns, ng, nh)
    print(f"\n== {view}: px " + ", ".join(f"{k} {v}" for k, v in R["n_px"].items()))
    for nm, m in masks.items():
        if m.sum() < 20:
            continue
        row = {"pt": float(pt[m].mean()), "pt_diffuse": float(pdif[m].mean()), "pt_glossy": float(pgl[m].mean()),
               "pt_diffuse_colour": float(pcol[0][m].mean()), "pt_glossy_colour": float(pcol[1][m].mean())}
        bp = box3(pt, m)
        row["pt_p90_p10"] = float(np.nanpercentile(bp[m], 90) / max(np.nanpercentile(bp[m], 10), 1e-9))
        line = f"  {nm:12s} n {int(m.sum()):6d} PT {row['pt']:.5f} (dif {row['pt_diffuse'] / row['pt']:.2f} gl {row['pt_glossy'] / row['pt']:.2f}; colours dif {row['pt_diffuse_colour']:.3f} gl {row['pt_glossy_colour']:.3f}) p90/p10 {row['pt_p90_p10']:.2f}"
        for k, (b, ns, ng, nh) in rts.items():
            r = {"rt": float(b[m].mean())}
            r["ratio"] = r["rt"] / row["pt"]
            br = box3(b, m)
            r["p90_p10"] = float(np.nanpercentile(br[m], 90) / max(np.nanpercentile(br[m], 10), 1e-9))
            if ns is not None:
                r["diffuse_ratio"] = float(ns[m].mean()) / max(row["pt_diffuse"], 1e-12)
                r["spec_ratio"] = float((b - ns)[m].mean()) / max(row["pt_glossy"], 1e-12)
            if ng is not None:
                r["gtao"] = float(b[m].mean()) / max(float(ng[m].mean()), 1e-12)
            if nh is not None:
                r["haze_share"] = 1 - float(nh[m].mean()) / max(float(b[m].mean()), 1e-12)
            row[k] = r
            line += f"\n      {k:12s} RT/PT {r['ratio']:.2f} dif {r.get('diffuse_ratio', float('nan')):.2f} spec {r.get('spec_ratio', float('nan')):.2f} p90/p10 {r['p90_p10']:.2f} gtao x{r.get('gtao', float('nan')):.2f} haze {r.get('haze_share', float('nan')):.2f}"
        print(line)
        R[nm] = row
    out[view] = R
oj = os.environ.get("STACKS42_OUT")
if oj:
    json.dump(out, open(oj, "w"), indent=1)
