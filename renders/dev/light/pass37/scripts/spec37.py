"""Light pass 37 item 2: the floor's specular per band. Runtime: probe specular as drawn (bare_f0 - bare_f0_nospec) and
unoccluded (bare_f0_noocc - bare_f0_nospec), so the bake-ratio occlusion is their ratio. Path trace: Glossy (Direct +
Indirect) x Glossy Color, with haze and (optional second dir) without. Ortho luminance sums over the cmp34 floor bands.
  <blender python> -I spec37.py <ptdir> <rtdir> VIEW [VIEW ...] [--nohaze <ptdir2>]"""
import json, os, sys
import numpy as np

A = sys.argv[1:]
NH = A[A.index("--nohaze") + 1] if "--nohaze" in A else None
if NH:
    i = A.index("--nohaze")
    A = A[:i] + A[i + 2:]
PTD, RTD, VIEWS = A[0], A[1], A[2:]
sys.argv = [sys.argv[0], PTD, RTD, VIEWS[0]]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "split37.py")).read().split("d = np.load")[0])
for V in VIEWS:
    d = np.load(os.path.join(PTD, f"pt_{V}_day.npz"))
    g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
    h, w = d["Combined_R"].shape
    P_ = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    valid = np.abs(P_).sum(-1) > 1e-6
    dist = np.linalg.norm(P_ - d["cam"], axis=-1)
    floor = (np.abs(d["Material Index_X"] - 1) < 0.5) & (np.abs(P_[..., 2]) < 0.15) & valid
    ex = json.load(open(os.path.join(RTD, f"{V}.json")))["exposure"]
    c = lambda k: down(inv(load_png(os.path.join(RTD, f"{V}_{k}.png")), ex), h, w)
    f0, ns, no = c("bare_f0"), c("bare_f0_nospec"), c("bare_f0_noocc") if os.path.exists(os.path.join(RTD, f"{V}_bare_f0_noocc.png")) else None
    gin, gcol = g3(d, "Glossy Direct") + g3(d, "Glossy Indirect"), g3(d, "Glossy Color")
    pgl = gin * gcol
    if NH:
        dn = np.load(os.path.join(NH, f"pt_{V}_day.npz"))
        pgl_n = (g3(dn, "Glossy Direct") + g3(dn, "Glossy Indirect")) * g3(dn, "Glossy Color")
        pdf_n = (g3(dn, "Diffuse Direct") + g3(dn, "Diffuse Indirect")) * g3(dn, "Diffuse Color")
        pdf = (g3(d, "Diffuse Direct") + g3(d, "Diffuse Indirect")) * g3(d, "Diffuse Color")
    S = lambda a, m: float((a[m] @ ORTHO).sum())
    for nm, a, b in (("near", 2, 6), ("mid", 6, 15), ("far", 15, 40)):
        m = floor & (dist >= a) & (dist < b)
        if not m.any():
            continue
        so = S(f0 - ns, m)
        out = f"{V} {nm:4s} n {int(m.sum()):6d}: spec/PTgloss {so / S(pgl, m):.2f}"
        if no is not None:
            su = S(no - ns, m)
            out += f"  unoccluded {su / S(pgl, m):.2f}  occ {so / su:.2f}"
        out += f"  | PT glossy Color {float((gcol[m] @ REC).mean()):.3f}  glossy in {float((gin[m] @ REC).mean()):.4f}"
        if NH:
            out += f"  | PT no-haze / haze: glossy {S(pgl_n, m) / S(pgl, m):.2f} diffuse {S(pdf_n, m) / S(pdf, m):.2f}"
        print(out)
