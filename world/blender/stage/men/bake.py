"""Bake one man on one clip to the raw runtime parts: skinned rest mesh, residual basis of the
simulated cloth (positions, normals, ambient occlusion), clip bones and weights. pack.mjs then
builds the LODs and writes the files the browser loads."""
from sim import *
from hair import strands_for, cap_for, hair_density
from boots import boot

K = 24
MAT = {n: i for i, n in enumerate(["head", "arm", "eye", "shirt", "trousers", "vest", "vestback", "apron", "web", "leather", "sole", "hair", "metal", "button", "steel", "lace", "cap", "brow"])}
FPS_ = 30


def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = w / w.sum(1, keepdims=True); o = np.zeros_like(W); np.put_along_axis(o, i, w, 1); return o, i, w


def boundary(F):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); k = np.sort(e, 1); _, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True); return e[c[inv.ravel()] == 1]


def iron(X, G, names, s=2.2):
    """Narrow tapes come out of the solver ruffled: smooth centre line and width direction along the tape."""
    from scipy.ndimage import gaussian_filter1d as gf
    X = X.copy()
    for q in names:
        p = G.panels[q]; n, m = p.n, p.m; id_ = G.part[G.off[q] + np.arange(n * m).reshape(m, n)]; Q = X[:, id_]; c = Q.mean(1); sm = lambda a: gf(np.concatenate([2 * a[:, :1] - a[:, 8:0:-1], a, 2 * a[:, -1:] - a[:, -2:-10:-1]], 1), s, axis=1)[:, 8:-8]; c1 = sm(c); w = sm(Q[:, -1] - Q[:, 0]); T_ = np.gradient(c1, axis=1); w -= T_ * ((w * T_).sum(2, keepdims=True) / np.maximum((T_ * T_).sum(2, keepdims=True), 1e-12)); w /= np.maximum(np.linalg.norm(w, axis=2, keepdims=True), 1e-9); wd = np.linalg.norm(p.uv[n * (m - 1)] - p.uv[0]); cv = np.linspace(-.5, .5, m)
        for j in range(m): X[:, id_[j]] = c1 + w * wd * cv[j]
    return X


def untangle(X, G, it=14):
    """Where a garment has folded through itself (faces turned over at an edge), relax that patch."""
    F = G.Fs; e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); fi = np.tile(np.arange(len(F)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, fi = e[o], fi[o]; s = np.where((e[1:] == e[:-1]).all(1))[0]; pa, pb, pe = fi[s], fi[s + 1], e[s]; u = np.unique(e, axis=0); A = sp.coo_matrix((np.ones(2 * len(u)), (np.r_[u[:, 0], u[:, 1]], np.r_[u[:, 1], u[:, 0]])), (X.shape[1],) * 2).tocsr(); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A; M = np.zeros(X.shape[:2])
    for t, x in enumerate(X): n = np.cross(x[F[:, 1]] - x[F[:, 0]], x[F[:, 2]] - x[F[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); bad = (n[pa] * n[pb]).sum(1) < -.1; np.maximum.at(M[t], pe[bad].ravel(), 1.)
    c = int((M.max(0) > 0).sum())
    from scipy.ndimage import gaussian_filter1d as gf
    m = M.T
    for _ in range(3): m = np.maximum(m, (A @ m) * 1.6)
    m = np.clip(gf(np.clip(m, 0, 1), 2., axis=1, mode="wrap") * 1.6, 0, 1).T; X = X.copy()
    for t in range(len(X)):
        if m[t].max() > .01:
            for _ in range(it): X[t] += (A @ X[t] - X[t]) * (m[t] * .7)[:, None]
    print("  untangle %-10s %d vertices" % (G.name, c)); return X


def hems(X, G, it=3):
    """Even out free edges, which the mesh leaves as a zigzag."""
    b = boundary(G.Fs); n = X.shape[1]; A = sp.coo_matrix((np.ones(2 * len(b)), (np.r_[b[:, 0], b[:, 1]], np.r_[b[:, 1], b[:, 0]])), (n, n)).tocsr(); d = np.asarray(A.sum(1)).ravel(); ok = d == 2; A = sp.diags(np.where(ok, .5, 0)) @ A; X = X.copy()
    for t in range(len(X)):
        for _ in range(it): X[t] += (A @ X[t] - X[t]) * (ok * .5)[:, None]
    return X


def lift(X, Y, Fu, gap):
    """Keep a garment at least `gap` outside the surface Y, Fu (T,n,3) that lies under it."""
    X = X.copy()
    for t in range(len(X)): N = vnormals(Y[t], Fu); q, tr, w, _ = BVH(Y[t], Fu).closest(X[t]); n = np.einsum("nk,nkj->nj", w, N[Fu[tr]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); d = ((X[t] - q) * n).sum(1); near = np.linalg.norm(X[t] - q, axis=1) < .03; X[t] += n * (np.clip(gap - d, 0, .03) * near)[:, None]
    return X


def garments(m, F):
    fit = MEN[m]["outfit"]; out = [trousers(F, **fit.get("trousers", {})), shirt(F, **fit.get("shirt", {}))]
    for k, fn in (("waistcoat", waistcoat), ("braces", braces), ("apron", apron)):
        if k in fit: out.append(fn(F, **fit[k]))
    return out


THICK = dict(trousers=.0026, shirt=.0012, waistcoat=.0034, braces=.0018, apron=.0018, coat=.0034, bib=.0022)


def cloth_part(G, X, atlas):
    """Panel vertices plus a folded edge along free borders. X (T,n,3) particle tracks."""
    T = len(X); Xp = X[:, G.part]; N = np.stack([vnormals(x, G.Fs) for x in X])[:, G.part]; F = G.F.copy(); F = F[~G.hide[G.part[F]].all(1)] if hasattr(G, "hide") else F; uv = G.uv.copy(); names = list(G.panels); mats = np.array([getattr(G, "mat", None) or {"trousers": "trousers", "shirt": "shirt", "braces": "web", "apron": "apron"}.get(G.name, "vest")] * len(uv), object)
    if G.name == "waistcoat": mats[G.pid == names.index("back")] = "vestback"
    uv2 = atlas.uv2(G, G.uv, G.pid); src = np.arange(len(uv))
    b = boundary(G.Fs); 
    if len(b):
        # faces run a->b with the cloth on the left; the inward direction comes from the opposite vertex
        eF = np.concatenate([G.F[:, [0, 1]], G.F[:, [1, 2]], G.F[:, [2, 0]]]); eO = np.concatenate([G.F[:, 2], G.F[:, 0], G.F[:, 1]]); eS = np.concatenate([G.Fs[:, [0, 1]], G.Fs[:, [1, 2]], G.Fs[:, [2, 0]]]); key = {tuple(x) for x in b.tolist()}; sel = np.array([tuple(x) in key for x in eS.tolist()]); e, o = eF[sel], eO[sel]; v = np.unique(e); ix = np.full(len(uv), -1); ix[v] = np.arange(len(v)); IN = np.zeros((T, len(v), 3)); 
        for k in (0, 1): np.add.at(IN, (slice(None), ix[e[:, k]]), Xp[:, o] - Xp[:, e].mean(2))
        IN /= np.maximum(np.linalg.norm(IN, axis=2, keepdims=True), 1e-9); t = THICK[G.name] * (2.2 if G.name != "braces" else 1); P0, N0 = Xp[:, v], N[:, v]; A = P0 - N0 * t; B_ = A + IN * .011; n0 = len(uv); m_ = len(v); Xp = np.concatenate([Xp, P0, A, A, B_], 1); N = np.concatenate([N, -IN, -IN, -N0, -N0], 1); uv = np.concatenate([uv, uv[v], uv[v] + t, uv[v], uv[v] + .011]); uv2 = np.concatenate([uv2] + [uv2[v]] * 4); mats = np.concatenate([mats] + [mats[v]] * 4); src = np.concatenate([src] + [v] * 4); a, c = ix[e[:, 0]], ix[e[:, 1]]; q = lambda i, j: [np.stack([i + a, j + a, i + c], 1), np.stack([i + c, j + a, j + c], 1)]; F = np.vstack([F] + q(n0, n0 + m_) + q(n0 + 2 * m_, n0 + 3 * m_))
    return dict(name=G.name, F=F, uv=uv, uv2=uv2, mat=np.array([MAT[x] for x in mats]), X=Xp, N=N, src=src, part=G.part[src])


def cloth_weights(G, X0, bV, bF, bW, it=10):
    _, t, w, _ = BVH(bV, bF).closest(X0); W = np.einsum("nk,nkb->nb", w, bW[bF[t]]); e = np.unique(np.sort(np.concatenate([G.Fs[:, [0, 1]], G.Fs[:, [1, 2]], G.Fs[:, [2, 0]]]), 1), axis=0); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (G.n, G.n)).tocsr(); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    for _ in range(it): W = .5 * W + .5 * (A @ W)
    return W


import scipy.sparse as sp


def close_loop(X, n=10):
    """T+1 frames -> T frames whose end runs into the start."""
    T = len(X) - 1; X = X.copy(); d = X[0] - X[T]
    for i in range(n): w = (i + 1) / n; X[T - n + i] = X[T - n + i] + d * (w * w * (3 - 2 * w))
    return X[:T]


def bake(m, clipname=None):
    from maps import Atlas
    clipname = clipname or MEN[m]["clip"]; f0 = figure(m); f = shod(f0, m); Ft = Fit(f); z = np.load(os.path.join(CACHE, "clips_%s.npz" % m)); R, r = z[clipname + "_R"], z[clipname + "_root"]; T = len(R); J = f["J"]; cl = np.load(os.path.join(CACHE, "cloth_%s_%s.npz" % (m, clipname))); P = np.stack([fk(J, a, b) for a, b in zip(R, r)]); nb = len(BONES); tb = np.einsum("tbij,bj->tbi", R, J); Bt = P - tb
    parts = []; used = cl["used"]; cV, cW = f["CV"][used], f["CW"][used]; btr = cl["bodyF"]; Ft.full = BVH(cV, btr); GS = garments(m, Ft); at = Atlas(m, GS, Ft)
    body_t = np.stack([skin(cV, cW, J, R[t], P[t]) for t in range(T)])
    TR = {}; under = next(g for g in GS if g.name == "shirt")
    for G in GS:
        X = close_loop(cl[G.name + "_X"].astype(np.float64)); X = iron(X, G, ["loop"]) if G.name == "apron" else X; X = hems(untangle(X, G), G) if G.name != "braces" else X
        if G.name == "apron":   # smoothing shortens the tapes: bring their ends back onto the cloth they are sewn to
            X = X.copy(); sk = np.unique(G.part[G.ids("skirt")]); tape = np.setdiff1d(np.arange(G.n), sk); E = {}
            isk = np.zeros(G.n, bool); isk[sk] = True
            for p_, q_, l_ in G.links:
                if l_ < .0045 and not isk[p_] and isk[q_]: E.setdefault((G.X0[q_][0] > 0, G.X0[q_][1] > Ft.waist + .06), []).append((p_, q_))   # the four sewn ends only
            for L_ in E.values():
                a_, b_ = np.array(L_).T; dd = (X[:, b_] - X[:, a_]).mean(1); r_ = np.linalg.norm(G.X0[tape] - G.X0[a_].mean(0), axis=1); w_ = np.clip(1 - r_ / .16, 0, 1); X[:, tape] += dd[:, None] * (w_ * w_ * (3 - 2 * w_))[None, :, None]; print("  tape end gap closed: %.1f mm" % (np.linalg.norm(dd, axis=1).mean() * 1000))
        if G.name in ("trousers", "shirt"): X = lift(X, body_t, btr, .0032)
        if G.name in ("braces", "apron", "waistcoat"): X = lift(X, TR["shirt"], under.Fs, .0065 if G.name == "waistcoat" else .0035)
        if G.name == "waistcoat":   # left front lies over the right one
            i = G.part[G.ids("fL")]; a = np.clip((.050 - np.abs(G.panels["fL"].uv[:, 0])) / .02, 0, 1); X = X + np.stack([vnormals(x, G.Fs) for x in X]) * np.bincount(i, a * .006, G.n)[None, :, None].clip(0, .006)
        TR[G.name] = X
    if "waistcoat" in TR:   # shirt that no frame shows under the waistcoat is not exported
        V = next(g for g in GS if g.name == "waistcoat"); dead = np.ones(under.n, bool); bd = np.unique(boundary(V.Fs))
        for t in range(0, T, 4):
            x = TR["shirt"][t]; d = np.linalg.norm(BVH(TR["waistcoat"][t], V.Fs).closest(x)[0] - x, axis=1); e = np.sqrt(((x[:, None] - TR["waistcoat"][t][bd][None]) ** 2).sum(2).min(1)); dead &= (d < .03) & (e > .035)
        names = list(under.panels); off = ~np.isin(under.pid, [i for i, q in enumerate(names) if q.startswith(("front", "back"))]); dead[np.unique(under.part[np.flatnonzero(off)])] = False   # never a sleeve or the collar
        under.hide = dead; print("  shirt under waistcoat: %d of %d vertices hidden" % (dead.sum(), under.n))
    for G in GS:
        X = TR[G.name]; p = cloth_part(G, X, at); W = cloth_weights(G, G.X0, cV, btr, cW, 4 if G.name == "braces" else 10); p["W4"], p["wi"], p["ww"] = top4(W[p["part"]]); p["dyn"] = True; parts.append(p)
    # buttons of the waistcoat and brace ends ride on the cloth: small discs on the tracks
    for G in GS:
        if G.name == "waistcoat":
            X = TR["waistcoat"]; N = np.stack([vnormals(x, G.Fs) for x in X]); q = next(p for p in parts if p["name"] == "waistcoat")
            for b in G.buttons: parts.append(disc(X[:, G.part[b]], N[:, G.part[b]], .0078, .0028, "button", q["W4"][b], q["wi"][b], q["ww"][b]))
        if G.name == "shirt" and "apron" not in MEN[m]["outfit"] or G.name == "shirt":
            X = TR["shirt"]; N = np.stack([vnormals(x, G.Fs) for x in X]); q = next(p for p in parts if p["name"] == "shirt"); pn = G.panels["front"]; y1 = pn.uv[pn.edge["slitL"]][-1][1]
            for dy, dx in ((-.008, .0), (.05, .012), (.105, .013)):
                i = np.argmin(np.linalg.norm(pn.uv - [dx, y1 + dy], axis=1)); parts.append(disc(X[:, G.part[i]], N[:, G.part[i]], .0052, .0022, "button", q["W4"][i], q["wi"][i], q["ww"][i]))
    # badge: the hourly man's metal badge on waistcoat, brace or shirt (S001 p. 44)
    host = {"A": ("braces", "bL", None), "B": ("waistcoat", "fL", (.095, None)), "C": ("apron", "skirt", (.075, None))}[m]; G = next(g for g in GS if g.name == host[0]); pn = G.panels[host[1]]; q = next(p for p in parts if p["name"] == host[0]); yy = Ft.armpit - .02 if host[0] != "apron" else Ft.armpit - .085
    tgt = np.argmin(np.linalg.norm(pn.uv - [host[2][0], yy], axis=1)) if host[2] else pn.n + int(np.argmin(np.abs(pn.P[pn.n:pn.n + pn.n // 2, 1] - yy))); i = G.off[host[1]] + tgt; X = TR[host[0]]; N = np.stack([vnormals(x, G.Fs) for x in X]); parts.append(disc(X[:, G.part[i]], N[:, G.part[i]], .0150, .0016, "metal", q["W4"][i], q["wi"][i], q["ww"][i], seg=20))
    # ---- skinned parts
    def stat(name, V, F, uv, mat, W, uv2=None, N=None): a, b, c = top4(W); parts.append(dict(name=name, F=np.asarray(F, np.int32), uv=uv, uv2=np.full((len(V), 2), -1.) if uv2 is None else uv2, mat=np.full(len(V), MAT[mat]) if isinstance(mat, str) else mat, V=V, N0=vnormals(V, F) if N is None else N, W4=a, wi=b, ww=c, dyn=False))
    from heads import uvs
    n = 14062; uv = uvs()[:n]; nk = J[BI["neck"]]; hx = f0["X"][:n]; low = (np.abs(hx[:, 0]) > .080) & (hx[:, 1] < nk[1] + .005) | (hx[:, 1] < nk[1] - .015) & (hx[:, 2] < nk[2] + .02); hF = np.asarray(f0["skinF"]); hF = hF[~low[hF].any(1)]   # the scan's shoulder skirt stays under the shirt
    stat("head", hx, hF, uv * [.5, 1], "head", f0["HW"], uv2=np.stack([-1 - hair_density(m, f0)[1], np.zeros(n)], 1))
    D = ict(); hb = np.zeros(nb); hb[BI["head"]] = 1; tri = tri_fan([[i for i in q if i >= 0] for q, g in zip(D["F"], D["G"]) if g.startswith("M_Sclera")])
    for s, a, b in (("L", 21451, 22221), ("R", 23021, 23791)):
        t = tri[((tri >= a) & (tri < b)).all(1)] - a; V = f0["X"][a:b]; c = V.mean(0); rad = np.linalg.norm(V - c, axis=1).max(); c = np.array([(V[:, 0].max() + V[:, 0].min()) / 2, (V[:, 1].max() + V[:, 1].min()) / 2, V[:, 2].min() + .0118]); g = np.radians(MEN[m].get('gaze', (0, 0))); ax = np.array([np.sin(g[0]) * np.cos(g[1]), -np.sin(g[1]), np.cos(g[0]) * np.cos(g[1])]); r1 = np.cross([0, 1., 0], ax); r1 /= np.linalg.norm(r1); r2 = np.cross(ax, r1); q = V - c; e = np.stack([q @ r1, q @ r2], 1) / .012; e[q @ ax < 0] = 3; stat("eye" + s, V, t, e, "eye", np.tile(hb, (b - a, 1)))
    # hands, forearms and the open neck: body triangles that can be seen past the clothes
    base = mh_base(); BT = tri_fan(base["F"]); BTt = tri_fan(base["FT"]); Wb = f0["W"]; hw = Wb[:, BI["head"]] + Wb[:, BI["neck2"]] + Wb[:, BI["neck"]] * .6; ft = sum(Wb[:, BI[b + s]] for b in ("foot.", "toe.") for s in "LR"); hid = sum(Wb[:, i] for q, i in BI.items() if q.split(".")[0] in ("pelvis", "thigh", "shin", "foot", "toe")) > .3   # always under cloth, never exported
    J0 = J; V0 = f0["V"]; ua = np.zeros(len(V0), bool)
    for s in "LR": a_, e_ = J0[BI["uparm." + s]], J0[BI["forea." + s]]; ua |= (((V0 - a_) @ (e_ - a_)) / ((e_ - a_) @ (e_ - a_)) < .86) & (sum(Wb[:, i] for q, i in BI.items() if q.endswith("." + s) and q.split(".")[0] in ("uparm", "forea", "foreb")) > .3)
    limb = sum(Wb[:, i] for q, i in BI.items() if q.split(".")[0] in ("uparm", "forea", "foreb", "hand") or q[0] == "f" and q[1].isdigit()); neck = J0[BI["neck"]]; vee = (np.abs(V0[:, 0]) < .085) & (V0[:, 1] > neck[1] - .24) & ((V0[:, 2] > neck[2]) | (V0[:, 1] > neck[1] - .02)); hid |= ua | ((limb < .3) & ~vee); keep = (hw[BT].max(1) < .5) & (ft[BT].max(1) < .3) & ~hid[BT].any(1); BT, BTt = BT[keep], BTt[keep]; vis = np.zeros(len(BT), bool); top = np.zeros(len(f0["V"])); dynF = [p for p in parts if p["dyn"]]; ids = np.unique(BT)
    for t in np.linspace(0, T - 1, 5).astype(int):
        CVt = np.concatenate([p["X"][t] for p in dynF]); o = np.cumsum([0] + [len(p["X"][t]) for p in dynF]); CF = np.concatenate([p["F"] + k for p, k in zip(dynF, o)]); Vt = skin(f0["V"], Wb, J, R[t], P[t]); Nt = vnormals(Vt, BT); a = np.zeros(len(Vt)); a[ids] = BVH(np.concatenate([CVt, Vt]), np.concatenate([CF, BT + len(CVt)])).ao(Vt[ids], Nt[ids], 64, 2., .0005); top = np.maximum(top, a); vis |= (a[BT] > .015).any(1)
    from scipy.sparse.csgraph import connected_components as cc
    tv = BT[vis]; _, lab = cc(sp.coo_matrix((np.ones(2 * len(tv)), (np.r_[tv[:, 0], tv[:, 0]], np.r_[tv[:, 1], tv[:, 2]])), (len(f0["V"]),) * 2), directed=False); size = np.bincount(lab[tv[:, 0]], minlength=lab.max() + 1); vis &= size[lab[BT[:, 0]]] > 150   # stray specks under the cloth go
    for _ in range(1): v = np.zeros(len(f0["V"]), bool); v[BT[vis]] = True; vis |= v[BT].any(1)
    F_, Ft_ = BT[vis], BTt[vis]; eb = np.unique(np.sort(np.concatenate([BT[:, [0, 1]], BT[:, [1, 2]], BT[:, [2, 0]]]), 1), axis=0); Ab = sp.coo_matrix((np.ones(2 * len(eb)), (np.r_[eb[:, 0], eb[:, 1]], np.r_[eb[:, 1], eb[:, 0]])), (len(Wb),) * 2).tocsr(); Ab = sp.diags(1 / np.maximum(np.asarray(Ab.sum(1)).ravel(), 1)) @ Ab; fw = sum(Wb[:, i] for q, i in BI.items() if q[0] == "f" and q[1].isdigit()); fk_ = np.clip(1 - fw * 1.5, 0, 1)[:, None]; Wb = Wb.copy()
    for _ in range(14): Wb += (Ab @ Wb - Wb) * .6 * fk_
    pr, inv = np.unique(np.stack([F_.ravel(), Ft_.ravel()], 1), axis=0, return_inverse=True); NB = vnormals(f0["V"], BT); tuck = f0["V"] - NB * (.009 * np.clip(1 - top / .12, 0, 1))[:, None]; from maps import arm_uv; stat("arm", tuck[pr[:, 0]], inv.reshape(-1, 3), arm_uv(base["T"][pr[:, 1]]), "arm", Wb[pr[:, 0]], N=NB[pr[:, 0]])
    for k, s in enumerate("LR"):
        b = boot(f0, s, cap=m != "A", seed=ord(m) - 65); mt = np.array([MAT[{"upper": "leather", "sole": "sole", "lace": "lace"}[t]] for t in b["tag"]]); stat("boot" + s, b["V"], b["F"], np.stack([b["loc"][:, 2] * .28 + b["V"][:, 0], b["V"][:, 1]], 1), mt, b["W"], uv2=np.stack([-1 - np.clip(b["loc"][:, 1] + .026, 0, .2) * 5, b["loc"][:, 2]], 1))
    for h in strands_for(m, f0) + cap_for(m, f0, at): a = np.tile(hb, (len(h["V"]), 1)); stat(h["name"], h["V"], h["F"], h["uv"], h["mat"] if not isinstance(h["mat"], str) else h["mat"], a, uv2=h.get("uv2"), N=h.get("N"))
    # ---- ambient occlusion on frames, then the residual basis
    nd = sum(len(p["X"][0]) for p in parts if p["dyn"]); allF = []; o = 0
    for p in parts: allF.append(p["F"] + o); o += len(p["mat"])
    occ = np.concatenate([a for a, p in zip(allF, parts) if p["name"] not in ("hair", "stub", "brow", "lash")]); X, N, Wq = [], [], np.concatenate([p["W4"] for p in parts]); nv = o
    X = np.empty((T, nv, 3), np.float32); NN = np.empty((T, nv, 3), np.float32); k = 0
    for p in parts:
        q = len(p["mat"])
        if p["dyn"]: X[:, k:k + q], NN[:, k:k + q] = p["X"], p["N"]
        else:
            for t in range(T): M = np.einsum("nb,bij->nij", p["W4"], R[t]); X[t, k:k + q] = np.einsum("nij,nj->ni", M, p["V"]) + p["W4"] @ Bt[t]; NN[t, k:k + q] = np.einsum("nij,nj->ni", M, p["N0"])
        k += q
    NN /= np.maximum(np.linalg.norm(NN, axis=2, keepdims=True), 1e-9); st = 4; fr = list(range(0, T, st)); AO = np.stack([BVH(X[t], occ).ao(X[t], NN[t], 32, .45, .004) for t in fr]); AO = np.stack([AO[int(np.floor(t / st))] * (1 - (t % st) / st) + AO[(int(t // st) + 1) % len(fr)] * ((t % st) / st) for t in range(T)])
    dy = np.concatenate([np.full(len(p["mat"]), p["dyn"]) for p in parts]); order = np.r_[np.where(dy)[0], np.where(~dy)[0]]; back = np.empty(nv, int); back[order] = np.arange(nv); nd = int(dy.sum())
    Wd = Wq[order[:nd]]; U = np.empty((T, nd, 3)); UN = np.empty((T, nd, 3))
    for t in range(T): U[t], M = unskin(X[t][order[:nd]].astype(float), Wd, J, R[t], P[t]); n_ = np.linalg.solve(M, NN[t][order[:nd]].astype(float)[..., None])[..., 0]; UN[t] = n_ / np.linalg.norm(n_, axis=1, keepdims=True)
    AOd = AO[:, order[:nd]]; m0, n0, a0 = U.mean(0), UN.mean(0), AOd.mean(0); A = np.concatenate([(U - m0).reshape(T, -1), (UN - n0).reshape(T, -1) * .012, (AOd - a0) * .02], 1); u, s, vt = np.linalg.svd(A @ A.T); k = min(K, T - 1); w = u[:, :k] * np.sqrt(np.maximum(s[:k], 1e-12)) ; B = np.linalg.lstsq(w, A, rcond=None)[0]; sc = np.abs(w).max(0); w = w / sc; B = B * sc[:, None]
    err = {}
    for kk in (0, 6, 12, 16, 24):
        d = (w[:, :kk] @ B[:kk] - A)[:, :3 * nd].reshape(T, nd, 3); e = np.linalg.norm(d, axis=2); err[kk] = (round(float(np.sqrt((e ** 2).mean()) * 1000), 2), round(float(np.quantile(e, .99) * 1000), 2))
    print(m, clipname, "verts", nv, "cloth", nd, "tris", sum(map(len, allF)), "residual rms/p99 mm by K", err)
    Bp = B[:, :3 * nd].reshape(k, nd, 3); Bn = B[:, 3 * nd:6 * nd].reshape(k, nd, 3) / .012; Ba = B[:, 6 * nd:] / .02
    V0 = np.concatenate([p["V"] if not p["dyn"] else np.zeros((len(p["mat"]), 3)) for p in parts])[order]; N0 = np.concatenate([p["N0"] if not p["dyn"] else np.zeros((len(p["mat"]), 3)) for p in parts])[order]; V0[:nd] = m0; N0[:nd] = n0; ao = AO.mean(0)[order]; ao[:nd] = a0
    cat = lambda q: np.concatenate([p[q] for p in parts])[order]; F = back[np.concatenate(allF)]; pid = np.concatenate([np.full(len(p["mat"]), i) for i, p in enumerate(parts)])[order]
    # bones and weights per frame, the tool as an extra bone
    rows = np.concatenate([R, Bt[..., None]], 3); tl = np.load(os.path.join(CACHE, "tool_%s.npz" % m)); d = os.path.join(BUILD, "raw"); os.makedirs(d, exist_ok=True); man = dict(man=m, clip=clipname, frames=T, fps=FPS_, speed=float(z[clipname + "_speed"]), nv=nv, nd=nd, k=k, bones=nb, parts=[p["name"] for p in parts], mats=list(MAT), age=MEN[m]["age"], err=err, nut=tl["nut"].tolist(), rail=tl["rail"].tolist(), handle=tl["handle"].tolist(), files={})
    with open(os.path.join(d, m + ".bin"), "wb") as fh:
        for n, a, ty in (("pos", V0, "f4"), ("nrm", N0, "f4"), ("uv", cat("uv"), "f4"), ("uv2", cat("uv2"), "f4"), ("mat", cat("mat"), "u2"), ("part", pid, "u2"), ("ao", ao, "f4"), ("wi", cat("wi"), "u2"), ("ww", cat("ww"), "f4"), ("idx", F, "u4"), ("bp", Bp, "f4"), ("bn", Bn, "f4"), ("ba", Ba, "f4"), ("bones", rows, "f4"), ("w", w, "f4"), ("shaft", tl["shaft"], "f4")):
            a = np.ascontiguousarray(a, "<" + ty); man["files"][n] = [fh.tell(), ty, list(a.shape)]; fh.write(a.tobytes())
    json.dump(man, open(os.path.join(d, m + ".json"), "w")); at.write(os.path.join(CACHE, "outfit_" + m)); return man


def disc(P, N, r, h, mat, W, wi, ww, seg=12):
    """Domed disc on a cloth track (T,3)."""
    T = len(P); up = np.array([0, 1., 0]); a = np.cross(up, N); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(N, a); th = np.arange(seg) * 2 * np.pi / seg; rings = [(1., 0.), (1., .65), (.82, 1.), (0, 1.05)]; X, NN, uv, F = [], [], [], []
    for i, (q, z) in enumerate(rings):
        for t in th[:1] if q == 0 else th: d = np.cos(t) * a + np.sin(t) * b; X.append(P + d * r * q + N * (h * z + .0004)); n = d * [1, .8, .35, 0][i] + N * [0, .5, .95, 1][i]; NN.append(n / np.linalg.norm(n, axis=1)[:, None]); uv.append((np.cos(t) * q, np.sin(t) * q))
    for l in range(2):
        for i in range(seg): j = (i + 1) % seg; F += [(l * seg + i, l * seg + j, (l + 1) * seg + i), (l * seg + j, (l + 1) * seg + j, (l + 1) * seg + i)]
    for i in range(seg): F.append((2 * seg + i, 2 * seg + (i + 1) % seg, 3 * seg))
    n = len(X); return dict(name=mat, F=np.array(F), uv=np.array(uv), uv2=np.full((n, 2), -1.), mat=np.full(n, MAT[mat]), X=np.stack(X, 1), N=np.stack(NN, 1), W4=np.tile(W, (n, 1)), wi=np.tile(wi, (n, 1)), ww=np.tile(ww, (n, 1)), dyn=True)


if __name__ == "__main__":
    for m in sys.argv[1:] or MEN: bake(m)
