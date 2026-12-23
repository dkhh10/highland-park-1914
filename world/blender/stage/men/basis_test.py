"""Scaling test: how many shared residual components do several clips of one outfit need? basis_test.py A walk push work"""
import sys
from bake import *
m, clips = sys.argv[1], sys.argv[2:]; f = shod(figure(m), m); Ft = Fit(f); J = f["J"]; z = np.load(os.path.join(CACHE, "clips_%s.npz" % m)); US = []
for c in clips:
    cl = np.load(os.path.join(CACHE, "cloth_%s_%s.npz" % (m, c))); used = cl["used"]; cV, cW, btr = f["CV"][used], f["CW"][used], cl["bodyF"]; Ft.full = BVH(cV, btr); R, r = z[c + "_R"], z[c + "_root"]; T = len(R); P = np.stack([fk(J, a, b) for a, b in zip(R, r)]); U = []
    for G in garments(m, Ft):
        X = close_loop(cl[G.name + "_X"].astype(np.float64)); X = untangle(X, G) if G.name != "braces" else X; W4 = top4(cloth_weights(G, G.X0, cV, btr, cW, 4 if G.name == "braces" else 10))[0]; U.append(np.stack([unskin(X[t], W4, J, R[t], P[t])[0] for t in range(T)]))
    US.append(np.concatenate(U, 1).reshape(T, -1))
def fit(A, Ks, wt):
    mu = (A * wt[:, None]).sum(0) / wt.sum(); D = (A - mu); s = np.sqrt(wt / wt.mean())[:, None]; u, sv, vt = np.linalg.svd(D * s, full_matrices=False); out = {}
    for k in Ks: E = (D - (D @ vt[:k].T) @ vt[:k]).reshape(len(A), -1, 3); e = np.linalg.norm(E, axis=2) * 1000; o = 0; out[k] = []; 
    res = {}
    for k in Ks:
        E = (D - (D @ vt[:k].T) @ vt[:k]).reshape(len(A), -1, 3); e = np.linalg.norm(E, axis=2) * 1000; o = 0; r = []
        for U in PARTS: r.append("%.2f/%.1f" % (np.sqrt((e[o:o + len(U)] ** 2).mean()), np.quantile(e[o:o + len(U)], .99))); o += len(U)
        res[k] = r
    return res
for c, U in zip(clips, US): PARTS = [U]; print(c, "own basis   ", fit(U, (16, 24), np.ones(len(U))))
PARTS = US; print("shared basis", clips, fit(np.concatenate(US), (16, 24, 32, 48, 64), np.concatenate([np.full(len(U), 1 / len(U)) for U in US])))
# fewer carriers: the moving part of the residual on every n-th vertex, interpolated; the mean fold shape stays per vertex
from scipy.spatial import cKDTree
GS = garments(m, Ft); rng = np.random.default_rng(1)
for frac in (.25, .15, .08):
    o = 0; rows = []; idx = []; WI = []
    for G in GS:
        n = G.n; k = max(20, int(n * frac)); D = np.full(n, 9.); c = [0]
        for _ in range(k - 1): D = np.minimum(D, np.linalg.norm(G.X0 - G.X0[c[-1]], axis=1)); c.append(int(D.argmax()))
        d, j = cKDTree(G.X0[c]).query(G.X0, k=6); w = 1 / np.maximum(d, 1e-5) ** 2 * np.clip(1 - d / (d[:, -1:] * 1.0001), 1e-6, 1) ** 2; w /= w.sum(1, keepdims=True); WI.append((np.array(c) + o, j, w, slice(o, o + n))); o += n
    r = []
    for U in US:
        A = U.reshape(len(U), -1, 3); mu = A.mean(0); D = A - mu; E = np.zeros_like(D)
        for c, j, w, s in WI: C = D[:, c]; E[:, s] = np.einsum("nk,tnkq->tnq", w, C[:, j]) - D[:, s]
        e = np.linalg.norm(E, axis=2) * 1000; r.append("%.2f/%.1f" % (np.sqrt((e ** 2).mean()), np.quantile(e, .99)))
    print("carriers %.0f %%" % (frac * 100), r)
