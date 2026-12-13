# Bake 17: which probe_men.json man is an exported runtime man (plan centroid of his vertices).
#   python build/bake17/man_match.py CAM STATE
import json, sys
import numpy as np
cam, st = sys.argv[1], sys.argv[2]
import os; D = os.environ.get("B17OUT", "build/bake17")
EX = json.load(open(f"{D}/{cam}_export.json"))
pos = np.fromfile(f"{D}/{cam}_export.pos.f32", np.float32).reshape(-1, 3)
idx = np.fromfile(f"{D}/{cam}_export.idx.u32", np.uint32).reshape(-1, 3)
men = json.load(open("world/lighting/probe_men.json"))["states"][st]["men"]
FT = 0.3048
for o in EX["objs"]:
    if o["kind"] != "near":
        continue
    t = idx[o["ioff"] // 3: o["ioff"] // 3 + o["nt"]]
    v = pos[np.unique(t.ravel())]
    X, Y = v[:, 0].mean() / FT, -v[:, 2].mean() / FT
    d = [(np.hypot(m["X"] - X, m["Y"] - Y), m["id"]) for m in men]
    d.sort()
    print(o["man"], f"X {X:.1f} Y {Y:.1f}", "nearest", d[0][1], f"{d[0][0]:.2f} ft")
