"""Ways of waiting (F74): eight long loops, eleven to fourteen seconds each, played at their own pace. Trunk, hips and legs come from recorded standing men (CMU, the
trials below: men who shift their weight and look about with their feet in place); the feet stand still on the floor; what the hands do is laid over it in turn and
blended. The places of the hands are estimates. waitclips.py add A B C D | waitclips.py look <body> <out.png> [names]"""
import sys, os, json
M_ = sys.argv[1:]; sys.argv = ["x"]
from handle import *
PV, HD = BI["pelvis"], BI["head"]
ARM = lambda k: ["clav." + k, "uparm." + k, "forea." + k, "foreb." + k, "hand." + k] + ["f%d%d.%s" % (i, j, k) for i in range(1, 6) for j in range(1, 4)]
WALL = -.150   # the face he leans his back on (post) or half sits on (sill), behind the middle of his feet's place (m, at the figure's size); world/stage/men/waits.ts has the same number
SILL = .905    # top of the window sill (m, assets/stage/hall, east_bay)


def slerp(A, C, w): return np.einsum("tij,tjk->tik", A, rexp(rlog(np.einsum("tji,tjk->tik", A, C)) * np.asarray(w)[:, None]))
def chain(R, k):
    out, up = {}, "spine4"
    for b in ARM(k): up = "spine4" if b[:4] == "clav" else "hand." + k if b[0] == "f" and b[1].isdigit() else up; out[b] = np.einsum("tji,tjk->tik", R[:, BI[up]], R[:, BI[b]]); up = b
    return out
def arms(R, sides, w):
    """Arms of R turned, joint by joint, to those of the other solution by the share w(t)."""
    O = R.copy(); Q, w = sides
    for k in w:
        a, c = chain(R, k), chain(Q, k); up = "spine4"
        for b in ARM(k): up = "spine4" if b[:4] == "clav" else "hand." + k if b[0] == "f" and b[1].isdigit() else up; O[:, BI[b]] = np.einsum("tij,tjk->tik", O[:, BI[up]], slerp(a[b], c[b], w[k])); up = b
    return O
def during(T, spans, s=11.):
    """1 inside the spans (seconds, may pass the end of the loop), with soft beginnings and ends of about 0.8 s."""
    t = np.arange(T) / FPS; L = T / FPS; w = np.zeros(T)
    for a, b in spans: w[((t - a) % L) < (b - a)] = 1.
    return smooth_loop(w, s)


def calmed(R, keep=.45, up=4.):
    """Head and neck: the recorded movement against the chest made smaller, and the mean gaze a little under the horizon."""
    R = R.copy(); ch = R[:, BI["spine4"]]
    for b in ("neck", "neck2", "head"):
        q = np.einsum("tji,tjk->tik", ch, R[:, BI[b]]); m = ortho(q.mean(0)); v = rlog(np.einsum("ji,tjk->tik", m, q)) * keep; R[:, BI[b]] = np.einsum("tij,tjk->tik", ch, rexp(v))   # the men of these recordings held the head aslant or up: here it sits straight on the neck
    f = R[:, HD] @ np.array([0, 0, 1.]); d = np.degrees(np.arcsin(f[:, 1]).mean()) + up
    for b, w in (("neck", .3), ("neck2", .6), ("head", 1.)): R[:, BI[b]] = np.stack([rot(np.cross([0, 1., 0], x) / np.linalg.norm(np.cross([0, 1., 0], x)), np.radians(d * w)) for x in f]) @ R[:, BI[b]]
    return R
def nod(R, deg):
    """Head bent down (+) by so many degrees, frame by frame."""
    R = R.copy(); ax = np.cross([0, 1., 0], R[:, HD] @ np.array([0, 0, 1.])); ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    for b, w in (("neck", .3), ("neck2", .6), ("head", 1.)): R[:, BI[b]] = np.einsum("tij,tjk->tik", rexp(ax * np.radians(np.asarray(deg) * w)[:, None]), R[:, BI[b]])
    return R


class Wait:
    def __init__(s, B): s.B, s.J = B, B.J; V = B.V[:13380]; p = s.J[PV]; s.wide = lambda y, z, h=.012: np.abs((V - p)[(np.abs(V[:, 1] - p[1] - y) < h) & (np.abs(V[:, 2] - p[2] - z) < .04) & (np.abs(V[:, 0]) < .26)][:, 0]).max()
    def base(s, f, lo, hi, n, feet=None, mir=False, sway=1., keep=.45, turn=0.):
        """Feet in place, the hips as recorded (their way from side to side times `sway`)."""
        R, r = s.B.cut(f, lo, hi, n, 20, turn)
        if mir: R, r, _ = mirrored(R, r, dict(part=np.zeros((1, 3))))
        m = r.mean(0); r = m + (r - m) * [sway, 1, sway]; R, r = s.B.plant(R.copy(), r, feet); R = calmed(R, keep)
        for k in "LR": R = s.B.hang(R, r, k)
        return R, r
    def lay(s, R, r, hands, it=0):
        """The same man with his hands where `hands(t, P, R)` has them."""
        P = fk_all(s.J, R, r); s.B.fixed = True; Q, _ = s.B.reach(R.copy(), r, lambda t: hands(t, P[t], R[t]), it=it); s.B.fixed = False
        if s.B.miss > .012: print("     hands miss by %.3f" % s.B.miss)
        s.B.miss = 0; return Q
    # ---- where hands rest; every one gives (side, middle of the grip, axis of the fist, way the palm faces, elbow, pose)
    def hip(s, k): sg = 1 if k == "L" else -1; x = s.wide(.075, .025) + .004; return lambda t, P, R: (k, P[PV] + R[PV] @ [sg * x, .075, .025], R[PV] @ [0, .80, -.45], R[PV] @ [-sg, .10, -.1], R[PV] @ [sg * 1., -.05, -.75], "flat")
    def pocket(s, k): sg = 1 if k == "L" else -1; x = s.wide(-.03, .04, .015) - .030; return lambda t, P, R: (k, P[PV] + R[PV] @ [sg * x, -.035, .055], R[PV] @ [sg * .05, -.40, -.9], R[PV] @ [-sg, 0, .15], R[PV] @ [sg * .8, -.2, -1.], "flat")
    def rag(s, own=1.):
        """The rag between both hands before the belt: the right one rubs palm and fingers of the left, stops, turns over, goes on."""
        y = s.J[BI["forea.L"]][1] - .06
        def f(t, P, R):
            u = t / FPS; on = .5 + .5 * np.tanh(3 * np.sin(2 * np.pi * u / 3.7 + .6)); a = 2 * np.pi * u * .95 * own; c = np.array([P[PV][0], y - .0, P[PV][2] + .285]); side = .5 * np.sin(2 * np.pi * u / 5.6)
            return [("L", c + [.040, -.012 + .008 * side, .0], (.55, .25 + .2 * side, .8), (-.8, .5 + .3 * side, .3), (.55, -1, -.25), "part"), ("R", c + [-.034 + .030 * np.sin(a) * on, .016 + .020 * np.cos(a) * on, .006 * side], (-.55, .25, .8), (.8, -.45, .3), (-.55, -1, -.25), "part")]
        return f
    def both(s, *f): return lambda t, P, R: [g(t, P, R) for g in f]
    def crossed(s, R, r):
        """Arms folded, as in crowdclips.folded: the left hand on the right upper arm, the right one tucked under the left."""
        J, B = s.J, s.B; el = (J[BI["forea.L"]][1] + J[BI["uparm.L"]][1]) / 2; up = J[BI["uparm.L"]]; cb = BI["spine3"]; at = np.array([abs(up[0]) - .022, el - .025, .145]) - J[cb]
        Q = s.lay(R, r, lambda t, P, G: [("R", P[cb] + G[cb] @ at, G[cb] @ [.0, -1., .05], G[cb] @ [-.75, .0, -.9], G[cb] @ [-1., -.9, .15], TUCKED)]); PQ = fk_all(J, Q, r)
        def fl(t, P, G): a, e = PQ[t][BI["uparm.R"]], PQ[t][BI["forea.R"]]; x = (e - a) / np.linalg.norm(e - a); o = G[cb] @ np.array([.30, 0, 1.]); o = o - x * (o @ x); o /= np.linalg.norm(o); return [("L", a + .68 * (e - a) + o * .068, x, -o, G[cb] @ [1., -.9, .15], LAID)]
        return s.lay(Q, r, fl)


def legs_at(B, R, r, an, fr):
    """Feet at `an` (3) with the turn `fr`, legs solved, knees ahead."""
    J = B.J; R = R.copy()
    for t in range(len(R)):
        P = fk(J, R[t], r[t])
        for k in "LR":
            leg_ik(J, R[t], P, k, np.asarray(an[k])); R[t][BI["foot." + k]] = fr[k]; R[t][BI["toe." + k]] = fr[k] if len(np.shape(fr[k])) == 2 else fr[k]
    return R


def waits(B):
    W = Wait(B); J = B.J; out = {}; F0 = J[BI["foot.L"]][1] + SOLE; yaw = lambda d: rot((0, 1, 0), np.radians(d)); own = lambda k, d: yaw(d) @ rot((0, 1, 0), -np.arctan2(*(J[BI["toe." + k]] - J[BI["foot." + k]])[[0, 2]]))
    # 1 the weight from one leg to the other, a hand comes to the hip and goes again
    R, r = W.base("113_21", 0, 340, (290, 330), {"L": (.13, .05, 20), "R": (-.13, -.02, -18)}, keep=.30); T = len(R); Q = W.lay(R, r, W.both(W.hip("R"))); out["wait_shift"] = arms(R, (Q, {"R": during(T, [(5.6, 9.6)])}), 0), r, {}
    # 2 hands on the hips, down, rubbed before the belt, back: the order of the recording itself (111_28)
    R, r = W.base("111_28", 135, 477, (300, 335), {"L": (.15, .04, 22), "R": (-.12, -.05, -14)}, sway=.8); T = len(R); H = W.lay(R, r, W.both(W.hip("L"), W.hip("R"))); w = during(T, [(8.0, 11.6)]); out["wait_hips"] = arms(R, (H, {"L": w, "R": during(T, [(7.7, 11.2)])}), 0), r, {}
    # 3 arms folded, the weight going over
    R, r = W.base("113_21", 0, 340, (290, 330), {"L": (.10, -.03, 14), "R": (-.15, .07, -24)}, mir=True, sway=.75, keep=.22); out["wait_fold"] = W.crossed(R, r), r, {}
    # 4 wipes his hands on the rag, lets it hang, looks up, wipes again
    R, r = W.base("77_02", 0, 165, (110, 142), {"L": (.12, .03, 16), "R": (-.13, -.03, -16)}, keep=.3, sway=.7); R, r = np.concatenate([R] * 3), np.concatenate([r] * 3); T = len(R); Q = W.lay(R, r, W.rag()); w = during(T, [(.8, 5.6), (7.4, 10.4)]); O = arms(R, (Q, {"L": w, "R": w}), 0); out["wait_wipe"] = nod(O, 24 * w), r, dict(tool="rag")
    # 5, 6 two men: one speaks with his hands before the belt, the other listens, a hand in the pocket
    R, r = W.base("19_08", 0, 420, (330, 400), {"L": (.13, .06, 18), "R": (-.12, -.04, -14)}, keep=.8); H, h = B.cut("19_08", 0, 420, (330, 400), 20); assert len(H) == len(R); S, s_ = W.base("82_08", 0, 250, (225, 245)); still_ = {k: {b: np.repeat(ortho(x.mean(0))[None], len(R), 0) for b, x in chain(S, k).items()} for k in "LR"}; low = R.copy()
    for k in "LR":   # the recorded gestures, half as high: the upper arm keeps a third of its way, the forearm two thirds
        a, c = still_[k], chain(H, k); up = "spine4"
        for b in ARM(k): up = "spine4" if b[:4] == "clav" else "hand." + k if b[0] == "f" and b[1].isdigit() else up; v = .26 if b[:5] in ("clav.", "uparm") else .52 if b[:4] == "fore" else .2 if b[:4] == "hand" else 0.; low[:, BI[b]] = np.einsum("tij,tjk->tik", low[:, BI[up]], slerp(a[b], c[b], np.full(len(R), v))); up = b
    out["wait_talk"] = low, r, {}
    R, r = W.base("18_08", 60, 480, (330, 400), {"L": (.11, -.02, 12), "R": (-.16, .06, -24)}, keep=.8, sway=1.5); T = len(R); Q = W.lay(R, r, W.both(W.pocket("R"), W.pocket("L"))); t = np.arange(T) / FPS; nods = sum(np.where((t > a) & (t < a + 1.1), 7 * np.sin(2 * np.pi * (t - a) / .55 - np.pi / 2) + 7, 0) for a in (2.4, 6.9, 9.6)); out["wait_hear"] = nod(arms(R, (Q, {"R": np.ones(T), "L": during(T, [(3.2, 8.8)])}), 0), smooth_loop(nods, 1.5)), r, {}
    # 7 his back on a post, feet out before it, arms folded; 8 half sitting on the window sill, hands on its edge
    def back(f, lo, hi, n, pitch, y, feet, keep=.3):
        R, r = B.cut(f, lo, hi, n, 20); R = calmed(R, keep); m = r.mean(0); r = m + (r - m) * [.18, .1, 0]; T = len(R); mean = {b: ortho(R[:, BI[b]].mean(0)) for b in ("pelvis", "spine1", "spine2", "spine3", "spine4")}
        for b in mean: R[:, BI[b]] = np.einsum("ij,tjk->tik", mean[b], rexp(rlog(np.einsum("ji,tjk->tik", mean[b], R[:, BI[b]])) * .35))   # what is held by the post moves little
        f_ = R[:, PV] @ np.array([0, 0, 1.]); f_ = f_.mean(0); R, r = yaw_fix(R, r, f_); R = spine_pitch(R, pitch, (1, 1, 1, 1, 1, .7, .4, .1)); r[:, 1] = J[PV][1] + SOLE - y; r[:, 0] -= r[:, 0].mean(); r[:, 2] = 0
        for k in "LR": R = B.hang(R, r, k)
        fr = {k: own(k, feet[k][2]) for k in "LR"}; an = {k: np.array([feet[k][0], F0, feet[k][1]]) for k in "LR"}; return R, r, an, fr
    R, r, an, fr = back("18_08", 60, 480, (300, 360), -2, .035, {"L": (.13, .07, 16), "R": (-.10, .20, -12)})
    for _ in range(4): X = skin(B.V, B.W, J, R[0], fk(J, R[0], r[0]))[:13380]; X = X[(np.abs(X[:, 0]) < .2) & (X[:, 1] > .8) & (X[:, 1] < 1.45)]; r[:, 2] += WALL + .012 - X[:, 2].min()
    R = legs_at(B, R, r, an, fr); R = W.crossed(R, r); out["wait_post"] = R, r, dict(wall=WALL)
    # he stands with his seat against the edge, legs nearly straight and a little ahead of him, the heels of his hands on the sill beside his hips. Until 26 December his hips hung 10 cm lower with bent knees, his seat under the sill and before it: he sat on nothing (F119). A sill this high (0.905 m) is no seat for a man with his feet on the floor
    R, r, an, fr = back("18_08", 60, 480, (300, 360), 1, .028, {"L": (.12, .12, 14), "R": (-.11, .17, -12)})
    for _ in range(4): X = skin(B.V, B.W, J, R[0], fk(J, R[0], r[0]))[:13380]; X = X[(np.abs(X[:, 0]) < .2) & (np.abs(X[:, 1] - SILL + .04) < .06)]; r[:, 2] += WALL + .008 - X[:, 2].min()
    R = legs_at(B, R, r, an, fr); T = len(R)
    def edge(k): sg = 1 if k == "L" else -1; o = np.array([0, -1., 0]); return lambda t, P, G: (k, np.array([sg * .285, SILL / .985 + .004, WALL - .022]), across(J, k, (sg * .45, -.05, 1.), o), o, (sg * .45, 0, -1.), "flat")
    Q = W.lay(R, r, W.both(edge("L"), edge("R"))); w = during(T, [(3.0, 7.0)]); out["wait_sill"] = arms(Q, (W.crossed(R, r), {"L": w, "R": w}), 0), r, dict(wall=WALL)
    # 9 on his heels, forearms on the knees
    R, r = B.cut("18_08", 60, 480, (330, 400), 20); R = calmed(R, .6); m = r.mean(0); r = m + (r - m) * [.7, .1, .7]; T = len(R); f_ = (R[:, PV] @ np.array([0, 0, 1.])).mean(0); R, r = yaw_fix(R, r, f_); r = r - r.mean(0); r += [0, .335, -.17]; R = spine_pitch(R, 34, (.55, .75, .9, 1, 1, .55, .25, .05)); fr = {k: own(k, d) @ rot((1, 0, 0), np.radians(p)) for k, d, p in (("L", 24, 26), ("R", -20, 12))}; an = {}
    for k, x, z in (("L", .15, -.04), ("R", -.15, .06)): b_ = J[BI["toe." + k]] - J[BI["foot." + k]]; an[k] = np.array([x, J[BI["toe." + k]][1] + SOLE, z]) + own(k, 24 if k == "L" else -20) @ (b_ * [1, 0, 1]) - fr[k] @ b_
    for t in range(T):   # knees out over the toes
        P = fk(J, R[t], r[t])
        for k, sg in (("L", 1), ("R", -1)):
            th, sh, ft = BI["thigh." + k], BI["shin." + k], BI["foot." + k]; a, b = np.linalg.norm(J[sh] - J[th]), np.linalg.norm(J[ft] - J[sh]); v = an[k] - P[th]; l = min(np.linalg.norm(v), (a + b) * .998); v = v / np.linalg.norm(v); c = (a * a + l * l - b * b) / (2 * a * l); q = np.array([sg * .42, .55, 1.]); q = q - v * (q @ v); q /= np.linalg.norm(q); kn = P[th] + v * a * c + q * a * np.sqrt(max(0, 1 - c * c))
            R[t][th] = align(J[sh] - J[th], kn - P[th]) @ rot((0, 1, 0), np.radians(sg * 14)); R[t][sh] = align(J[ft] - J[sh], P[th] + v * l - kn) @ rot((0, 1, 0), np.radians(sg * 14)); R[t][ft] = fr[k]; R[t][BI["toe." + k]] = own(k, 24 if k == "L" else -20)
    for k in "LR": R = B.hang(R, r, k)
    def knee(k):
        sg = 1 if k == "L" else -1
        def f(t, P, G): K = P[BI["shin." + k]]; m_ = (P[BI["shin.L"]] + P[BI["shin.R"]]) / 2; g = np.array([m_[0] + sg * .045, K[1] - .03, max(K[2], m_[2]) + .10 + (.03 if k == "R" else 0)]); return (k, g, (-sg * .3, -.35, 1.), (-sg * .4, -1., -.3), (sg * 1., -.35, -.1), "open")
        return f
    out["wait_squat"] = W.lay(R, r, W.both(knee("L"), knee("R")), it=0), r, {}
    return {n: (R, r, d) for n, (R, r, d) in out.items()}


def picture(path, B, C, n=10, yaws=(-.55, 1.0)):
    P = []; k = 0
    for name, (R, r, d) in C.items():
        for yaw in yaws:
            M = rot((0, 1, 0), yaw)
            for i, t in enumerate(np.linspace(0, len(R) - 1, n).astype(int)): V = skin(B.V, B.W, B.J, R[t], fk(B.J, R[t], r[t])); P.append((V @ M.T + [(i - (n - 1) / 2) * 1.02, -k * 1.95, 0], tri_fan(mh_base()["F"]), (.42, .3, .22)))
            k += 1
    h = 1.95 * k; preview(path, P, (0, 1.9 - h / 2, 40), (0, 1.9 - h / 2, 0), fov=float(np.degrees(2 * np.arctan(h / 2 / 40))), W=1800, H=int(1800 * h / (1.02 * n + .2)), ss=2, nao=2)


def man(m): V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); return Body(V, J, W)
if M_[0] == "look":
    B = man(M_[1]); C = waits(B); names = M_[3].split(",") if len(M_) > 3 else list(C)
    for n, (R, r, d) in C.items(): v = np.degrees(np.linalg.norm(rlog(np.einsum("tbij,tbkj->tbik", np.roll(R, -1, 0), R)), axis=2)); print("%-11s %3d frames %.1f s, quickest turn %.0f deg a frame (%s), pelvis %.2f..%.2f" % (n, len(R), len(R) / FPS, v.max(), BONES[v.max(0).argmax()], r[:, 1].min(), r[:, 1].max()))
    picture(M_[2], B, {n: C[n] for n in names})
elif M_[0] == "add":
    for m in M_[1:]:
        B = man(m); C = waits(B); f = os.path.join(CACHE, "crowd_%s.npz" % m); g = os.path.join(CACHE, "clips_%s.json" % m); z = dict(np.load(f)); old = json.load(open(g))
        for n, (R, r, d) in C.items(): z[n + "_R"], z[n + "_root"], z[n + "_speed"] = R, r, np.float64(0); old[n] = entry(dict(R=R, speed=0.))
        np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); json.dump(old, open(g, "w"), indent=1); print("WAITS", m, flush=True)
