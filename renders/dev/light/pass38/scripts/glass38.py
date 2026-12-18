"""Light pass 38 item 3: the glazing of a view, pixel by pixel. PT glass = material mat.env.glass_wired (idmap);
RT glass = the pixels where the glassScale 1/16 and 1/32 captures differ (cmp37's rule), read at full resolution and
reduced to the PT grid as a coverage fraction. Splits the PT-glass band's RT/PT into: pixels both call glass
(radiance ratio there), PT glass that the RT does not draw as glass, RT glass where the PT has none; the same for a
second runtime capture set (e.g. diag envLod 0). Radiance by elevation and by distance for the pixels both call glass.
  <blender python> glass38.py <ptdir> <rtdir> VIEW [<rtdir2> ...]
"""
import json, os, sys
import numpy as np

A = sys.argv[1:]
PTD, RTD, VIEW = A[0], A[1], A[2]
EXTRA = A[3:]
sys.argv = [sys.argv[0], PTD, RTD, VIEW]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "split37.py")).read().split("d = np.load")[0])
d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
h, w = d["Combined_R"].shape
cam = d["cam"]
Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
valid = np.abs(Pp).sum(-1) > 1e-6
dist = np.linalg.norm(Pp - cam, axis=-1)
idm = json.load(open([os.path.join(PTD, f) for f in os.listdir(PTD) if f.startswith("idmap_")][0]))
gid = idm["material"]["mat.env.glass_wired"]
ptg = (np.abs(d["Material Index_X"] - gid) < 0.5) & valid
pt = g3("Combined")
lum = lambda a, m: float((a[m] @ ORTHO).sum())
for rtd in [RTD] + EXTRA:
    ex = json.load(open(os.path.join(rtd, f"{VIEW}.json")))["exposure"]
    b16 = load_png(os.path.join(rtd, f"{VIEW}_bare_f0_glass16.png")).astype(int)
    b32 = load_png(os.path.join(rtd, f"{VIEW}_bare_f0_glass32.png")).astype(int)
    gm = (np.abs(b16 - b32).max(-1) > 1).astype(np.float64)
    G16, G32 = inv(b16.astype(np.uint8), ex), inv(b32.astype(np.uint8), ex)
    fix = G32 + 32 * (G16 - G32) * 31 / 32
    rt_full = np.where(gm[..., None] > 0, fix, inv(load_png(os.path.join(rtd, f"{VIEW}_bare_f0.png")), ex))
    rt = down(rt_full, h, w)
    rtg = down(gm[..., None], h, w)[..., 0]          # RT glass coverage per PT pixel
    both = ptg & (rtg > 0.99)
    ptonly = ptg & (rtg < 0.01)
    edge = ptg & ~both & ~ptonly
    rtonly = ~ptg & (rtg > 0.5) & valid
    tot = lum(pt, ptg)
    print(f"== {VIEW} {os.path.basename(rtd)}: PT glass px {int(ptg.sum())}, RT glass px (cov>0.5) {int((rtg > 0.5).sum())}; band RT/PT {lum(rt, ptg) / tot:.3f}")
    for nm, m in (("both glass", both), ("edge (partial)", edge), ("PT glass, RT not", ptonly)):
        if m.any():
            print(f"   {nm:18s} n {int(m.sum()):5d}  PT share {lum(pt, m) / tot:.3f}  RT/PT {lum(rt, m) / max(lum(pt, m), 1e-12):.2f}  RT share {lum(rt, m) / tot:.3f}")
    if rtonly.any():
        print(f"   RT glass, PT not   n {int(rtonly.sum()):5d}  RT there / PT there {lum(rt, rtonly) / max(lum(pt, rtonly), 1e-12):.2f}  (excess over the PT glass band {(lum(rt, rtonly) - lum(pt, rtonly)) / tot:+.3f})")
    if both.any():
        el = np.degrees(np.arctan2(Pp[..., 2] - cam[2], np.linalg.norm(Pp[..., :2] - cam[:2], axis=-1)))
        print("   both glass by distance: " + "  ".join(f"{a}-{b} m: n {int((both & (dist >= a) & (dist < b)).sum())} RT/PT {lum(rt, both & (dist >= a) & (dist < b)) / max(lum(pt, both & (dist >= a) & (dist < b)), 1e-12):.2f}" for a, b in ((0, 15), (15, 30), (30, 60), (60, 200)) if (both & (dist >= a) & (dist < b)).sum() > 20))
        print("   both glass by elevation: " + "  ".join(f"{a}-{b} deg: n {int((both & (el >= a) & (el < b)).sum())} RT/PT {lum(rt, both & (el >= a) & (el < b)) / max(lum(pt, both & (el >= a) & (el < b)), 1e-12):.2f}" for a, b in ((0, 5), (5, 10), (10, 20), (20, 40), (40, 90)) if (both & (el >= a) & (el < b)).sum() > 20))
        # per-pixel radiance distribution
        r = (rt[both] @ ORTHO) / np.maximum(pt[both] @ ORTHO, 1e-12)
        print(f"   both glass per-pixel RT/PT p10 {np.percentile(r, 10):.2f} p50 {np.percentile(r, 50):.2f} p90 {np.percentile(r, 90):.2f}; PT glass radiance p50 {np.percentile(pt[both] @ ORTHO, 50):.4f} RT {np.percentile(rt[both] @ ORTHO, 50):.4f}")
