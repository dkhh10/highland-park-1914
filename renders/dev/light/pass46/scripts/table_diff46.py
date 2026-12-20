"""Light pass 46: the regenerated floor reflection table against main's (pass 38's file). python3 table_diff46.py <old.bin> <new.bin>"""
import json, sys
import numpy as np
o = np.fromfile(sys.argv[1], "<f2").astype(np.float64).reshape(2, 27, 12, 32, 2, 4)
n = np.fromfile(sys.argv[2], "<f2").astype(np.float64).reshape(2, 27, 12, 32, 2, 4)
out = {}
for si, st in enumerate("AB"):
    a, b = o[si], n[si]
    d = b - a
    nv = {}
    for k, v in enumerate((0.05, 0.1, 0.2, 0.4)):
        nv[str(v)] = {"meanOld": round(float(a[..., k].mean()), 5), "meanNew": round(float(b[..., k].mean()), 5),
                      "meanAbsDiff": round(float(np.abs(d[..., k]).mean()), 5), "p99AbsDiff": round(float(np.percentile(np.abs(d[..., k]), 99)), 5)}
    out[st] = {"byNV": nv, "corr": round(float(np.corrcoef(a.ravel(), b.ravel())[0, 1]), 4), "maxAbsDiff": round(float(np.abs(d).max()), 5)}
print(json.dumps(out, indent=1))
