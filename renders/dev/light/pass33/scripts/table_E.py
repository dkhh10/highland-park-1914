"""Light pass 33 step E: the four-view far-field table with the corrected metric, from compare2.py json.
  python3 build/p33/table_E.py label=E.json [label=E.json ...]
"""
import json
import sys

runs = [a.split("=", 1) for a in sys.argv[1:]]
D = {lab: json.load(open(f)) for lab, f in runs}
keys = [("total_RT_PT", "total RT/PT(dif+glo)"), ("diffuse_RT_PT", "diffuse RT/PT diffuse"), ("probe_lit_total_RT_PT", "probe-lit total"), ("probe_lit_diffuse_RT_PT", "probe-lit diffuse"),
        ("lightmapped_total_RT_PT", "lightmapped total"), ("lightmapped_diffuse_RT_PT", "lightmapped diffuse"), ("lightmapped_share", "lightmapped share"), ("legacy_specoff_over_PT_diffuse", "legacy column")]
print("far field (non-floor, >= 30 m, non-emitting path-trace pixels; runtime key off, GTAO off). Diffuse: lightmapped pixels measured (specLm 0 capture);")
print("probe-lit pixels reconstructed as captured albedo x runtime SH irradiance at the path trace's point and normal (no runtime switch removes probe specular on probe-lit surfaces).")
print("view | run | n | " + " | ".join(k[1] for k in keys))
for v in ("R111", "W02", "R004", "W04"):
    for lab, d in D.items():
        f = d.get(v, {}).get("farfield_corrected")
        if f:
            print(f"{v} | {lab} | {f['n']} | " + " | ".join(f"{f[k]:.3f}" for k, _ in keys))
