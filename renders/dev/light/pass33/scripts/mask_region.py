"""Light pass 33 step G1: background_se.json placements in the floor-mask change region (X 552-622 ft,
Y 128-161 ft (corrected: image row 0 is the north edge), with a 15 ft margin for the splat radii), old (commit of the last committed mask) against
the worktree.
  python3 build/p33/mask_region.py <old background_se.json>
"""
import json
import sys


def load(f):
    return {p["id"]: p for p in json.load(open(f))["placements"]}


o = load(sys.argv[1])
n = load("world/layout/background_se.json")


def inr(p):
    return 537 <= p["at"]["X"] <= 637 and 113 <= p["at"]["Y"] <= 176


print("placements old", len(o), "new", len(n))
for k in sorted(set(o) | set(n)):
    a, b = o.get(k), n.get(k)
    if ((a and inr(a)) or (b and inr(b))) and a != b:
        print(k, "| OLD", a and (a["asset"], a["at"], a.get("rotZ"), a.get("state")), "| NEW", b and (b["asset"], b["at"], b.get("rotZ"), b.get("state")))
print("unchanged in region:", sum(1 for k in n if inr(n[k]) and o.get(k) == n[k]))
