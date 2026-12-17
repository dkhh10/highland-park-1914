"""Tables for docs/research/env_dado_uv2.md (environment pass dado-uv2, resume).
  python3 build/dado/final_tables.py <main.jsonl> <branch.jsonl> <build.log> > tables.md
main/branch: build/dado/density_lod.ts output; build.log: the rebuild log with the [lm] lines."""
import hashlib
import json
import os
import re
import statistics
import sys

M = {(r['id'], r['lod']): r for r in map(json.loads, open(sys.argv[1]))}
B = {(r['id'], r['lod']): r for r in map(json.loads, open(sys.argv[2]))}
LM = {}
for l in open(sys.argv[3]):
    m = re.match(r"\[lm\] (\S+)_lod0: px (\d+) density ([\d.]+) bound (\S+) gapsEst (\S+) clusters (\S+) ownAreaMin (\S+)", l)
    if m:
        LM[m.group(1)] = {'t': float(m.group(3)), 'bound': None if m.group(4) == 'None' else float(m.group(4)), 'ownArea': float(m.group(7))}
MM = {a['id']: a for a in json.load(open('build/dado/main_fa695/assets/manifest.json'))['assets']}
BM = {a['id']: a for a in json.load(open('assets/manifest.json'))['assets']}
S = json.load(open('assets/light/shop_se.lightmap.json'))
J = json.load(open('assets/light/johnr_fa.lightmap.json'))
BAKED = {}
for k in S['assets']:
    BAKED[k] = 'shop inst' if k != 'env.bldg.shop_se.shell' else 'shop shell'
for k in S['background']['assets']:
    BAKED.setdefault(k, 'shop bg')
for k in J['assets']:
    BAKED.setdefault(k, 'John R')
gen = lambda k: (BM[k].get('generator', '').split()[0].split('/')[-1]).replace('.py', '')
ids = sorted({k[0] for k in B if k in M})
TARGET = 0.85

def ratio(k, lod):
    if (k, lod) not in B or (k, lod) not in M or M[(k, lod)]['median'] <= 0:
        return None
    return B[(k, lod)]['median'] / M[(k, lod)]['median']

print('### Summary (texel density = area-weighted median over the LOD\'s triangles of atlasPx x sqrt(UV area / area), borrowers included)\n')
print('| builder | assets | asset LODs | lod0 ratio min | lod0 ratio median | lod0 below 0.85 | all LODs below 0.85 |')
print('|---|---|---|---|---|---|---|')
by = {}
for k in ids:
    by.setdefault(gen(k), []).append(k)
allr = []
for g in sorted(by):
    r0 = [ratio(k, 0) for k in by[g] if ratio(k, 0) is not None]
    rl = [ratio(k, l) for k in by[g] for l in (0, 1, 2) if ratio(k, l) is not None]
    allr += rl
    print(f'| {g} | {len(by[g])} | {len(rl)} | {min(r0):.2f} | {statistics.median(r0):.2f} | {sum(r < TARGET for r in r0)} | {sum(r < TARGET for r in rl)} |')
r0all = [ratio(k, 0) for k in ids if ratio(k, 0) is not None]
print(f'| all | {len(ids)} | {len(allr)} | {min(r0all):.2f} | {statistics.median(r0all):.2f} | {sum(r < TARGET for r in r0all)} | {sum(r < TARGET for r in allr)} |')
worst = min(((ratio(k, l), k, l) for k in ids for l in (0, 1, 2) if ratio(k, l) is not None))
print(f'\nWorst asset LOD: {worst[1]} lod{worst[2]} ({worst[0]:.2f}). Lightmap resolution (atlasPx) increases: '
      + (', '.join(k for k in ids if BM[k]['lightmapUV2']['atlasPx'] > MM[k]['lightmapUV2']['atlasPx']) or 'none') + '.\n')

print('### Per asset (lod0 median main -> branch, ratio; lod1, lod2 ratio; strict bound; bytes)\n')
print('| asset | builder | baked by | px | lod0 main | lod0 branch | lod0 ratio | lod1 | lod2 | bound (strict) | bound / main | glb bytes main -> branch |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|')
for k in ids:
    m0, b0 = M.get((k, 0)), B.get((k, 0))
    r = [ratio(k, l) for l in (0, 1, 2)]
    fm = lambda x: '-' if x is None else (f'{x:.2f}' + (' **' if x < TARGET else ''))
    bd = LM.get(k, {}).get('bound')
    sm = os.path.getsize(os.path.join('build/dado/main_fa695', MM[k]['file']))
    sb = os.path.getsize(BM[k]['file'])
    print(f"| {k} | {gen(k)} | {BAKED.get(k, 'none')} | {b0['px']} | {m0['median']:.2f} | {b0['median']:.2f} | {fm(r[0])} | {fm(r[1])} | {fm(r[2])} | "
          f"{bd if bd is not None else '-'} | {(f'{bd / m0['median']:.2f}' if bd and m0['median'] > 0 else '-')} | {sm} -> {sb} ({sb - sm:+d}) |")

print('\n### Bytes\n')
tm = tb = 0
up = []
for k in ids:
    sm = os.path.getsize(os.path.join('build/dado/main_fa695', MM[k]['file']))
    sb = os.path.getsize(BM[k]['file'])
    tm += sm
    tb += sb
    if sb - sm > max(256, 0.02 * sm):
        up.append((k, sm, sb))
print(f'All {len(ids)} assets with UV2: {tm} -> {tb} bytes ({tb - tm:+d}, {100 * (tb / tm - 1):+.2f} %); larger by more than max(256 B, 2 %): {len(up)}.\n')

print('### Bake hashes that no longer match (stale until the re-bake)\n')
def sha(f):
    return hashlib.sha256(open(f, 'rb').read()).hexdigest()
for name, recs, fileof in (('shop_se instance + shell (`assets`)', S['assets'], lambda k: f'assets/env/{k}.glb'),
                           ('shop_se background (`background.assets`)', S['background']['assets'], lambda k: S['background']['assets'][k]['file']),
                           ('johnr_fa (`assets`)', J['assets'], lambda k: J['assets'][k]['file'])):
    stale = [k for k, v in recs.items() if sha(fileof(k)) != v['sha256']]
    print(f'- {name}: {len(stale)} of {len(recs)} stale: ' + ', '.join(f'`{k}`' for k in stale))
