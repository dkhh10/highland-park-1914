"""Light pass 36 item 4: is the pier's runtime profile the path trace's profile sampled on the atlas texels and interpolated
bilinearly? PT diffuse light on the pier (pierprof.py's selection) per 2 cm of height; texel values = PT mean over each texel
(height t_m, phase swept); model = linear interpolation between texel centres; printed per 0.25 m bin against the runtime.
  <blender python> -I piermodel.py <pt.npz> <view> <lmdir> <texel_m>"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pierprof.py")).read()
ARGV = sys.argv[:]
sys.argv = ARGV[:4]
exec(src.split("edges = np.arange")[0])
T = float(ARGV[4])
zf = np.arange(0.0, 4.0, 0.02) + 0.01
fine = np.array([Lpt[pm2 & (np.abs(z - c) < 0.01)].mean() if (pm2 & (np.abs(z - c) < 0.01)).sum() > 5 else np.nan for c in zf])
ok = np.isfinite(fine)
zf, fine = zf[ok], fine[ok]
edges = np.arange(0.0, 4.01, 0.25)
best = None
for ph in np.arange(0, T, T / 8):
    cs = np.arange(ph - T, 4.0 + T, T) + T / 2
    tv = np.array([fine[np.abs(zf - c) <= T / 2].mean() if (np.abs(zf - c) <= T / 2).any() else np.nan for c in cs])
    g = np.isfinite(tv)
    model = np.interp(zf, cs[g], tv[g])
    rows = []
    for a, b in zip(edges[:-1], edges[1:]):
        m = (zf >= a) & (zf < b); mr = pm2 & (z >= a) & (z < b)
        if m.sum() < 3 or mr.sum() < 20:
            continue
        rows.append(((a + b) / 2, model[m].mean() / fine[m].mean(), rt[mr].mean() / Lpt[mr].mean()))
    err = np.mean([abs(np.log(r[1] / r[2])) for r in rows if r[0] > 2.4])
    if best is None or err < best[0]:
        best = (err, ph, rows)
print(f"{view}: texel {T} m, best phase {best[1]:.3f} m, mean |log(model/rt)| above 2.4 m {best[0]:.3f}")
print("   z     model/PT   RT/PT")
for zc, mo, r in best[2]:
    print(f"   {zc:5.2f}  {mo:6.2f}   {r:6.2f}")

# Light pass 36: the bake's denoiser (light_pass.py surface_weights_blur, Gaussian sigma 1.2 texels on the same surface)
# on the texel values, then the same bilinear interpolation: the model of the shipped pier.
SIG = 1.2
ph = best[1]
cs = np.arange(ph - 3 * T, 4.0 + 3 * T, T) + T / 2
tv = np.array([fine[np.abs(zf - c) <= T / 2].mean() if (np.abs(zf - c) <= T / 2).any() else np.nan for c in cs])
g = np.isfinite(tv); cs, tv = cs[g], tv[g]
k = np.arange(-4, 5)
bl = np.array([sum(np.exp(-0.5 * (j / SIG) ** 2) * tv[i + j] for j in k if 0 <= i + j < len(tv)) /
               sum(np.exp(-0.5 * (j / SIG) ** 2) for j in k if 0 <= i + j < len(tv)) for i in range(len(tv))])
model = np.interp(zf, cs, bl)
print(f"with the denoiser (sigma {SIG} texels, one-dimensional along the height, the pier being 2 texels wide):")
print("   z     model/PT   RT/PT")
for a, b in zip(edges[:-1], edges[1:]):
    m = (zf >= a) & (zf < b); mr = pm2 & (z >= a) & (z < b)
    if m.sum() < 3 or mr.sum() < 20:
        continue
    print(f"   {(a + b) / 2:5.2f}  {model[m].mean() / fine[m].mean():6.2f}   {rt[mr].mean() / Lpt[mr].mean():6.2f}")
