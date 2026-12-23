"""One man's rest figure: MakeHuman body plus an invented ICT head joined at the neck. Cached."""
import sys
from core import *
from men import MEN, MALE
import scipy.sparse as sp, scipy.sparse.linalg as spl


def laplacian(n, F, V=None):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); w = np.ones(len(e)) if V is None else 1 / np.maximum(np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1), 1e-5)
    A = sp.coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); return sp.diags(np.asarray(A.sum(1)).ravel()) - A


def face_coeffs(face):
    if len(face) == 3:   # crowd faces: number idx of the sheet drawn with this seed
        rng = np.random.default_rng(face[0]); m = np.array(MALE)
        for i in range(face[1] + 1): c = rng.normal(size=100) * 1.2
        c[:5] = c[:5] * .8 + m * .9; return c
    seed, idx = face; rng = np.random.default_rng(seed); m = np.array(MALE)
    for i in range(16):
        c = rng.normal(size=100) * 1.15; c[:len(m)] = c[:len(m)] * .7 + m
        if i == idx: return c


def figure(m, force=False):
    p = os.path.join(CACHE, "figure_%s.npz" % m)
    if os.path.exists(p) and not force: return dict(np.load(p, allow_pickle=False))
    d = MEN[m]; V, J = body(d["body"], d["height"]); j, W = mh_skel(); D = ict(); c = face_coeffs(d["face"])
    X = D["V"] + np.einsum("k,kij->ij", c, D["I"].astype(float))
    for e, w in d.get("expr", {}).items(): X = X + w * D["E"][list(D["ex"]).index(e)]
    if "ears" in d:   # the scans' ears are large: smaller and closer to the skull
        from heads import uvs; u = uvs(); n = 14062; e = np.zeros(len(X), bool); e[:n] = ((u[:n, 0] < .115) | ((u[:n, 0] > .885) & (u[:n, 0] <= 1))) & (u[:n, 1] > .38) & (u[:n, 1] < .70)
        for sg in (1, -1):
            i = np.where(e & (X[:, 0] * sg > 0))[0]; x0 = np.quantile(X[i, 0] * sg, .12); w = np.clip((X[i, 0] * sg - x0) / 1.0, 0, 1); c = X[i][w > .5].mean(0); X[i, 0] = sg * np.where(w > 0, x0 + (X[i, 0] * sg - x0) * (1 - .30 * w * (1 - d["ears"]) / .15), X[i, 0] * sg); X[i, 1:] = c[1:] + (X[i, 1:] - c[1:]) * (1 - (1 - d["ears"]) * w)[:, None]
    X = X / 100; g = D["G"]; F = [[i for i in f if i >= 0] for f in D["F"]]; skinF = tri_fan([f for f, k in zip(F, g) if k in ("M_Face", "M_BackHead")])
    nl = slice(21451, 23021); eye = {"L": X[21451:22221].mean(0), "R": X[23021:23791].mean(0)}
    if eye["L"][0] < eye["R"][0]: eye = {"L": eye["R"], "R": eye["L"]}
    me = np.array([V[j["eye.%s____head" % s]].mean(0) for s in "LR"]).mean(0); t = me - (eye["L"] + eye["R"]) / 2; X = X + t + [0, 0, .004]
    bf = tri_fan(mh_base()["F"]); Hd = W[:, BI["head"]]
    # torso under the bust: everything below the neck
    B = BVH(V, bf); n = int(skinF.max()) + 1; used = np.unique(skinF); L_ = laplacian(n, skinF, X[:n])
    # rim of the bust, pulled onto the body surface; face and skull stay
    e = np.concatenate([skinF[:, [0, 1]], skinF[:, [1, 2]], skinF[:, [2, 0]]]); u, cnt = np.unique(np.sort(e, 1), axis=0, return_counts=True); rimv = np.unique(u[cnt == 1]); chin = X[D["lm"][8]]; rim = rimv[X[rimv, 1] < chin[1] - .06]
    q, tr, w, _ = B.closest(X[rim]); off = q + vnormals(V, bf)[bf[tr]].mean(1) * .001 - X[rim]
    y = X[:n, 1]; jaw = chin[1]; fixed = np.where((y > jaw - .035) | ((y > jaw - .06) & (X[:n, 2] > chin[2] - .05)))[0]; con = np.r_[rim, fixed]; val = np.r_[off, np.zeros((len(fixed), 3))]; un = np.unique(con, return_index=True); con, val = un[0], val[un[1]]
    free = np.setdiff1d(used, con); A = L_[free][:, free].tocsc(); b = -L_[free][:, con] @ val; lu = spl.splu(A); dx = np.zeros((n, 3)); dx[con] = val; dx[free] = np.stack([lu.solve(b[:, k]) for k in range(3)], 1); X[:n] += dx
    # weights of the bust from the nearest body point, faded to the head bone
    _, tr, w, _ = B.closest(X[:n]); HW = np.einsum("nk,nkb->nb", w, W[bf[tr]]); a = np.clip((X[:n, 1] - (jaw - .075)) / .06, 0, 1); a = (a * a * (3 - 2 * a))[:, None]; hb = np.zeros(len(BONES)); hb[BI["head"]] = 1; HW = HW * (1 - a) + hb * a; HW[:n] = HW / HW.sum(1, keepdims=True)
    S = sp.identity(n) - .5 * sp.diags(1 / np.maximum(L_.diagonal(), 1e-9)) @ L_
    for _ in range(12): HW = np.where(a > .999, HW, S @ HW)
    # collider: body without head and neck above the collar bones, plus the bust
    neckW = Hd + W[:, BI["neck2"]] + W[:, BI["neck"]] * .6; keep = (neckW[bf].max(1) < .5); col = np.concatenate([bf[keep], skinF + len(V)]); CV = np.concatenate([V, X[:n]]); CW = np.concatenate([W, HW]); print(m, "head shift", t.round(3), "rim", len(rim), "max neck pull mm", (np.linalg.norm(dx, axis=1).max() * 1000).round(1), "chin y", round(float(jaw), 3))
    out = dict(V=V, J=J, W=W, bf=bf, X=X, HW=HW, skinF=skinF, CV=CV, CF=col, CW=CW, eyeL=X[21451:22221].mean(0), eyeR=X[23021:23791].mean(0)); np.savez(p, **out); return out


if __name__ == "__main__":
    P = []
    for k, m in enumerate(MEN):
        f = figure(m, True); o = np.array([(k - 1) * .55, 0, 0]); P.append((f["CV"] + o - [0, f["J"][BI["head"]][1], 0], f["CF"], (.42, .28, .2)))
    preview(os.path.join(BUILD, "figures.png"), P, (.5, .05, 2.6), (0, -.08, 0), fov=20, W=1500, H=800)
