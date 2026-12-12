"""Compare two build/r10/apron_pen_<tag>.json files: totals per pair and every (pair, clip) cell that got worse."""
import json
import sys

a = json.load(open(sys.argv[1]))
b = json.load(open(sys.argv[2]))
worse = []
for pair in sorted(set(a["perClip"]) | set(b["perClip"])):
    pa, pb = a["perClip"].get(pair, {}), b["perClip"].get(pair, {})
    for c in sorted(set(pa) | set(pb)):
        if pb.get(c, 0) > pa.get(c, 0):
            worse.append((pair, c, pa.get(c, 0), pb.get(c, 0)))
print("frames", a["frames"], b["frames"], "totals before", sum(a["total"].values()), "after", sum(b["total"].values()))
for p in sorted(set(a["total"]) | set(b["total"])):
    print("  %-24s %6d -> %6d" % (p, a["total"].get(p, 0), b["total"].get(p, 0)))
print("clip/pair cells worse:", len(worse))
for w in sorted(worse, key=lambda w: w[2] - w[3])[:int(sys.argv[3]) if len(sys.argv) > 3 else 40]:
    print("  ", w)
