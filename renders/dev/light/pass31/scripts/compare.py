"""Light pass 31 part 3: path trace (build/p31/ref/ref_<view>_s<seed>.npz) against runtime
(build/p31/rt/<view>.json) per floor distance band. Rec. 709 luminance, linear, same units
(E/pi relative to overcast zenith radiance 1, times reflectance).
Run with Blender's python:  <blender python> build/p31/compare.py R004 W04 R111
"""
import json
import os
import sys

import numpy as np

ROOT = os.getcwd()
W = np.array([0.2126, 0.7152, 0.0722])
BANDS = [("near", 2.0, 6.0), ("mid", 6.0, 15.0), ("far", 15.0, 40.0)]
FAR_FIELD = 30.0


def lum(d, p):
    return d[f"{p}_R"] * W[0] + d[f"{p}_G"] * W[1] + d[f"{p}_B"] * W[2]


def ref_stats(view, seed):
    d = np.load(os.path.join(ROOT, f"build/p31/ref/ref_{view}_s{seed}.npz"))
    cam = d["cam"]
    # per channel products first (colour x light), then luminance
    diff = sum(W[i] * d[f"Diffuse Color_{c}"] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB"))
    glos = sum(W[i] * d[f"Glossy Color_{c}"] * (d[f"Glossy Direct_{c}"] + d[f"Glossy Indirect_{c}"]) for i, c in enumerate("RGB"))
    comb = lum(d, "Combined")
    irr = sum(W[i] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB"))
    alb = lum(d, "Diffuse Color")
    P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    valid = np.abs(P).sum(-1) > 1e-6
    dist = np.linalg.norm(P - cam, axis=-1)
    floor = (np.abs(d["Material Index_X"] - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & valid
    out = {}
    for name, a, b in BANDS:
        m = floor & (dist >= a) & (dist < b)
        out[name] = dict(n=int(m.sum()), diff=float(diff[m].mean()) if m.any() else None, gloss=float(glos[m].mean()) if m.any() else None, total=float(comb[m].mean()) if m.any() else None,
                         irr=float(irr[m].mean()) if m.any() else None, alb=float(alb[m].mean()) if m.any() else None)
    m = valid & ~floor & (dist >= FAR_FIELD)
    out["farfield"] = dict(n=int(m.sum()), diff=float(diff[m].mean()) if m.any() else None, gloss=float(glos[m].mean()) if m.any() else None, total=float(comb[m].mean()) if m.any() else None)
    return out, (diff, glos, comb, floor)


def rt_stats(view, gtao):
    j = json.load(open(os.path.join(ROOT, f"build/p31/rt/{view}.json")))
    b, n = ("base", "nospec") if gtao else ("base_nogtao", "nospec_nogtao")
    out = {}
    cells = [c for c in j["cells"] if c["dist"] is not None]
    fl = [c for c in cells if c["mat"] == "mat.env.wood_plank" and c["y"] is not None and abs(c["y"]) < 0.15]
    for name, a, bb in BANDS:
        g = [c for c in fl if a <= c["dist"] < bb]
        if not g:
            out[name] = dict(n=0, diff=None, gloss=None, total=None)
            continue
        dm = float(np.mean([c[n] for c in g]))
        tm = float(np.mean([c[b] for c in g]))
        gl = [c for c in g if c.get("bakedL") is not None]
        out[name] = dict(n=len(g), diff=dm, gloss=tm - dm, total=tm, irr=float(np.mean([c["bakedL"] for c in gl])) if gl else None, alb=float(np.mean([c["albedo"] for c in g])) if "albedo" in g[0] else None)
    fl_ids = set(id(c) for c in fl)
    g = [c for c in cells if id(c) not in fl_ids and c["dist"] >= FAR_FIELD]
    if g:
        dm = float(np.mean([c[n] for c in g])); tm = float(np.mean([c[b] for c in g]))
        out["farfield"] = dict(n=len(g), diff=dm, gloss=tm - dm, total=tm)
    else:
        out["farfield"] = dict(n=0, diff=None, gloss=None, total=None)
    return out, j["exposure"]


def f(x, k=4):
    return "-" if x is None else f"{x:.{k}g}"


rows = {}
for view in sys.argv[1:]:
    seeds = sorted(int(fn.split("_s")[1].split(".")[0]) for fn in os.listdir(os.path.join(ROOT, "build/p31/ref")) if fn.startswith(f"ref_{view}_s") and fn.endswith(".npz"))
    refs = [ref_stats(view, s)[0] for s in seeds]
    rt, ex = rt_stats(view, True) if os.path.exists(os.path.join(ROOT, f"build/p31/rt/{view}.json")) else (None, None)
    rt0 = rt_stats(view, False)[0] if rt else None
    print(f"\n== {view}  path-trace seeds {seeds}  runtime exposure {ex}")
    print("region   | PT n  | PT diffuse (s1/s2)        | RT diffuse  RT/PT | PT gloss share (s1/s2) | RT gloss share | RT share no GTAO | PT total     | RT total")
    rows[view] = {"pt": refs, "rt": rt, "rt_nogtao": rt0}
    for reg in ("near", "mid", "far", "farfield"):
        P = [r[reg] for r in refs]
        pd = [p["diff"] for p in P]
        ps = [(p["gloss"] / (p["diff"] + p["gloss"])) if p["diff"] is not None else None for p in P]
        r = rt[reg] if rt else {}
        rs = (r["gloss"] / r["total"]) if r.get("total") else None
        r0 = rt0[reg] if rt0 else {}
        rs0 = (r0["gloss"] / r0["total"]) if r0.get("total") else None
        pdm = np.mean([x for x in pd if x is not None]) if any(x is not None for x in pd) else None
        print(f"{reg:8s} | {P[0]['n']:5d} | {' / '.join(f(x) for x in pd):25s} | {f(r.get('diff'))} {f((r.get('diff') or 0) / pdm if pdm else None, 3):5s} | {' / '.join(f(x, 3) for x in ps):22s} | {f(rs, 3):14s} | {f(rs0, 3):16s} | {' / '.join(f(p['total']) for p in P)} | {f(r.get('total'))}")
    for reg in ("near", "mid", "far"):
        P = [r[reg] for r in refs]
        r = rt[reg] if rt else {}
        print(f"   {reg}: irradiance E/pi PT {' / '.join(f(p['irr']) for p in P)} RT bake {f(r.get('irr'))} (RT/PT {f((r.get('irr') or 0) / P[0]['irr'], 3) if P[0]['irr'] else '-'}) | albedo PT {' / '.join(f(p['alb'], 3) for p in P)} RT {f(r.get('alb'), 3)}")
    for nm in ("mid", "far"):
        pr = [p[nm]["total"] / p["near"]["total"] if p[nm]["total"] and p["near"]["total"] else None for p in refs]
        rr = rt[nm]["total"] / rt["near"]["total"] if rt and rt[nm]["total"] and rt["near"]["total"] else None
        rr0 = rt0[nm]["total"] / rt0["near"]["total"] if rt0 and rt0[nm]["total"] and rt0["near"]["total"] else None
        print(f"   {nm}/near total: PT {' / '.join(f(x, 3) for x in pr)}  RT {f(rr, 3)}  RT no GTAO {f(rr0, 3)}")
json.dump(rows, open(os.path.join(ROOT, "build/p31/compare.json"), "w"), indent=1)
