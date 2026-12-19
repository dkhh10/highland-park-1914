"""Light pass 39 item 1: writes assets/light/shop_se.hazeFar.json, the haze source of the shop's regions west of the
coarse probe grid (which ends at the south-east block, X 483 ft; the runtime's hazeSourceSH clamped there), from
panoramas path-traced in the reference scene (pano38.py, build/p41/pano_far, 128 x 64 px, 128 spp, state B, haze of
light_pass.py add_haze): per region and probe level, the sphere-mean radiance c0 (rgb, E/pi unit as the probes) and the
vertical band-1 moment bUp = 3 mean(L sin(elevation)) (Y1 x L1-1, as hazeSourceSH's b). Craneway No. 1: mean over its
six positions (X 455, Y 60-500). West half: per level the median over its twelve positions (X 290, 350, 410; Y 100,
150, 300, 500): the Y 150 row at 15 ft sits in a glazing cavity (c0 20 x the others).
  python hazefar39.py build/p41/panofar.json"""
import json, os, sys
import numpy as np
ROOT = os.getcwd()
P = json.load(open(sys.argv[1]))
plant = json.load(open(os.path.join(ROOT, "world/layout/plant.json")))
bl = {b["id"]: b for b in plant["structure"]["bldg.shop"]["blocks"]}
cw = next(b for b in plant["buildings"] if b["id"] == "bldg.craneway1") if "buildings" in plant else None
levels = [1.0, 5.0, 11.0, 15.0]
out = {"what": __doc__.split("\n  python")[0], "levels_ft": levels, "unit": "E/pi relative to overcast zenith radiance 1 (shop_se.probes.json)", "regions": []}
for rid, pre, agg in (("craneway1", "C", "mean"), ("west", "W", "median")):
    c0s, bus = [], []
    for z in levels:
        rows = [r for k, r in P.items() if k.startswith(pre) and abs(r["plant_ft"][2] - z) < 0.01]
        c = np.array([r["pt"]["c0"] for r in rows]); bu = np.array([r["pt"]["b_up"] for r in rows])
        f = np.mean if agg == "mean" else np.median
        c0s.append([round(float(v), 6) for v in f(c, 0)]); bus.append(round(float(f(bu)), 6))
    out["regions"].append({"id": rid, "c0": c0s, "bUp": bus, "n": len(rows)})
out["regions"][0]["X_ft"] = [427, 483]
out["regions"][0]["src"] = "world/layout/plant.json bldg.craneway1 footprint X 427-483"
out["regions"][1]["X_ft"] = bl["west"]["X"]
out["regions"][1]["src"] = "world/layout/plant.json structure bldg.shop blocks west X"
out["gridFrom_ft"] = bl["se"]["X"][0]
out["gridFrom_src"] = "the south-east block's west wall (plant.json blocks se X[0]); the coarse probe grid starts at X 493, 10 ft inside it"
json.dump(out, open(os.path.join(ROOT, "assets/light/shop_se.hazeFar.json"), "w"), indent=1)
print(json.dumps(out["regions"], indent=0)[:1500])
