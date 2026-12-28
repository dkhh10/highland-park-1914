"""The twelve heads of the crowd (D252): invented faces, individual bone structure, no type for any origin.
Each is a part of its own with hair, headwear and twelve face movements as residual basis. They sit on the neck
of body A (heads 0 to 8, for bodies A, B and D) or of the stout body C (9, x, y).
    crewheads.py [names]          figures, maps, raw parts
    crewheads.py look [names]     contact sheet"""
import sys
from sim import *
import men, heads, hair
from core import _f

T = lambda r, g, b: (r, g, b)
# weather and shop: every tone a little less orange than fresh scan skin; nobody had shaved this morning (once or twice a week was usual, estimate)
L0 = lambda tone, old, mid, wr, stub, stubc, hairc, brow, grime, red, seed: dict(tone=(tone[0] * .90, tone[1] * .93, tone[2] * 1.02), old=old, mid=mid, wr=wr, stub=min(1., .22 + .95 * stub), stubc=stubc, hair=hairc, brow=brow, grime=grime, red=red, seed=seed, relief=.85, scalp=.72, vivid=1.6)
FAIR, DARKB, BLACK, BLOND, GREY = (.092, .062, .038), (.042, .028, .019), (.020, .016, .013), (.17, .122, .072), (.20, .18, .16)
# name: face of sheet 41, age, body, look, headwear, hair on top and at the sides (m), moustache, resting expression
HEADS = {
    "0": dict(face=(41, 10, 1), age=22, hat="cap", top=.040, side=.009, look=L0(T(.47, .295, .215), .0, .20, .25, .15, FAIR, FAIR, 1., .7, 1.1, 21)),
    "1": dict(face=(41, 31, 1), age=20, hat=None, top=.055, side=.010, look=L0(T(.49, .31, .23), .0, .10, .15, .05, BLOND, BLOND, .8, .6, 1.2, 22)),
    "2": dict(face=(41, 20, 1), age=23, hat="cap", top=.040, side=.009, look=L0(T(.45, .275, .195), .0, .25, .25, .25, DARKB, DARKB, 1.1, .8, 1., 23)),
    "3": dict(face=(41, 29, 1), age=24, hat="cap", top=.035, side=.007, look=L0(T(.43, .255, .175), .0, .35, .3, .40, DARKB, BLACK, 1.2, .9, .9, 24)),
    "4": dict(face=(41, 26, 1), age=19, hat=None, top=.050, side=.011, look=L0(T(.48, .30, .215), .0, .10, .15, .04, DARKB, DARKB, .9, .6, 1.2, 25)),
    "5": dict(face=(41, 17, 1), age=33, hat="cap", top=.035, side=.009, look=L0(T(.42, .245, .165), .10, .65, .6, .6, BLACK, BLACK, 1.25, 1., .9, 26)),
    "6": dict(face=(41, 19, 1), age=36, hat="cap", top=.040, side=.010, mous=dict(n=800, len=.015), look=L0(T(.44, .27, .19), .10, .7, .65, .45, FAIR, FAIR, 1., .9, 1.2, 27)),
    "7": dict(face=(41, 27, 1), age=29, hat=None, top=.048, side=.009, look=L0(T(.46, .285, .205), .0, .5, .4, .35, DARKB, FAIR, 1., .8, 1., 28)),
    "8": dict(face=(41, 5, 1), age=41, hat="cap", top=.030, side=.009, look=L0(T(.43, .26, .18), .25, .65, .8, .55, GREY, DARKB, 1.05, 1., 1.15, 29)),
    "9": dict(face=(41, 13, 1), age=39, body="C", hat="cap", top=.030, side=.009, mous=dict(n=800, len=.017), look=L0(T(.41, .24, .165), .2, .7, .75, .6, BLACK, BLACK, 1.2, 1., 1., 30)),
    "x": dict(face=(41, 6, 1), age=50, body="C", hat="felt", specs=True, top=.028, side=.010, look=L0(T(.44, .27, .19), .75, .2, 1., .5, GREY, GREY, .9, .9, 1.3, 31)),
    "y": dict(face=(41, 18, 1), age=54, body="C", hat=None, top=.030, side=.010, mous=dict(n=800, len=.016), look=L0(T(.42, .255, .18), .85, .1, 1.1, .5, GREY, GREY, 1., .9, 1.3, 32)),
}
# the face each man has when he thinks of nothing (D424): others tired round the eyes or stern, all with the mouth shut and the eyes open enough to be read at 1.5 m (D446); right and left are never the same. Weights of the ICT movements, invented
REST = {
    "0": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.03, eyeBlink_R=.04), "1": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.02, eyeBlink_R=.02), "2": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.04, eyeBlink_R=.03, mouthPress_L=.30, mouthPress_R=.15),
    "3": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.04, eyeBlink_R=.05, eyeSquint_L=.15, eyeSquint_R=.12, mouthPress_R=.25), "4": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.02, eyeBlink_R=.02, mouthFrown_L=.10), "5": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.05, eyeBlink_R=.04, noseSneer_R=.10, mouthPress_L=.45, mouthPress_R=.35, eyeSquint_L=.10, eyeSquint_R=.12),
    "6": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.07, eyeBlink_R=.05, mouthFrown_L=.32, mouthFrown_R=.24), "7": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.04, eyeBlink_R=.05, eyeSquint_L=.15, eyeSquint_R=.19, mouthPress_L=.15, mouthPress_R=.35), "8": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.07, eyeBlink_R=.06, mouthFrown_L=.35, mouthFrown_R=.45, cheekSquint_L=.15, cheekSquint_R=.20),
    "9": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.06, eyeBlink_R=.06, mouthShrugLower=.35, eyeSquint_L=.10, eyeSquint_R=.07), "x": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.06, eyeBlink_R=.05, eyeSquint_L=.17, eyeSquint_R=.20, cheekSquint_L=.25, cheekSquint_R=.25, mouthFrown_L=.20, mouthFrown_R=.12), "y": dict(browDown_L=.1, browDown_R=.05, eyeBlink_L=.06, eyeBlink_R=.07, mouthFrown_L=.40, mouthFrown_R=.32),
}
for k, d in HEADS.items():
    b = men.MEN[d.get("body", "A")]; men.MEN[k] = dict(age=d["age"], height=b["height"], face=d["face"], body=b["body"], expr=REST[k], ears=.86, clip="walk", outfit={}); heads.LOOK[k] = d["look"]
    hair.STYLE[k] = dict(cap=d["hat"] is not None, top=d["top"], side=d["side"], n=1500, mous=d.get("mous"), tilt=0.)

MOVES = ["blink", "gazeX", "gazeY", "browDown", "browUp", "squint", "jaw", "mouth", "worry", "strain", "aside", "pout"]


def moves(f, m):
    """Displacement (12, 26719, 3) of the whole ICT mesh at weight 1. Gaze: 0.35 rad to his left, 0.35 rad down (lids follow). What the ICT set at hand lacks (inner brows up, brows drawn together, corners of the mouth pulled wide) is made here from soft pulls at the landmarks."""
    D = ict(); ex = list(map(str, D["ex"])); E = lambda *q: sum(w * D["E"][ex.index(n + s)].astype(float) for n, w in q for s in ("_L", "_R") if n + s in ex) / 100 + sum(w * D["E"][ex.index(n)].astype(float) for n, w in q if n in ex) / 100; X = f["X"]; B = np.zeros((12, len(X), 3)); L_ = X[D["lm"]]; S_ = X[:14062]
    def pull(k, ids, r, to):   # `to`: outward from the middle, up, ahead (m)
        for i in ids: o = np.sign(L_[i][0]) if abs(L_[i][0]) > .003 else 0.; B[k, :14062] += np.exp(-(((S_ - L_[i]) / r) ** 2).sum(1))[:, None] * np.array([to[0] * o, to[1], to[2]])
    B[0] = E(("eyeBlink", .90)); B[2] = E(("eyeBlink", .42)); B[3] = E(("browDown", .9)); B[4] = E(("browDown", -.75)); B[5] = E(("eyeSquint", .8), ("cheekSquint", .5)); B[6] = E(("jawOpen", .22)); B[7] = E(("mouthPress", .9), ("mouthFrown", .40), ("mouthRollLower", .25))
    B[9] = E(("mouthPress", .45), ("cheekSquint", .8), ("noseSneer", .45), ("eyeSquint", .3)); B[10] = E(("mouthPress_L", 1.), ("mouthFrown_L", .45), ("cheekSquint_L", .6), ("jawLeft", .18), ("mouthPress_R", .3)); B[11] = E(("mouthShrugLower", .75), ("mouthShrugUpper", .45), ("mouthFrown", .2))
    pull(9, (21, 22), .012, (-.0036, -.0016, .0016));   # drawn together only by strain: brows at rest are those of round 1 (D451)
    pull(8, (21, 22), .015, (-.0008, .0046, 0)); pull(8, (17, 26), .015, (0, -.0014, 0)); pull(9, (48, 54), .014, (.0036, .0006, -.0016)); pull(10, (48,) if L_[48][0] > 0 else (54,), .013, (.0024, .0008, -.0012))
    for a, b in ((21451, 22221), (23021, 23791)):
        q = X[a:b] - X[a:b].mean(0); g = .35; B[1, a:b] = np.stack([q[:, 2], 0 * q[:, 0], -q[:, 0]], 1) * g; B[2, a:b] = np.stack([0 * q[:, 0], -q[:, 2], q[:, 1]], 1) * g
    return B


def near_moves(P, X, F, B):
    """Movement of things that grow on the face: that of the skin under their root."""
    _, t, w, _ = BVH(X, F).closest(P); return np.einsum("nk,mnkj->mnj", w, B[:, F[t]])


def shell(m, f, rng):
    """Closed mass of hair over the scalp: skin triangles pushed out, sunk again 8 mm behind the hairline. In front of that the shader paints single hairs on the skin (`edge`), so the end of the mesh never shows."""
    V, F = f["X"][:14062], f["skinF"]; N = vnormals(V, F); H = hair.head_frame(f); S = hair.STYLE[m]; d, dens = hair.hair_density(m, f); F = F[d[F].min(1) > .004]; u = np.unique(F); mp = np.full(len(V), -1); mp[u] = np.arange(len(u)); V, N, dn, d = V[u], N[u], dens[u], d[u]; F = mp[F]
    h = np.clip((V[:, 1] - (H["ear"][1] + .035)) / .045, 0, 1); h = h * h * (3 - 2 * h); k = rng.normal(size=(24, 3)) * 90; ph = rng.uniform(0, 6.28, 24); no = np.cos(V @ k.T + ph).sum(1) * np.sqrt(2 / 24); fl_, an, _ = hair.flow(f, V); g_ = fl_ @ np.array([[1, 0], [0, .12]]); k2 = rng.normal(size=(24, 2)) * 210; lock = np.cos(g_ @ k2.T + ph).sum(1) * np.sqrt(2 / 24); part = (.34 + .10 * rng.uniform()) * (1 if ord(m) % 3 else -1); no = np.clip(.45 * no + 1.0 * lock, -1.8, 1.8) - (0 if S["cap"] else 3.2 * np.exp(-((an - part) / .055) ** 2) * np.clip((V[:, 2] - H["c"][2] + .03) / .03, 0, 1)) + (0 if S["cap"] else .9 * np.clip((V[:, 2] - H["c"][2] - .02) / .05, 0, 1) * (np.sign(part) * (part - an) > 0)); out = (.0016 + (S["top"] * (.24 if not S["cap"] else .30) - .0016) * h) * (1 + (.24 if not S["cap"] else .22) * no) * np.clip((d - .009) / .022, 0, 1) ** .7 - .0012 * (1 - np.clip((d - .009) / .006, 0, 1))
    if S["cap"]: rim = hair.cap_line(H, S, V); out = np.minimum(out, .0035); keep = (V[:, 1] < rim + .012)[F].all(1); F = F[keep]
    near = 1 - np.clip((d - .010) / .022, 0, 1); near = (near * near * (3 - 2 * near))[:, None]; X = V + N * out[:, None]; full = np.zeros(14062); full[u] = np.maximum(out, 0); comb = hair.flow(f, X)[0]; assert comb.min() > 0; return dict(name="shell", out=out, uv2=comb, mat="hair", V=X, F=F, full=full, N=vnormals(X, F) * .6 * (1 - near) + N * (.4 + .6 * near), uv=np.stack([np.clip((d - .008) / .022, 0, 1), np.clip(.25 + .2 * no, .1, .6)], 1))   # uv.x: how deep in the hair; at 0 the shader draws it as the fringe on the skin, so that no edge shows


def edge(m, f):
    """For the skin of the head: height over the hairline, -6 to 14 mm as 0 to 1, and metres around the head. From both the shader draws hairs of unequal length at the edge."""
    V = f["X"][:14062]; d, dens = hair.hair_density(m, f); H = hair.head_frame(f); d = np.where((dens == 0) & (d > 0), -.006, d); return np.stack([-1 - np.clip((d + .006) / .020, 0, 1), .3 + .085 * np.arctan2(V[:, 0], V[:, 2] - H["c"][2])], 1)


def felt(m, f):
    """Soft felt hat: creased crown, ribbon, brim a little down in front (estimate after the census)."""
    H = hair.head_frame(f); V, F = f["X"][:14062], f["skinF"]; n = 48; th = np.arange(n) * 2 * np.pi / n; D_ = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); O = np.tile(H["c"], (n, 1)); S = hair.STYLE[m]
    for _ in range(3): y = hair.cap_line(H, S, O + D_ * .09) + .004; O[:, 1] = y; t, k, _w = BVH(V, F).rays(O + D_ * .16, -D_, .16); r = .16 - t
    from scipy.ndimage import gaussian_filter1d as gf
    r = gf(np.minimum(r, np.median(np.stack([np.roll(r, i) for i in range(-4, 5)]), 0) + .003), 1.5, mode="wrap") + .006; X, uv, mt = [], [], []; dent = lambda q: .020 * np.exp(-(np.sin(th) * r * q / .022) ** 2)
    rows = [(1.00, .000, 0), (1.01, .012, 0), (1.01, .026, 0), (1.00, .029, 0), (.985, .060, 0), (.955, .088, 0), (.88, .104, .3), (.66, .108, .8), (.34, .106, 1.), (.02, .104, 1.)]
    for q, h, w in rows: X.append(O * [1, 0, 1] + D_ * (r * q)[:, None] + np.array([0, 1., 0]) * (y.mean() * .3 + y * .7 + h * (1 + .06 * np.cos(th)) - dent(q) * w)[:, None])
    F_ = [];
    for l in range(len(rows) - 1):
        for i in range(n): j = (i + 1) % n; a, b, c, d = l * n + i, l * n + j, (l + 1) * n + i, (l + 1) * n + j; F_ += [(a, b, c), (b, d, c)]
    nc = len(X) * n
    for s_, off in ((0, .0022), (1, 0.)):
        for q in (0, .35, .7, 1.): w = q * (.048 + .006 * np.abs(np.sin(th))); X.append(O * [1, 0, 1] + D_ * (r + w)[:, None] + np.array([0, 1., 0]) * (y.mean() * .3 + y * .7 + off + (.012 * np.sin(th) ** 2 - .010 * np.clip(np.cos(th), 0, 1)) * q ** 1.6)[:, None])
        o = len(X) * n - 4 * n
        for l in range(3):
            for i in range(n): j = (i + 1) % n; a, b, c, d = o + l * n + i, o + l * n + j, o + (l + 1) * n + i, o + (l + 1) * n + j; F_ += [(a, c, b), (b, c, d)] if s_ == 0 else [(a, b, c), (b, d, c)]
    e0, e1 = nc + 3 * n, nc + 7 * n
    for i in range(n): j = (i + 1) % n; F_ += [(e0 + i, e1 + i, e0 + j), (e0 + j, e1 + i, e1 + j)]
    X = np.vstack(X); F_ = np.array(F_, np.int32); mt = np.full(len(X), "cap", object); mt[n:3 * n] = "web"; return [dict(name="hat", mat=mt, V=X, F=F_, uv=np.stack([X[:, 0] + X[:, 1], X[:, 2]], 1), N=vnormals(X, F_))]


def spectacles(m, f):
    """Small oval glasses with a thin nickel rim and straight sides (D252 1 of 12; shape and size estimate). The glass itself is not drawn."""
    X = f["X"]; H = hair.head_frame(f); out = []; q = .0012
    def tube(P, closed):
        P = np.asarray(P, float); T_ = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; e = np.where(np.abs(T_[:, 1:2]) > .8, [[1., 0, 0]], [[0, 1., 0]]); a = np.cross(T_, e); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(T_, a); n, k = len(P), 4
        V = np.concatenate([P[:, None] + q * (np.cos(w) * a + np.sin(w) * b)[:, None] for w in np.arange(k) * np.pi / 2], 1).reshape(-1, 3); r = range(n if closed else n - 1); F = np.array([t for i in r for j in range(k) for t in ((i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + j), ((i + 1) % n * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k))]); N = V - np.repeat(P, k, 0); out.append((V, F, N / q))
    C = []
    for a, b in ((21451, 22221), (23021, 23791)):
        V = X[a:b]; c = np.array([V[:, 0].mean(), V[:, 1].mean() - .003, V[:, 2].max() + .011]); C.append(c); w = np.arange(20) * np.pi / 10; sg = np.sign(c[0]); tube(c + np.stack([.0195 * np.cos(w), .0150 * np.sin(w), -.0030 * sg * np.cos(w) - .001 * np.abs(np.sin(w))], 1), True)
        S_ = X[:14062]; S_ = S_[(np.abs(S_[:, 1] - c[1]) < .012) & (S_[:, 0] * sg > 0)]; wide = lambda z: np.abs(S_[np.abs(S_[:, 2] - z) < .010][:, 0]).max() + .0040   # the side runs along the temple to the top of the ear
        o = c + [sg * .0195, .003, -.003]; ez = H["ear"][2]; zs = np.linspace(c[2] - .022, ez - .022, 6); xs = np.maximum.accumulate([wide(z) for z in zs]); tube(np.vstack([o, np.stack([sg * xs, np.linspace(c[1] + .003, c[1] - .002, 6), zs], 1)]), False)
    a, b = sorted(C, key=lambda c: c[0]); w = np.linspace(0, 1, 7)[:, None]; tube(a * (1 - w) + b * w + [0, .004, 0] + (1 - 2 * w) * [.0195, 0, 0] + np.sin(np.pi * w) ** .7 * [0, .005, .010], False); return out


def head_parts(m):
    from bake import MAT
    f = figure(m); X = f["X"]; B = moves(f, m); rng = np.random.default_rng(ord(m)); nb = len(BONES); hb = np.zeros(nb); hb[BI["head"]] = 1; out = []; J = f["J"]; D = ict(); sF = np.asarray(f["skinF"])
    def add(name, V, F, uv, mat, W=None, uv2=None, N=None, mv=None):
        F = np.asarray(F, np.int32); N = vnormals(V, F) if N is None else N; mt = np.full(len(V), MAT[mat]) if isinstance(mat, str) else np.array([MAT[x] for x in mat]); out.append(dict(name=name, V=V, F=F, uv=uv, uv2=np.full((len(V), 2), -1.) if uv2 is None else uv2, mat=mt, N=N, W=np.tile(hb, (len(V), 1)) if W is None else W, B=mv, BN=None if mv is None else np.stack([vnormals(V + d, F) - vnormals(V, F) for d in mv])))
    n = 14062; uv = heads.uvs()[:n]; nk = J[BI["neck"]]; hx = X[:n]; low = (hx[:, 1] < nk[1] - .035) & (hx[:, 2] < nk[2] + .02) | (np.abs(hx[:, 0]) > .085) & (hx[:, 1] < nk[1] - .012); hF = sF[~low[sF].any(1)]
    # neck and chest belong to the head's file and know nothing of the shirt's folds: on a bent man they came through beside the placket and over the back of the collar. Outside the open throat they lie up to 16 mm deeper; what a pose still brings out the depth layers of packcrew.ts cover
    up = lambda x, a, b: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1)); nape = up(nk[2] + .035 - hx[:, 2], 0, .03) * up(nk[1] + .062 - hx[:, 1], 0, .03); chest = up(np.abs(hx[:, 0]), .026, .046) * up(nk[1] + .02 - hx[:, 1], 0, .03); hN = vnormals(hx, hF); hp = hx - hN * (.016 * np.maximum(nape, chest))[:, None]
    add("head", hp, hF, uv * [.5, 1], "head", f["HW"], edge(m, f), N=hN, mv=B[:, :n])
    tri = tri_fan([[i for i in q if i >= 0] for q, g in zip(D["F"], D["G"]) if g.startswith("M_Sclera")])
    for s, a, b in (("L", 21451, 22221), ("R", 23021, 23791)):
        t = tri[((tri >= a) & (tri < b)).all(1)] - a; V = X[a:b]; c = np.array([(V[:, 0].max() + V[:, 0].min()) / 2, (V[:, 1].max() + V[:, 1].min()) / 2, V[:, 2].min() + .0118]); e = (V - c)[:, :2] / .012; e[V[:, 2] < c[2]] = 3; add("eye" + s, V, t, e, "eye", mv=B[:, a:b])
    if HEADS[m].get("specs"):
        for V, F, N in spectacles(m, f): add("specs", V, F, np.zeros((len(V), 2)), "metal", N=N)
    S = hair.STYLE[m]; sh = shell(m, f, rng); add("shell", sh["V"], sh["F"], sh["uv"], "hair", uv2=sh["uv2"], N=sh["N"], mv=near_moves(sh["V"], hx, sF, B[:, :n]))
    for h in hair.strands_for(m, f) + (hair.cap_for(m, f) if HEADS[m]["hat"] == "cap" else felt(m, f) if HEADS[m]["hat"] == "felt" else []):
        q = h["name"]; k = 1; V, F, N, u = h["V"], h["F"], h.get("N"), h["uv"]; u2 = h.get("uv2")
        if q in ("hair", "brow", "lash", "mous"):   # fewer, wider locks; across the lock the shader draws its hairs
            c = {"hair": 1, "brow": 2, "lash": 3, "mous": 1}[q]; wide = {"hair": 1.1, "brow": 2.4, "lash": 1.8, "mous": 1.7}[q]; s = {"hair": 4 if S["cap"] else 5, "brow": 4, "lash": 4, "mous": 5}[q]; P = V.reshape(-1, s, 2, 3)[::c]; md = P.mean(2, keepdims=True); P = md + (P - md) * wide; un = u.reshape(-1, s, 2, 2)[::c]; Nn = N.reshape(-1, s, 2, 3)[::c]; r = len(P); V, N, u = P.reshape(-1, 3), Nn.reshape(-1, 3), un.reshape(-1, 2); i = (np.arange(r)[:, None] * 2 * s + np.arange(s - 1)[None] * 2).ravel(); F = np.concatenate([np.stack([i, i + 1, i + 2], 1), np.stack([i + 1, i + 3, i + 2], 1)]); u2 = np.stack([np.full(len(V), -1.), np.tile([0., 1.], len(V) // 2)], 1); root = np.repeat(P[:, 0].mean(1), 2 * s, 0)
            mv = None if q == "hair" else near_moves(root, hx, sF, B[:, :n])
            if q == "lash": mv = np.repeat(near_moves(P[:, 0].mean(1), hx, sF, B[:, :n]), 2 * s, 1)
            if q == "hair" and S["cap"]:   # under a cap only the locks that show, none through its cloth
                H_ = hair.head_frame(f); ok = (V[:, 1] < hair.cap_line(H_, S, V) - .002).reshape(-1, 2 * s).all(1); V, N, u, u2 = (x.reshape(r, 2 * s, -1)[ok].reshape(int(ok.sum()) * 2 * s, -1) for x in (V, N, u, u2)); h1 = len(F) // 2; r = int(ok.sum()); F = np.concatenate([F[:r * (s - 1)], F[h1:h1 + r * (s - 1)]])
            if q == "hair":   # a bare head without locks looks like a tight cap: they stay, but lie in the light as the mass beneath them does, not each in its own; that is what made the flecks
                bv = BVH(f["X"][:14062], f["skinF"]); q0, tk, w_, _ = bv.closest(V)
                if not S["cap"]:   # they stood off the head like bristles: none lies higher over the mass than a millimetre (D425, D445)
                    fn = np.einsum("nk,nkj->nj", w_, vnormals(f["X"][:14062], f["skinF"])[f["skinF"][tk]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True); hi = ((V - q0) * fn).sum(1); top_ = np.einsum("nk,nk->n", w_, sh["full"][f["skinF"][tk]]); V = V - fn * np.maximum(0, hi - top_ - .0003 - .0008 * np.repeat(rng.uniform(size=len(V) // (2 * s)), 2 * s) ** 2)[:, None]
                sm = np.einsum("nk,nkj->nj", w_, vnormals(f["X"][:14062], f["skinF"])[f["skinF"][tk]]); N = sm + .15 * N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); N /= np.linalg.norm(N, axis=1, keepdims=True); u = np.stack([np.ones(len(u)), .22 + .25 * u[:, 1]], 1); u2 = hair.flow(f, V)[0]
        else: mv = None
        add(q, V, F, u, h["mat"], uv2=u2, N=N, mv=mv)
    return f, out


def sh3(d):
    """The 16 real spherical harmonics up to the third order, in the order in which crowdMaterial.ts adds them up."""
    x, y, z = d[..., 0], d[..., 1], d[..., 2]; o = np.ones_like(x)
    return np.stack([.282095 * o, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y), .590044 * y * (3 * x * x - y * y), 2.890611 * x * y * z, .457071 * y * (5 * z * z - 1), .373176 * z * (5 * z * z - 3), .457071 * x * (5 * z * z - 1), 1.445306 * z * (x * x - y * y), .590044 * x * (x * x - 3 * y * y)], -1)


def sight(V, N, occ, n=196):
    """What each point of the face sees of its surroundings past peak, nose, brows and chin: per direction free or not (rays of 0.35 m), as spherical harmonics.
    Directions below the surface take what their mirror image above it sees, or the sum would swing at the horizon. A window is no point: the sharpest order is damped."""
    i = np.arange(n) + .5; ph = np.pi * (1 + 5 ** .5) * i; z = 1 - 2 * i / n; r = np.sqrt(1 - z * z); D_ = np.stack([r * np.cos(ph), r * np.sin(ph), z], 1); Y = sh3(D_); b = BVH(V, occ); out = np.zeros((len(V), 16))
    for k in range(n):
        d = np.tile(D_[k], (len(V), 1)); c = (d * N).sum(1); e = d - 2 * np.minimum(c, 0)[:, None] * N; free = b.rays(V + N * .0015, e, .35)[1] < 0; out += free[:, None] * Y[k][None] * 4 * np.pi / n
    return np.clip(out * ([1.] * 9 + [.85] * 7), -3.6, 3.6)


def write(m):
    from bake import top4, MAT
    f, P = head_parts(m); dy = np.concatenate([np.full(len(p["mat"]), p["B"] is not None) for p in P]); cat = lambda q: np.concatenate([p[q] for p in P]); off = np.cumsum([0] + [len(p["mat"]) for p in P]); F = np.concatenate([p["F"] + o for p, o in zip(P, off)]); V, N = cat("V"), cat("N"); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    hd = [k for k, p in enumerate(P) if p["name"] not in ("hair", "brow", "lash", "mous")]; occ = np.concatenate([P[k]["F"] + off[k] for k in hd]); bare = np.concatenate([P[k]["F"] + off[k] for k in hd if P[k]["name"] != "shell"]); ao = BVH(V, bare).ao(V, N, 64, .25, .004); ny = f["J"][BI["neck"]][1]; ao = np.where((cat("mat") == MAT["head"]) & (V[:, 1] < ny + .05), ao * np.interp(V[:, 1], [ny - .11, ny + .05], [.72, 1.]), ao); _, wi, ww = top4(cat("W")); order = np.r_[np.where(dy)[0], np.where(~dy)[0]]; back = np.empty(len(V), int); back[order] = np.arange(len(V)); nd = int(dy.sum()); pid = np.concatenate([np.full(len(p["mat"]), i) for i, p in enumerate(P)])
    Bp = np.concatenate([p["B"] for p in P if p["B"] is not None], 1); Bn = np.concatenate([p["BN"] for p in P if p["B"] is not None], 1); vis = sight(V, N, bare)[order][:nd]; d = os.path.join(BUILD, "raw"); os.makedirs(d, exist_ok=True); name = "head_" + m; man = dict(name=name, nv=len(V), nd=nd, k=12, parts=[p["name"] for p in P], files={})
    with open(os.path.join(d, "part_%s.bin" % name), "wb") as fh:
        for n, a, ty in (("pos", V[order], "f4"), ("nrm", N[order], "f4"), ("uv", cat("uv")[order], "f4"), ("uv2", cat("uv2")[order], "f4"), ("mat", cat("mat")[order], "u2"), ("part", pid[order], "u2"), ("ao", ao[order], "f4"), ("wi", wi[order], "u2"), ("ww", ww[order], "f4"), ("idx", back[F], "u4"), ("bp", Bp, "f4"), ("bn", Bn, "f4"), ("ba", np.zeros((12, nd)), "f4"), ("w", np.zeros((0, 12)), "f4"), ("vis", vis, "f4")): a = np.ascontiguousarray(a, "<" + ty); man["files"][n] = [fh.tell(), ty, list(a.shape)]; fh.write(a.tobytes())
    json.dump(man, open(os.path.join(d, "part_%s.json" % name), "w")); print(name, "verts", len(V), "moving", nd, {p["name"]: len(p["F"]) for p in P}, flush=True)


def sheet(ms, path, w=None):
    P = []; col = {0: (.42, .28, .2), 2: (.6, .56, .5), 9: (.1, .06, .04), 16: (.09, .085, .08), 8: (.04, .035, .03)}
    for k, m in enumerate(ms):
        f, H = head_parts(m); o = np.array([(k % 4 - 1.5) * .62, -(k // 4 - (len(ms) - 1) // 4 / 2) * .36, 0]) - [0, f["J"][BI["head"]][1] + .06, 0]
        for yaw, dx in ((.45, -.15), (1.9, .15)):
            M = rexp(np.array([[0, yaw, 0]]))[0]
            for p in H: V = p["V"] if w is None or p["B"] is None else p["V"] + np.einsum("k,kij->ij", np.array(w), p["B"]); P.append((V @ M.T + o + [dx, 0, 0], p["F"], heads.LOOK[m]["hair"] if p["mat"][0] in (11, 17) else col.get(int(p["mat"][0]), (.1, .1, .1))))
    r = (len(ms) - 1) // 4 + 1; preview(path, P, (0, 0, 8), (0, 0, 0), fov=float(np.degrees(2 * np.arctan(r * .19 / 8))), W=1900, H=int(1900 * r * .38 / 2.5), ss=3, nao=6)


if __name__ == "__main__":
    a = sys.argv[1:]; look = a[:1] == ["look"]; ms = a[1 if look else 0:] or list(HEADS)
    for m in ms: figure(m, not look or not os.path.exists(os.path.join(CACHE, "figure_%s.npz" % m)))
    if look: sheet(ms, os.path.join(BUILD, "heads.png"))
    else:
        for m in ms: write(m); heads.build(m, os.path.join(CACHE, "head_%s" % m))
