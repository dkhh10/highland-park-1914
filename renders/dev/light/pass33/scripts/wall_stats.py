"""Light pass 33 step F: env.wall.bay_4storey (shop-side face, X 741 ft) in the far field, runtime against
the path trace, per height band, from diag_far.json (runtime capture cells joined to path-trace pixels).
  python3 build/p33/wall_stats.py <diag_far.json> [label]
"""
import json
import sys
from collections import defaultdict

d = json.load(open(sys.argv[1]))
lab = sys.argv[2] if len(sys.argv) > 2 else ""
print(f"env.wall.bay_4storey far-field cells {lab}: runtime total (key on, GTAO off) / path-trace diffuse + glossy; decoded bake E/pi against path-trace E/pi")
for v in ("R111", "W02", "R004", "W04"):
    W = [r for r in d.get(v, []) if r["obj"] == "env.wall.bay_4storey"]
    if not W:
        continue
    t = sum(r["rt_tot"] for r in W) / max(sum(r["pt_dif"] + r["pt_glo"] for r in W), 1e-12)
    zb = defaultdict(lambda: [0, 0.0, 0.0, 0.0, 0.0])
    for r in W:
        k = "Z < 3 ft (dado)" if r["Z"] < 3 else ("Z 3-10 ft" if r["Z"] < 10 else "Z >= 10 ft")
        z = zb[k]
        z[0] += 1; z[1] += r["rt_tot"]; z[2] += r["pt_dif"] + r["pt_glo"]; z[3] += r["rt_bake"] or 0; z[4] += r["pt_irr"]
    print(f"{v}: cells {len(W)}, total RT/PT {t:.2f} | " + " | ".join(f"{k}: n {z[0]}, RT/PT {z[1] / max(z[2], 1e-12):.2f}, bake/PT irr {z[3] / max(z[4], 1e-12):.1f}" for k, z in sorted(zb.items())))
