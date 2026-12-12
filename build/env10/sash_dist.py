# Environment pass 10, item 5: distance of the sash instances in each camera's horizontal view and
# the runtime LOD band they fall in (high tier: lod1 from 18 m, lod2 from 45 m, world/src/renderer.ts;
# d = centre distance - bounding radius as in world/src/instancing.ts), plus triangles per LOD.
#   python3 build/env10/sash_dist.py
import json
import math

FT = 0.3048
m = json.load(open("assets/manifest.json"))
tri = {a["id"]: a["triangles"] for a in m["assets"]}
for a in m["assets"]:
    if "sash" in a["id"]:
        print(a["id"], "triangles lod0/1/2", a["triangles"], "instances", a.get("instances"))
d = json.load(open("build/assets/env/env_instances.json"))["assets"]
H = {"env.wall.sash.16x11_5": (16, 11.5), "env.wall.sash.16x8_5": (16, 8.5), "env.wall.sash.14x10": (14, 10)}
for cam in ["R001", "R003", "R108"]:
    c = json.load(open(f"world/cameras/{cam}.json"))
    p, t, f = c["position"], c["target"], c["focalLength_mm_35eq"]
    hf = math.atan(18 / f)
    yaw = math.atan2(t["Y"] - p["Y"], t["X"] - p["X"])
    for aid, (w, h) in H.items():
        ds = []
        for i in d[aid]:
            r = math.radians(i["rotZ"])
            cx, cy, cz = i["X"] + math.cos(r) * w / 2, i["Y"] + math.sin(r) * w / 2, i["Z"] + h / 2
            ang = (math.atan2(cy - p["Y"], cx - p["X"]) - yaw + math.pi) % (2 * math.pi) - math.pi
            if abs(ang) > hf * 1.05:
                continue
            dc = math.dist((cx, cy, cz), (p["X"], p["Y"], p["Z"])) * FT
            ds.append(dc - math.hypot(w, h, 0.6) / 2 * FT)
        if ds:
            n1 = sum(1 for x in ds if 18 <= x < 45)
            n2 = sum(1 for x in ds if x >= 45)
            extra = (tri[aid][0] - tri[aid][2]) * n2 + (tri[aid][0] - tri[aid][1]) * n1
            print(f"{cam} {aid}: {len(ds)} in horizontal view, d {min(ds):.1f}-{max(ds):.1f} m, lod0 {len(ds) - n1 - n2}, lod1 {n1}, lod2 {n2}; "
                  f"all at lod0 = +{extra} triangles")
