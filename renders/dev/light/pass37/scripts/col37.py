"""Light pass 37 follow-up: the check:photo column fixed points (R001 whitewash, R004 column_near) against a region path
trace (pt37.py with P37_BORDER, 1280 px, build/p37/pt_col). Pixels within RPX of the point's pixel whose PT position lies
within RM of the point's world position. Light: runtime decoded baked L (debug bakedL) against PT Diffuse Direct +
Indirect. Colour: runtime bare_f0 inverted (cmp34) against PT Combined (ortho luminance).
  <blender python> -I col37.py <ptdir> <rtdir> [<rtdir> ...]"""
import json, os, sys
import numpy as np
PTD, RTDS = sys.argv[1], sys.argv[2:]
sys.argv = [sys.argv[0], PTD, RTDS[0], "R001"]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "split37.py")).read().split("d = np.load")[0])
FP = json.load(open("scorer/ui/fixed_points.json")); FP = FP.get("cameras", FP)
BORDER = {"R001": [0.0, 0.05, 0.93, 1.0], "R004": [0.87, 0.93, 0.46, 0.54]}
RPX, RM = 6, 0.25
for cam, pid in (("R001", "whitewash"), ("R004", "column_near")):
    pt = [p for p in FP[cam]["points"] if p["id"] == pid][0]
    wx, wy, wz = pt["world"]; P0 = np.array([wx, -wz, wy])          # glTF -> Blender
    d = np.load(os.path.join(PTD, f"pt_{cam}_day.npz"))
    g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
    hc, wc = d["Combined_R"].shape
    Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    rows = []
    for rtd in RTDS:
        ex = json.load(open(os.path.join(rtd, f"{cam}.json")))["exposure"]
        col = inv(load_png(os.path.join(rtd, f"{cam}_bare_f0.png")), ex) @ ORTHO
        Lr = decodeL(load_png(os.path.join(rtd, f"{cam}_bakedL.png")))
        H, W = col.shape
        b = BORDER[cam]; x0 = int(round(b[0] * W)); y0 = H - int(round(b[3] * H))
        colc, Lc = col[y0:y0 + hc, x0:x0 + wc], Lr[y0:y0 + hc, x0:x0 + wc]
        px, py = pt["screen"][0] * W - x0, pt["screen"][1] * H - y0
        yy, xx = np.mgrid[0:hc, 0:wc]
        m = (np.hypot(xx + 0.5 - px, yy + 0.5 - py) <= RPX) & (np.linalg.norm(Pp - P0, axis=-1) <= RM)
        PL = (g3("Diffuse Direct") + g3("Diffuse Indirect")) @ REC
        PC = g3("Combined") @ ORTHO
        ml = m & np.isfinite(Lc)
        rows.append((os.path.basename(rtd), int(m.sum()), int(ml.sum()), np.nanmean(Lc[ml]) / PL[ml].mean() if ml.any() else np.nan,
                     colc[m].mean() / PC[m].mean(), PL[m].mean(), PC[m].mean()))
    print(f"== {cam} {pid} ({pt['surface']}); PT crop {wc}x{hc}")
    for r in rows:
        print(f"   {r[0]:8s} px {r[1]:3d} (lit-L px {r[2]:3d}): light RT/PT {r[3]:.2f}  colour RT/PT {r[4]:.2f}   PT L {r[5]:.2e} PT colour {r[6]:.2e}")
