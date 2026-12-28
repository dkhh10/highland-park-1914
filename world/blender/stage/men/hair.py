"""Hair, brows, moustache and lashes as strands (narrow ribbons), and the flat cap sewn from
panels and draped over the skull."""
from sim import *
from core import _f
import scipy.sparse as sp
from scipy.ndimage import gaussian_filter1d

STYLE = {  # hair (length mm on top, sides), colour jitter; moustache; the shares are census estimates
    "A": dict(cap=True, top=.030, side=.0085, n=9000, mous=None, tilt=0.),
    "B": dict(cap=True, top=.025, side=.010, n=8000, mous=dict(n=1500, len=.017), tilt=.0),
    "C": dict(cap=False, top=.052, side=.009, n=9000, mous=None, tilt=0.),
}


def sample(V, F, dens, n, rng):
    """n random points on the mesh with vertex density."""
    q = V[F]; ar = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) * dens[F].mean(1); t = rng.choice(len(F), n, p=ar / ar.sum()); a, b = rng.uniform(size=(2, n)); s = a + b > 1; a[s], b[s] = 1 - a[s], 1 - b[s]; w = np.stack([1 - a - b, a, b], 1); return np.einsum("nk,nkj->nj", w, q[t]), t, w


def ribbons(P, width, side, rnd, taper=.25, N=None):
    """P (n,s,3) strand points -> ribbon mesh. side (n,3): ribbon width direction."""
    n, s, _ = P.shape; T = np.gradient(P, axis=1); T /= np.maximum(np.linalg.norm(T, axis=2, keepdims=True), 1e-9); B = side[:, None] - T * (side[:, None] * T).sum(2, keepdims=True); B /= np.maximum(np.linalg.norm(B, axis=2, keepdims=True), 1e-9); w = np.asarray(width).reshape(-1, 1, 1) * np.linspace(1, taper, s)[None, :, None] / 2; V = np.stack([P - B * w, P + B * w], 2).reshape(-1, 3); nn = np.cross(B, T) if N is None else np.broadcast_to(N[:, None], P.shape); i = np.arange(n)[:, None] * 2 * s + np.arange(s - 1)[None] * 2; i = i.ravel(); F = np.concatenate([np.stack([i, i + 1, i + 2], 1), np.stack([i + 1, i + 3, i + 2], 1)]); nn = np.repeat(nn.reshape(-1, 3), 2, 0); t = np.tile(np.repeat(np.linspace(0, 1, s), 2), n); r = np.repeat(rnd, 2 * s)
    return dict(V=V, F=F.astype(np.int32), uv=np.stack([r, t], 1), N=nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9))


def head_frame(f):
    X = f["X"]; lm = ict()["lm"]; ear = (X[lm[0]] + X[lm[16]]) / 2; sk = X[np.unique(f["skinF"])]; sk = sk[sk[:, 1] > ear[1]]; return dict(ear=ear, brow=X[lm[19:25]].mean(0), c=np.array([0, ear[1] + .035, (sk[:, 2].min() + sk[:, 2].max()) / 2]), top=sk[:, 1].max(), lm=X[lm], back=sk[:, 2].min(), front=sk[:, 2].max())


def flow(f, P):
    """How the hair is combed: from the forehead over the crown and past the ears to the nape, round one line through the head that leaves it below the hairline in front and at the back, so that no whorl and no turn lies in the hair (D425). Metres across and along the hairs, the angle round the line, its direction."""
    H = head_frame(f); a = np.array([0, H["brow"][1] + .030, H["front"]]); b = np.array([0, H["ear"][1] - .060, H["back"] + .015]); ax = (b - a) / np.linalg.norm(b - a); up = np.array([0, -ax[2], ax[1]]); up *= np.sign(up[1]); q = P - (a + b) / 2; an = np.arctan2(q[:, 0], q @ up); return np.stack([.5 + .085 * an, .3 + .085 * np.arccos(np.clip(-(q @ ax) / np.linalg.norm(q, axis=1), -1, 1))], 1), an, ax


def hair_density(m, f):
    """Per head vertex: signed height over the hairline (m) and strand density 0..1."""
    V = f["X"][:14062]; H = head_frame(f); ear, brow = H["ear"], H["brow"]; ph = np.degrees(np.arctan2(np.abs(V[:, 0]), V[:, 2] - H["c"][2])); sp_ = np.radians(ph) * np.sign(V[:, 0]); r_ = np.random.default_rng(900 + ord(m)); wob = sum(r_.uniform(.5, 1) * w * np.sin(k * sp_ + r_.uniform(0, 6.28)) for k, w in ((5, .0022), (11, .0016), (23, .0011))) * np.clip((62 - ph) / 20, 0, 1)   # nobody's hairline is drawn with a ruler
    # above the hairline in front, temples cut square before the ear, tapered nape
    at_ = np.arange(-40, 221.); line = np.interp(ph, at_, gaussian_filter1d(np.interp(np.where(at_ > 180, 360 - at_, np.abs(at_)), [0, 28, 42, 58, 78, 90, 100, 120, 150, 180], [brow[1] + .056, brow[1] + .060, brow[1] + .045, brow[1] + .012, ear[1] - .004, ear[1] + .004, ear[1] + .012, ear[1] - .022, ear[1] - .040, ear[1] - .044]), 4)); d = V[:, 1] - line + wob; dens = np.clip(d / .010 + .35, 0, 1) ** 1.3
    from heads import uvs; uv = uvs()[:14062]; earz = ((uv[:, 0] < .115) | ((uv[:, 0] > .885) & (uv[:, 0] <= 1))) & (uv[:, 1] > .38) & (uv[:, 1] < .70); dens[earz] = 0; return d, dens


def strands_for(m, f):
    S = STYLE[m]; rng = np.random.default_rng(ord(m)); V, F = f["X"][:14062], f["skinF"]; N = vnormals(V, F); H = head_frame(f); L_ = H["lm"]; out = []; bv = BVH(V, F); ear, brow = H["ear"], H["brow"]; d, dens = hair_density(m, f)
    if S["cap"]: rim = cap_line(H, S, V); dens = dens * (V[:, 1] < rim + .008)
    n = S["n"] if not S["cap"] else int(S["n"] * .5); hv = np.clip((V[:, 1] - (ear[1] + .035)) / .045, 0, 1); P, t, w = sample(V, F, (d > .010) * (dens + 1e-9) * (.3 + .7 * hv if not S["cap"] else 1.) + 1e-12, n, rng); nn = np.einsum("nk,nkj->nj", w, N[F[t]]); nn /= np.linalg.norm(nn, axis=1)[:, None]; hgt = np.clip((P[:, 1] - (ear[1] + .035)) / .045, 0, 1); hgt = hgt * hgt * (3 - 2 * hgt); ed = np.einsum("nk,nk->n", w, d[F[t]]); ln = (S["side"] + (S["top"] - S["side"]) * hgt) * rng.uniform(.7, 1.15, n) * np.clip(ed / .02 + .35, .35, 1)
    if S["cap"]: ln = np.minimum(ln, .014)
    # combed back, sides down and back
    comb = np.tile(flow(f, P)[2], (n, 1)); cl = rng.normal(size=(60, 3)); ci = np.argmin(((P[:, None] - P[rng.integers(0, n, 60)][None]) ** 2).sum(2), 1); comb = comb + cl[ci] * .14 + rng.normal(size=(n, 3)) * .11; s = 5 if not S["cap"] else 4; Q = np.zeros((n, s, 3)); Q[:, 0] = P - nn * .001; lift = np.where(hgt > .3, .34, .24) * rng.uniform(.6, 1.3, n); dr = comb - nn * (comb * nn).sum(1, keepdims=True); dr /= np.linalg.norm(dr, axis=1)[:, None]; dr = dr + nn * lift[:, None]; dr /= np.linalg.norm(dr, axis=1)[:, None]
    for i in range(1, s):
        q = Q[:, i - 1] + dr * (ln / (s - 1))[:, None]; c, tr, ww, dd = bv.closest(q); fn = np.einsum("nk,nkj->nj", ww, N[F[tr]]); h = ((q - c) * fn).sum(1); mn = .0012 + .0085 * hgt * np.clip(ln / .05, 0, 1) * rng.uniform(.25, 1., n); q = q + fn * np.maximum(0, mn * min(1, i / 2) - h)[:, None]; Q[:, i] = q; dr = q - Q[:, i - 1]; dr /= np.maximum(np.linalg.norm(dr, axis=1), 1e-6)[:, None]; dr = dr - fn * .20 * hgt[:, None] + np.array([0, -.05, 0]) + rng.normal(size=(n, 3)) * .035; dr /= np.linalg.norm(dr, axis=1)[:, None]
    side = np.cross(dr, nn); out.append(dict(name="hair", mat="hair", **ribbons(Q, np.where(hgt > .4, .00042, .00030) * rng.uniform(.8, 1.4, n) * (1.7 if not S["cap"] else 1.25), side, rng.uniform(size=n), .35, nn + side / np.linalg.norm(side, axis=1)[:, None] * rng.normal(size=(n, 1)) * .55)))
    # brows
    age = MEN[m]["age"]; Pb, Tb, Rb = [], [], []
    for ids, sg in (((17, 18, 19, 20, 21), -1), ((26, 25, 24, 23, 22), 1)):   # landmark 0 side is his right (-x)
        C_ = L_[list(ids)]; sg = np.sign(C_[0, 0] - C_[-1, 0]); k = 330 + 60 * (m == "C"); u = rng.beta(1.15, 1., k) * 4; i = np.minimum(u.astype(int), 3); c = C_[i] + (C_[i + 1] - C_[i]) * (u - i)[:, None]; wd = np.interp(u, [0, 1, 3, 4], [.0012, .0028, .0046, .0036]); c = c + np.array([0, 1., 0]) * (rng.normal(0, .48, k) * wd - .0015)[:, None]; dd = np.interp(u, [0, 2, 3.4, 4], [-.45, .0, .45, 1.0]) + rng.normal(0, .22, k); dv = np.stack([sg * np.cos(dd), np.sin(dd), np.zeros(k)], 1); Pb.append(c); Tb.append(dv); Rb.append(rng.uniform(.0055, .0105, k) * (1 + .25 * (age > 50) * rng.uniform(size=k)))
    P, dv, ln = map(np.concatenate, (Pb, Tb, Rb)); c, tr, w, _ = bv.closest(P + [0, 0, .003]); nn = np.einsum("nk,nkj->nj", w, N[F[tr]]); nn /= np.linalg.norm(nn, axis=1)[:, None]; dv = dv - nn * (dv * nn).sum(1, keepdims=True); dv /= np.linalg.norm(dv, axis=1)[:, None]; a = np.linspace(0, 1, 4); Q = c[:, None] - nn[:, None] * .0004 + dv[:, None] * (ln[:, None] * a)[..., None] + nn[:, None] * ((.0016 * np.sin(a * np.pi * .8))[None, :] * (ln / .008)[:, None])[..., None]; out.append(dict(name="brow", mat="brow", **ribbons(Q, np.full(len(Q), .00021), np.cross(dv, nn), rng.uniform(size=len(Q)), .3, nn)))
    if S["mous"]:   # full natural moustache, combed down and out, no wax
        k = S["mous"]["n"]; a = L_[33]; l, r, mid = L_[48], L_[54], L_[51]; x = rng.uniform(-1, 1, k); hw = abs(r[0] - l[0]) / 2 + .006; cx = (l[0] + r[0]) / 2; y0 = np.interp(np.abs(x), [0, .35, .8, 1], [a[1] - .0035, a[1] - .004, a[1] - .009, (l[1] + r[1]) / 2 + .006]); y1 = np.interp(np.abs(x), [0, .5, 1], [mid[1] + .002, mid[1] + .0015, (l[1] + r[1]) / 2 + .001]); y = y0 + (y1 - y0) * rng.uniform(0, 1, k) ** .8; P0 = np.stack([cx + x * hw, y, np.full(k, a[2] + .02)], 1); tt, kk, ub = bv.rays(P0, np.tile([0, 0, -1.], (k, 1)), .08); ok = kk >= 0; P0, x, kk, ub, tt = P0[ok], x[ok], kk[ok], ub[ok], tt[ok]; k = len(x); P0[:, 2] -= tt; nn = np.stack([1 - ub.sum(1), ub[:, 0], ub[:, 1]], 1); nn = np.einsum("nk,nkj->nj", nn, N[F[kk]]); nn /= np.linalg.norm(nn, axis=1)[:, None]; dv = np.stack([np.sign(x) * (.25 + .9 * np.abs(x)) + rng.normal(0, .16, k), -1 + .25 * np.abs(x) + rng.normal(0, .12, k), np.zeros(k)], 1); dv -= nn * (dv * nn).sum(1, keepdims=True); dv /= np.linalg.norm(dv, axis=1)[:, None]; ln = S["mous"]["len"] * rng.uniform(.6, 1.1, k) * (1 - .25 * (1 - np.abs(x))); Q = np.zeros((k, 5, 3)); Q[:, 0] = P0 - nn * .0005; g = dv + nn * .75
        for i in range(1, 5): g = g + np.array([0, -.10, 0]) - nn * .19; g /= np.linalg.norm(g, axis=1)[:, None]; q = Q[:, i - 1] + g * (ln / 4)[:, None]; c, tr, w, _ = bv.closest(q); fn = np.einsum("nk,nkj->nj", w, N[F[tr]]); h = ((q - c) * fn).sum(1); Q[:, i] = q + fn * np.maximum(0, .0012 + .0022 * rng.uniform(size=k) - h)[:, None]
        out.append(dict(name="mous", mat="brow", **ribbons(Q, np.full(k, .00030), np.cross(dv, nn), rng.uniform(size=k), .4, nn + rng.normal(size=(k, 3)) * .25)))
    # lashes: along the lid margins of the ICT mesh
    D = ict(); X = f["X"]; Pl, Dl, Ln = [], [], []
    for a, b, eye in ((36, 42, "R"), (42, 48, "L")):
        E = L_[a:b]; c0 = f["eye" + ("L" if E[:, 0].mean() > 0 else "R")]
        for ids, up, k, l0 in (((0, 1, 2, 3), 1, 85, .0078), ((3, 4, 5, 0), -1, 45, .0048)):
            C_ = E[list(ids)]; u = np.sort(rng.uniform(.12, 2.88, k)); i = np.minimum(u.astype(int), 2); p = C_[i] + (C_[i + 1] - C_[i]) * (u - i)[:, None]; o = np.sign(E[0, 0] if abs(E[0, 0]) > abs(E[3, 0]) else E[3, 0]); fan = (np.abs(p[:, 0]) - abs(c0[0])) / .015; Pl.append(p); Dl.append(np.stack([o * fan * .7 + rng.normal(0, .1, k), up * np.full(k, -.15 if up > 0 else .45) * 1., np.ones(k)], 1)); Ln.append((l0 * rng.uniform(.7, 1.1, k), np.full(k, float(up))))
    P, dv = np.concatenate(Pl), np.concatenate(Dl); ln, up = np.concatenate([x[0] for x in Ln]), np.concatenate([x[1] for x in Ln]); dv /= np.linalg.norm(dv, axis=1)[:, None]; a = np.linspace(0, 1, 4); Q = P[:, None] + dv[:, None] * (ln[:, None] * a)[..., None] + np.array([0, 1., 0])[None, None] * (up * ln)[:, None, None] * (.55 * a ** 2)[None, :, None]; out.append(dict(name="lash", mat="brow", **ribbons(Q, np.full(len(Q), .00016), np.tile([1., 0, 0], (len(Q), 1)), np.full(len(Q), .02), .2))); return out


def cap_line(H, S, P):
    """Height of the cap's lower edge round the head: level, a little lower at the back."""
    z = (P[:, 2] - H["back"]) / (H["front"] - H["back"]); return H["brow"][1] + .031 + (z - 1) * .013 - .012 * np.exp(-((z - .5) / .28) ** 2) * 0


def cap_for(m, f, atlas=None, show=False):
    S = STYLE[m]
    if not S["cap"]: return []
    c = os.path.join(CACHE, "cap_%s.npz" % m); V, F = f["X"][:14062], f["skinF"]; H = head_frame(f); n = 56
    # head girth at the cap line
    th = np.arange(n) * 2 * np.pi / n; D_ = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); O = np.tile(H["c"], (n, 1)); rr = []
    for it in range(3):
        y = cap_line(H, S, O + D_ * .09); O[:, 1] = y; t, k, _ = BVH(V, F).rays(O + D_ * .16, -D_, .16); r = .16 - t; r = np.where((k >= 0) & (np.abs(np.sin(th)) < 2), r, np.nan)
    ear = (np.abs(np.degrees(th) % 180 - 100) < 0); r = np.minimum(r, np.interp(th, th, np.median(np.stack([np.roll(r, i) for i in range(-4, 5)]), 0)) + .003); from scipy.ndimage import gaussian_filter1d as gf; r = gf(r, 1.2, mode="wrap") + .0045; band = O + D_ * r[:, None]; girth = plen(np.vstack([band, band[:1]]))
    # crown: top panel an ellipse wider than the head and fuller in front; under panel sloping back to the band
    fr = np.cos(th); R0 = girth / (2 * np.pi); flare = np.interp(fr, [-1, -.2, .5, 1], [.026, .040, .046, .034]); topR = r + flare; per = plen(np.vstack([D_ * topR[:, None], D_[:1] * topR[0]])); Vp, Fp, uvp = [], [], []; nr = 8; rows = 4
    bandh = .012; G0 = [band - [0, .0, 0], band + [0, bandh, 0]]; mid = [band + D_ * (flare * q)[:, None] + np.array([0, 1., 0]) * (bandh + (.026 + .012 * np.clip(-fr, 0, 1)) * np.sin(q * np.pi / 2) ** .9)[:, None] for q in np.linspace(0, 1, rows + 1)[1:]]; top = [H["c"] * [1, 0, 1] + D_ * (topR * q)[:, None] + np.array([0, 1., 0]) * (mid[-1][:, 1] * q ** 2 + (1 - q ** 2) * (H["top"] + .016))[:, None] for q in np.linspace(1, 0, nr + 1)[1:-1]]; X = np.vstack(G0 + mid + top + [[H["c"][0], H["top"] + .007, H["c"][2]]]); L_ = len(G0) + len(mid) + len(top); Fc = []
    for l in range(L_ - 1):
        for i in range(n): j = (i + 1) % n; a, b, c_, d = l * n + i, l * n + j, (l + 1) * n + i, (l + 1) * n + j; Fc += [(a, b, c_), (b, d, c_)] if (i + l) % 2 else [(a, d, c_), (a, b, d)]
    for i in range(n): Fc.append(((L_ - 1) * n + i, (L_ - 1) * n + (i + 1) % n, L_ * n))
    Fc = np.array(Fc, np.int32); uv = np.zeros((len(X), 2)); rim = len(G0) + len(mid) - 1
    for l in range(L_): q = X[l * n:(l + 1) * n]; e = th * R0 * 1.05; h = np.linalg.norm(q - band, axis=1); uv[l * n:(l + 1) * n] = np.stack([e + .3, h], 1) if l < rim else q[:, [0, 2]] - X[-1][[0, 2]]
    uv[-1] = 0
    if show or not os.path.exists(c):
        rng = np.random.default_rng(ord(m)); e = np.unique(np.sort(np.concatenate([Fc[:, [0, 1]], Fc[:, [1, 2]], Fc[:, [2, 0]]]), 1), axis=0); L0 = np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1) * (1 + (.034 + .012 * rng.normal(size=len(e))) * np.clip(np.linalg.norm((X[e].mean(1) - H['c'])[:, [0, 2]], axis=1) / .07 - .45, 0, 1)); fab = SimpleCloth(X, Fc, e, L0, rho=.5, ks=900., kappa=3.2e-4); bV, bF = f32(V), i32(F); pin = np.arange(2 * n); peakhold = [2 * n + (rows - 1) * n + i for i in range(n) if fr[i] > .93]; X1 = fab.settle(bV, bF, pin, peakhold, 70); np.savez(c, X=X1)
    X1 = np.load(c)["X"]; out = []
    # cloth thickness is not visible except at the band: a leather sweatband edge inside
    Fc0, uv0 = Fc, uv; X1s = X1.copy(); e = np.unique(np.sort(np.concatenate([Fc[:, [0, 1]], Fc[:, [1, 2]], Fc[:, [2, 0]]]), 1), axis=0); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(X1),) * 2).tocsr(); A = sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A; rad = np.linalg.norm((X1 - H["c"])[:, [0, 2]], axis=1); fr_ = np.clip(1.15 - rad / .06, .18, 1) * (np.arange(len(X1)) >= 2 * n)
    for _ in range(14): X1s += (A @ X1s - X1s) * (fr_ * .5)[:, None]
    X1 = X1s; X1, Fc, uv = subdivide(X1, Fc, uv); X1[-0:] = X1[-0:]; N = vnormals(X1, Fc); out.append(dict(name="cap", mat="cap", V=X1, F=Fc, uv=uv, N=N)); b0 = X1[:n]; ins = b0 - D_ * .0035; up = ins + [0, .016, 0]; Vb = np.vstack([b0, ins, ins, up]); Nb = np.vstack([np.tile([0, -1., 0], (2 * n, 1)), -D_, -D_]); q = []
    for i in range(n): j = (i + 1) % n; q += [(i, n + i, j), (j, n + i, n + j), (2 * n + i, 3 * n + i, 2 * n + j), (2 * n + j, 3 * n + i, 3 * n + j)]
    out.append(dict(name="capband", mat="leather", V=Vb, F=np.array(q, np.int32), uv=Vb[:, [0, 1]], N=Nb))
    # peak: a stiff cloth-covered crescent below the front of the crown
    ang = np.radians(np.linspace(-62, 62, 25)); ri = np.interp(ang % (2 * np.pi), np.r_[th, 2 * np.pi], np.r_[r, r[0]]); yb = np.interp(ang % (2 * np.pi), np.r_[th, 2 * np.pi], np.r_[band[:, 1], band[0, 1]]) + .002; di = np.stack([np.sin(ang), 0 * ang, np.cos(ang)], 1); wd = .050 * np.clip(np.cos(ang * 90 / 66), 0, 1) ** .62 + .002; Pk, uvk = [], []
    for k, q in enumerate(np.linspace(0, 1, 7)): fw = np.array([0, 0, 1.]) * .75 + di * .25; fw = fw / np.linalg.norm(fw, axis=1)[:, None]; p = H["c"] * [1, 0, 1] + di * (ri + .001)[:, None] + fw * (wd * q)[:, None] + np.array([0, 1., 0]) * (yb - wd * q * .42 - .010 * (np.sin(ang) ** 2) * q - .10 * wd * q * q)[:, None]; Pk.append(p); uvk.append(np.stack([p[:, 0] + 1, p[:, 2]], 1))
    Pk = np.array(Pk); a, b = 7, 25; gi = np.arange(a * b).reshape(a, b); FQ = np.concatenate([np.stack([gi[:-1, :-1].ravel(), gi[1:, :-1].ravel(), gi[:-1, 1:].ravel()], 1), np.stack([gi[:-1, 1:].ravel(), gi[1:, :-1].ravel(), gi[1:, 1:].ravel()], 1)]); Vt = Pk.reshape(-1, 3); Nt = vnormals(Vt, FQ); s_ = np.sign(Nt[:, 1].mean()); FQ = FQ if s_ > 0 else FQ[:, ::-1]; Nt = Nt * s_; th_ = .0032; bot = Vt - Nt * th_; rimi = gi[-1]; Rv = np.vstack([Vt[rimi], Vt[rimi] - Nt[rimi] * th_ / 2 + di * .0011, bot[rimi]]); Rn = np.vstack([Nt[rimi] * .6 + di, di, -Nt[rimi] * .6 + di]); q = []
    for l in (0, 1):
        for i in range(b - 1): q += [(l * b + i, (l + 1) * b + i, l * b + i + 1), (l * b + i + 1, (l + 1) * b + i, (l + 1) * b + i + 1)]
    q = np.array(q); u = np.vstack(uvk); o = len(Vt); VV = np.vstack([Vt, bot, Rv]); FF = np.vstack([FQ, FQ[:, ::-1] + o, q + 2 * o]); NNp = np.vstack([Nt, -Nt, Rn]); NNp /= np.linalg.norm(NNp, axis=1)[:, None]; out.append(dict(name="peak", mat="cap", V=VV, F=FF.astype(np.int32), uv=np.vstack([u, u, u[rimi], u[rimi] + .002, u[rimi] + .004]), N=NNp)); 
    btn = X1[len(uv0) - 1]; k = 10; a = np.arange(k) * 2 * np.pi / k; bv = np.vstack([btn + np.stack([np.cos(a) * .008, 0 * a, np.sin(a) * .008], 1), btn + np.stack([np.cos(a) * .006, 0 * a + .003, np.sin(a) * .006], 1), [btn + [0, .004, 0]]]); bf = []
    for i in range(k): j = (i + 1) % k; bf += [(i, k + i, j), (j, k + i, k + j), (k + i, 2 * k, k + j)]
    out.append(dict(name="capbtn", mat="cap", V=bv, F=np.array(bf, np.int32), uv=bv[:, [0, 2]])); return out


def subdivide(V, F, uv):
    """One step of Loop subdivision (borders kept) for a rounder silhouette."""
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); op = np.concatenate([F[:, 2], F[:, 0], F[:, 1]]); u, inv, c = np.unique(np.sort(E, 1), axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); n = len(V); so = np.zeros((len(u), 3)); np.add.at(so, inv, V[op]); mid = (V[u[:, 0]] + V[u[:, 1]]) / 2; m = np.where((c == 2)[:, None], .375 * (V[u[:, 0]] + V[u[:, 1]]) + .125 * so, mid); bd = np.zeros(n, bool); bd[u[c == 1]] = True; nb = np.zeros((n, 3)); k = np.zeros(n)
    for a, b in ((0, 1), (1, 0)): np.add.at(nb, u[:, a], V[u[:, b]]); np.add.at(k, u[:, a], 1)
    be = 3 / (8 * np.maximum(k, 3)); V0 = np.where(bd[:, None], V, V * (1 - k * be)[:, None] + nb * be[:, None]); t = len(F); i = inv + n; a, b, c_ = i[:t], i[t:2 * t], i[2 * t:]; F2 = np.concatenate([np.stack([F[:, 0], a, c_], 1), np.stack([a, F[:, 1], b], 1), np.stack([c_, b, F[:, 2]], 1), np.stack([a, b, c_], 1)]); return np.vstack([V0, m]), F2.astype(np.int32), np.vstack([uv, (uv[u[:, 0]] + uv[u[:, 1]]) / 2])


class SimpleCloth:
    """The native solver for a mesh given directly in 3D (rest lengths supplied)."""
    def __init__(s, X, F, e, L0, rho, ks, kappa):
        s.n, s.X, s.F = len(X), X, F; q = X[F]; ar = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) / 2; m = np.zeros(s.n); 
        for k in range(3): np.add.at(m, F[:, k], ar * rho / 3)
        rn = np.random.default_rng(1); p = rn.permutation(len(e)); e, L0 = e[p], L0[p]; em = {}
        for t, (a, b, c) in enumerate(F):
            for i, j, o in ((a, b, c), (b, c, a), (c, a, b)): em.setdefault((min(i, j), max(i, j)), []).append((t, o))
        Q, K_, al = [], [], []; ct = lambda p, q, r: ((q - p) @ (r - p)) / max(np.linalg.norm(np.cross(q - p, r - p)), 1e-10)
        for (i, j), l in em.items():
            if len(l) != 2: continue
            (t0, o0), (t1, o1) = l; c00, c01, c10, c11 = ct(X[i], X[j], X[o0]), ct(X[j], X[i], X[o0]), ct(X[i], X[j], X[o1]), ct(X[j], X[i], X[o1]); w = np.clip([c01 + c11, c00 + c10, -(c00 + c01), -(c10 + c11)], -12, 12); w[3] -= sum(w); Q.append((i, j, o0, o1)); K_.append(w); al.append((ar[t0] + ar[t1]) / (3 * kappa))
        s.keep = [f32(X), f32(m), i32(e), f32(L0), f32(np.full(len(e), 1 / ks)), f32(np.full(len(e), .02 / ks)), i32(np.array(Q)), f32(np.array(K_)), f32(np.array(al)), i32(F), f32(np.full(s.n, .005)), np.zeros(s.n, np.int8)]; k = s.keep; s.h = C.c_void_p(L.cloth_new(s.n, _f(k[0]), _f(k[1]))); L.cloth_edges(s.h, len(e), _f(k[2]), _f(k[3]), _f(k[4]), _f(k[5])); L.cloth_bend(s.h, len(Q), _f(k[6]), _f(k[7]), _f(k[8])); L.cloth_tris(s.h, len(F), _f(k[9]), _f(k[10]), _f(k[11]))
    def settle(s, bV, bF, pin, hold, frames):
        ids = np.r_[pin, np.array(hold, int)]; q, t, w, _ = BVH(bV, bF).closest(s.X[ids]); a = bV[bF[t]]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None]; o = ((s.X[ids] - q) * n).sum(1); a_ = (i32(ids), i32(t), f32(w), f32(o), f32(np.r_[np.full(len(pin), 1e-7), np.full(len(hold), 3e-4)])); L.cloth_pins(s.h, len(ids), *map(_f, a_)); L.cloth_params(s.h, fl(2.), fl(.05), fl(.4), fl(.005), 1, fl(-9.81))
        for i in range(frames): L.cloth_frame(s.h, _f(bV), _f(bV), len(bV), _f(bF), len(bF), fl(1 / 30), 20, 1, fl(.004))
        x = np.zeros((s.n, 3), np.float32); L.cloth_get(s.h, _f(x)); return x.astype(float)


if __name__ == "__main__":
    from boots import boot; P = []
    for k, m in enumerate(MEN):
        f = figure(m); o = np.array([(k - 1) * .36, 0, 0]) - [0, f["J"][BI["head"]][1], 0]
        for yaw, dy in ((.35, .18), (2.2, -.18)):
            M = rexp(np.array([[0, yaw, 0]]))[0]; add = lambda V, F, c: P.append((V @ M.T + o + [0, dy, 0], F, c)); add(f["X"][:14062], f["skinF"], (.42, .28, .2))
            for a, b in ((21451, 22221), (23021, 23791)):
                D = ict(); tri = tri_fan([[i for i in q if i >= 0] for q, g in zip(D["F"], D["G"]) if g.startswith("M_Sclera")]); t = tri[((tri >= a) & (tri < b)).all(1)] - a; add(f["X"][a:b], t, (.6, .56, .5))
            for h in strands_for(m, f) + cap_for(m, f, show=yaw < 1): add(h["V"], h["F"], {"cap": (.09, .085, .08), "leather": (.1, .06, .04)}.get(h["mat"], {"A": (.1, .06, .035), "B": (.25, .23, .2), "C": (.03, .022, .018)}[m]))
    preview(os.path.join(BUILD, "hair.png"), P, (0, .04, 2.8), (0, .04, 0), fov=17, W=1500, H=1100, ss=8)
