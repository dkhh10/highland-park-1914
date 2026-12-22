"""Bakes the crowd (D252): every outfit with all its clips in one set of 32 cloth movements, the bodies' clips, and
the list the packer reads.   crew.py bodies | outfit <names> | maps <names> | arms | list | look <outfit> <png>
What is laid on the simulated cloth here: turn-down collars, lapels, brace leathers with their buttons, the
waistcoat's back strap and buckle, tie, badge. Cut: estimates after the census (docs/research/costume_census.md)."""
import sys
from sim import *
import wardrobe as wd, men, heads, crewheads as ch
from bake import MAT, THICK, untangle, hems, lift, iron, boundary, cloth_part, cloth_weights, close_loop, disc, top4, tri_fan
from scipy.ndimage import gaussian_filter1d as gf
from scipy.spatial import cKDTree

K, GAIT = 32, ("walk", "carry", "push"); ROWS = 12
RAW = os.path.join(BUILD, "raw"); WEAR = os.path.join(CACHE, "wear"); os.makedirs(RAW, exist_ok=True)
CLIPN = ["stand_rest", "stand_hips", "stand_fold", "stand_watch", "stand_look", "stand_wipe", "stand_hold", "walk", "carry", "push", "push_stand", "frame_low", "bend_low", "kneel", "line_wrench", "line_low", "line_fit", "line_hammer", "sit", "line_tap", "frame_tap", "frame_fit", "low_fit", "line_brace"]
LINING, CANVAS = (.050, .046, .044), (.36, .32, .235)
# what sets an outfit apart beyond its cut: dyes (linear colours to choose from) and fabrics; estimates inside the census tone shares
WHITE, STRIPE, GREY, BLUE, TAN, DARK_ = (.52, .50, .45), (.33, .34, .36), (.22, .22, .22), (.14, .18, .25), (.34, .28, .20), (.085, .085, .09)
SH = [WHITE, STRIPE, GREY, BLUE, TAN, DARK_]; TRO = [(.060, .055, .052), (.085, .070, .055), (.045, .044, .047), (.10, .092, .080), (.055, .060, .070)]
INFO = {
    "shirt_a": dict(shirt=SH, trousers=TRO, outer=[(.12, .085, .055), (.17, .15, .13), (.05, .045, .045)], collar="soft"),
    "shirt_d": dict(shirt=SH, trousers=TRO, outer=[(1, 1, 1)], collar="soft"),
    "shirt_c": dict(shirt=SH, trousers=TRO, outer=[(.12, .085, .055), (.17, .15, .13)], collar=None),
    "apron_c": dict(shirt=SH, trousers=TRO, outer=[CANVAS, (.25, .215, .15), (.40, .37, .30), (.17, .14, .10)], collar="soft"),
    "bib_d": dict(shirt=SH, trousers=[(.40, .37, .30), (.10, .12, .165), (.075, .085, .11), (.30, .27, .21)], outer=None, denim=True, collar="soft"),
    "jumper_b": dict(shirt=SH, trousers=[(.38, .35, .28), (.31, .29, .24), (.13, .15, .19)], outer=None, denim=True, collar="soft"),
    "jacket_a": dict(shirt=SH, trousers=TRO, outer=[(.12, .115, .11), (.17, .145, .11), (.09, .10, .12), (.24, .21, .16)], collar="soft"),
    "sack_b": dict(shirt=SH, trousers=TRO, outer=[(.052, .049, .048), (.075, .062, .050), (.045, .048, .055)], collar="soft"),
    "vest_d": dict(shirt=SH, trousers=TRO, outer=[(.050, .046, .044), (.085, .068, .050), (.055, .055, .060)], collar="soft"),
    "vest_b": dict(shirt=[(.62, .61, .58)], trousers=[(.050, .047, .046), (.040, .040, .043)], outer=[(.046, .043, .043), (.040, .042, .048)], collar="stiff", foreman=True),
}

CAPS = [(.070, .064, .055), (.050, .050, .052), (.040, .040, .046), (.095, .080, .060), (.060, .052, .044), (.034, .032, .032), (.080, .075, .068)]; EYES = [(.10, .13, .15), (.12, .16, .19), (.055, .034, .018), (.075, .055, .030), (.09, .12, .10)]


def resampled(A, n):
    """n even samples of a closed loop."""
    T = len(A); t = np.arange(n) * T / n; a = np.floor(t).astype(int); w = (t - a).reshape((-1,) + (1,) * (A.ndim - 1)); return (A[a % T] * (1 - w) + A[(a + 1) % T] * w).astype(np.float32)


def clips_of(m):
    z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); out, at = {}, 0
    for c in CLIPN: T = len(z[c + "_R"]); n = T if c in GAIT else int(round(T / 2)); out[c] = (at, n, 30 if c in GAIT else 15); at += n
    return z, out, at


def bodies():
    for m in "ABCD":
        z, cl, n = clips_of(m); f = figure(m); J = f["J"]; rows = np.zeros((n, len(BONES), 3, 4), np.float32); ref = figure("9" if m == "C" else "0")["J"][BI["head"]]
        for c, (a, k, _) in cl.items():
            R, r = z[c + "_R"], z[c + "_root"]; P = np.stack([fk(J, x, y) for x, y in zip(R, r)]); Bt = P - np.einsum("tbij,bj->tbi", R, J); rows[a:a + k] = resampled(np.concatenate([R, Bt[..., None]], 3), k)
        d = J[BI["head"]] - ref; name = "body_" + m; man = dict(frames=n, clips={c: dict(at=a, frames=k, fps=q) for c, (a, k, q) in cl.items()}, head=[round(float(x), 5) for x in d], files={"rows": [0, "f4", [n, len(BONES) * 12]]})
        open(os.path.join(RAW, name + ".bin"), "wb").write(rows.astype("<f4").tobytes()); json.dump(man, open(os.path.join(RAW, name + ".json"), "w")); print(name, n, "frames, head offset mm", (d * 1000).round(1))


class Lay:
    """Things laid on a simulated garment: points on its first standing frame, carried along by triangle and offset."""
    def __init__(s, G, X, W): s.G, s.X, s.W = G, X, W; s.x = X[0].astype(float); s.F = G.Fs; s.b = BVH(s.x, s.F); s.N0 = vnormals(s.x, s.F); s.N = None
    def on(s, P): q, t, w, _ = s.b.closest(np.asarray(P, float)); n = np.einsum("nk,nkj->nj", w, s.N0[s.F[t]]); return q, t, w, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    def walk(s, P, D, d, step=.004):
        """From points P along the cloth in direction D by distance d (per point)."""
        P, D = np.array(P, float), np.array(D, float); d = np.asarray(d, float); n = int(np.ceil(d.max() / step))
        for i in range(n): _, _, _, N = s.on(P); D -= N * (D * N).sum(1, keepdims=True); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9); P = s.on(P + D * np.clip(d - i * step, 0, step)[:, None])[0]
        return P
    def part(s, name, P, off, F, uv, mat, smooth=None, up=None):
        """P on the cloth, off = height above it, up = extra shift (n,3) in the frame of the cloth's triangle."""
        if s.N is None: s.N = np.stack([vnormals(x, s.F) for x in s.X]).astype(np.float32)
        _, t, w, n = s.on(P); f = s.F[t]; X = np.einsum("nk,tnkj->tnj", w, s.X[:, f]); N = np.einsum("nk,tnkj->tnj", w, s.N[:, f]); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); X = X + N * np.asarray(off)[None, :, None]
        if up is not None:
            e = lambda x: (lambda a, b: np.stack([a, np.cross(b, a), b], -1))(*(lambda u, v: (u / np.linalg.norm(u, axis=-1, keepdims=True), v / np.linalg.norm(v, axis=-1, keepdims=True)))(x[..., f[:, 1], :] - x[..., f[:, 0], :], np.cross(x[..., f[:, 1], :] - x[..., f[:, 0], :], x[..., f[:, 2], :] - x[..., f[:, 0], :])))
            l = np.einsum("nij,ni->nj", e(s.x), up); X = X + np.einsum("tnij,nj->tni", e(s.X), l)
        if smooth: r, c, sg = smooth; X = gf(X.reshape(len(X), r, c, 3), sg, axis=2, mode="nearest").reshape(len(X), r * c, 3)
        F = np.asarray(F, np.int32); NN = np.stack([vnormals(x, F) for x in X]); flip = np.sign((NN[0] * n).sum()); W = np.einsum("nk,nkb->nb", w, s.W[f]); a, b, c_ = top4(W)
        if flip < 0: F = F[:, ::-1]; NN = -NN
        return dict(name=name, F=F, uv=np.asarray(uv, float), uv2=np.tile([-3., 0.], (len(P), 1)), mat=np.full(len(P), MAT[mat]), X=X.astype(np.float32), N=NN.astype(np.float32), W4=a, wi=b, ww=c_, dyn=True)


def grid(r, c): i = (np.arange(r - 1)[:, None] * c + np.arange(c - 1)).ravel(); return np.concatenate([np.stack([i, i + c, i + 1], 1), np.stack([i + 1, i + c, i + c + 1], 1)])


def collar(L_, ids, n, width, stand, mat, name="collar", tip=0., lapel=None):
    """Turn-down collar along the edge `ids` (left front, round the nape, right front): it stands `stand`, folds and falls by width(s)."""
    P = L_.x[ids]; keep = np.r_[True, np.linalg.norm(np.diff(P, axis=0), axis=1) > 1e-4]; P = P[keep]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = np.linspace(0, 1, n); E = np.stack([np.interp(s * l[-1], l, gf(P[:, k], 1., mode="nearest")) for k in range(3)], 1); T = np.gradient(E, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); _, _, _, N = L_.on(E); D = np.cross(N, T); c = L_.x.mean(0); probe = L_.on(E + D * .01)[0]; D *= np.sign((((probe - E) * D).sum(1) - .004).mean()); D = gf(D, 1.5, axis=0, mode="nearest"); D -= T * (D * T).sum(1, keepdims=True); D /= np.linalg.norm(D, axis=1, keepdims=True)
    w = np.array([width(x) for x in s]); st = np.array([stand(x) for x in s]); m = 6; rows, off, up, uv = [], [], [], []
    end = np.clip(1 - np.minimum(s, 1 - s) / .06, 0, 1); Dt = D + T * (np.where(s < .5, -1, 1) * end * tip)[:, None]   # the points of the collar reach forward
    rows.append(E); off.append(np.full(n, -.002)); up.append(-D * (st * .55)[:, None]); rows.append(E); off.append(np.full(n, .0015)); up.append(-D * st[:, None]); rows.append(E); off.append(np.full(n, .0065)); up.append(-D * (st * .8)[:, None])
    for k in range(1, m + 1): q = k / m; rows.append(L_.walk(E, Dt, w * q)); off.append(np.full(n, .0075 - .003 * q)); up.append(0 * E)
    d = [-st * .55, -st, -st * .8] + [w * k / m for k in range(1, m + 1)]; uv = np.concatenate([np.stack([s * l[-1], x], 1) for x in d]); r = len(rows); return L_.part(name, np.concatenate(rows), np.concatenate(off), grid(r, n), uv, mat, smooth=(r, n, .8), up=np.concatenate(up))


def ribbon(L_, name, C, half, off, mat):
    """Flat ribbon along centre points C (n,3), half widths (n)."""
    C = np.asarray(C, float); n = len(C); T = np.gradient(C, axis=0); _, _, _, N = L_.on(C); S = np.cross(T, N); S /= np.linalg.norm(S, axis=1, keepdims=True); h = np.broadcast_to(half, (n,)); o = np.broadcast_to(off, (n,)); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    P = np.concatenate([C - S * h[:, None], C - S * h[:, None], C + S * h[:, None], C + S * h[:, None]]); uv = np.concatenate([np.stack([x, l], 1) for x in (-h, -h, h, h)]); return L_.part(name, P, np.concatenate([o * 0, o, o, o * 0]), grid(4, n), uv, mat)


BADGE = np.array([(0, 17.5), (7, 17.5), (8.5, 14), (8.5, 8), (13.5, 7.5), (14, 3), (11, 1), (13, -4), (14, -12), (10, -14), (9, -17.5)]) / 1000
def badge(L_, p):
    q, _, _, N = L_.on(p[None]); N = N[0]; up = np.array([0, 1., 0]) - N * N[1]; up /= np.linalg.norm(up); sd = np.cross(up, N); o = np.concatenate([BADGE, BADGE[1:][::-1] * [-1, 1]]); n = len(o); P = np.concatenate([q[0] + (o[:, :1] * sd + o[:, 1:] * up) * k for k in (1., 1., .88, .80)] + [q]); i = np.arange(n); j = (i + 1) % n; F = np.concatenate([np.stack([a * n + i, a * n + j, a * n + n + i], 1) for a in range(3)] + [np.stack([a * n + j, a * n + n + j, a * n + n + i], 1) for a in range(3)] + [np.stack([3 * n + i, 3 * n + j, np.full(n, 4 * n)], 1)])
    X = L_.part("badge", np.tile(q, (len(P), 1)), np.r_[np.full(n, .0005), np.full(n, .0052), np.full(n, .0055), np.full(n, .0044), .0050], F, P[:, :2], "metal", up=P - q); return X


def outfit(name, log=True):
    t0 = time.time(); o, m, f, Ft = wd.fitted(name); f0 = figure(m); J = f["J"]; z, cl, nT = clips_of(m); info = INFO[name]; GS = wd.suit(o, Ft); by = {g.name: g for g in GS}; from maps import Atlas, arm_uv; at = Atlas(name, GS, Ft); used = np.unique(f["CF"]); mp = np.full(len(f["CV"]), -1); mp[used] = np.arange(len(used)); btr = i32(mp[f["CF"]]); cV, cW = f["CV"][used], f["CW"][used]
    if "bib" in by: by["bib"].mat = "trousers"
    if "coat" in by: by["coat"].mat = "trousers" if info.get("denim") else "vest"
    # ---- tracks of all simulated clips, brought to the file's frame rate, one clip after the other
    have = [c for c in CLIPN if os.path.exists(os.path.join(WEAR, "%s-%s.npz" % (name, c)))]; TR = {g.name: [] for g in GS}; Rs, rs, rng_ = [], [], {}; a0 = 0
    for c in have:
        d = np.load(os.path.join(WEAR, "%s-%s.npz" % (name, c))); n = cl[c][1]; rng_[c] = (a0, n); a0 += n; Rs.append(resampled(z[c + "_R"], n)); rs.append(resampled(z[c + "_root"], n))
        for g in GS: TR[g.name].append(resampled(close_loop(d[g.name].astype(np.float32)), n))
    R, r = np.concatenate(Rs).astype(float), np.concatenate(rs).astype(float); T = len(R); P = np.stack([fk(J, a, b) for a, b in zip(R, r)]); Bt = P - np.einsum("tbij,bj->tbi", R, J); body_t = [skin(cV, cW, J, R[t], P[t]).astype(np.float32) for t in range(T)]
    for g in GS:
        X = np.concatenate(TR[g.name]).astype(np.float64); q = g.name
        if q == "apron": X = iron(X, g, ["loop"])
        if q == "braces": X = iron(X, g, list(g.panels))
        else: X = hems(untangle(X, g), g)
        if q in ("trousers", "shirt"): X = lift(X, body_t, btr, .0032)
        elif q == "bib": X = lift(X, TR["shirt"], by["shirt"].Fs, .004)
        else: X = lift(X, TR["shirt"], by["shirt"].Fs, .0065 if q in ("waistcoat", "coat") else .0035)
        if q == "coat": X = lift(X, TR["trousers"], by["trousers"].Fs, .005)
        if q in ("waistcoat", "coat"): i = g.part[g.ids("fL")]; a = np.clip((.050 - np.abs(g.panels["fL"].uv[:, 0])) / .02, 0, 1); X = X + np.stack([vnormals(x, g.Fs) for x in X]) * np.bincount(i, a * .006, g.n)[None, :, None].clip(0, .006)
        TR[q] = X.astype(np.float32)
    print("%s: %d clips, %d frames, tracks %.0f s" % (name, len(have), T, time.time() - t0), flush=True)
    # ---- cloth that no frame shows under another garment is not exported (it is what pokes through)
    for u in ("shirt", "trousers"):
        dead = np.zeros(by[u].n, bool)
        for q in ("waistcoat", "coat", "bib", "apron"):
            if q not in by or (u, q) in (("trousers", "waistcoat"), ("trousers", "bib")): continue
            V = by[q]; bd = np.unique(boundary(V.Fs)); d_ = np.ones(by[u].n, bool)
            for t in range(0, T, max(1, T // 60)): x = TR[u][t].astype(float); d_ &= (np.linalg.norm(BVH(TR[q][t].astype(float), V.Fs).closest(x)[0] - x, axis=1) < .035) & (cKDTree(TR[q][t][bd]).query(x)[0] > .030)
            dead |= d_
        names = list(by[u].panels); no = np.isin(by[u].pid, [i for i, q in enumerate(names) if q in ("band", "wband")]); dead[np.unique(by[u].part[np.flatnonzero(no)])] = False; by[u].hide = dead; print("  hidden %s: %d of %d" % (u, dead.sum(), by[u].n))
    parts, LA = [], {}
    for g in GS:
        W = cloth_weights(g, g.X0, cV, btr, cW, 4 if g.name == "braces" else 10); p = cloth_part(g, TR[g.name], at); p["W4"], p["wi"], p["ww"] = top4(W[p["part"]]); p["dyn"] = True; p["X"] = p["X"].astype(np.float32); p["N"] = p["N"].astype(np.float32); parts.append(p); LA[g.name] = Lay(g, TR[g.name], W)
    def button(q, i, rad, h, mat="button"):   # i = particle
        L_ = LA[q]; X = TR[q][:, i].astype(float); N = L_.N[:, i] if L_.N is not None else np.stack([vnormals(x, L_.F) for x in L_.X])[:, i]; a, b, c = top4(L_.W[i][None]); d = disc(X, N.astype(float), rad, h, mat, a[0], b[0], c[0]); d["uv2"][:] = [-3, 0]; d["X"] = d["X"].astype(np.float32); d["N"] = d["N"].astype(np.float32); parts.append(d)
    near = lambda q, pn, x, y: int(by[q].part[by[q].ids(pn)[np.argmin(np.linalg.norm(by[q].panels[pn].uv - [x, y], axis=1))]])
    # ---- what is laid on the cloth
    sh = by["shirt"]; Ls = LA["shirt"]; pn = sh.panels["front"]; y1 = pn.uv[pn.edge["slitL"]][-1][1]
    if info["collar"]:
        e = sh.part[sh.ids("band", "top")]; stiff = info["collar"] == "stiff"; parts.append(collar(Ls, e, 44, (lambda s: .043 + .022 * np.clip(1 - min(s, 1 - s) / .16, 0, 1)) if not stiff else (lambda s: .046 + .006 * np.clip(1 - min(s, 1 - s) / .1, 0, 1)), lambda s: .004, "shirt", tip=.35 if not stiff else .1))
        for q in ("braces", "apron"):   # the collar falls over straps and neck loop
            if q in by: c = parts[-1]; c["X"] = lift(c["X"].astype(float), TR[q], by[q].Fs, .0030).astype(np.float32); c["N"] = np.stack([vnormals(x, c["F"]) for x in c["X"]]).astype(np.float32)
    if "coat" not in by and "waistcoat" not in by or not stiff_(info):
        for dy in (-.012, .045, .105): button("shirt", near("shirt", "front", .012, y1 + dy), .0058, .0022)
    if "waistcoat" in by:
        g = by["waistcoat"]
        for b in g.buttons: button("waistcoat", int(g.part[b]), .0082, .003)
        L_ = LA["waistcoat"]; pb = g.panels["back"]; hw = np.abs(pb.uv[:, 0]).max(); ys = Ft.waist + .018; X0 = L_.x
        for sg in (1, -1): C = np.array([X0[near("waistcoat", "back", sg * x, ys)] for x in np.linspace(hw * .72, .012, 9)]); C = gf(C, 1., axis=0, mode="nearest"); parts.append(ribbon(L_, "strap", C, .011, .0030, "vestback"))
        c = L_.on(X0[near("waistcoat", "back", .0, ys)][None])[0][0]; _, _, _, N = L_.on(c[None]); N = N[0]; sd = np.cross([0, 1., 0], N); sd /= np.linalg.norm(sd); up = np.cross(N, sd)
        for a, b in (((-.014, -.012), (.014, -.012)), ((-.014, .012), (.014, .012)), ((-.014, -.012), (-.014, .012)), ((.014, -.012), (.014, .012)), ((0, -.012), (0, .012))): C = np.array([c + (sd * (a[0] + (b[0] - a[0]) * u) + up * (a[1] + (b[1] - a[1]) * u)) for u in (0, .5, 1)]); parts.append(ribbon(L_, "buckle", C, .0013, .0058, "metal"))
    if "tie" in o:
        ys = np.linspace(Ft.neck[1] + .004, Ft.armpit - .10, 12); C = np.array([Ls.b.closest(np.array([[0, y, Ft.neck[2] + .4]]))[0][0] for y in ys]); C[:, 0] = 0; C = gf(C, 1., axis=0, mode="nearest"); C[:, 0] = 0; h = np.interp(np.arange(12), [0, 1, 1.6, 11], [.013, .011, .010, .026]); parts.append(ribbon(Ls, "tie", C, h, np.interp(np.arange(12), [0, 1, 2, 11], [.013, .012, .006, .006]), "vestback"))
    if "coat" in by:
        g = by["coat"]; L_ = LA["coat"]; ids = np.r_[g.part[g.ids("fL", "neck")][::-1], g.part[g.ids("back", "neck")][1:], g.part[g.ids("fR", "neck")][1:]]; mat = g.mat
        if g.kind == "jumper": parts.append(collar(L_, ids, 52, lambda s: .058 + .020 * np.clip(1 - min(s, 1 - s) / .12, 0, 1), lambda s: .016 * np.clip(min(s, 1 - s) / .12, .2, 1), mat, tip=.30))
        else:   # notch lapel: collar round the neck, a cut, then the lapel running out to the button
            def wl(s): q = min(s, 1 - s); return .052 if q > .30 else .026 if q > .275 else .078 * np.clip(q / .22, 0, 1) ** .8
            parts.append(collar(L_, ids, 72, wl, lambda s: .018 * np.clip((min(s, 1 - s) - .25) / .10, 0, 1) + .001, mat))
        for a, b in g.buttons: button("coat", int(g.part[a]), .0095, .003)
    if "braces" in by:
        # leather ends run inside the waistband, no button shows (S382); in front a slide buckle three inches above the leather
        g = by["braces"]; Lb = LA["braces"]
        for pn_ in ("bL", "bR"):
            q = g.panels[pn_]; mid = Lb.x[g.part[g.off[pn_] + q.n + np.arange(q.n)]];
            for e, order in (("start", 1), ("end", -1)):
                if "bib" in by and e == "start": continue
                C = mid[::order]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; at_ = lambda d: np.stack([np.interp(d, l, C[:, k]) for k in range(3)], -1)
                parts.append(ribbon(Lb, "tab", at_(np.linspace(0, .064, 6)), np.array([.0185, .0185, .0185, .0185, .0180, .0130]), .0022, "leather"))
                if e == "start": c = at_(.140); u_ = at_(.150) - c; u_ /= np.linalg.norm(u_); N = Lb.on(c[None])[3][0]; sd = np.cross(u_, N)
                if e == "start":
                    for a, b in (((-.021, -.010), (.021, -.010)), ((-.021, .010), (.021, .010)), ((-.021, -.010), (-.021, .010)), ((.021, -.010), (.021, .010)), ((-.021, 0), (.021, 0))): D_ = np.array([c + sd * (a[0] + (b[0] - a[0]) * u) + u_ * (a[1] + (b[1] - a[1]) * u) for u in (0, .5, 1)]); parts.append(ribbon(Lb, "buckle", D_, .0014, .0030, "metal"))
    if "bib" in by:
        g = by["bib"]; pb = g.panels["skirt"]; yt = pb.uv[:, 1].max()
        for sg in (1, -1): button("bib", near("bib", "skirt", sg * .094, yt - .016), .0098, .0050, "metal")
    if "belt" in o:
        g = by["trousers"]; wbv = g.part[g.ids("wband")]; x = LA["trousers"].x[np.unique(wbv)]; th = np.linspace(-np.pi, np.pi, 49); c = x.mean(0); d = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); yb = np.median(x[:, 1]) - .002; C = LA["trousers"].on(c * [1, 0, 1] + [0, yb, 0] + d * .16)[0]; parts.append(ribbon(LA["trousers"], "belt", C, .0165, .0046, "leather")); q = C[24]
        for a, b in (((-.018, -.017), (.018, -.017)), ((-.018, .017), (.018, .017)), ((-.018, -.017), (-.018, .017)), ((.018, -.017), (.018, .017))): D_ = np.array([q + [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0] for u in (0, .5, 1)]); parts.append(ribbon(LA["trousers"], "buckle", D_, .0018, .0085, "metal"))
    # the badge, high on the left breast (S001 p.44; shape and size facts_workforce.md)
    q, pt = ("coat", ("fL", .108, Ft.armpit + .005)) if "coat" in by else ("waistcoat", ("fL", .090, Ft.armpit - .035)) if "waistcoat" in by else ("bib", ("skirt", .062, Ft.armpit + .012)) if "bib" in by else ("apron", ("skirt", .080, Ft.armpit - .085)) if "apron" in by else ("shirt", ("front", .088, Ft.armpit - .005)); parts.append(badge(LA[q], LA[q].x[near(q, *pt)]))
    # ---- hands, forearms, throat and boots: skinned only
    def stat(nm, V, F, uv, mat, W, uv2=None, N=None): a, b, c = top4(W); parts.append(dict(name=nm, F=np.asarray(F, np.int32), uv=uv, uv2=np.full((len(V), 2), -1.) if uv2 is None else uv2, mat=np.full(len(V), MAT[mat]) if isinstance(mat, str) else mat, V=V, N0=vnormals(V, F) if N is None else N, W4=a, wi=b, ww=c, dyn=False))
    base = mh_base(); BT = tri_fan(base["F"]); BTt = tri_fan(base["FT"]); Wb = f0["W"]; hw = Wb[:, BI["head"]] + Wb[:, BI["neck2"]] + Wb[:, BI["neck"]] * .6; ft = sum(Wb[:, BI[b + s]] for b in ("foot.", "toe.") for s in "LR"); hid = sum(Wb[:, i] for q, i in BI.items() if q.split(".")[0] in ("pelvis", "thigh", "shin", "foot", "toe")) > .3; V0 = f0["V"]; ua = np.zeros(len(V0), bool)
    for s in "LR": a_, e_ = J[BI["uparm." + s]], J[BI["forea." + s]]; ua |= (((V0 - a_) @ (e_ - a_)) / ((e_ - a_) @ (e_ - a_)) < .86) & (sum(Wb[:, i] for q, i in BI.items() if q.endswith("." + s) and q.split(".")[0] in ("uparm", "forea", "foreb")) > .3)
    limb = sum(Wb[:, i] for q, i in BI.items() if q.split(".")[0] in ("uparm", "forea", "foreb", "hand") or q[0] == "f" and q[1].isdigit()); neck = J[BI["neck"]]; vee = (np.abs(V0[:, 0]) < .085) & (V0[:, 1] > neck[1] - .24) & ((V0[:, 2] > neck[2]) | (V0[:, 1] > neck[1] - .02)); hid |= ua | ((limb < .3) & ~vee); keep = (hw[BT].max(1) < .5) & (ft[BT].max(1) < .3) & ~hid[BT].any(1); BT, BTt = BT[keep], BTt[keep]; vis = np.zeros(len(BT), bool); top = np.zeros(len(V0)); dynF = [p for p in parts if p["dyn"]]; ids = np.unique(BT)
    for t in np.linspace(0, T - 1, 9).astype(int):
        CVt = np.concatenate([p["X"][t] for p in dynF]); oo = np.cumsum([0] + [len(p["X"][t]) for p in dynF]); CF = np.concatenate([p["F"] + k for p, k in zip(dynF, oo)]); Vt = skin(V0, Wb, J, R[t], P[t]); Nt = vnormals(Vt, BT); a = np.zeros(len(Vt)); a[ids] = BVH(np.concatenate([CVt, Vt]), np.concatenate([CF, BT + len(CVt)])).ao(Vt[ids], Nt[ids], 64, 2., .0005); top = np.maximum(top, a); vis |= (a[BT] > .015).any(1)
    from scipy.sparse.csgraph import connected_components as cc
    import scipy.sparse as sp
    tv = BT[vis]; _, lab = cc(sp.coo_matrix((np.ones(2 * len(tv)), (np.r_[tv[:, 0], tv[:, 0]], np.r_[tv[:, 1], tv[:, 2]])), (len(V0),) * 2), directed=False); size = np.bincount(lab[tv[:, 0]], minlength=lab.max() + 1); vis &= size[lab[BT[:, 0]]] > 150; v = np.zeros(len(V0), bool); v[BT[vis]] = True; vis |= v[BT].any(1)
    F_, Ft_ = BT[vis], BTt[vis]; eb = np.unique(np.sort(np.concatenate([BT[:, [0, 1]], BT[:, [1, 2]], BT[:, [2, 0]]]), 1), axis=0); Ab = sp.coo_matrix((np.ones(2 * len(eb)), (np.r_[eb[:, 0], eb[:, 1]], np.r_[eb[:, 1], eb[:, 0]])), (len(Wb),) * 2).tocsr(); Ab = sp.diags(1 / np.maximum(np.asarray(Ab.sum(1)).ravel(), 1)) @ Ab; fw = sum(Wb[:, i] for q, i in BI.items() if q[0] == "f" and q[1].isdigit()); fk_ = np.clip(1 - fw * 1.5, 0, 1)[:, None]; Wb = Wb.copy()
    for _ in range(14): Wb += (Ab @ Wb - Wb) * .6 * fk_
    pr, inv = np.unique(np.stack([F_.ravel(), Ft_.ravel()], 1), axis=0, return_inverse=True); NB = vnormals(V0, BT); tuck = V0 - NB * (.009 * np.clip(1 - top / .12, 0, 1))[:, None]; stat("arm", tuck[pr[:, 0]], inv.reshape(-1, 3), arm_uv(base["T"][pr[:, 1]]), "arm", Wb[pr[:, 0]], N=NB[pr[:, 0]])
    from boots import boot
    for s in "LR": b = boot(f0, s, cap=m != "A", seed=ord(m) - 65); mt = np.array([MAT[{"upper": "leather", "sole": "sole", "lace": "lace"}[t]] for t in b["tag"]]); stat("boot" + s, b["V"], b["F"], np.stack([b["loc"][:, 2] * .28 + b["V"][:, 0], b["V"][:, 1]], 1), mt, b["W"], uv2=np.stack([-1 - np.clip(b["loc"][:, 1] + .026, 0, .2) * 5, b["loc"][:, 2]], 1))
    # ---- light that reaches every point, on some frames; a stand-in for the head throws its share
    nd = sum(len(p["mat"]) for p in parts if p["dyn"]); nv = sum(len(p["mat"]) for p in parts); allF, oo = [], 0
    for p in parts: allF.append(p["F"] + oo); oo += len(p["mat"])
    F = np.concatenate(allF); hF = np.asarray(f0["skinF"]); hX = f0["X"][:14062]; dyn = [p for p in parts if p["dyn"]]; sta = [p for p in parts if not p["dyn"]]; assert [p["dyn"] for p in parts] == [True] * len(dyn) + [False] * len(sta)
    def frame(t):
        X = [p["X"][t] for p in dyn]; N = [p["N"][t] for p in dyn]
        for p in sta: M = np.einsum("nb,bij->nij", p["W4"], R[t]); X.append(np.einsum("nij,nj->ni", M, p["V"]) + p["W4"] @ Bt[t]); N.append(np.einsum("nij,nj->ni", M, p["N0"]))
        N = np.concatenate(N).astype(float); return np.concatenate(X).astype(float), N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    AO = np.zeros((T, nv), np.float32); allFh = np.concatenate([F, hF + nv])
    for c, (a, n) in rng_.items():
        k = max(3, n // 8); fr = [int(i * n / k) for i in range(k)]; Q = []
        for i in fr: X, N = frame(a + i); hd = skin(hX, f0["HW"], J, R[a + i], P[a + i]); Q.append(BVH(np.concatenate([X, hd]), allFh).ao(X, N, 24, .45, .004))
        for i in range(n): u = i * k / n; j = int(u); AO[a + i] = Q[j % k] * (1 - (u - j)) + Q[(j + 1) % k] * (u - j)
    print("  light %.0f s" % (time.time() - t0), flush=True)
    # ---- the residual: cloth seen from the bones, its mean and the best 32 movements
    Wd = np.concatenate([p["W4"] for p in dyn]); A = np.empty((T, nd * 7), np.float32)
    for t in range(T): X, N = frame(t); u, M = unskin(X[:nd], Wd, J, R[t], P[t]); n_ = np.linalg.solve(M, N[:nd][..., None])[..., 0]; n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-9); A[t, :3 * nd] = u.ravel(); A[t, 3 * nd:6 * nd] = n_.ravel() * .012; A[t, 6 * nd:] = AO[t, :nd] * .02
    mean = A.mean(0); A -= mean; g_ = (A @ A.T).astype(float); s_, u = np.linalg.eigh(g_); o_ = np.argsort(-s_)[:min(K, T - 1)]; k = len(o_); w = u[:, o_] * np.sqrt(np.maximum(s_[o_], 1e-12)); B = np.linalg.lstsq(w.astype(np.float32), A, rcond=None)[0]; sc = np.abs(w).max(0); w = w / sc; B *= sc[:, None].astype(np.float32); err = {}
    for kk in (0, 8, 16, 24, k): e = np.zeros((0,)); d = (w[::7, :kk].astype(np.float32) @ B[:kk, :3 * nd] - A[::7, :3 * nd]).reshape(-1, nd, 3); e = np.linalg.norm(d, axis=2); err[kk] = (round(float(np.sqrt((e ** 2).mean()) * 1000), 2), round(float(np.quantile(e, .99) * 1000), 2))
    # clips without a simulation take the folds of the simulated poses most like theirs
    feat = lambda R: (R[:, [BI[b] for b in ("pelvis", "spine2", "chest", "uparm.L", "uparm.R", "forea.L", "forea.R", "thigh.L", "thigh.R", "shin.L", "shin.R") if b in BI]]).reshape(len(R), -1); fs = feat(R); W_, meta, a1 = [], {}, 0
    for c in CLIPN:
        n = cl[c][1]
        if c in rng_: q = w[rng_[c][0]:rng_[c][0] + n]
        else: d = ((feat(resampled(z[c + "_R"], n))[:, None] - fs[None]) ** 2).sum(2); h = np.exp(-(d - d.min(1, keepdims=True)) / .35); q = gf(h @ w / h.sum(1, keepdims=True), 1.2, axis=0, mode="wrap")
        W_.append(q); meta[c] = dict(at=a1, frames=n, fps=cl[c][2]); a1 += n
    W_ = np.concatenate(W_); cat = lambda q: np.concatenate([p[q] for p in parts]); V = np.concatenate([mean[:3 * nd].reshape(-1, 3)] + [p["V"] for p in sta]); N = np.concatenate([mean[3 * nd:6 * nd].reshape(-1, 3) / .012] + [p["N0"] for p in sta]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); ao = np.r_[mean[6 * nd:] / .02, AO[:, nd:].mean(0)]; pid = np.concatenate([np.full(len(p["mat"]), i) for i, p in enumerate(parts)])
    man = dict(name=name, nv=nv, nd=nd, k=k, parts=[p["name"] for p in parts], clips=meta, err=err, simulated=have, files={})
    with open(os.path.join(RAW, "part_%s.bin" % name), "wb") as fh:
        for n, a, ty in (("pos", V, "f4"), ("nrm", N, "f4"), ("uv", cat("uv"), "f4"), ("uv2", cat("uv2"), "f4"), ("mat", cat("mat"), "u2"), ("part", pid, "u2"), ("ao", ao, "f4"), ("wi", cat("wi"), "u2"), ("ww", cat("ww"), "f4"), ("idx", F, "u4"), ("bp", B[:, :3 * nd].reshape(k, nd, 3), "f4"), ("bn", B[:, 3 * nd:6 * nd].reshape(k, nd, 3) / .012, "f4"), ("ba", B[:, 6 * nd:] / .02, "f4"), ("w", W_, "f4")): a = np.ascontiguousarray(a, "<" + ty); man["files"][n] = [fh.tell(), ty, list(a.shape)]; fh.write(a.tobytes())
    json.dump(man, open(os.path.join(RAW, "part_%s.json" % name), "w")); print("  %s verts %d moving %d tris %d, rest mm (rms, p99) by movements %s, %.0f s" % (name, nv, nd, len(F), err, time.time() - t0), flush=True)
    at.write(os.path.join(CACHE, "outfit_" + name)); return parts


# ------------------------------------------------------------------ what the hands hold
WRENCHES = ("line_wrench", "frame_low", "line_low", "bend_low", "kneel")


def in_hand(m, clip, log=True):
    """The wrench as this clip holds it, seen from the resting right hand: nut, handle direction, normal of its flat side."""
    f = figure(m); J = f["J"]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); R, r, nut, x = [z[clip + q] for q in ("_R", "_root", "_nut", "_shaft")]; h = BI["hand.R"]; P = np.stack([fk(J, a, b)[h] for a, b in zip(R, r)]); H = R[:, h]; ax = np.cross(x, np.roll(x, -4, 0)); ax *= np.sign(ax @ ax[np.argmax(np.linalg.norm(ax, axis=1))])[:, None]; ax = ax.sum(0); ax /= np.linalg.norm(ax); ax *= np.sign(ax[1] + 1e-6)
    q = np.einsum("tji,tj->ti", H, nut - P) + J[h]; d = np.einsum("tji,tj->ti", H, x); n = np.einsum("tji,j->ti", H, ax); return q, d, n, ax


def tools():
    """Open-end wrench (0.30 m) and a cotton rag for each body, hung on the hand bones. Sizes are estimates."""
    W1 = np.eye(len(BONES))
    def write(name, V, F, mat, bone, uv):
        n = len(V); N = vnormals(V, F); man = dict(name=name, nv=n, nd=0, k=0, parts=["cloth" if mat == "vestback" else "tool"], files={}); w4 = np.zeros((n, 4)); w4[:, 0] = 1; wi = np.zeros((n, 4), int); wi[:, 0] = BI[bone]
        with open(os.path.join(RAW, "part_%s.bin" % name), "wb") as fh:
            for q, a, ty in (("pos", V, "f4"), ("nrm", N, "f4"), ("uv", uv, "f4"), ("uv2", np.tile([-3., 0], (n, 1)), "f4"), ("mat", np.full(n, MAT[mat]), "u2"), ("part", np.zeros(n), "u2"), ("ao", np.ones(n) * .85, "f4"), ("wi", wi, "u2"), ("ww", w4, "f4"), ("idx", F, "u4")): a = np.ascontiguousarray(a, "<" + ty); man["files"][q] = [fh.tell(), ty, list(a.shape)]; fh.write(a.tobytes())
        json.dump(man, open(os.path.join(RAW, "part_%s.json" % name), "w"))
    # wrench in its own plane: x along the handle from the nut, y across; an open jaw, a slim handle, a closed far end
    xs = [.022, .040, .070, .150, .225, .252, .268, .284, .296, .302]; hw = [.022, .0125, .0095, .0092, .0098, .0125, .0190, .0200, .0140, .0050]; pr = [(.004, .0118), (-.014, .0125), (-.010, .021), (.004, .026), (.022, .022), (.010, 0.)]
    pts = [(x, y) for x, y in zip(xs, hw)] + [(x, -y) for x, y in zip(xs, hw)] + pr + [(x, -y) for x, y in pr]; k = len(xs); tri = []
    for i in range(k - 1): tri += [(i, k + i, i + 1), (i + 1, k + i, k + i + 1)]
    a, b = 2 * k, 2 * k + 6; tri += [(a, a + i, a + i + 1) for i in range(1, 5)] + [(b, b + i + 1, b + i) for i in range(1, 5)] + [(a + 5, 0, k)]; O = np.array(pts); tri = np.array(tri); c = O[tri]; ar = (c[:, 1, 0] - c[:, 0, 0]) * (c[:, 2, 1] - c[:, 0, 1]) - (c[:, 1, 1] - c[:, 0, 1]) * (c[:, 2, 0] - c[:, 0, 0]); tri[ar < 0] = tri[ar < 0][:, ::-1]
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); key = {(round(O[x][0], 5), round(O[x][1], 5), round(O[y][0], 5), round(O[y][1], 5)) for x, y in e}; e = np.array([x for x in e if (round(O[x[1]][0], 5), round(O[x[1]][1], 5), round(O[x[0]][0], 5), round(O[x[0]][1], 5)) not in key]); n = len(O); th = np.where((O[:, 0] > .05) & (O[:, 0] < .24), .0034, .0052)
    flat = np.concatenate([np.column_stack([O, th]), np.column_stack([O, -th]), np.column_stack([O * [1, 1.0], th * .7]), np.column_stack([O, -th * .7])]); F = np.concatenate([tri, tri[:, ::-1] + n, np.concatenate([np.stack([e[:, 0] + 2 * n, e[:, 0] + 3 * n, e[:, 1] + 2 * n], 1), np.stack([e[:, 1] + 2 * n, e[:, 0] + 3 * n, e[:, 1] + 3 * n], 1)])]).astype(np.int32); flat[:2 * n, 1] *= .93
    rng = np.random.default_rng(5); g = np.linspace(-1, 1, 13); U_, V_ = np.meshgrid(g, np.linspace(0, 1, 11)); rag = np.stack([U_ * (.022 + .075 * V_ ** .8) + .018 * np.sin(5 * V_ + 2), -.19 * V_ + .035 * np.abs(U_) * V_ + .02, .020 * np.sin(4.4 * U_ + 1.5 * V_) * (.4 + V_) + .012 * np.sin(9 * U_ - 3 * V_) * V_], -1).reshape(-1, 3); Fr = grid(11, 13)
    for m in "ABCD":
        J = figure(m)["J"]; far = 0.
        for c in WRENCHES: q, d, nn, _ = in_hand(m, c); q0, d0, n0 = q.mean(0), d.mean(0), nn.mean(0); ref = (q0, d0, n0) if c == WRENCHES[0] else ref; far = max(far, np.linalg.norm(q - ref[0], axis=1).max(), np.degrees(np.arccos(np.clip(nn @ ref[2] / np.linalg.norm(ref[2]), -1, 1))).max() / 1000)
        q0, x, nz_ = ref; x = x / np.linalg.norm(x); nz_ = nz_ - x * (nz_ @ x); nz_ /= np.linalg.norm(nz_); y = np.cross(nz_, x); write("wrench_" + m, q0 + flat @ np.stack([x, y, nz_]), F, "steel", "hand.R", flat[:, :2])
        z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); H = z["stand_wipe_R"][:, BI["hand.L"]].mean(0); u, _, vt = np.linalg.svd(H); H = u @ vt; from clips import hand_frame; M, gc = hand_frame(J, "L"); write("rag_" + m, gc + M[:, 2] * .022 + rag @ H, Fr, "vestback", "hand.L", rag[:, :2] + rag[:, 2:]); print(m, "wrench: largest slip in the hand %.1f mm or turn %.0f deg" % (far * 1000, far * 1000))


def stiff_(info): return info["collar"] == "stiff"


def listing():
    """raw/crew.json: order of outfits (the foreman last) and heads, their colours and map layers."""
    P = []; outs = [n for n in INFO if n != "vest_b"] + ["vest_b"]
    for i, n in enumerate(outs):
        d = INFO[n]; lk = {}
        if d.get("denim"): lk = dict(trousers=dict(layer=4, tile=.22, gain=1.6, sheen=.2), vest=dict(layer=4, tile=.22, gain=1.6, sheen=.2))
        P.append(dict(name=n, kind="outfit", body=n[-1].upper(), layer=i, arm=0, looks=lk, dyes=dict(shirt=d["shirt"], trousers=d["trousers"], outer=d["outer"]), foreman=bool(d.get("foreman"))))
    for i, (k, d) in enumerate(ch.HEADS.items()): l = d["look"]; P.append(dict(name="head_" + k, kind="head", body=d.get("body", "A"), layer=0, arm=i, looks=dict(hair=dict(colour=l["hair"]), brow=dict(colour=[round(c * .75 * l["brow"], 5) for c in l["hair"]]), cap=dict(colour=CAPS[i % len(CAPS)]), eye=dict(colour=EYES[i % len(EYES)])), tone=l["tone"], age=d["age"]))
    for m in "ABCD": P += [dict(name="wrench_" + m, kind="tool", body=m, layer=0, arm=0, looks=dict(steel=dict(colour=[.20, .19, .18], rough=.42))), dict(name="rag_" + m, kind="tool", body=m, layer=0, arm=0, looks=dict(vestback=dict(colour=[.20, .165, .12], layer=2, tile=.2, rough=.95)))]
    json.dump(dict(bones=len(BONES), bodies=list("ABCD"), parts=P), open(os.path.join(RAW, "crew.json"), "w")); print(len(outs), "outfits", len(ch.HEADS), "heads")


def pictures():
    """Maps of all parts that are baked, at the sizes the viewer uses."""
    from PIL import Image
    out = os.path.join(HERE_, "../../../../assets/stage/men"); d = json.load(open(os.path.join(RAW, "crew.json"))); tot = 0
    def put(src, dst, size, q):
        nonlocal tot
        im = Image.open(os.path.join(CACHE, src + ".png")).convert("RGB"); im = im.resize(size, Image.LANCZOS) if im.size != size else im; p = os.path.join(out, dst + ".webp"); im.save(p, quality=q, method=6); tot += os.path.getsize(p)
    for p in d["parts"]:
        n = p["name"]
        if not os.path.exists(os.path.join(RAW, "part_%s.json" % n)) or not os.path.exists(os.path.join(CACHE, ("outfit_%s_mac2.png" if p["kind"] == "outfit" else "%s_nrm.png") % n)): continue
        if p["kind"] == "outfit": put("outfit_%s_mac" % n, "outfit_%s_mac" % n, (1024, 1024), 80); put("outfit_%s_mac2" % n, "outfit_%s_mac2" % n, (512, 512), 80)
        else: put(n + "_col", n + "_col", (1024, 512), 84); put(n + "_nrm", n + "_nrm", (1024, 512), 82)
    put("arm_neutral_col", "arm_neutral_col", (512, 512), 84); put("arm_neutral_nrm", "arm_neutral_nrm", (512, 512), 82); print("maps %.2f MB" % (tot / 1e6))


HERE_ = os.path.dirname(os.path.abspath(__file__))
if __name__ == "__main__":
    a = sys.argv[1]
    if a == "bodies": bodies()
    elif a == "list": listing()
    elif a == "pictures": pictures()
    elif a == "tools": tools()
    elif a == "outfit":
        for n in sys.argv[2:]: outfit(n)
    elif a == "maps":
        from maps import Atlas
        for n in sys.argv[2:]: o, m, f, Ft = wd.fitted(n); Atlas(n, wd.suit(o, Ft), Ft).write(os.path.join(CACHE, "outfit_" + n))
