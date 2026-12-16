"""Light pass 33 step G1: floor-standing placements (state AB, Z < 0.3 ft) of background_se.json,
dressing_se.json and both magneto layouts inside X 537-637, Y 113-176 ft whose manifest bbox_m changed
between the manifest of the last committed mask (arg 1) and the worktree's.
  python3 build/p33/mask_bbox.py build/p33/manifest_e22.json
"""
import json
import sys

old = {a["id"]: (a.get("bbox_m"), (a.get("sockets_ft") or {}).get("operator")) for a in json.load(open(sys.argv[1]))["assets"]}
new = {a["id"]: (a.get("bbox_m"), (a.get("sockets_ft") or {}).get("operator")) for a in json.load(open("assets/manifest.json"))["assets"]}
pl = []
for f in ("world/layout/background_se.json", "world/layout/dressing_se.json"):
    pl += [(f.split("/")[-1], p["id"], p["asset"], p["at"]) for p in json.load(open(f))["placements"] if p.get("state", "AB") == "AB" and p["at"].get("Z", 0) < 0.3]
for st in ("A", "B"):
    pl += [(f"magneto_{st}", p.get("id", ""), p["asset"], p["at"]) for p in json.load(open(f"world/layout/magneto_{st}.json"))["props"] if p["at"].get("Z", 0) < 0.3]
seen = {}
for src, pid, asset, at in pl:
    if 537 <= at["X"] <= 637 and 113 <= at["Y"] <= 176:
        seen.setdefault(asset, []).append((src, pid, at["X"], at["Y"]))
for asset, where in sorted(seen.items()):
    a, b = old.get(asset), new.get(asset)
    flag = "CHANGED" if a != b else "same"
    print(f"{flag} {asset} x{len(where)} | old {a} | new {b} | e.g. {where[0]}")
