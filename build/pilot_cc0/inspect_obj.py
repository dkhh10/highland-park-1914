"""Connected components of a MakeClothes OBJ (data only; parsed, nothing executed)."""
import sys

import numpy as np

for path in sys.argv[1:]:
    V, F = [], []
    for line in open(path):
        if line.startswith("v "):
            V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith("f "):
            F.append([int(t.split("/")[0]) - 1 for t in line.split()[1:]])
    V = np.array(V)
    par = list(range(len(V)))

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a

    for f in F:
        for k in f[1:]:
            ra, rb = find(f[0]), find(k)
            if ra != rb:
                par[ra] = rb
    roots = np.array([find(i) for i in range(len(V))])
    fr = np.array([roots[f[0]] for f in F])
    print("==", path.split("/")[-1], len(V), len(F))
    for r in np.unique(roots):
        m = roots == r
        P = V[m]
        print("comp root=%5d nv=%5d nf=%5d  x[%.2f,%.2f] y[%.2f,%.2f] z[%.2f,%.2f]" % (
            r, m.sum(), (fr == r).sum(), P[:, 0].min(), P[:, 0].max(), P[:, 1].min(), P[:, 1].max(),
            P[:, 2].min(), P[:, 2].max()))
