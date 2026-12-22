"""Laced leather work boots (ankle high, plain toe or toe cap) modelled round each man's foot as a
signed field, meshed with surface nets; sole with heel block; laces. Cut: estimate (census 4.4: dark
leather laced boots)."""
from figure import *

SOLE = .026


def surface_nets(f, o, h):
    """Zero set of the grid f (inside < 0) -> quads split to triangles, outward faces."""
    s = f < 0; nx, ny, nz = f.shape; cell = np.zeros((nx - 1, ny - 1, nz - 1, 3)); cnt = np.zeros((nx - 1, ny - 1, nz - 1)); co = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    g = lambda a, c: a[c[0]:nx - 1 + c[0], c[1]:ny - 1 + c[1], c[2]:nz - 1 + c[2]]
    for a in co:
        for ax in range(3):
            if a[ax]: continue
            b = tuple(1 if i == ax else a[i] for i in range(3)); fa, fb = g(f, a), g(f, b); m = (fa < 0) != (fb < 0); t = np.where(m, fa / np.where(m, fa - fb, 1), 0); p = [np.full(t.shape, float(a[i])) for i in range(3)]; p[ax] = t
            for i in range(3): cell[..., i] += np.where(m, p[i], 0)
            cnt += m
    ok = cnt > 0; idx = np.full(ok.shape, -1); idx[ok] = np.arange(ok.sum()); gi = np.stack(np.nonzero(ok), 1); V = (gi + cell[ok] / cnt[ok][:, None]) * h + o; F = []
    for ax in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]; sl = [slice(1, -1)] * 3; sl[ax] = slice(0, -1); sh = [slice(1, -1)] * 3; sh[ax] = slice(1, None); a, b = s[tuple(sl)], s[tuple(sh)]; I = np.stack(np.nonzero(a != b), 1); I2 = I.copy(); I2[:, u] += 1; I2[:, v] += 1; fl = a[tuple(I.T)]
        def q(du, dv): J_ = I2.copy(); J_[:, u] -= du; J_[:, v] -= dv; return idx[tuple(J_.T)]
        Q = np.stack([q(1, 1), q(0, 1), q(0, 0), q(1, 0)], 1); Q[~fl] = Q[~fl][:, ::-1]; F.append(Q)
    Q = np.vstack(F); Q = Q[(Q >= 0).all(1)]; return V, np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]).astype(np.int32)


def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)


def boot(f, side, cap=True, h=.0042, seed=0):
    J, V, W = f["J"], f["V"][:13380], f["W"][:13380]; an, toe, kn = J[BI["foot." + side]], J[BI["toe." + side]], J[BI["shin." + side]]; w = W[:, BI["foot." + side]] + W[:, BI["toe." + side]]; ft = V[w > .6]; d = (toe - an) * [1, 0, 1]; d /= np.linalg.norm(d); lat = np.cross([0, 1., 0], d); M = np.stack([lat, [0, 1., 0], d], 1)
    P = ft @ M; z0, z1 = P[:, 2].min(), P[:, 2].max(); L_ = z1 - z0; zs = np.linspace(z0 + .006, z1 - .012, 26); cx, hw, tp = [], [], []
    for z in zs: q = P[(np.abs(P[:, 2] - z) < .008) & (P[:, 1] < .085)]; cx.append((q[:, 0].max() + q[:, 0].min()) / 2); hw.append((q[:, 0].max() - q[:, 0].min()) / 2); tp.append(q[:, 1].max())
    from scipy.ndimage import gaussian_filter1d as gf
    t = (zs - z0) / L_; cx, hw, tp = gf(cx, 2.), gf(hw, 1.6) + .0055, gf(tp, 1.6) + .007; hw = np.minimum(hw, .0535); tp = np.where(t > .55, np.maximum(tp, .054 - .010 * np.clip((t - .75) / .25, 0, 1) ** 2), tp); a0 = an @ M; k0 = kn @ M; top = .148
    zz0, zz1 = z0 - .007, z1 + .011
    lo = np.array([cx.min() - .085, -.02, z0 - .04]); n = np.array([.17, .20, L_ + .08]) / h; n = np.ceil(n).astype(int); g = np.stack(np.meshgrid(*[np.arange(n[i]) * h + lo[i] for i in range(3)], indexing="ij"), -1); x, y, z = g[..., 0], g[..., 1], g[..., 2]
    I = lambda a, zq: np.interp(zq, zs, a); zc = np.clip(z, zz0, zz1); tt = (zc - zz0) / (zz1 - zz0); r0, r1 = .034, .036
    endr = np.sqrt(np.clip(1 - (np.clip(r0 - (zc - zz0), 0, r0) / r0) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (np.clip(r1 - (zz1 - zc), 0, r1) / r1) ** 2.2, 0, 1)); w_ = I(hw, zc) * (.35 + .65 * endr); hh = I(tp, zc) * (.55 + .45 * endr); hh = np.minimum(hh, .080); u = np.abs(x - I(cx, zc)) / w_; v = np.clip(y, 0, None) / hh
    foot = ((u ** 2.5 + v ** 2.3) ** (1 / 2.4) - 1) * np.minimum(w_, hh) * .8; foot = np.maximum(foot, np.abs(z - (zz0 + zz1) / 2) - (zz1 - zz0) / 2 * 1.0); foot = np.maximum(foot, -y - .0 + 0)
    yy = np.clip(y, .03, .3); k = (yy - a0[1]) / (k0[1] - a0[1]); sx, sz = a0[0] + (k0[0] - a0[0]) * k, a0[2] + (k0[2] - a0[2]) * k - .008; ra, rb = np.interp(yy, [.03, .075, .105, top], [.034, .0375, .041, .0465]), np.interp(yy, [.03, .075, .105, top], [.052, .054, .054, .055]); sh = (np.sqrt(((x - sx) / ra) ** 2 + ((z - sz) / rb) ** 2) - 1) * ra * .9
    wob = .0016 * np.sin(z * 95 + 1.3 * seed) * np.clip((y - .06) / .03, 0, 1) + .0011 * np.sin(y * 210 + z * 60 + seed); s = smin(foot, sh, .026) + wob
    # vamp creases where the toes bend
    fl = np.exp(-((tt - .66) / .035) ** 2) + .8 * np.exp(-((tt - .60) / .025) ** 2) + .6 * np.exp(-((tt - .715) / .02) ** 2); s = s + .0022 * fl * np.clip((y - .02) / .03, 0, 1)
    if cap: s = s + .0008 * np.tanh((zz1 - .075 - .012 * (1 - np.clip(u, 0, 1) ** 2) - z) / .0015) * np.clip((y) / .02, 0, 1)
    s = np.maximum(s, y - top - .006 * np.sin((z - sz) * 22)); U, FU = surface_nets(s, lo, h)
    # open the top: drop the lid, keep the shaft wall
    keep = ~(U[FU][:, :, 1].min(1) > top - .0065 + .006 * np.sin((U[FU][:, :, 2].mean(1) - a0[2]) * 22) - .001); FU = FU[keep]
    # sole: outline of the last, welt lip; heel block at the back
    zq = np.r_[np.linspace(zz0 - .001, zz1 + .003, 40)]; wq = (I(hw, zq) + .0045) * (.0 + 1. * np.sqrt(np.clip(1 - (np.clip(r0 - (zq - zq[0]), 0, r0) / r0) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (np.clip(.042 - (zq[-1] - zq), 0, .042) / .042) ** 2.3, 0, 1))); waist = 1 - .13 * np.exp(-((zq - (zz0 + .36 * L_)) / .035) ** 2); wq = wq * waist; ring = np.vstack([np.stack([I(cx, zq) + wq, zq], 1), np.stack([I(cx, zq) - wq, zq], 1)[::-1]]); ring = ring[np.r_[True, np.linalg.norm(np.diff(ring, axis=0), axis=1) > 1e-4]]
    def slab(R, y0, y1, bev=.0015):
        c = R.mean(0); lv = [(y1, .985), (y1 - bev, 1.), (y0 + bev, 1.), (y0, .985)]; m = len(R); X = np.vstack([np.column_stack([c[0] + (R[:, 0] - c[0]) * q, np.full(m, yv), c[1] + (R[:, 1] - c[1]) * q]) for yv, q in lv] + [[[c[0], y1, c[1]]], [[c[0], y0, c[1]]]]); f_ = []
        for l in range(3):
            for i in range(m): j = (i + 1) % m; f_ += [(l * m + i, (l + 1) * m + i, l * m + j), (l * m + j, (l + 1) * m + i, (l + 1) * m + j)]
        for i in range(m): j = (i + 1) % m; f_ += [(4 * m, i, j), (4 * m + 1, 3 * m + j, 3 * m + i)]
        F_ = np.array(f_, np.int32); q = X[F_]; nn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); 
        if (nn * (q.mean(1) - X.mean(0))).sum() < 0: F_ = F_[:, ::-1]
        return X, F_
    S1, F1 = slab(ring, -.0085, .0045); hr = ring[ring[:, 1] < zz0 + .072]; hr = np.vstack([hr, [[hr[-1][0], zz0 + .074]], [[hr[0][0], zz0 + .074]]]) if False else hr; S2, F2 = slab(hr * [.97, 1] + [.03 * hr[:, 0].mean(), 0], -SOLE, -.0085, .001)
    # forefoot stands lower than the heel in a real boot; the figure's foot is flat, so the sole carries the difference
    S3, F3 = slab(ring[ring[:, 1] > zz0 + .072], -SOLE + .006, -.0085, .004); lv = S3[:, 1] < -.012; S3[lv, 1] += np.interp(S3[lv, 2], [zz0 + .072, zz0 + .125, zz0 + .2, zz1 - .04, zz1], [.012, .004, -.006, -.006, .004])
    # laces: bars across the instep with small knots
    lace = []; bv = BVH(U, FU)
    for i in range(6):
        c = np.array([a0[0] * .55 + I(cx, a0[2] + .05) * .45, 0, 0]); q = np.interp(i, [0, 2, 5], [.080, .045, .034]); yv = np.interp(i, [0, 2, 5], [.066, .088, .132]); xs = np.linspace(-.014, .014, 7); O = np.stack([c[0] + xs, np.full(7, yv + .06), a0[2] + q + .06 + 0 * xs], 1); D_ = np.tile(np.array([0, -.7, -.72]), (7, 1)); th, kk, _ = bv.rays(O, D_, .3); pt = O + D_ * np.minimum(th, .2)[:, None] - D_ * .0012
        if (kk < 0).any(): continue
        pt[:, 1] += (xs * (1 if i % 2 else -1)) * .22; r = .0017; X = []; f_ = []
        T_ = np.gradient(pt, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; N_ = -D_; B_ = np.cross(T_, N_)
        for a in range(5): X.append(pt + r * (np.cos(a * 2 * np.pi / 5) * N_ + np.sin(a * 2 * np.pi / 5) * B_))
        for a in range(5):
            for b in range(6): e = (a + 1) % 5; f_ += [(a * 7 + b, e * 7 + b, a * 7 + b + 1), (e * 7 + b, e * 7 + b + 1, a * 7 + b + 1)]
        lace.append((np.vstack(X), np.array(f_, np.int32)[:, ::-1]))
    parts = [("upper", U, FU), ("sole", S1, F1), ("sole", S2, F2), ("sole", S3, F3)] + [("lace", a, b) for a, b in lace]; X = []; F_ = []; tag = []; o = 0
    for n_, a, b in parts: X.append(a); F_.append(b + o); tag += [n_] * len(a); o += len(a)
    X = np.vstack(X); F_ = np.vstack(F_); tag = np.array(tag); loc = X.copy(); used = np.unique(F_); mp = np.full(len(X), -1); mp[used] = np.arange(len(used)); X, tag, loc, F_ = X[used], tag[used], loc[used], mp[F_]
    # weights: foot, toe roll at the ball, shaft fading to the shin
    wt = np.zeros((len(X), len(BONES))); ball = zz0 + .70 * (zz1 - zz0); b = np.clip((X[:, 2] - ball + .02) / .05, 0, 1); b = b * b * (3 - 2 * b); s_ = np.clip((X[:, 1] - .07) / .09, 0, 1) ** 1.3 * .85; wt[:, BI["shin." + side]] = s_; wt[:, BI["foot." + side]] = (1 - s_) * (1 - b); wt[:, BI["toe." + side]] = (1 - s_) * b
    loc[:, 2] = (loc[:, 2] - zz0) / (zz1 - zz0); return dict(V=X @ M.T, F=F_.astype(np.int32), W=wt, tag=tag, loc=loc)


def collider_foot(bt):
    m = bt["tag"] == "upper"; return bt["V"], bt["F"][m[bt["F"]].all(1)], bt["W"]


if __name__ == "__main__":
    P = []
    for k, m in enumerate(MEN):
        f = figure(m)
        for s in "LR":
            b = boot(f, s, cap=m != "A", seed=k); P.append((b["V"] + [(k - 1) * .5, 0, 0], b["F"], np.where((b["tag"] == "upper")[:, None], [.07, .045, .03], np.where((b["tag"] == "sole")[:, None], [.03, .025, .02], [.02, .02, .02])))); print(m, s, len(b["F"]))
    preview(os.path.join(BUILD, "boots.png"), P, (.9, .75, 1.8), (.02, .06, .04), fov=36, W=1500, H=700)
