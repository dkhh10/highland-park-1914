"""GLB bytes per asset with UV2, main (build/dado/main_fa695) vs working tree. python3 bytes_cmp.py [--md]"""
import json, os, sys
M = {a['id']: a for a in json.load(open('build/dado/main_fa695/assets/manifest.json'))['assets']}
B = {a['id']: a for a in json.load(open('assets/manifest.json'))['assets']}
rows = []
for k, b in sorted(B.items()):
    if not b.get('lightmapUV2') or k not in M:
        continue
    sm = os.path.getsize(os.path.join('build/dado/main_fa695', M[k]['file']))
    sb = os.path.getsize(b['file'])
    rows.append((k, b.get('generator', '').split()[0].split('/')[-1], sm, sb))
tm = sum(r[2] for r in rows); tb = sum(r[3] for r in rows)
up = [r for r in rows if r[3] > r[2]]
big = [r for r in rows if r[3] - r[2] > max(256, 0.02 * r[2])]
if '--md' in sys.argv:
    print('| asset | generator | main bytes | branch bytes | change |')
    print('|---|---|---|---|---|')
    for k, g, sm, sb in rows:
        if sm != sb:
            print(f'| {k} | {g} | {sm} | {sb} | {sb - sm:+d} ({100 * (sb / sm - 1):+.1f} %) |')
print(f'assets {len(rows)}; total {tm} -> {tb} ({tb - tm:+d}, {100 * (tb / tm - 1):+.2f} %); larger: {len(up)}; larger by > max(256 B, 2 %): {len(big)}')
for k, g, sm, sb in sorted(big, key=lambda r: r[2] - r[3]):
    print(f'  {k} ({g}): {sm} -> {sb} ({sb - sm:+d}, {100 * (sb / sm - 1):+.1f} %)')
