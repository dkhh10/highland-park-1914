"""Light pass 35a, K2: per-pixel albedo and light on the R111 near man from the rt35k2.ts captures.
  A   albedo the shader uses (?crowddiag=albedo, lightTest albedo: albedo^(1/2.2), raw)        -> ortho
  F   flash radiance with the real albedo  = (men_f1_clean - men_f0_clean) / FS                -> ortho
  E   flash E/pi on the man                = (white_f1_clean - white_f0_clean) / FS (albedo 1)
  D   day radiance with the real albedo    = men_f0_clean; day E/pi = white_f0_clean
Nearest-man mask: pixels where the men frame differs from the bare frame and the white flash E/pi is above
half its 99th percentile over all men pixels (the far men at 3.3 m and beyond get under a third of it).
Shirt/apron: mask pixels with A_ortho > 0.3 (skin 0.24, dark cloth < 0.04).
  <blender python> -I k2.py build/p35a/k2
"""
import json
import os
import sys

import numpy as np

D = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open("renders/dev/light/pass34/scripts/ratiomap.py").read().split("rgb = lambda")[0].replace("PTD, RTD, VIEW, TERM, OUT = sys.argv[1:6]\n", ""))
J = json.load(open(os.path.join(D, "R111_k2.json")))
ex = J["real"]["exposure"]
assert abs(J["white"]["exposure"] - ex) < 1e-9
FS = J["fs"]
img = lambda n: load_png(os.path.join(D, f"R111_{n}.png"))
lin = lambda n: inv(img(n), ex)
sat = lambda n: float((img(n).max(-1) >= 0.999).mean())
mf0, mf1, bf0, bf1, wf0, wf1 = (lin(n) for n in ("men_f0_clean", "men_f1_clean", "bare_f0_clean", "bare_f1_clean", "white_f0_clean", "white_f1_clean"))
A = img("albedo") ** 2.2
F = (mf1 - mf0) / FS
E = (wf1 - wf0) / FS
o = lambda x: x @ ORTHO
men = (np.abs(mf1 - bf1).max(-1) > 0.05 * np.abs(bf1).max(-1) + 1e-5)
Eo = o(E)
near = men & (Eo > 0.5 * np.percentile(Eo[men], 99))
cloth = near & (o(A) > 0.3)
res = {"exposure": ex, "fs": FS, "saturated_share": {n: sat(n) for n in ("men_f1_clean", "white_f1_clean", "men_f0_clean")},
       "n_men_px": int(men.sum()), "n_near_px": int(near.sum()), "n_cloth_px": int(cloth.sum())}
ys, xs = np.nonzero(near)
res["near_box_px"] = [int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())] if len(xs) else None


def st(v, m):
    x = v[m]
    return {"mean": float(x.mean()), "p10": float(np.percentile(x, 10)), "p50": float(np.median(x)), "p90": float(np.percentile(x, 90)), "max": float(x.max())}


res["albedo_ortho_cloth"] = st(o(A), cloth)
res["albedo_lum709_cloth"] = st(A @ np.array([0.2126, 0.7152, 0.0722]), cloth)
res["flash_E_over_pi_cloth"] = st(Eo, cloth)
res["flash_radiance_ortho_cloth"] = st(o(F), cloth)
eff = o(F) / np.maximum(Eo, 1e-9)
res["effective_albedo_F_over_E_cloth"] = st(eff, cloth)
res["effective_over_A_cloth"] = st(eff / np.maximum(o(A), 1e-6), cloth)
res["day_E_over_pi_cloth"] = st(o(wf0), cloth)
res["day_effective_albedo_cloth"] = st(o(mf0) / np.maximum(o(wf0), 1e-9), cloth)
# pass 34's estimator on these frames: brightest half of the near man's flash frame (by men_f1 ortho)
y1 = o(mf1)
top = cloth & (y1 >= np.median(y1[cloth]))
res["pass34_style_top_half"] = {"flash_radiance_ortho": float(o(F)[top].mean()), "E_over_pi": float(Eo[top].mean()), "albedo_ortho": float(o(A)[top].mean())}
json.dump(res, open(os.path.join(D, "k2.json"), "w"), indent=1)
print(json.dumps(res, indent=1))
# mask preview: albedo | E/pi (x4) | cloth mask
import OpenImageIO as oiio
h, w = near.shape
pv = np.concatenate([np.repeat(A[..., :1] ** (1 / 2.2), 3, -1), np.repeat(np.clip(Eo * 4, 0, 1)[..., None] ** (1 / 2.2), 3, -1),
                     np.stack([cloth, near & ~cloth, men & ~near], -1).astype(np.float64)], 1)
out = oiio.ImageOutput.create(os.path.join(D, "k2_masks.png"))
out.open(os.path.join(D, "k2_masks.png"), oiio.ImageSpec(3 * w, h, 3, "uint8"))
out.write_image((np.clip(pv, 0, 1) * 255).astype(np.uint8))
out.close()
# share of cloth pixels whose final albedo exceeds the load-time clamp (Rec.709 luminance; the clamp acts on the palette
# colour, the cloth atlas tone (up to ATLAS_TONE_MAX 1.25) and the weave cavity / mean multiply after it)
lum709 = A @ np.array([0.2126, 0.7152, 0.0722])
amax = float(open("build/p35a/albedo_max.txt").read()) if os.path.exists("build/p35a/albedo_max.txt") else 0.5521031746094038
print("cloth px above clothingAlbedoMax", amax, ":", float((lum709[cloth] > amax).mean()), "max lum", float(lum709[cloth].max()))
