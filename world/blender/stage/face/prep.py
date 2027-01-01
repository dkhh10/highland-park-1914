"""The man of the story for one close picture (D630): everything about his head that does not move, for plate.py in Blender.
Head, expressions and eyes from the ICT mesh of crowd head 5 (the same invented man as in the hall), skin from CC0 MakeHuman maps with pores and lines of our own,
beard, brows, lashes and hair as single hairs rooted in the skin. Runs in the venv of the men (world/blender/stage/men), no Blender.
    build/men/venv/bin/python world/blender/stage/face/prep.py        -> build/face/prep.npz, build/face/*.png"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "men"))
import crewheads as ch, hair, heads
from heads import *
from heads import _poly
from sim import *
from scipy.interpolate import CubicSpline
OUT = os.path.join(REPO, "build", "face"); os.makedirs(OUT, exist_ok=True)
M = "5"; f = figure(M); D = ict(); X = f["X"]; n0 = 14062; uv = heads.uvs(); F = np.asarray(f["skinF"]); rng = np.random.default_rng(1914); lm = D["lm"]
V = X[:n0]; NV = vnormals(V, F); J = f["J"]; nk = J[BI["neck"]]

# ------------------------------------------------------------ expressions, all one-sided ones apart; inner brows up as in crewheads.py
ex = list(map(str, D["ex"])); E = {k: D["E"][i].astype(float) / 100 for i, k in enumerate(ex)}
def pull(ids, r, to):
    B = np.zeros((len(X), 3))
    for i in ids: o = np.sign(X[lm[i]][0]); B[:n0] += np.exp(-(((V - X[lm[i]]) / r) ** 2).sum(1))[:, None] * np.array([to[0] * o, to[1], to[2]])
    return B
E["worry"] = pull((21, 22), .016, (-.0016, .0046, .0006)) + pull((17, 26), .016, (0, -.0016, 0))
names = list(E); moves = np.stack([E[k] for k in names]).astype(np.float32)

# ------------------------------------------------------------ parts of the eye: white, iris, tear line, the shade under the lid
parts = {}
for g, k in (("M_ScleraLeft", "scleraL"), ("M_ScleraRight", "scleraR"), ("M_IrisLeft", "irisL"), ("M_IrisRight", "irisR"), ("M_LacrimalFluid", "tear")):
    parts[k] = tri_fan([[i for i in q if i >= 0] for q, s in zip(D["F"], D["G"]) if s == g])

# ------------------------------------------------------------ skin: colour, height and oil at 2048 for the face half of the atlas
N1 = 1024; N2 = 2048; k = heads.LOOK[M]; L_ = uv[lm] * [N1, -N1] + [0, N1]; yy, xx = np.mgrid[0:N1, 0:N1]; up = lambda a: np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((N2, N2), 3)) for c in range(a.shape[2])], -1) if a.ndim == 3 else np.asarray(Image.fromarray(a.astype(np.float32)).resize((N2, N2), 3))
src = np.array([uv[lm[i]] for i in PAIRS] + [e[0] for e in EXTRA]); dst = np.array([PAIRS[i] for i in PAIRS] + [e[1] for e in EXTRA], float); g8 = np.stack(np.meshgrid((np.arange(0, N1, 8) + .5) / N1, 1 - (np.arange(0, N1, 8) + .5) / N1), -1).reshape(-1, 2)
w = RBFInterpolator(src, dst, smoothing=1e-5, kernel="thin_plate_spline")(g8).reshape(N1 // 8, N1 // 8, 2); w = up(w)
def skin_(p): a = np.asarray(Image.open(os.path.join(MH, "system_assets_cc0/skins", p)).convert("RGB"), float) / 255; cx, cy = np.clip(w[..., 0], 4, 470), np.clip(w[..., 1], 60, 520); return np.clip(s2l(np.stack([map_coordinates(a[..., c], [1289 - cx, 1500 + cy], order=3, mode="nearest") for c in range(3)], -1)), .02, 1)
mid = skin_("middleage_caucasian_male/middleage_lightskinned_male_diffuse.png"); old = skin_("old_caucasian_male/old_lightskinned_male_diffuse.png"); lo = lambda a, s: np.stack([G(a[..., c], s) for c in range(3)], -1); det = .75 * np.log(mid / lo(mid, 70)) + .35 * np.log(old / lo(old, 70)); wr = (.5 * np.log(mid / lo(mid, 40)) + .6 * np.log(old / lo(old, 40))).mean(-1)
blob = lambda x, y, p, q: np.exp(-(((xx - x) / p) ** 2 + ((yy - y) / q) ** 2)); eyes = np.clip(2.2 * sum(G(_poly(L_[a:b], N1), 7) for a, b in ((36, 42), (42, 48))), 0, 1); lips = _poly(np.vstack([L_[48:60]]), N1); lipm = G(lips, 4); nost = blob(L_[32][0], L_[32][1] - 4, 40, 30) + blob(L_[34][0], L_[34][1] - 4, 40, 30) + blob(L_[33][0], L_[33][1], 40, 30); keep = up(1 - np.clip(eyes + G(lips, 6) * 1.2 + 1.6 * nost, 0, 1)) * np.clip((up(yy.astype(float)) - .12 * N1) / 60, 0, 1)
ec = [L_[36:42].mean(0), L_[42:48].mean(0)]; bags = sum(blob(c[0], c[1] + 27, 46, 16) for c in ec); lids = sum(blob(c[0], c[1] - 18, 52, 18) for c in ec); inner = blob(L_[39][0] + 6, L_[39][1], 15, 20) + blob(L_[42][0] - 6, L_[42][1], 15, 20); nose = blob(L_[30][0], L_[30][1] + 6, 46, 40); cheeks = blob(L_[31][0] - 115, L_[30][1] + 25, 90, 70) + blob(L_[35][0] + 115, L_[30][1] + 25, 90, 70); fore = blob(N1 / 2, L_[19][1] - 75, 250, 70); ear = blob(.04 * N1, .58 * N1, 70, 150) + blob(.96 * N1, .58 * N1, 70, 150)
jaw = _poly(np.vstack([L_[1] + [4, 0], L_[3], L_[48] + [-46, -30], L_[31] + [-26, 14], L_[33] + [0, 8], L_[35] + [26, 14], L_[54] + [46, -30], L_[13], L_[15] - [4, 0], L_[12] + [30, 60], L_[10] + [30, 130], L_[8] + [0, 150], L_[6] + [-30, 130], L_[4] + [-30, 60]]), N1); beard = np.clip(G(G(jaw, 14) * (1 - np.clip(G(lips, 3) * 1.5, 0, 1)), 12) * 1.2 - .06, 0, 1)
scalp = np.zeros((N1, N1)); lg = bags[..., None] * np.array([-.20, -.30, -.18]) + lids[..., None] * np.array([-.10, -.22, -.20]) + inner[..., None] * np.array([-.14, -.34, -.30]) + nose[..., None] * np.array([.02, -.26, -.24]) + cheeks[..., None] * np.array([.0, -.15, -.13]) + ear[..., None] * np.array([.02, -.24, -.22]) + fore[..., None] * np.array([.02, .0, -.05]) + beard[..., None] * np.array([-.20, -.13, -.06]) + noise(rng, N1, 30)[..., None] * np.array([.02, .035, .035]) + noise(rng, N1, 9)[..., None] * np.array([.02, .035, .032]); fold = folds(k, L_, xx, yy); lg = lg - fold[..., None] * np.array([.12, .20, .20])
tone = np.array([.47, .285, .205]); neck = np.clip((yy - .76 * N1) / 110, 0, 1); a = up(tone * np.exp(lg) * np.exp(neck[..., None] * np.array([-.05, -.16, -.16]))); a = a * np.exp(det * keep[..., None] * [.8, .95, 1.])
fine = noise(rng, N2, 1.3); veins = np.clip(noise(rng, N2, 2.2) - .9, 0, 2) * up(.8 * nose + .55 * cheeks); a = a * np.exp(fine[..., None] * [.02, .035, .032] - veins[..., None] * [.0, .16, .13])
yy2, xx2 = np.mgrid[0:N2, 0:N2]; spots = np.zeros((N2, N2))
for _ in range(90):
    x, y, r = rng.uniform(.1, .9) * N2, rng.uniform(.12, .8) * N2, rng.gamma(2., 1.2) + 1.2; s_ = np.s_[max(0, int(y) - 16):int(y) + 16, max(0, int(x) - 16):int(x) + 16]; spots[s_] = np.maximum(spots[s_], np.exp(-((xx2[s_] - x) ** 2 + (yy2[s_] - y) ** 2) / (2 * r * r)) * rng.uniform(.08, .38))
a = a * np.exp(-spots[..., None] * np.array([.4, .7, .85]))
vert = np.abs(np.sin(xx2 * .30 + 2 * noise(rng, N2, 16))) ** 5; lp = up(lipm); a = a * (1 - .75 * lp[..., None]) + .75 * lp[..., None] * tone * np.array([.72, .50, .50]) * np.exp((-.16 * vert + .05 * noise(rng, N2, 5))[..., None])
# a day's work: fine black dust in the lines and pores, two smears where a hand wiped
sm = np.zeros((N2, N2))
for cx, cy, t, p, q, s in ((.74, .44, -.5, 130, 42, .75), (.27, .50, .6, 110, 40, .6), (.60, .245, .1, 170, 30, .5), (.60, .80, -.2, 130, 44, .6)):
    u_, v_ = (xx2 - cx * N2) * np.cos(t) + (yy2 - cy * N2) * np.sin(t), -(xx2 - cx * N2) * np.sin(t) + (yy2 - cy * N2) * np.cos(t); sm += s * np.exp(-(u_ / p) ** 2 - (v_ / q) ** 2) * np.clip(.5 + .45 * noise(rng, N2, 5) + .35 * noise(rng, N2, 20), 0, 1.3)
gr = np.clip(.26 * sm + .8 * np.clip(-wr, 0, .3) * keep + up(fold) * .10 + up(neck) * .05 + .05 * up(np.clip(noise(rng, N1, 30) - .4, 0, 2)), 0, .55) * (1 - .8 * up(eyes)); a = a * (1 - gr[..., None]) + np.array([.040, .031, .025]) * gr[..., None]
# height (mm): pores, lines of brow, eyes, lids and lips
lines_ = np.zeros((N1, N1))
for i in range(4): y = L_[19][1] - 36 - i * 25 + rng.normal(0, 2); x = np.arange(N1); c = y + 5 * np.sin(x / 90 + i) + 9 * ((x - N1 / 2) / 260) ** 2 + G(rng.normal(size=N1), 14) * 16; lines_ += np.exp(-((yy - c[None]) / (3.0 + .4 * i)) ** 2) * np.clip(1 - ((xx - N1 / 2) / 240) ** 4, 0, 1) * np.clip(.6 + .8 * G(rng.normal(size=N1), 25)[None] * 12, .1, 1.2)
for cx, cy, sg in ((L_[36][0], L_[36][1], -1), (L_[45][0], L_[45][1], 1)):
    for i in range(5): t = -.55 + i * .28; u_ = np.clip(sg * (xx - cx) - 16, 0, 85); c = cy + 2 + u_ * np.tan(t) * .75 + .0016 * u_ * u_ * (i - 2); lines_ += .9 * np.exp(-((yy - c) / 2.6) ** 2) * np.clip((sg * (xx - cx) - 14) / 12, 0, 1) * np.clip(1 - (sg * (xx - cx) - 14) / (62 + 10 * (i % 2)), 0, 1)
for c in ec:
    for i in range(3): lines_ += .5 * np.exp(-((yy - (c[1] + 17 + 8 * i + .006 * (xx - c[0]) ** 2 * (1 - .2 * i) * -1 + 6)) / 1.8) ** 2) * np.exp(-((xx - c[0]) / (30 + 4 * i)) ** 4)
pores = np.minimum(0, noise(rng, N2, 2.0) + .35) * .6 + noise(rng, N2, 1.2) * .22; pz = .45 + .8 * up(np.clip(nose + .7 * cheeks + .4 * fore, 0, 1)); h = .030 * pores * pz * (1 - lp) + .05 * noise(rng, N2, 5) * .35 - .22 * up(lines_) - .55 * up(fold) * .6 + .55 * wr * keep - lp * vert * .10
oil = np.clip(up(.8 * nose + .55 * fore + .35 * cheeks + .5 * bags) + .22 * noise(rng, N2, 14) + .12 * noise(rng, N2, 4) - .35 * sm, 0, 1)
col8 = (np.clip(l2s(np.clip(a, .004, 1)), 0, 1) * 255 + .5).astype(np.uint8)
# the back half: nape and ears' back, plain skin in the colour of the throat; hair hides the rest
edge = np.median(a[int(.5 * N2):int(.8 * N2), 4:60].reshape(-1, 3), 0); b = edge * np.exp(noise(rng, N2, 8)[..., None] * [.03, .05, .05] + noise(rng, N2, 60)[..., None] * .05); col = np.concatenate([a, b], 1); dd = np.arange(N2) / 220.
for e_, s_ in ((np.s_[:, -8:-2], np.s_[:, N2:2 * N2]), (np.s_[:, 2:8], np.s_[:, N2:2 * N2])):
    step_ = G(np.log(a[e_].mean(1)) - np.log(edge), (40, 0)); fall = np.exp(-dd) if e_[1].start < 0 else np.exp(-dd[::-1]); col[s_] *= np.exp(step_[:, None] * fall[None, :, None])
Image.fromarray((np.clip(l2s(np.clip(col, .004, 1)), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + "/skin_col.png"); hh = np.concatenate([h, .03 * noise(rng, N2, 2.)], 1); print("height mm", hh.min(), hh.max()); Image.fromarray(np.clip((hh + 1.2) / 2.4 * 65535, 0, 65535).astype(np.uint16)).save(OUT + "/skin_h.png"); Image.fromarray((np.concatenate([oil, np.full((N2, N2), .2)], 1) * 255).astype(np.uint8)).save(OUT + "/skin_oil.png")

# ------------------------------------------------------------ hairs: each a root (triangle, weights) and points in the frame of its triangle at rest
bv = BVH(V, F); S = hair.STYLE[M]; H = hair.head_frame(f); d, dens = hair.hair_density(M, f); sets = {}
def put(name, Q, rad, shade, root=None):
    P0 = Q[:, 0] if root is None else root; _, t, w_, _ = bv.closest(P0); sets[name] = dict(t=t, w=w_, Q=Q.astype(np.float32), rad=np.asarray(rad, np.float32), shade=np.asarray(shade, np.float32))
def frame(P): c, t, w_, _ = bv.closest(P); nn = np.einsum("nk,nkj->nj", w_, NV[F[t]]); return c, nn / np.linalg.norm(nn, axis=1)[:, None]
def bend(P, nn, dr, ln, s, lift, droop): # a hair that leaves the skin at `lift` and bends back to it
    dr = dr - nn * (dr * nn).sum(1, keepdims=True); dr /= np.linalg.norm(dr, axis=1)[:, None]; u = np.linspace(0, 1, s); return P[:, None] - nn[:, None] * .0002 + dr[:, None] * (ln[:, None] * u)[..., None] + nn[:, None] * (ln[:, None] * (lift[:, None] * u - droop * u ** 2))[..., None]
face = uv[:n0]; inface = face[:, 0] <= 1.0005; bm = np.zeros(n0); px = np.clip((face[:, 0] * N1).astype(int), 0, N1 - 1); py = np.clip(((1 - face[:, 1]) * N1).astype(int), 0, N1 - 1); bm[inface] = beard[py[inface], px[inface]]
# beard of two days: dense on lip and chin, thin towards the cheek
P, t, w_ = hair.sample(V, F, bm ** 1.5, 19000, rng); nn = np.einsum("nk,nkj->nj", w_, NV[F[t]]); nn /= np.linalg.norm(nn, axis=1)[:, None]; n = len(P); dr = np.stack([np.sign(P[:, 0]) * .25, -np.ones(n), np.full(n, -.15)], 1) + rng.normal(size=(n, 3)) * .28; lo_ = P[:, 1] < X[lm[8]][1] - .012; dr[lo_] = np.array([0, .5, 1.]) + rng.normal(size=(lo_.sum(), 3)) * .4; put("beard", bend(P, nn, dr, rng.gamma(9, .00013, n) + .0003, 3, rng.uniform(.5, 1.3, n), .2), rng.uniform(.000030, .000048, n), rng.uniform(size=n))
# down on cheek, brow and ear: seen only against the light
fm = ((uv[:n0, 1] > .2) & (bm < .5)).astype(float); P, t, w_ = hair.sample(V, F, fm, 9000, rng); nn = np.einsum("nk,nkj->nj", w_, NV[F[t]]); nn /= np.linalg.norm(nn, axis=1)[:, None]; n = len(P); put("down", bend(P, nn, np.tile([0, -1., -.5], (n, 1)) + rng.normal(size=(n, 3)) * .35, rng.uniform(.0008, .0022, n), 3, np.full(n, .5), .3), np.full(n, .000008), rng.uniform(size=n))
# brows: single hairs, unlike left and right, rising from the nose and lying down outward
Q_, R_ = [], []
for ids, sg, m_ in (((17, 18, 19, 20, 21), -1, 560), ((26, 25, 24, 23, 22), 1, 600)):
    C_ = X[lm[list(ids)]]; cs = CubicSpline(np.arange(5), C_); sg = np.sign(C_[0, 0] - C_[-1, 0]); u = .12 + rng.beta(1.45, 1.1, m_) * 3.9; c = cs(np.clip(u, -.1, 4.0)); wd = np.interp(u, [0, 1, 3, 4], [.0022, .0046, .0062, .0040]); v_ = rng.normal(0, .55, m_); c = c + np.array([0, 1., 0]) * (v_ * wd - .0026)[:, None]; an = np.interp(u, [0, 1.5, 3.2, 4], [-.40, .02, .50, .72]) - v_ * .28 + rng.normal(0, .17, m_); an = an + (rng.uniform(size=m_) < .16) * rng.normal(0, .5, m_); dv = np.stack([sg * np.cos(an), np.sin(an), np.zeros(m_)], 1); c, nn = frame(c + [0, 0, .003]); Q_.append(bend(c, nn, dv, rng.uniform(.0050, .0118, m_) * np.interp(u, [0, .6, 4], [.7, 1, .9]), 5, rng.uniform(.18, .42, m_), .25)); R_.append(rng.uniform(.000036, .000060, m_))
put("brow", np.concatenate(Q_), np.concatenate(R_), rng.uniform(size=1160))
# lashes from the crowd's own, made finer
P_ = {q["name"]: q for q in hair.strands_for(M, f)}; q = P_["lash"]["V"].reshape(-1, 4, 2, 3).mean(2); q = np.concatenate([q, q + rng.normal(size=(len(q), 1, 3)) * [.0009, .0002, .0003]]); put("lash", q, np.full(len(q), .000058), rng.uniform(size=len(q)))
# hair under the cap: cut short at temple and nape, each hair on its own
rim = hair.cap_line(H, S, V); dn = (d > -.004) * np.clip((d + .006) / .016, 0, 1) ** 1.6 * (dens + .05 * (d > -.004)) * (V[:, 1] < rim + .012); u_ = uv[:n0]; earz = ((u_[:, 0] < .115) | ((u_[:, 0] > .885) & (u_[:, 0] <= 1))) & (u_[:, 1] > .38) & (u_[:, 1] < .70); dn[earz] = 0
P, t, w_ = hair.sample(V, F, dn + 1e-12, 30000, rng); nn = np.einsum("nk,nkj->nj", w_, NV[F[t]]); nn /= np.linalg.norm(nn, axis=1)[:, None]; n = len(P); ed = np.clip(np.einsum("nk,nk->n", w_, d[F[t]]) / .028, .06, 1); an = np.arctan2(np.abs(P[:, 0]), P[:, 2] - H["c"][2]); dr = np.stack([0 * an, -np.ones(n) * .9, -np.interp(an, [0, 1.2, 1.9, 3.1], [1, .9, .45, .0])], 1); cl = rng.normal(size=(70, 3)); ci = np.argmin(((P[:, None] - P[rng.integers(0, n, 70)][None]) ** 2).sum(2), 1); dr = dr + cl[ci] * .13 + rng.normal(size=(n, 3)) * .13; put("hair", bend(P, nn, dr, (.003 + .015 * ed) * rng.uniform(.7, 1.2, n), 5, rng.uniform(.25, .5, n) * (.5 + .5 * ed), .22), rng.uniform(.000036, .000056, n), rng.uniform(size=n))

# ------------------------------------------------------------ cap, and the chest drawn back from the shirt as in crewheads.py
cap = [(h["name"], h["V"], h["F"], h["uv"]) for h in hair.cap_for(M, f)]; sp_ = lambda x, a_, b_: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a_) / (b_ - a_), 0, 1)); nape = sp_(nk[2] + .035 - V[:, 2], 0, .03) * sp_(nk[1] + .062 - V[:, 1], 0, .03); chest = sp_(np.abs(V[:, 0]), .026, .046) * sp_(nk[1] + .02 - V[:, 1], 0, .03)
low = (V[:, 1] < nk[1] - .035) & (V[:, 2] < nk[2] + .02) | (np.abs(V[:, 0]) > .085) & (V[:, 1] < nk[1] - .012); low |= (V[:, 2] < nk[2] + .012) & (V[:, 1] < nk[1] + .012) | (V[:, 2] < nk[2] - .004) & (V[:, 1] < nk[1] + .050); side_ = np.abs(np.arctan2(V[:, 0], V[:, 2] - nk[2])); vest = nk[1] - .036 + .060 * sp_(side_, .35, 1.5); o = dict(vest=V[:, 1] - vest, shown=~low[F].any(1), X=X, F=F, uv=uv, W=f["HW"], names=np.array(names), moves=moves, lm=X[lm], eyeL=f["eyeL"], eyeR=f["eyeR"], neck=nk, head=J[BI["head"]], back=.016 * np.maximum(nape, chest), beard=bm, scalp=np.clip(dn * 1.1, 0, 1), **{"part_" + q: v for q, v in parts.items()})
for q, s in sets.items(): o.update({f"{q}_{a_}": v for a_, v in s.items()})
for q, v_, f_, u_ in cap: o.update({f"{q}_V": v_, f"{q}_F": f_, f"{q}_uv": u_})
o["caps"] = np.array([q for q, *_ in cap]); np.savez(OUT + "/prep.npz", **o); print("prep", {q: len(s["t"]) for q, s in sets.items()}, o["caps"])
