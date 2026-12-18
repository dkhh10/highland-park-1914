"""Light pass 36 item 3: the flywheel rack's runtime albedo (debug 7) and baked AO (debug 5), old main (49962bff) vs this
tree, on the rack's pixels: path-trace positions within +-0.7 m of a rack_flywheel placement, above 0.2 m, where both
captures have a fully covered debug AO pixel (b = 255; the fill asset has no lightmap and drops out). The AO-grime factor
1 - 0.45 (1 - AO)^1.5 (library.json grimeModel.aoGrime) is applied to the AO to predict the albedo ratio.
  <blender python> -I rackalb.py <ptdir> <rt_old> <rt_new> VIEW...  """
import json, os, sys
import numpy as np
PTD, RO, RN = sys.argv[1:4]
VIEWS_ = sys.argv[4:]
sys.argv = [sys.argv[0], PTD, RN, "/dev/null"]
exec(open(os.path.join(os.path.dirname(__file__), "spec36.py")).read().split("res = {}")[0])
FT = 0.3048
pl = [p for p in json.load(open("world/layout/background_se.json"))["placements"] if p["asset"] == "prop.bg.rack_flywheel"]
for view in VIEWS_:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz")); h, w = day["Combined_R"].shape
    Pp = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1)
    m = np.zeros((h, w), bool)
    for p in pl:
        m |= (np.abs(Pp[..., 0] - p["at"]["X"] * FT) < 0.7) & (np.abs(Pp[..., 1] - p["at"]["Y"] * FT) < 0.7) & (Pp[..., 2] > 0.2)
    got = {}
    for tag, d in (("old", RO), ("new", RN)):
        a = load_png(os.path.join(d, f"{view}_bakedAO.png")); al = load_png(os.path.join(d, f"{view}_albedo.png"))
        got[tag] = (down(a[..., 0], h, w), down((a[..., 2] > 0.99).astype(float), h, w) > 0.99, down(al ** 2.2, h, w) @ ORTHO, down(al, h, w))
    ok = m & got["old"][1] & got["new"][1]
    if ok.sum() < 20:
        print(view, "too few rack pixels", ok.sum()); continue
    g = lambda ao: 1 - 0.45 * np.clip(1 - ao, 0, 1) ** 1.5
    ao_o, ao_n = got["old"][0][ok], got["new"][0][ok]
    al_o, al_n = got["old"][2][ok], got["new"][2][ok]
    print(f"{view}: n {ok.sum()}  albedo old {al_o.mean():.4f} new {al_n.mean():.4f} ratio {al_n.mean() / al_o.mean():.3f} | AO old {ao_o.mean():.3f} new {ao_n.mean():.3f} | "
          f"grime old {g(ao_o).mean():.3f} new {g(ao_n).mean():.3f} ratio {g(ao_n).mean() / g(ao_o).mean():.3f} | albedo/grime old {(al_o / g(ao_o)).mean():.4f} new {(al_n / g(ao_n)).mean():.4f}")
