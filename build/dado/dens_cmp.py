"""Per asset LOD density, branch vs main (density_lod.ts output). python3 dens_cmp.py main.jsonl branch.jsonl [--md]"""
import json, sys, statistics
M = {(r['id'], r['lod']): r for r in map(json.loads, open(sys.argv[1]))}
B = {(r['id'], r['lod']): r for r in map(json.loads, open(sys.argv[2]))}
md = '--md' in sys.argv
rows = []
for k in sorted(B):
    if k not in M: continue
    m, b = M[k], B[k]
    if m['median'] <= 0: continue
    rows.append((k, m, b, b['median'] / m['median'], (b['p10'] / m['p10']) if m['p10'] > 0 else None, b['tpm'] / m['tpm'] if m['tpm'] else None))
if md:
    print('| asset | lod | px main -> branch | median main | median branch | ratio | p10 main | p10 branch | ratio | tpm main -> branch |')
    print('|---|---|---|---|---|---|---|---|---|---|')
    for k, m, b, r, r10, rt in rows:
        if abs(r - 1) < 0.005 and (r10 is None or abs(r10 - 1) < 0.005) and '--all' not in sys.argv: continue
        print(f"| {k[0]} | {k[1]} | {m['px']} -> {b['px']} | {m['median']:.2f} | {b['median']:.2f} | {r:.2f}{'' if r >= 0.85 else ' **'} | {m['p10']:.2f} | {b['p10']:.2f} | {(f'{r10:.2f}' if r10 else '-')} | {m['tpm']} -> {b['tpm']} |")
rs = [r[3] for r in rows]
bad = [r for r in rows if r[3] < 0.85]
print(f"asset LODs compared: {len(rows)}; median ratio min {min(rs):.3f}, median {statistics.median(rs):.3f}, max {max(rs):.3f}; below 0.85: {len(bad)}")
for k, m, b, r, r10, rt in sorted(bad, key=lambda x: x[3]):
    print(f"  {k[0]} lod{k[1]}: median {m['median']:.2f} -> {b['median']:.2f} ({r:.2f}); p10 {m['p10']:.2f} -> {b['p10']:.2f}; tpm {m['tpm']} -> {b['tpm']}; px {m['px']} -> {b['px']}")
pxup = [k for k, m, b, *_ in rows if b['px'] > m['px']]
print('px increases:', sorted(set(k[0] for k in pxup)))
