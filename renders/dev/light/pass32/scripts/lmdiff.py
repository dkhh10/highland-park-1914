import json
a = json.load(open('build/p32/lightmap_mainref.json'))
b = json.load(open('build/p32/lightmap_run1.json'))
for k in sorted(set(a) | set(b)):
    if a.get(k) != b.get(k):
        if isinstance(a.get(k), dict) and isinstance(b.get(k), dict):
            sub = [s for s in set(a[k]) | set(b[k]) if a[k].get(s) != b[k].get(s)]
            print('changed', k, sub)
        elif k == 'partialBakes':
            print('partialBakes', len(a[k]), '->', len(b[k]), 'old entries unchanged:', b[k][:len(a[k])] == a[k], 'new:', b[k][-1])
        else:
            print('changed', k)
