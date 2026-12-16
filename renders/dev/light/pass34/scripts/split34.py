"""Light pass 34: splits the runtime / path trace ratio of the daylight term on the floor bands into
albedo x irradiance (+ glossy share): PT diffuse irradiance = (Diffuse Direct + Indirect) / Diffuse
Color, PT glossy = Glossy Direct + Indirect; runtime albedo from the lightTest albedo capture (debug 7,
raw output, read as sRGB-encoded), runtime radiance from the bare_f0 capture (held exposure, inverse
colour curve). Ortho-weighted means over the band pixels.
  <blender python> -I split34.py <ptdir> <rtdir> VIEW [VIEW ...]
"""
import json
import os
import sys

import numpy as np

sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
PTD, RTD, VIEWS = ARGS[0], ARGS[1], ARGS[2:]
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "ratiomap.py")).read().split("rgb = lambda")[0].replace("PTD, RTD, VIEW, TERM, OUT = sys.argv[1:6]\n", "")
exec(src)
for VIEW in VIEWS:
    d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
    g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
    comb = g3("Combined")
    dl = g3("Diffuse Direct") + g3("Diffuse Indirect")
    dc = g3("Diffuse Color")
    gc = g3("Glossy Color")
    gl = (g3("Glossy Direct") + g3("Glossy Indirect")) * gc
    vol = g3("Volume Direct") + g3("Volume Indirect")
    h, w = comb.shape[:2]
    Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    dist = np.linalg.norm(Pp - d["cam"], axis=-1)
    mi = d["Material Index_X"]
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15)
    rj = json.load(open(os.path.join(RTD, f"{VIEW}.json")))
    rt = down(inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f0.png")), rj["exposure"]), h, w)
    ap = os.path.join(RTD, f"{VIEW}_albedo.png")
    alb = down(load_png(ap) ** 2.2, h, w) if os.path.exists(ap) else None
    print(f"== {VIEW}")
    for nm, a, b in (("floor near", 2, 6), ("floor mid", 6, 15), ("floor far", 15, 40)):
        m = floor & (dist >= a) & (dist < b)
        if not m.any():
            continue
        o = lambda x: float((x[m] @ ORTHO).mean())
        Ept = o(dl) / max(o(dc), 1e-9)
        row = f"  {nm:10s} n {int(m.sum()):6d} | radiance RT/PT {o(rt) / o(comb):.2f} | PT abs: comb {o(comb):.5f} diff {o(dl * dc):.5f} gloss {o(gl):.5f} vol {o(vol):.5f} | RT {o(rt):.5f} | PT albedo {o(dc):.3f}"
        if alb is not None:
            Ert = o(rt) / max(o(alb), 1e-9)
            row += f" RT albedo {o(alb):.3f} (RT/PT {o(alb) / o(dc):.2f}) | E/pi PT {Ept:.4f} RT(radiance/albedo, incl. spec) {Ert:.4f} ratio {Ert / Ept:.2f}"
        print(row)
