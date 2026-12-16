"""Light pass 33 step C: far-field summary from diag_far.json (runtime capture cells joined to the path trace).
  python3 build/p33/far_summary.py <diag_far.json> [label]
"""
import json
import sys

d = json.load(open(sys.argv[1]))
label = sys.argv[2] if len(sys.argv) > 2 else ""
em = lambda r: r["pt_em"] > 1e-5 or any(g in (r["rt_mat"] or "") for g in ("glass", "lamp_glass"))
wall = lambda r: r["obj"] == "env.wall.bay_4storey"
tot = lambda r: r["rt_tot"]
ptt = lambda r: r["pt_dif"] + r["pt_glo"]
dif = lambda r: r["rt_dif"]
ptd = lambda r: r["pt_dif"]


def rat(sub, a, b):
    A, B = sum(a(r) for r in sub), sum(b(r) for r in sub)
    return f"{A / B:.2f}" if B else "-"


def mean(sub, k):
    return sum(r[k] for r in sub) / len(sub) if sub else float("nan")


print(f"far field (non-floor, >= 30 m), runtime capture cells joined to the path trace {label}")
print("view | cells | 'specular off'/PT diffuse (as the table) | total RT/PT (diffuse+glossy) | non-emitting total | probe-lit total | lightmapped total | without env.wall.bay_4storey (non-emitting) | that wall total (cells) | probe SH at PT points / PT irradiance (non-emitting probe-lit; all non-emitting)")
for v, R in d.items():
    ne = [r for r in R if not em(r)]
    pl = [r for r in ne if r["rt_kind"] == "probe"]
    lm = [r for r in ne if r["rt_kind"] == "lightmapped"]
    nw = [r for r in ne if not wall(r)]
    w = [r for r in ne if wall(r)]
    print(f"{v} | {len(R)} | {rat(R, dif, ptd)} | {rat(R, tot, ptt)} | {rat(ne, tot, ptt)} | {rat(pl, tot, ptt)} | {rat(lm, tot, ptt)} | {rat(nw, tot, ptt)} | {rat(w, tot, ptt)} ({len(w)}) | {mean(pl, 'probe_irr') / mean(pl, 'pt_irr'):.2f}; {mean(ne, 'probe_irr') / mean(ne, 'pt_irr'):.2f}")
