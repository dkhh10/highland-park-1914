"""light-rebake53 (D235 ruling 2, a diagnostic only: nothing is tuned to it). The model's own daylight factor on a
horizontal working plane: baked horizontal illuminance inside over the illuminance of the same sky on an unobstructed
horizontal plane outside. Read from the shipped probes, no render, no plate.

  inside:  the +y face (world up) of each probe = E/pi on an upward plane, unit relative to overcast zenith radiance 1
           (assets/light/shop_se.probes.json, shop-wide grid 20 ft, Z 1/5/11/15 ft, one set for both states;
            assets/light/shop_se.probes_line_{A,B}.bin, the per-state line grid 2 ft, Z 1/2.5/3.75/4.75/5.75/7.5 ft)
  outside: the same sky open on an upward plane, E/pi = Lz (r + (1 - r) 2/3) Y(colour) (as light_pass.py incident_meter;
           7/9 Y for the CIE overcast form, r = 1/3)
  DF = Rec.709 luminance(inside) / outside.
Working plane: Z 2.5 ft (0.76 m) and 3.75 ft (1.14 m), the line grid's levels nearest bench height; on the shop grid
linear between its Z 1 and Z 5 ft levels (an interpolation: no probe sits at the working plane there).
  python3 renders/dev/light/rebake53/scripts/daylight_factor.py > out.json
"""
import json, struct, sys
from statistics import median

ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
Y709 = (0.2126, 0.7152, 0.0722)
lm = json.load(open(f"{ROOT}/assets/light/shop_se.lightmap.json"))
sky = lm["bake"]["sky"]
r = sky["horizonRatio"]
OUT = sky["zenithRadiance"] * (r + (1 - r) * 2 / 3) * sum(c * w for c, w in zip(sky["color_linear"], Y709))
lum = lambda rgb: sum(c * w for c, w in zip(rgb, Y709))
res = {"outside_E_over_pi": round(OUT, 5), "sky": {k: sky[k] for k in ("model", "zenithRadiance", "horizonRatio", "color_linear")}}

# shop-wide grid
p = json.load(open(f"{ROOT}/assets/light/shop_se.probes.json"))
nx, ny, nz = p["dims"]; d = p["data"]
def up(i, j, k):  # face +y (index 2) of probe (x i, plant-Y j, height k)
    o = ((k * ny + j) * nx + i) * 18 + 2 * 3
    return lum(d[o:o + 3])
X = [p["origin_ft"]["X"] + i * p["step_ft"] for i in range(nx)]
Y = [p["origin_ft"]["Y"] + j * p["step_ft"] for j in range(ny)]
Z = p["Z_ft"]
shop = {}
for zw in (2.5, 3.75):
    f = (zw - Z[0]) / (Z[1] - Z[0])
    g = [[(1 - f) * up(i, j, 0) + f * up(i, j, 1) for i in range(nx)] for j in range(ny)]
    df = [[100 * v / OUT for v in row] for row in g]
    allv = sorted(v for row in df for v in row)
    shop[f"Z{zw}ft"] = {
        "median_pct": round(median(allv), 2), "p10_pct": round(allv[len(allv) // 10], 2), "p90_pct": round(allv[9 * len(allv) // 10], 2),
        "byX_medianOverY_pct": {int(X[i]): round(median(df[j][i] for j in range(ny)), 2) for i in range(nx)},
        "byY_medianOverX_pct": {int(Y[j]): round(median(df[j]), 2) for j in range(ny)},
    }
res["shopGrid"] = {"note": "one probe set for both states (the static scene); X runs across the sawtooth (glazing faces east), Y along it; block walls X 483-741, Y 30-568 ft", "levels": shop}

# per-state line grids (rgb9e5)
def rgb9e5(u):
    e = (u >> 27) - 15 - 9
    return [((u >> s) & 511) * 2.0 ** e for s in (0, 9, 18)]
res["lineGrid"] = {}
for s in ("A", "B"):
    L = lm["lineProbes"][s]; nx2, ny2, nz2 = L["dims"]
    raw = open(f"{ROOT}/{L['file']}", "rb").read()
    u = struct.unpack(f"<{len(raw) // 4}I", raw)
    out = {}
    for k, zf in enumerate(L["Z_ft"]):
        if zf not in (2.5, 3.75):
            continue
        df = [[100 * lum(rgb9e5(u[((k * ny2 + j) * nx2 + i) * 6 + 2])) / OUT for i in range(nx2)] for j in range(ny2)]
        allv = sorted(v for row in df for v in row)
        Xs = [L["origin_ft"]["X"] + i * L["step_ft"] for i in range(nx2)]
        out[f"Z{zf}ft"] = {"median_pct": round(median(allv), 2), "p10_pct": round(allv[len(allv) // 10], 2), "p90_pct": round(allv[9 * len(allv) // 10], 2),
                           "byX_every10ft_medianOverY_pct": {int(Xs[i]): round(median(df[j][i] for j in range(ny2)), 2) for i in range(0, nx2, 5)}}
    res["lineGrid"][s] = {"extent_ft": {"X": [L["origin_ft"]["X"], L["origin_ft"]["X"] + (nx2 - 1) * L["step_ft"]], "Y": [L["origin_ft"]["Y"], L["origin_ft"]["Y"] + (ny2 - 1) * L["step_ft"]]},
                          "includes": "the state's line, dressing and proxy men (bakedWith)", "levels": out}
print(json.dumps(res, indent=1))
