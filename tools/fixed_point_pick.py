"""Fixed-point selection by the pick rule of scorer/ui/fixed_points.json (R003/R004 "pickRule"),
from the output of `scorer/ui/fixed_points.ts --probe` (no ratio is read or computed here).
Eligible: visible, 25 x 25 window inside both frames, clearPx1200 >= 12, hits the kind's own
material, blenderCode >= 20 (brightEnough). Per kind the eligible candidate with the lowest
max(covRuntime, covBlender); tarpaulin one point, for R003 the lowest in each of the distance
bands 8-9.1, 9.1-10.2, 10.2-12 m. Committed in light pass 7c.
    python3 tools/fixed_point_pick.py R001 build/probe_R001.jsonl  -> JSON lines, one per kind
"""
import json
import sys

MAT = {"floor_near": "mat.env.wood_plank", "floor_far": "mat.env.wood_plank", "floor_line": "mat.env.wood_plank",
       "column_near": "mat.env.steel_dark", "whitewash": "mat.env.paint_white", "tarp": "mat.env.canvas",
       "hanging_dark": "mat.env.canvas_dark"}
BANDS = {"R003": [(8, 9.1, "tarp_near"), (9.1, 10.2, "tarp_mid"), (10.2, 12, "tarp_far")]}


def eligible(r, kind):
    return (r["visible"] and r["insideFrames"] and r["clearPx1200"] >= 12 and r["brightEnough"]
            and r["material"] == MAT[kind])


def pick(cam, rows):
    best, counts = {}, {}
    for r in rows:
        k = r["id"].split(".")[0]
        counts.setdefault(k, [0, 0])
        counts[k][0] += 1
        if not eligible(r, k):
            continue
        counts[k][1] += 1
        c = max(r["covRuntime"], r["covBlender"])
        if k not in best or c < best[k][0]:
            best[k] = (c, r)
    out = {k: v[1] for k, v in best.items()}
    if cam in BANDS:
        out.pop("tarp", None)
        for lo, hi, n in BANDS[cam]:
            el = [r for r in rows if r["id"].startswith("tarp") and eligible(r, "tarp") and r["distance"] is not None and lo <= r["distance"] < hi]
            if el:
                out[n] = min(el, key=lambda r: max(r["covRuntime"], r["covBlender"]))
    return out, counts


if __name__ == "__main__":
    cam, f = sys.argv[1], sys.argv[2]
    rows = [json.loads(l) for l in open(f) if l.startswith("{")]
    out, counts = pick(cam, rows)
    print(json.dumps({"counts": counts}))
    for k, r in out.items():
        print(json.dumps({"kind": k, **{x: r[x] for x in ("id", "world", "screen", "material", "distance", "clearPx1200", "covRuntime", "covBlender", "blenderCode")}}))
