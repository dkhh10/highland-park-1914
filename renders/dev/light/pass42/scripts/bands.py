"""Light pass 39: the band table of cmp37 outputs (day RT/PT, and R111 flash / total). python bands.py a.json [b.json ...]"""
import json, sys
B = ["floor near", "floor mid", "floor far", "far wall", "ceiling"]
for f in sys.argv[1:]:
    d = json.load(open(f))
    print(f)
    for v, R in d.items():
        rows = R.get("bands") or R.get("rows") or {k: R[k] for k in B if k in R}
        for kind in (("day",) if v != "R111" else ("day", "flash", "total")):
            vals = []
            for b in B:
                r = rows.get(b)
                x = r["ratio_rt_pt"][kind] if r and r["ratio_rt_pt"].get(kind) is not None else float("nan")
                vals.append(f"{x:5.2f}")
            print(f"  {v} {kind:5s} " + " | ".join(vals))
