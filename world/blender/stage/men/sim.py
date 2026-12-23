"""Cloth simulation of one man's garments on one clip, layer by layer; writes the tracks to the cache."""
import sys, time
from garments import *
from core import _f
from men import MEN
from boots import boot, collider_foot
from motion import rlog, rexp, fk_all

FPS = 30


class Solver:
    def __init__(s, G, scale=None): s.G = G; s.h = G.solver(scale); s.x = np.zeros((G.n, 3), np.float32)
    def tris(s, thick, off=None): o = np.zeros(s.G.n, np.int8) if off is None else off.astype(np.int8); s._k = (i32(s.G.Fs), f32(thick), np.ascontiguousarray(o)); L.cloth_tris(s.h, len(s.G.Fs), *map(_f, s._k))
    def params(s, drag=1., rdamp=.03, mu=.4, selfT=.005, selfOn=1, g=-9.81): L.cloth_params(s.h, fl(drag), fl(rdamp), fl(mu), fl(selfT), selfOn, fl(g))
    def pins(s, id_, t, w, o, c): L.cloth_pins(s.h, len(id_), _f(i32(id_)), _f(i32(t)), _f(f32(w)), _f(f32(o)), _f(f32(c)))
    def links(s, l, c=1e-7):
        if l: a = np.array(l, float); L.cloth_links(s.h, len(a), _f(i32(a[:, :2])), _f(f32(a[:, 2])), _f(f32(np.full(len(a), c))))
    def frame(s, A, B, F, sub=20, it=1, push=.004): L.cloth_frame(s.h, _f(f32(A)), _f(f32(B)), len(A), _f(F), len(F), fl(1 / FPS), sub, it, fl(push))
    def get(s): L.cloth_get(s.h, _f(s.x)); return s.x.copy()


def timeline(f, clip, settle=24, trans=30):
    """Body poses: rest (settling), rest to clip start, the clip twice. -> CV frames, index of the recorded loop."""
    R, r = clip; T = len(R); I = np.tile(np.eye(3), (len(BONES), 1, 1)); J = f["J"]; v = rlog(R[0]); poses = [(I, J[0])] * settle
    for i in range(trans): a = (i + 1) / trans; a = a * a * (3 - 2 * a); poses.append((rexp(v * a), J[0] * (1 - a) + r[0] * a))
    n0 = len(poses); poses += [(R[i % T], r[i % T]) for i in range(2 * T + 1)]; return poses, n0 + T, T


def body_frames(f, poses):
    used = np.unique(f["CF"]); mp = np.full(len(f["CV"]), -1); mp[used] = np.arange(len(used)); V, W, J = f["CV"][used], f["CW"][used], f["J"]; nz = W.any(0); out = []; last = None
    for R, r in poses:
        if last is not None and last[0] is R: out.append(out[-1]); continue
        P = fk(J, R, r); M = np.einsum("nb,bij->nij", W[:, nz], R[nz]); t = W[:, nz] @ (P - np.einsum("bij,bj->bi", R, J))[nz]; out.append(np.einsum("nij,nj->ni", M, V).astype(np.float32) + t.astype(np.float32)); last = (R, r)
    return out, i32(mp[f["CF"]]), used


def pin_to(X, bodyV, bodyF, ids):
    q, t, w, _ = BVH(bodyV, bodyF).closest(X[ids]); a = bodyV[bodyF[t]]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None]; return t, w, ((X[ids] - q) * n).sum(1)


class Layers:
    """Collider = body plus the garments already simulated, per frame."""
    def __init__(s, bV, bF): s.V, s.F = bV, bF
    def add(s, tracks, F): n = len(s.V[0]); s.V = [np.concatenate([a, b]) for a, b in zip(s.V, tracks)]; s.F = i32(np.concatenate([s.F, F + n]))


def run(S, lay, pose_n, sub=20, it=1, log="", warm=18, **k):
    """Simulate over all frames; the first `warm` frames run with heavy damping to pull the panels together."""
    t0 = time.time(); X = []; V = lay.V
    S.params(drag=14, rdamp=.1, selfOn=0, g=-4)
    for i in range(warm): S.frame(V[0], V[0], lay.F, sub, it)
    S.params(**k)
    for i in range(pose_n): S.frame(V[max(0, i - 1)], V[i], lay.F, sub, it); X.append(S.get())
    x = X[-1]; e = S.G.Fs; print("  %-10s %5d verts %6d tris %5.1f s  bad %d  z %.2f..%.2f" % (log, S.G.n, len(e), time.time() - t0, int((~np.isfinite(x)).sum()), x[:, 1].min(), x[:, 1].max())); return X


def shod(f, m):
    """The figure with boots in place of bare feet, as collider."""
    f = dict(f); foot = sum(f["CW"][:, BI[b + s]] for b in ("foot.", "toe.") for s in "LR"); F = f["CF"][~(foot[f["CF"]] > .5).any(1)]; V, W = [f["CV"]], [f["CW"]]; o = len(f["CV"]); Fs = [F]
    for s in "LR": a, b, c = collider_foot(boot(f, s, cap=m != "A", seed=ord(m) - 65)); V.append(a); W.append(c); Fs.append(b + o); o += len(a)
    f["CV"], f["CW"], f["CF"] = np.concatenate(V), np.concatenate(W), i32(np.concatenate(Fs)); f["CV"] = seat(f, .10 if "waistcoat" in MEN[m]["outfit"] else .30); return f


def seat(f, top=.30):
    """Collider without the gluteal cleft and with a fuller seat: trousers span it, they do not follow it."""
    import scipy.sparse as sp
    V, F = f["CV"].copy(), f["CF"]; cr = f["J"][BI["thigh.L"]][1]; y0, y1 = cr - .16, cr + top; b = f["CW"][:, BI["pelvis"]] + f["CW"][:, BI["spine1"]] + f["CW"][:, BI["spine2"]] + sum(f["CW"][:, BI["thigh." + s]] for s in "LR"); m = np.clip((V[:, 1] - y0) / .06, 0, 1) * np.clip((y1 - V[:, 1]) / .06, 0, 1) * np.clip(b * 2 - .6, 0, 1); m *= np.clip((V[:, 2].mean() + .03 - V[:, 2]) / .05, 0, 1)
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(V),) * 2).tocsr(); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A; V0 = V.copy()
    for _ in range(260): V += (A @ V - V) * m[:, None] * .8
    n = vnormals(V0, F); d = V - V0; d -= n * np.minimum((d * n).sum(1), 0)[:, None]; l = np.linalg.norm(d, axis=1, keepdims=True); d *= np.minimum(1, .05 / np.maximum(l, 1e-9)); return V0 + d + n * (m * .007)[:, None]   # outward only: never inside the real body


def dress(m, clipname, out=None, outfit=None):
    f = shod(figure(m), m); F = Fit(f); z = np.load(os.path.join(CACHE, "clips_%s.npz" % m)); poses, i0, T = timeline(f, (z[clipname + "_R"], z[clipname + "_root"])); bV, bF, used = body_frames(f, poses); lay = Layers(bV, bF); n = len(poses); F.full = BVH(bV[0], bF); fit = outfit or MEN[m]["outfit"]; res = {}
    def keep(G, X): res[G.name] = (G, np.stack(X[i0:i0 + T + 1]))
    # trousers
    G = trousers(F, **fit.get("trousers", {})); ky = F.j("shin.L")[1]; worn(G, F, .018, .06, ord(m), [("f" + k, .13, ky, .085, .07) for k in "LR"] + [("b" + k, .14, ky, .05, .05) for k in "LR"]); S = Solver(G); th = np.full(G.n, .005); S.tris(th); wb = np.unique(G.part[G.ids("wband")]); t, w, o = pin_to(G.X0, bV[0], bF, wb); S.pins(wb, t, w, np.clip(o, .008, .014), np.full(len(wb), 2e-4)); X = run(S, lay, n, log="trousers", mu=.35, selfT=.006); keep(G, X); lay.add(X, G.Fs); Tr = G
    # shirt, tucked: its lower edge is held just inside the waistband
    G = shirt(F, **fit.get("shirt", {})); worn(G, F, .03, .04, ord(m) + 1, [("sleeve" + k, 0., -.30, .07, .08) for k in "LR"]); S = Solver(G); th = np.full(G.n, .0045); 
    for q in ("rollL", "rollR"): th[G.part[G.ids(q)]] = .008
    S.tris(th); hem = np.unique(G.part[np.r_[G.ids("front", "hem"), G.ids("back", "hem")]]); X0 = G.X0.copy(); a, b, c = F.ell(np.full(len(hem), F.waist + .006), None, .006); ph = np.arctan2(X0[hem, 0] / a, (X0[hem, 2] - c) / b); tgt = np.stack([a * np.sin(ph), np.full(len(hem), F.waist + .036), c + b * np.cos(ph)], 1); X0[hem] = tgt; t, w, o = pin_to(X0, bV[0], bF, hem); S.pins(hem, t, w, np.full(len(hem), .005), np.full(len(hem), 1e-5)); S.links(G.links, 1e-6); X = run(S, lay, n, log="shirt", mu=.3, selfT=.005); keep(G, X); lay.add(X, G.Fs)
    if "waistcoat" in fit:
        G = waistcoat(F, **fit["waistcoat"]); S = Solver(G); S.tris(np.full(G.n, .006)); S.links(G.links); X = run(S, lay, n, log="waistcoat", mu=.35, selfT=.006); keep(G, X); lay.add(X, G.Fs)
    if "braces" in fit:
        G = braces(F, **fit["braces"]); S = Solver(G); S.tris(np.full(G.n, .0045)); e = np.unique(np.concatenate([G.part[G.ids(p, q)] for p in ("bL", "bR") for q in ("start", "end")])); t, w, o = pin_to(G.X0, bV[0], bF, e); hv = np.array([x for x, _ in G.hold]); ho = np.array([x for _, x in G.hold]); t2, w2, o2 = pin_to(G.X0, bV[0], bF, hv); S.pins(np.r_[e, hv], np.r_[t, t2], np.r_[w, w2], np.r_[np.full(len(e), .011), ho], np.r_[np.full(len(e), 1e-5), np.full(len(hv), 2e-2)]); S.links(G.links, 1e-5); X = run(S, lay, n, it=4, log="braces", mu=.35, selfOn=0, warm=24); keep(G, X); lay.add(X, G.Fs)
    if "apron" in fit:
        G = apron(F, **fit["apron"]); S = Solver(G); S.tris(np.full(G.n, .006)); S.links(G.links, 1e-6); hv = np.array([x for x, _ in G.hold]); t, w, o = pin_to(G.X0, bV[0], bF, hv); S.pins(hv, t, w, np.array([x for _, x in G.hold]), np.full(len(hv), 1e-3)); X = run(S, lay, n, log="apron", mu=.4, selfT=.007); keep(G, X); lay.add(X, G.Fs)
    if out is not False: np.savez(out or os.path.join(CACHE, "cloth_%s_%s.npz" % (m, clipname)), body=np.stack(bV[i0:i0 + T + 1]), bodyF=bF, used=used, **{k + "_X": v[1] for k, v in res.items()})
    return f, F, res, (bV, bF, i0, T, used), lay


if __name__ == "__main__":
    m, c = sys.argv[1:3]; dress(m, c)
