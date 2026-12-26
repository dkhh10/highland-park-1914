"""What a man holds as a solid body: signed distance to the real part (car.glb, written by tools/men_solids.ts), below 0 inside. The solver keeps head, neck
and trunk out of it (handle.clear); the build stops when they are not (handle.add)."""
import json, os
import numpy as np
from scipy import ndimage as nd
CELL, PAD_ = .012, .20
_f, _raw = {}, {}
def field(name, cache):
    if name in _f: return _f[name]
    f = os.path.join(cache, "solid_%s.npz" % name); src = os.path.join(cache, "solids.json")
    if not os.path.exists(f) or os.path.getmtime(f) < os.path.getmtime(src):
        if not _raw: _raw.update(json.load(open(src)))
        V = np.array(_raw[name]["pos"], float).reshape(-1, 3); T = V[np.array(_raw[name]["idx"]).reshape(-1, 3)]; lo = V.min(0) - PAD_; n = np.ceil((V.max(0) + PAD_ - lo) / CELL).astype(int) + 1; G = np.zeros(n, bool)
        size = np.max([np.linalg.norm(T[:, i] - T[:, (i + 1) % 3], axis=1) for i in range(3)], 0); k = np.maximum(1, np.ceil(size / (CELL * .7)).astype(int))
        for q in np.unique(k):
            t = T[k == q]; a, b = np.meshgrid(np.arange(q + 1), np.arange(q + 1), indexing="ij"); a, b = a[a + b <= q] / q, b[a + b <= q] / q
            for c in range(0, len(t), 4000): P = np.einsum("p,tx->tpx", 1 - a - b, t[c:c + 4000, 0]) + np.einsum("p,tx->tpx", a, t[c:c + 4000, 1]) + np.einsum("p,tx->tpx", b, t[c:c + 4000, 2]); i = np.round((P.reshape(-1, 3) - lo) / CELL).astype(int); G[tuple(i.T)] = True
        S = nd.binary_closing(np.pad(G, 4), iterations=3)[4:-4, 4:-4, 4:-4] | G
        for ax in range(3):   # a hollow casting is full for a head
            S |= np.stack([nd.binary_fill_holes(S.take(i, ax)) for i in range(S.shape[ax])], ax) if name != "wheel" or ax == 0 else S
        D = (nd.distance_transform_edt(~S) - nd.distance_transform_edt(S)) * CELL; D += np.where(S, CELL / 2, -CELL / 2); np.savez(f, D=D.astype(np.float32), lo=lo)
    z = np.load(f); D, lo = z["D"], z["lo"]
    def at(X):
        q = (np.asarray(X) - lo) / CELL; out = np.maximum(0, np.maximum(-q, q - (np.array(D.shape) - 1))); return nd.map_coordinates(D, q.T, order=1, mode="nearest") + np.linalg.norm(out, axis=1) * CELL
    at.mid = lo + (np.array(D.shape) - 1) * CELL / 2; _f[name] = at; return at
class Solid:
    """name: the part; M: (frames, 3, 4), from the part's own space to the man's; w: 0 where he has nothing to do with it yet. More than one: their union."""
    def __init__(s, cache, name, M): s.one = [(field(name, cache), np.asarray(M, float))]
    def __or__(s, o): q = object.__new__(Solid); q.one = s.one + o.one; return q
    def middle(s, T): f, M = s.one[0]; q = np.array([M[min(t, len(M) - 1)] @ np.append(f.mid, 1) for t in range(T)]); return q * [-1, 1, 1] if getattr(s, "mirror", False) else q
    def cut(s, sl): q = object.__new__(Solid); q.one = [(f, M[sl]) for f, M in s.one]; return q
    def flip(s): q = object.__new__(Solid); q.one = [((lambda X, f=f: f(X)), M) for f, M in s.one]; q.mirror = True; return q
    def __call__(s, t, X):
        X = X * [-1, 1, 1] if getattr(s, "mirror", False) else X; d = None
        for f, M in s.one: m = M[min(t, len(M) - 1)]; e = f((X - m[:, 3]) @ np.linalg.inv(m[:, :3]).T); d = e if d is None else np.minimum(d, e)
        return d
