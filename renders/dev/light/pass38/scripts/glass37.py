"""Light pass 37: the glazing's radiance, path trace against runtime, on interior glass pixels (material
mat.env.glass_wired on the pixel and its 8 neighbours). Path-trace passes per pixel (Environment = straight
transmission to the sky, Diffuse / Glossy = the soot film, Volume, the remainder = Translucent transmission),
runtime bare_f0 and bare_f0_nohaze, inverted as cmp34.   <blender python> -I glass37.py <ptdir> <rtdir> VIEW [VIEW...]"""
import json, os, sys
import numpy as np
sys.argv, _a = sys.argv[:1] + sys.argv[1:4], sys.argv
exec(open(os.path.join(os.path.dirname(__file__), "split37.py")).read().split("d = np.load")[0])
PTD, RTD = _a[1], _a[2]
for VIEW in _a[3:]:
    d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
    g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
    h, w = d["Combined_R"].shape
    idm = json.load(open([os.path.join(PTD, f) for f in os.listdir(PTD) if f.startswith("idmap_")][0]))
    gid = idm["material"]["mat.env.glass_wired"]
    g = np.abs(d["Material Index_X"] - gid) < 0.5
    gi = g.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            gi &= np.roll(np.roll(g, dy, 0), dx, 1)
    rj = json.load(open(os.path.join(RTD, f"{VIEW}.json")))
    ex = rj["exposure"]
    rt = down(inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f0.png")), ex), h, w)
    rtn = down(inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f0_nohaze.png")), ex), h, w)
    m = gi
    Y = lambda a: float((a[m] @ REC).mean())
    comb, env, dif, glo, vol = g3("Combined"), g3("Environment"), (g3("Diffuse Direct") + g3("Diffuse Indirect")) * g3("Diffuse Color"), (g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color"), g3("Volume Direct") + g3("Volume Indirect")
    tl = comb - env - dif - glo - vol
    Pz = d["Position_Z"][m]
    print(f"== {VIEW}: glass px {int(g.sum())}, interior {int(m.sum())}, z {Pz.min():.1f}-{Pz.max():.1f} m")
    print(f"  PT combined {Y(comb):.4f} = env (straight) {Y(env):.4f} + translucent {Y(tl):.4f} + soot diffuse {Y(dif):.4f} + glossy {Y(glo):.4f} + volume {Y(vol):.4f}")
    print(f"  RT bare_f0 {Y(rt):.4f}  no haze {Y(rtn):.4f}  -> RT/PT {Y(rt) / Y(comb):.3f}; RT nohaze / PT (comb - vol) {Y(rtn) / (Y(comb) - Y(vol)):.3f}; clipped RT px share {float((load_png(os.path.join(RTD, f'{VIEW}_bare_f0.png')).max(-1) >= 254).mean()):.3f}")
