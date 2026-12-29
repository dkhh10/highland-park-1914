"""All clips of the crowd, per body. Trunk, legs and weight come from mocap (CMU), hands are placed by
IK on what they hold and the fingers close until they touch it. Heights and reaches are those of the
choreography (tools/men_census.ts). Writes cache/crowd_<body>.npz and cache/hits.json."""
import json, sys
from clips import *
from scipy.ndimage import maximum_filter1d
from scipy.optimize import minimize

BAR = {"wrench": .0125, "handle": .0170, "part": .030, "hammer": .0150}   # half thickness of what the fist closes on (m), estimates


# ---------------------------------------------------------------- fingers that touch
def phalanx(J, tip, s, i):
    return [J[BI["f%d%d.%s" % (i, j, s)]] for j in (1, 2, 3)] + [tip[s][i - 1]]


def close_on(J, tip, s, r, lift=.024, reach=1., back=0.):
    """Joint angles (deg) that bring index to little finger round a bar of radius r lying across the palm, and the thumb onto it.
    back: so far (m) the bar lies from the roots of the fingers towards the wrist. At 0 the first bones touch it before they bend, and the hand stays open (D431, D485)."""
    H, gc = hand_frame(J, s); k, f, n = H.T; c = gc + n * (.0105 + r) - f * back; out = []; th = [.0098, .0088, .0078]
    for i in range(2, 6):
        q = phalanx(J, tip, s, i); acc = np.eye(3); p = q[0].copy(); a = []
        for j in range(3):
            d = q[j + 1] - q[j]; ax = np.cross(d / np.linalg.norm(d), n); lim = (88, 100, 62)[j]; best = 0.
            for g in np.arange(0, lim + 1, 2.):
                R_ = acc @ rot(ax, np.radians(g)); e = p + R_ @ d; t = np.linspace(.15 if j else .45, 1, 7)[:, None]; x = p + (e - p) * t - c; x = x - np.outer(x @ k, k); dist = np.linalg.norm(x, axis=1).min()
                best = g
                if dist < r + th[j]: best = max(0, g - 2.); break
            acc = acc @ rot(ax, np.radians(best * reach)); p = p + acc @ d; a.append(best * reach)
        out.append(tuple(a))
    # thumb: pad on the bar, opposite the index and middle finger
    q = phalanx(J, tip, s, 1); td = q[1] - q[0]; td = td / np.linalg.norm(td); bend = np.cross(td, n); bend /= np.linalg.norm(bend); opp = np.cross(td, k); opp /= np.linalg.norm(opp); idx = J[BI["f21." + s]] * .55 + J[BI["f31." + s]] * .45
    def place(v):
        acc = rot(bend, np.radians(v[3])) @ rot(opp, np.radians(v[0])); p = [q[0]]
        for j in range(3): acc = acc @ rot(opp, np.radians(v[j])) if j else acc; p.append(p[-1] + acc @ (q[j + 1] - q[j]))
        return p
    def cost(v):
        p = place(v); x = p[3] - c; along = (p[3] - idx) @ k; x = x - k * (x @ k); d = np.linalg.norm(x); m = (p[2] + p[3]) / 2 - c; m = m - k * (m @ k); x0 = p[2] - c; x0 -= k * (x0 @ k)
        return ((d - r - .009) / .004) ** 2 + (min(0, np.linalg.norm(m) - r - .010) / .003) ** 2 + (min(0, np.linalg.norm(x0) - r - .010) / .003) ** 2 + (along / .012) ** 2 + ((x @ f) / (r + .02) - .35) ** 2 * .5 + sum((v[j] / 45) ** 2 for j in range(3)) * .12 + (min(0, v[1]) / 5) ** 2 + (min(0, v[2]) / 5) ** 2 + (max(0, v[1] - 55) / 8) ** 2 + (max(0, v[2] - 65) / 8) ** 2 + ((v[3] - 25) / 45) ** 2 * .1
    b = min((minimize(cost, x0, method="Nelder-Mead", options=dict(maxiter=900, xatol=.1, fatol=1e-4)) for x0 in ([20, 20, 20, 30], [40, 30, 30, 10], [0, 30, 40, 55], [-20, 20, 30, 40])), key=lambda z: z.fun)
    return out, tuple(b.x), c - gc


def fingers(J, R, s, pose, wob=None):
    """pose = (four fingers (3 angles), thumb (4), 0..1 how far fingers and thumb close up side by side); wob (3,) small changes in degrees."""
    H, _ = hand_frame(J, s); k, f, n = H.T; Rh = R[BI["hand." + s]]; c, th = pose[:2]; wob = np.zeros(6) if wob is None else wob; side = pose[2] if len(pose) > 2 else 0.
    def beside(i, to, most=1.):   # turns finger i in the plane of the palm until it points along `to`
        d = J[BI["f%d2.%s" % (i, s)]] - J[BI["f%d1.%s" % (i, s)]]; d, e = d - n * (d @ n), to - n * (to @ n); return rot(n, most * side * np.arctan2(np.cross(d, e) @ n, d @ e))
    mid = J[BI["f32." + s]] - J[BI["f31." + s]]
    for i in range(2, 6):   # finger tips 17 mm apart, a finger's breadth
        acc = beside(i, mid / np.linalg.norm(mid) + k * ((i - 3) * .017 - (J[BI["f%d1.%s" % (i, s)]] - J[BI["f31." + s]]) @ k) / .085) if side else np.eye(3)
        for j in range(1, 4):
            d = (J[BI["f%d%d.%s" % (i, j + 1, s)]] - J[BI["f%d%d.%s" % (i, j, s)]]) if j < 3 else d; ax = np.cross(d / np.linalg.norm(d), n); acc = acc @ rot(ax, np.radians(c[i - 2][j - 1] + wob[i - 2])); R[BI["f%d%d.%s" % (i, j, s)]] = Rh @ acc
    td = J[BI["f12." + s]] - J[BI["f11." + s]]; td = td / np.linalg.norm(td); bend = np.cross(td, n); bend /= np.linalg.norm(bend); opp = np.cross(td, k); opp /= np.linalg.norm(opp); acc = rot(bend, np.radians(th[3])) @ rot(opp, np.radians(th[0]))
    if side: acc = beside(1, mid, .75) @ acc
    for j, a in ((1, 0), (2, th[1]), (3, th[2])): acc = acc @ rot(opp, np.radians(a + (wob[4] if j > 1 else 0))); R[BI["f1%d.%s" % (j, s)]] = Rh @ acc


OPEN = ([(16, 24, 12), (22, 30, 16), (28, 36, 18), (32, 40, 20)], (4, 12, 14, 18))
FLAT = ([(10, 14, 8), (12, 16, 8), (16, 20, 10), (20, 24, 12)], (2, 8, 8, 14))


# ---------------------------------------------------------------- body
class Body:
    swing = 0.   # price of an elbow swung away from its pole
    misses = []   # of every clip that grips a real part, in the order they are made
    fixed = False   # hands exactly as given: no search for an easier wrist
    def __init__(s, V, J, W): s.V, s.J, s.W = V, J, W; s.tip = tips(V); s.grip = {(k, n): close_on(J, s.tip, k, r) for k in "LR" for n, r in BAR.items()}; s.h = V[:13380, 1].max()
    def cm(s, f):
        p = [os.path.join(DL, d, f + ".bvh") for d in ("cmu", "cmu2", "cmu3", "cmu4")]; return retarget(next(q for q in p if os.path.exists(q)), s.J)
    def cut(s, f, lo, hi, n, blend=12, turn=0.):
        """Best loop in frames lo..hi of a trial, facing +Z on average, centred."""
        R, r = s.cm(f); hi = min(hi, len(R)); fw = (R[lo:hi, BI["pelvis"]] @ np.array([0, 0, 1.])).mean(0); R, r = yaw_fix(R, r, fw)
        if turn: R, r = yaw_fix(R, r, np.array([np.sin(np.radians(turn)), 0, np.cos(np.radians(turn))]))
        R, r, _ = loop(R, r, lo, hi, n, blend); return R, r - r.mean(0) * [1, 0, 1]
    def plant(s, R, r, feet=None, level=True):
        """Feet stand still: mean ankle places (or `feet` = {side: (x, z, yaw deg)}), legs by IK."""
        J = s.J; T = len(R); R = R.copy()
        for k in "LR":
            f = J[BI["toe." + k]] - J[BI["foot." + k]]; M = ortho(R[:, BI["foot." + k]].mean(0)); g = M @ f; g = np.array([g[0], 0, g[2]]); g = g / np.linalg.norm(g) * np.hypot(f[0], f[2])
            if feet and len(feet[k]) > 2: a = np.radians(feet[k][2]); g = np.array([np.sin(a), 0, np.cos(a)]) * np.hypot(f[0], f[2])
            g[1] = f[1]; f0 = np.array([f[0], 0, f[2]]); yaw = np.arctan2(g[0], g[2]) - np.arctan2(f0[0], f0[2]); R[:, BI["foot." + k]] = R[:, BI["toe." + k]] = rot((0, 1, 0), yaw)[None]
        P = fk_all(J, R, r); an = {k: np.median(P[:, BI["foot." + k]], 0) for k in "LR"}
        for k in "LR":
            if feet: an[k][0], an[k][2] = feet[k][0], feet[k][1]
            an[k][1] = J[BI["foot." + k]][1] + SOLE
        s.an = an; s.fr = {k: R[0, BI["foot." + k]].copy() for k in "LR"}; return s.legs(R, r)
    def legs(s, R, r, slack=.996):
        """Pelvis low enough for both legs, then IK."""
        J = s.J; r = r.copy(); need = []
        for t in range(len(R)):
            P = fk(J, R[t], r[t]); d = 0
            for k in "LR":
                L_ = (np.linalg.norm(J[BI["shin." + k]] - J[BI["thigh." + k]]) + np.linalg.norm(J[BI["foot." + k]] - J[BI["shin." + k]])) * slack; h, a = P[BI["thigh." + k]], s.an[k]; hor = np.hypot(h[0] - a[0], h[2] - a[2]); d = min(d, a[1] + np.sqrt(max(0, L_ ** 2 - hor ** 2)) - h[1])
            need.append(d)
        r[:, 1] += smooth_loop(-maximum_filter1d(-np.array(need), 5, mode="wrap"), 2.)
        for t in range(len(R)):
            P = fk(J, R[t], r[t])
            for k in "LR": leg_ik(J, R[t], P, k, s.an[k]); R[t][BI["foot." + k]] = R[t][BI["toe." + k]] = s.fr[k]
        return R, r
    def drop(s, R, r, y):
        """Moves the pelvis so that the hips stand y metres lower."""
        return R, r - [0, y, 0]
    def reach(s, R, r, hands, it=14, lever=.42):
        """hands(t) -> list of (side, grip centre, bar axis, palm, elbow pole, pose name or (fingers, thumb)); leans the trunk until every hand gets there."""
        J = s.J; T = len(R)
        turn = {}; lj = {k: J[BI["hand." + k]] - J[BI["forea." + k]] for k in "LR"}
        def put(t, R_, P, h, a=None, last=None):
            sd, g, bar, palm, pole, pose = h; g, bar, palm, pole = [np.asarray(q, float) for q in (g, bar, palm, pole)]; flip, a, sw, yaw = turn.get(sd, (1, 0., 0., 0.)) if a is None else a
            bar = bar / np.linalg.norm(bar) * flip; palm = rot(bar, a) @ palm; palm = palm - bar * (palm @ bar); bar = rot(palm / np.linalg.norm(palm), yaw) @ bar; u = g - P[BI["uparm." + sd]]
            return arm_ik(J, R_, P, sd, g, bar, palm, rot(u / np.linalg.norm(u), sw) @ pole, last=last)
        def wrist(R_, k, last): f = J[BI["f31." + k]] - J[BI["hand." + k]]; x = J[BI["hand." + k]] - J[BI["foreb." + k]]; u, w = R_[BI["hand." + k]] @ f, R_[BI["foreb." + k]] @ x; return np.arccos(np.clip(u @ w / np.linalg.norm(u) / np.linalg.norm(w), -1, 1)), abs(last[k])
        def free():
            """A man takes hold the way that spares his wrist: which way round the fist sits, its turn about a round bar, the elbow, and for a flat hand where the fingers point."""
            fr = range(0, T, max(1, T // 5)); s.wrist = {}
            def shoulder(R_, k):   # turn of the upper arm about itself, against the trunk
                ax = J[BI["forea." + k]] - J[BI["uparm." + k]]; ax = ax / np.linalg.norm(ax); v = rlog((R_[BI["spine4"]].T @ R_[BI["uparm." + k]])[None])[0]; n = np.linalg.norm(v); tw = 2 * np.arctan2(np.sin(n / 2) * (v @ ax) / max(n, 1e-9), np.cos(n / 2)); return abs((tw + np.pi) % (2 * np.pi) - np.pi)
            def search(q, wide):
                pose = hands(0)[q][5]; round_ = isinstance(pose, str) and pose != "flat"; best = None; reg = .4 if pose == "part" else .05
                for flip in ((1, -1) if round_ else (1,)):
                    for a in np.radians(np.arange(-80, 81, 20) if round_ and pose != "part" else (-40, -20, 0, 20, 40) if round_ else (-15, 0, 15)):
                        for sw in np.radians((-100, -75, -50, -25, 0, 25, 50, 75, 100) if wide else (-50, -25, 0, 25, 50)):
                            for yaw in ((0.,) if round_ else np.radians((-45, -30, -15, 0, 15, 30, 45))):
                                c = 0; hi = [0, 0, 0]
                                for t in fr: R_ = R[t].copy(); h = hands(t)[q]; la = {}; m = put(t, R_, fk(J, R_, r[t]), h, (flip, a, sw, yaw), la); w, tw = wrist(R_, h[0], la); c += max(0, w - .45) ** 2 * 1.5 + max(0, tw - 1.2) ** 2 * 4 + 40 * m + s.swing * abs(sw) + reg * a * a + .08 * sw * sw + .12 * yaw * yaw; hs = shoulder(R_, h[0]); c += 6 * max(0, hs - 1.0) ** 2 if wide else 0; hi = [max(hi[0], w), max(hi[1], tw), max(hi[2], hs)]
                                if best is None or c < best[0]: best = (c, (flip, a, sw, yaw), hi)
                return best
            for q in range(len(hands(0))):
                best = search(q, False)
                if best[2][2] > 1.65: best = search(q, True)   # no shoulder turns that far: another elbow
                turn[hands(0)[q][0]] = best[1]; s.wrist[hands(0)[q][0]] = tuple(int(np.degrees(v)) for v in best[2]) + (best[1][0],)
        def lean(R):
            best = None
            for _ in range(it):
                sf = []
                for t in range(T): P = fk(J, R[t], r[t]); sf.append(max([put(t, R[t].copy(), P, h) for h in hands(t) if not s.idle(h[0], t)] + [0]))
                if max(sf) < 1e-4: break
                if s.fixed:   # a lean that brings the hands no nearer is taken back: it only folds the man up
                    if best is None or max(sf) < best[0] - 1e-4: best = (max(sf), R.copy(), 0)
                    elif best[2] > 2: return best[1]
                    else: best = (*best[:2], best[2] + 1)
                R = lean_to_reach(R, sf, lever)
            return best[1] if best and max(sf) > best[0] else R
        R = lean(R); (None if s.fixed else free()); R = lean(R); miss = 0; last = {}
        for t in range(T):
            P = fk(J, R[t], r[t])
            for h in hands(t):
                m_ = put(t, R[t], P, h, None, last); miss = miss if s.idle(h[0], t) else max(miss, m_); s.hold(R[t], h[0], h[5], t / T)
        s.miss = miss; s.misses.append(round(float(miss), 3)) if s.fixed else None; return R, r
    loose = None   # side -> frames in which that hand holds nothing: it only hangs near a place, so the body never bends for it
    def idle(s, k, t): return s.loose is not None and bool(s.loose[k][t])
    def hold(s, R, k, pose, ph=0.):
        g = s.grip[(k, pose)][:2] if isinstance(pose, str) and (k, pose) in s.grip else OPEN if pose == "open" else FLAT if pose == "flat" else pose; w = np.array([np.sin(2 * np.pi * (ph + q * .17)) for q in range(6)]) * (3. if pose in ("open", "flat") else .8); fingers(s.J, R, k, g, w)
    def look(s, R, r, at, a=.55, lift=0.):
        for t in range(len(R)):
            P = fk(s.J, R[t], r[t]); h = BI["head"]; lk = R[t][h] @ np.array([0, -.75, 1.]); w = np.asarray(at(t) if callable(at) else at) - P[h]; v = rexp(rlog(align(lk, w)[None])[0] * a)
            n = BI["neck2"]; R[t][n] = rexp(rlog(v[None])[0] * .45) @ R[t][n]; R[t][h] = v @ R[t][h]
        return R
    def hang(s, R, r, k, pose="open"):
        """Arm as captured, the hand relaxed with the palm to the thigh."""
        J = s.J; sg = 1 if k == "L" else -1; H, _ = hand_frame(J, k)
        for t in range(len(R)):
            g = R[t]; e, w = BI["forea." + k], BI["hand." + k]; ax = g[e] @ (J[w] - J[e]); ax /= np.linalg.norm(ax); want = np.array([-sg, -.05, -.25]); have = g[w] @ H[:, 2]; pr = lambda x: (x - ax * (x @ ax)) / np.linalg.norm(x - ax * (x @ ax)); a = np.arctan2(np.cross(pr(have), pr(want)) @ ax, pr(have) @ pr(want)); a = np.clip(a, -1.6, 1.6); g[e] = rot(ax, a * .3) @ g[e]; g[BI["foreb." + k]] = rot(ax, a * .75) @ g[BI["foreb." + k]]; g[w] = rot(ax, a) @ g[w]; s.hold(g, k, pose, t / len(R))
        return R


def strokes(ph, amps, split=.42):
    """Wrench strokes: quick pull, slow return. -> 0..1 displacement, phase of each start of pull."""
    n = len(amps); u = (ph * n) % 1; k = np.floor(ph * n).astype(int) % n; a = np.where(u < split, .5 - .5 * np.cos(np.pi * u / split), .5 + .5 * np.cos(np.pi * (u - split) / (1 - split))); return a * np.array(amps)[k], [i / n for i in range(n)]


STOOP = {"A": (54, 4.5), "B": (30, 1.4), "C": (40, 2.4), "D": (47, 3.2)}   # not all men bend alike: how far from upright (deg) each body likes to lean, and how dear a bend of the knees is to him (estimates). A bends his back, B his knees, C and D something of both
EYES = .36   # m from a man's eyes to small work in his hands, at the least (estimate: near enough to see a cotter pin, far enough for both forearms between)
def over_work(B, R, r, at, back=.10):
    """Stands so that he sees what his hands do. The captured men bend from the hips until the face is beside their hands, or beyond and below them; here the trunk comes up and the knees give way instead.
    Tried are turns of the trunk (deg), a lower pelvis and a step nearer or back (m); taken is the least bending with the eyes EYES from the work, above it and at least `back` behind it, and both shoulders within reach."""
    J = B.J; i = np.linspace(0, len(R) - 1, 5).astype(int); arm = np.linalg.norm(J[BI["forea.L"]] - J[BI["uparm.L"]]) + np.linalg.norm(J[BI["hand.L"]] - J[BI["forea.L"]]); best = None; share = (1., .95, .9, .8, .7, .6, .4, .3); most, knees = STOOP.get(getattr(B, "name", ""), (40, 2.4))
    fz = np.mean([B.an[k][2] for k in "LR"])
    for up in range(0, 76, 5):
        Q = spine_pitch(R[i], -up, share)
        for low in np.arange(0, .29, .04):
            P = fk_all(J, Q, r[i] - [0, low, 0])
            for near in np.arange(-.12, .13, .04):
                X = P + [0, 0, near]; h = Q[:, BI["head"]]; eye = X[:, BI["head"]] + np.einsum("tij,j->ti", h, np.array([0, .04, .09])); sh = (X[:, BI["uparm.L"]] + X[:, BI["uparm.R"]]) / 2; tr = X[:, BI["neck"]] - X[:, BI["pelvis"]]; lean = np.degrees(np.arctan2(tr[:, 2], tr[:, 1])).mean()
                d = np.linalg.norm(eye - at, axis=1).min(); reach_ = np.linalg.norm(sh - at, axis=1).max(); far = np.maximum(0, reach_ - (arm - .01)); face = max(0, EYES - d) + max(0, (eye[:, 2] - at[2]).max() + back); stand_ = abs(X[:, BI["pelvis"], 2].mean() + .25 * tr[:, 2].mean() - fz - .02)   # weight over the feet
                c = far * 40 + face * 30 + max(0, lean - most) / 45. + max(0, most - 15 - lean) / 60. + low * knees + abs(near) + stand_ * 3. + max(0, at[1] + .22 - eye[:, 1].min()) * 20
                if best is None or c < best[0]: best = (c, up, low, near, lean, d, reach_ - arm)
    c, up, low, near, lean, d, far = best; print("  over the work: trunk up %d deg to %.0f from upright, pelvis %.2f lower, %.2f nearer, eyes %.2f from the work, shoulders %.2f beyond the arm" % (up, lean, low, near, d, far)); return B.legs(spine_pitch(R, -up, share), r + [0, -low, near])


def wrench(B, R, r, nut, rail, T, amps, tilt=-.28, left=.23, look=.55, base=18, sweep=46, flip=1, hit=None):
    ph = np.arange(T) / T; st, at = strokes(ph, amps); ang = smooth_loop(np.radians(base - sweep * st), 1.1); shaft = np.stack([-np.cos(ang) * .96, np.sin(ang), np.full(T, tilt)], 1); shaft /= np.linalg.norm(shaft, axis=1)[:, None]
    def hands(t): x = shaft[t]; return [("R", nut + x * .175, -x, (0, -.55, 1.), (-1, .35, -.5), "wrench"), ("L", rail + [left + .004 * np.sin(2 * np.pi * ph[t]), .004, .012], (1., 0, -.12), (0, -1., .25), (1, .3, -.55), REST)]
    R, r = B.reach(R, r, hands); R = B.look(R, r, nut, look); return R, r, dict(tool="wrench", nut=nut, shaft=shaft, hits=[dict(phase=round((i + .04) / len(amps), 3), hand="R", kind="wrench", gain=round(20 * np.log10(max(a, .2)) * .6, 1)) for i, a in enumerate(amps)] + [dict(phase=round((int(np.argmax(amps)) + .40) / len(amps), 3), hand="R", kind="tighten", gain=0.)])


REST = ([(34, 40, 18), (36, 42, 20), (40, 44, 22), (44, 46, 24)], (6, 18, 18, 30))   # hand laid over a rail


def low_work(B, add):
    """Wrench work from the knee to the hip, 1913 over the frame on its trestles and low beside it, 1914 beside the car."""
    R, r = B.cut("62_25", 80, 270, (110, 150)); R = spine_pitch(R, -20); R, r = B.plant(R, r, {"L": (.15, .14, 12), "R": (-.17, -.10, -16)}); T = len(R); rail = np.array([0, FRAME_TOP, .43]); R, r = over_work(B, R, r, rail)
    R, r, k = wrench(B, R, r, rail + [-.07, -.035, -.012], rail, T, [1, .9, 1.05, .35, .8]); add("frame_low", R, r, rail=rail, **k)
    R, r = B.cut("62_24", 160, 360, (100, 140)); R, r = B.plant(R, r, {"L": (.17, .10, 14), "R": (-.17, -.04, -18)}); T = len(R); nut = np.array([-.06, .43, .44]); R, r = over_work(B, R, r, nut)
    R, r, k = wrench(B, R, r, nut, nut + [.05, .10, .02], T, [1, .85, 1.05, .9, .4], left=.12); add("bend_low", R, r, rail=nut, **k)
    R, r = B.cut("62_25", 80, 270, (110, 150)); R = spine_pitch(R, -6); R, r = B.plant(R, r, {"L": (.17, .20, 14), "R": (-.18, -.16, -18)}); T = len(R); nut = np.array([-.06, .73, .70]); R, r = over_work(B, R, r, nut)
    R, r, k = wrench(B, R, r, nut, nut + [.05, .12, -.03], T, [.9, 1.05, .85, 1, .4], left=.16); add("line_low", R, r, rail=nut, **k)


LAID = ([(12, 22, 14), (14, 24, 15), (17, 26, 16), (20, 28, 17)], (0, 6, 8, 6), 1.)   # laid on an upper arm: fingers side by side, the thumb along them
TUCKED = ([(14, 18, 10), (14, 18, 10), (15, 19, 10), (16, 20, 10)], (0, 4, 6, 2), 1.)
def leaning(B, R, r, x, feet):
    """Weight on one leg: hips over that foot, that hip higher, the other leg eased."""
    R = R.copy(); r = r + [x, 0, 0]; a = np.sign(x) * np.radians(4.5); b = "pelvis"; R[:, BI[b]] = rot((0, 0, 1), a)[None] @ R[:, BI[b]]; return B.plant(R, r, feet)
def folded(B):
    """Arms crossed: the left hand lies on the right upper arm, the right one is tucked under the left upper arm, against the ribs."""
    J = B.J; F1, f1 = leaning(B, *B.cut("18_08", 70, 290, (100, 150), 12), -.03, {"L": (.15, .09, 24), "R": (-.10, .0, -9)}); el = (J[BI["forea.L"]][1] + J[BI["uparm.L"]][1]) / 2; up = J[BI["uparm.L"]]; cb = "spine3"
    at = lambda x, y, z: (lambda t: fk(J, F1[t], f1[t])[BI[cb]] + F1[t][BI[cb]] @ (np.array([x, y, z]) - J[BI[cb]]))
    fr = at(abs(up[0]) - .022, el - .025, .145); was, B.fixed = B.fixed, True
    R, r = B.reach(F1.copy(), f1, lambda t: [("R", fr(t), (.0, -1., .05), (-.75, .0, -.9), (-1., -.9, .15), TUCKED)])
    def fl(t): P = fk(J, R0[t], r[t]); a, e = P[BI["uparm.R"]], P[BI["forea.R"]]; x = (e - a) / np.linalg.norm(e - a); o = np.array([.30, 0, 1.]); o -= x * (o @ x); o /= np.linalg.norm(o); return a + .68 * (e - a) + o * .068, x, -o
    R0 = R.copy(); R, r = B.reach(R, r, lambda t: [("L", *fl(t), (1., -.9, .15), LAID)]); B.fixed = was; return R, r

def build(name, B):
    out = {}; J = B.J; Z = np.array([0, 0, 1.])
    def add(n, R, r, speed=0., **k): out[n] = dict(R=R, root=r, speed=speed, **k); P = fk_all(J, R, r); print("  %-12s %3d frames  pelvis %.2f  head %.2f  miss %.3f  wrist bend, turn, way round %s" % (n, len(R), P[:, 0, 1].mean(), P[:, BI["head"], 1].mean(), getattr(B, "miss", 0), getattr(B, "wrist", {}))); B.miss = 0; B.wrist = {}
    # ---- standing
    for n, f, lo, hi, L_, tr, arms in (("stand_rest", "18_08", 70, 290, (100, 150), 0, ("open", "open")), ("stand_look", "40_10", 0, 128, (90, 118), 0, ("open", "open"))):
        R, r = B.cut(f, lo, hi, L_, 12, tr); R, r = B.plant(R, r)
        for k, p in zip("LR", arms): R = B.hang(R, r, k, p)
        add(n, R, r)
    # waiting men that differ in outline (all estimates): hands on hips, arms folded, one hand on the hip and the
    # head turned to the coming car. The weight is on one leg (D253).
    def at_bone(R, r, b, off): return lambda t: fk(J, R[t], r[t])[BI[b]] + R[t][BI[b]] @ off(t)
    def lean(R, r, x, feet):
        """Weight on one leg: hips over that foot, that hip higher, the other leg eased."""
        R = R.copy(); T = len(R); r = r + [x, 0, 0]; a = np.sign(x) * np.radians(4.5)
        for b in ("pelvis",): R[:, BI[b]] = rot((0, 0, 1), a)[None] @ R[:, BI[b]]
        return B.plant(R, r, feet)
    H0, h0 = B.cut("40_10", 0, 128, (90, 118), 12); H1, h1 = lean(H0, h0, .035, {"L": (.10, .02, 10), "R": (-.17, .10, -26)}); T = len(H1); ph = np.arange(T) / T; wy = J[BI["pelvis"]][1] - J[BI["pelvis"]][1]
    s_ = B.V[:13380] - J[BI["pelvis"]]; wide_ = np.abs(s_[(np.abs(s_[:, 1] - .075) < .012) & (np.abs(s_[:, 2] - .025) < .05) & (np.abs(s_[:, 0]) < .26)][:, 0]).max() + .004   # palms lie on the hip, not beside it
    def hip(k, sg): p = at_bone(H1, h1, "pelvis", lambda t: np.array([sg * wide_, .075, .025])); return lambda t: (k, p(t), (0, .80, -.45), (-sg, .10, -.1), (sg * 1., -.05, -.75), "flat")
    hl, hr = hip("L", 1), hip("R", -1); R, r = B.reach(H1.copy(), h1, lambda t: [hl(t), hr(t)]); add("stand_hips", R, r)
    add("stand_fold", *folded(B))
    # one hand on the hip, looks along the line and back
    G1, g1 = lean(H0, h0, .035, {"L": (.10, .0, 14), "R": (-.18, .07, -20)}); T = len(G1); q = at_bone(G1, g1, "pelvis", lambda t: np.array([wide_, .075, .025])); tw = smooth_loop(np.where((np.arange(T) / T > .15) & (np.arange(T) / T < .78), 1., 0.), 4.)
    for t in range(T):
        for b, w in (("spine2", .06), ("spine3", .14), ("neck", .3), ("neck2", .5), ("head", .75)):
            if b in BI:
                for c in range(len(BONES)):
                    if b == "head" and c == BI["head"] or b != "head" and c == BI[b]: G1[t][c] = rot((0, 1, 0), np.radians(62) * w * tw[t]) @ G1[t][c]
    R, r = B.reach(G1.copy(), g1, lambda t: [("L", q(t), (0, .80, -.45), (-1, .10, -.1), (1., -.05, -.75), "flat")]); R = B.hang(R, r, "R"); add("stand_watch", R, r)
    # hands busy in front of the belly: a rag, or a small part held ready
    R0, r0 = B.cut("18_08", 70, 290, (100, 150), 12); R0, r0 = B.plant(R0, r0); T = len(R0); ph = np.arange(T) / T; el = J[BI["forea.L"]][1] - .02
    def wipe(t): a = 2 * np.pi * ph[t] * 4; c = np.array([.0, el, .30]); return [("L", c + [.035, -.01 + .01 * np.sin(a / 4), .01], (.55, .25, .8), (-.8, .5, .3), (.6, -1, -.2), "part"), ("R", c + [-.035 + .035 * np.sin(a), .015 + .022 * np.cos(a), .0], (-.55, .25, .8), (.8, -.45, .3), (-.6, -1, -.2), "part")]
    R, r = B.reach(R0.copy(), r0, wipe); R = B.look(R, r, np.array([0, el, .42]), .5); add("stand_wipe", R, r, tool="rag")
    def held(t): c = np.array([.0 + .006 * np.sin(2 * np.pi * ph[t]), el - .03 + .006 * np.sin(4 * np.pi * ph[t]), .29]); return [("L", c + [.13, 0, .02], (.2, -.1, 1.), (-.35, 1., .0), (.6, -1, -.3), "part"), ("R", c + [-.13, .0, .02], (-.2, -.1, 1.), (.35, 1., .0), (-.6, -1, -.3), "part")]
    R, r = B.reach(R0.copy(), r0, held); add("stand_hold", R, r, tool="held")
    # ---- gait: walk, walk with a load, push
    R, r = B.cm("35_01"); R, r = yaw_fix(R, r, r[-5] - r[5]); R, r, sh = loop(R, r, 8, len(R) - 2, (30, 42), 6, True); T = len(R); r = r - np.outer(np.arange(T) / T, sh); r[:, 0] -= r[:, 0].mean(); r[:, 2] -= r[:, 2].mean(); v = sh[2] / (T / FPS)
    for t in range(T):
        for k in "LR":
            M = rot((0, 0, 1), (-1 if k == "L" else 1) * np.radians(5))
            for b in ("uparm.", "forea.", "foreb.", "hand."): R[t][BI[b + k]] = M @ R[t][BI[b + k]]
    W0 = R.copy()
    for k in "LR": R = B.hang(R, r, k)
    r = ground(J, R, r, B.V, B.W, 1.); add("walk", R, r, v); an = {k: fk_all(J, R, r)[:, BI["foot." + k]] for k in "LR"}
    ph = np.arange(T) / T; bob = r[:, 1] - r[:, 1].mean(); y = 1.02
    def load(t): c = np.array([.0, y + bob[t], .36 + r[t][2] * .6]); return [("L", c + [.20, 0, 0], (.25, 0, 1.), (-.35, 1., .15), (.7, -1, -.4), "part"), ("R", c + [-.20, 0, 0], (-.25, 0, 1.), (.35, 1., .15), (-.7, -1, -.4), "part")]
    C_ = spine_pitch(R.copy(), -5, (.2, .4, .7, 1, 1, .7, .3, .1)); C_, rc = B.reach(C_, r, load); add("carry", C_, rc, v, tool="load")
    n = int(T * 1.22); tm = np.arange(n) / n * T; i0 = tm.astype(int); i1 = (i0 + 1) % T; w = (tm - i0)[:, None]; ler = lambda x: x[i0] * (1 - w) + x[i1] * w; Rp = np.einsum("tbij,tbjk->tbik", rexp(rlog(np.einsum("tbij,tbkj->tbik", R[i1], R[i0])) * w[:, None]), R[i0]); rp = ler(r) - [0, .055, 0]; anp = {k: ler(an[k]) for k in "LR"}
    Rp = spine_pitch(Rp, 31, (.8, .9, .95, 1, 1, .6, .25, .05)); rp[:, 2] -= .10; hy = 1.03
    def feet(R_, r_):
        for t in range(len(R_)):
            P = fk(J, R_[t], r_[t])
            for k in "LR": q = R_[t][BI["foot." + k]].copy(); leg_ik(J, R_[t], P, k, anp[k][t]); R_[t][BI["foot." + k]] = q
        return R_
    Rp = feet(Rp, rp); P = fk_all(J, Rp, rp); hz = P[:, [BI["uparm.L"], BI["uparm.R"]], 2].mean() + .47
    def bar(t): return [(k, (sg * .235, hy, hz), (sg, 0, 0), (0, -.45, 1.), (sg * .75, -1, -.25), "handle") for k, sg in (("L", 1), ("R", -1))]
    Rp, rp = B.reach(Rp, rp, bar); Rp = B.look(Rp, rp, np.array([0, 1.0, 5.]), .5); add("push", Rp, rp, v / 1.22, handle=np.array([0, hy, hz]))
    R, r = R0.copy(), r0.copy(); T = len(R); R = spine_pitch(R, 9); r = r - [0, 0, .08]; R, r = B.plant(R, r, {"L": (.13, .16, 8), "R": (-.14, -.20, -14)})
    def bar2(t): return [(k, (sg * .235, hy, hz), (sg, 0, 0), (0, -.45, 1.), (sg * .9, -1, -.1), "handle") for k, sg in (("L", 1), ("R", -1))]
    r = r + [0, 0, hz - .47 - fk_all(J, R, r)[:, [BI["uparm.L"], BI["uparm.R"]], 2].mean()]; R, r = B.legs(R, r); R, r = B.reach(R, r, bar2); add("push_stand", R, r, handle=np.array([0, hy, hz]))
    # ---- work, 1913: over the frame on its low trestles, and low beside it
    low_work(B, add)
    # one knee down
    R, r = B.cut("62_01", 110, 300, (100, 140)); R = spine_pitch(R, 14); T = len(R); hip = .50; r = r * [.5, 0, .5] + [0, hip, -.05]; B.an = {"L": np.array([.14, J[BI["foot.L"]][1] + SOLE, .30]), "R": np.array([-.13, .175, -.40])}; B.fr = {"L": rot((0, 1, 0), .15) @ R[0, BI["foot.L"]] * 0 + rot((0, 1, 0), .12), "R": rot((1, 0, 0), np.radians(62))}
    for t in range(T):
        P = fk(J, R[t], r[t])
        for q in "LR":
            fw = np.array([.15, 0, 1.]) if q == "L" else np.array([-.12, -1.2, .75]); R[t][BI["thigh." + q]] = align(J[BI["shin." + q]] - J[BI["thigh." + q]], fw); P = fk(J, R[t], r[t]); leg_ik(J, R[t], P, q, B.an[q]); R[t][BI["foot." + q]] = R[t][BI["toe." + q]] = B.fr[q]
        R[t][BI["toe.R"]] = rot((1, 0, 0), np.radians(20)) @ np.eye(3)
    nut = np.array([-.07, .50, .47]); R, r, k = wrench(B, R, r, nut, nut + [.05, .06, .0], T, [1, .9, 1.05, .8, .4], left=.14); add("kneel", R, r, rail=nut, **k)
    # ---- work, 1914: the car rides at 0.91 to 0.96 m and the man stands 1.02 m from its middle line
    R, r = B.cut("62_01", 110, 300, (110, 150)); R = spine_pitch(R, 4); R, r = B.plant(R, r, {"L": (.15, .16, 10), "R": (-.16, -.14, -16)}); T = len(R); rail = np.array([0, .955, .66]); r[:, 2] += .06; R, r = B.legs(R, r)
    R, r, k = wrench(B, R, r, rail + [-.07, -.03, -.012], rail, T, [1, .9, 1.05, .35, .8]); add("line_wrench", R, r, rail=rail, **k)
    R, r = B.cut("62_01", 110, 300, (110, 150)); R = spine_pitch(R, 2); R, r = B.plant(R, r, {"L": (.14, .15, 10), "R": (-.15, -.12, -14)}); T = len(R); ph = np.arange(T) / T; c = np.array([0, 1.12, .58]); r[:, 2] += .05; R, r = B.legs(R, r)
    def fit(t):
        a = 2 * np.pi * ph[t]; tw = np.sin(a * 5) * (.5 + .5 * np.cos(a)); p = .012 * np.sin(a * 2); return [("L", c + [.12, -.03 + p, .02], (.25, .15, 1.), (-1., .35, .1), (1, -.7, -.3), "part"), ("R", c + [-.10 + .008 * tw, .02 + p, .0], (np.sin(.5 * tw) * .6, .55, 1.), (.9, -.35, .35), (-1, -.55, -.3), "part")]
    R, r = B.reach(R, r, fit); R = B.look(R, r, c, .6); add("line_fit", R, r, rail=c, tool="part")
    f = os.path.join(CACHE, "crowd_%s.npz" % name); np.savez(f + ".b.npz", J=J, names=np.array(list(out)), **{n + "_" + q: np.asarray(x) for n, d in out.items() for q, x in d.items() if q not in ("hits", "tool")}); os.replace(f + ".b.npz", f); return out


SIDE = .45   # m/s, pace of a group with a heavy part (choreoA.ts)
WHEEL = np.array([.01, .45, .29]); WHEEL_UP = np.array([0, .643, -.766]); RIM = .179; PEDALS = {"L": (.026, -.02, .635), "R": (-.139, -.03, .605)}   # measured on the car by its builder, from the point where he sits; ahead = z, his left = x
def drive(B, pitch=-13, at=-.55, elbow=(.29, .28, -.04), pole=(.45, -1., -.45), up=.03, knee=dict(L=.27, R=-.55)):   # left knee inside the irons of the front guard (0.17 to 0.20 to his left), the right one free   # hands at eight and four, elbows down beside the ribs (F77: with the easiest wrist sought by a search he held them out like wings); 3 cm up: he sat 4 to 5 cm deep in the tank, now under 2 (estimates)
    """Sits on the tank of the finished car and drives: buttocks at the origin, left foot on the clutch, right on the brake, both fists on the rim.

    The origin is the point where he touches the tank: 0.30 behind the middle of the wheelbase, 0.20 to the left, 0.92 up in the car's frame.
    One number for three modules: core sends it (choreoB.ts, SEAT and SEAT_UP), the cars' tank is under it, WHEEL and PEDALS count from it."""
    J = B.J; R, r = B.cut("18_08", 70, 290, (100, 150), 12); R, r = B.plant(R, r); T = len(R); ph = np.arange(T) / T; R = spine_pitch(R, pitch); s_ = B.W[:13380]; seat = np.where(sum(s_[:, BI[b]] for b in ("pelvis", "thigh.L", "thigh.R")) > .8)[0]; r = np.tile([0., .11, -.03], (T, 1)); unit = lambda v: v / np.linalg.norm(v)
    def legs(t):
        P = fk(J, R[t], r[t])
        for q, sg in (("L", 1), ("R", -1)):   # ball on the pad, heel lower and free in the air, knees apart round the column
            th, sh, ft, to = (BI[b + q] for b in ("thigh.", "shin.", "foot.", "toe.")); d = unit(np.array([0, .72, .69])); ball = np.array(PEDALS[q]); f0 = J[to] - J[ft]; ank = ball - d * np.linalg.norm(f0) + np.array([0, .035, -.02]); h = P[th]; a, b = np.linalg.norm(J[sh] - J[th]), np.linalg.norm(J[ft] - J[sh]); v = ank - h; l = min(np.linalg.norm(v), (a + b) * .998); v = unit(v); c = (a * a + l * l - b * b) / (2 * a * l); pole = np.array([knee[q], 1., .1]); pole = unit(pole - v * (pole @ v)); kn = h + v * a * c + pole * a * np.sqrt(max(0, 1 - c * c))
            R[t][th] = align(J[sh] - J[th], kn - h) @ rot((0, 1, 0), np.radians(sg * 8)); R[t][sh] = align(J[ft] - J[sh], h + v * l - kn); R[t][ft] = R[t][to] = align(f0, d)
    legs(0)
    for _ in range(3): P = fk(J, R[0], r[0]); X = skin(B.V, B.W, J, R[0], P)[seat]; low = X[(np.abs(X[:, 2]) < .09) & (np.abs(X[:, 0]) < .16)]; r[:, 1] -= low[:, 1].min() + .012 - up; legs(0)
    r = r + .003 * np.stack([np.sin(2 * np.pi * ph), 0 * ph, 0 * ph], 1); sway = [("spine2", 1.2), ("spine4", 1.6), ("neck2", -1.0)]
    for t in range(T):
        legs(t)
    def wheel(t):
        a = .09 * np.sin(2 * np.pi * ph[t]); ax = WHEEL_UP; u_ = np.array([1., 0, 0]); w_ = np.cross(u_, ax); w_ = w_ if w_[2] > 0 else -w_; o = lambda q: np.cos(q) * u_ + np.sin(q) * w_; d = lambda q: -np.sin(q) * u_ + np.cos(q) * w_   # w_: the far side of the rim
        l, q = at + a, np.pi - at + a
        def grip(k, x, tan, sg):   # the fist round the rim so that the hand goes on where the forearm points: from an elbow at his ribs up to the rim
            g = WHEEL + RIM * o(x); e = g - np.array([sg * elbow[0], elbow[1], elbow[2]]); f = e - tan * (e @ tan); f /= np.linalg.norm(f); p = np.cross(f, tan); return (k, g, tan, p if p @ ax < 0 else -p, (sg * pole[0], *pole[1:]), "handle")
        return [grip("L", l, d(l), 1), grip("R", q, -d(q), -1)]
    was, B.fixed = B.fixed, True; R, r = B.reach(R, r, wheel, it=0); B.fixed = was; X = skin(B.V, B.W, J, R[0], fk(J, R[0], r[0])); P = fk(J, R[0], r[0]); print("  sit: lowest flesh %.3f  knees" % X[seat][np.abs(X[seat][:, 2]) < .09][:, 1].min(), P[BI["shin.L"]].round(2), P[BI["shin.R"]].round(2), "ankles", P[BI["foot.L"]].round(2), "elbow", P[BI["forea.L"]].round(2), "head", P[BI["head"]].round(2)); return B.look(R, r, lambda t: np.array([.9 * np.sin(2 * np.pi * ph[t]), -.7, 6.]), .5), r, WHEEL


def extra(name, B):
    """Clips added after the cloth was simulated; their folds come from the simulated poses most like theirs (crew.py)."""
    out = {}; J = B.J
    def add(n, R, r, speed=0., **k): out[n] = dict(R=R, root=r, speed=speed, **k); print("  %-12s %3d frames  miss %.3f  wrist bend, turn, way round %s" % (n, len(R), getattr(B, "miss", 0), getattr(B, "wrist", {}))); B.miss = 0; B.wrist = {}
    def blows(B, R, r, at, amp, T, kind, up_=.62, lo=4, hi=58, lift=.30, loud=0., hold=.17):
        ph = np.arange(T) / T; n = len(amp); u = (ph * n) % 1; q = np.floor(ph * n).astype(int); up = np.where(u < up_, .5 - .5 * np.cos(np.pi * u / up_), .5 + .5 * np.cos(np.pi * ((u - up_) / .24).clip(0, 1) ** 1.6)); up = smooth_loop(up * np.array(amp)[q], .6); ang = np.radians(lo - hi * up)   # the head rises more than the hand
        x = np.stack([-np.full(T, .55) * np.cos(ang), np.sin(ang), -np.cos(ang) * .75], 1); x /= np.linalg.norm(x, axis=1)[:, None]
        def ham(t): v = x[t]; g = at + [0, .03 + lift * up[t], -.05 * up[t]] + v * .25; side = np.cross(v, [0, 1., 0]); return [("R", g, -v, np.cross(-v, np.cross([0, -1., 0], -v)) * .25 + side * 1., (-1, -.4, -.4), "hammer"), ("L", at + [hold, .0, .01], (1., 0, -.3), (-.1, -1., .25), (1, -.3, -.5), REST)]
        R, r = B.reach(R, r, ham); R = B.look(R, r, at, .6); return R, r, dict(rail=at, tool="hammer", nut=at, head=at + np.stack([0 * up, .03 + lift * up, -.05 * up], 1), shaft=x, hits=[dict(phase=round((i + up_ + .24) / n, 3), hand="R", kind=kind, gain=round(loud + 20 * np.log10(a), 1)) for i, a in enumerate(amp)])
    low_work(B, add)   # with the trunk up, later than the cloth: crew.py gives them no simulated folds
    R, r, wl = drive(B); add("sit", R, r, rail=wl)
    # a man in a hurry (CMU 08_01): 0.87 m a step where `walk` has 0.72, so that 2.1 m/s are long steps and not many short ones
    R, r = B.cm("08_01"); R, r = yaw_fix(R, r, r[-5] - r[5]); R, r, sh = loop(R, r, 6, len(R) - 2, (26, 36), 6, True); T = len(R); r = r - np.outer(np.arange(T) / T, sh); r[:, 0] -= r[:, 0].mean(); r[:, 2] -= r[:, 2].mean()
    for k in "LR":
        M = rot((0, 0, 1), (-1 if k == "L" else 1) * np.radians(5))
        for b in ("uparm.", "forea.", "foreb.", "hand."): R[:, BI[b + k]] = M @ R[:, BI[b + k]]
        R = B.hang(R, r, k)
    r = ground(J, R, r, B.V, B.W, 1.); add("walk_fast", R, r, sh[2] / (T / FPS))
    # a big part broadside before him (tank, dash on its column, radiator): walking and standing with the same half-open hands, palms up and inward, 1.02 m up, 0.36 ahead, 0.24 to each side (agreed with the cars), so that nothing jumps when he stops
    def big(c): return [("L", c + [.24, 0, 0], (.25, 0, 1.), (-.5, 1., .15), (.7, -1, -.4), "part"), ("R", c + [-.24, 0, 0], (-.25, 0, 1.), (.5, 1., .15), (-.7, -1, -.4), "part")]
    z_ = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); R, r = z_["walk_R"].copy(), z_["walk_root"].copy(); bob = r[:, 1] - r[:, 1].mean(); R = spine_pitch(R, -5, (.2, .4, .7, 1, 1, .7, .3, .1)); R, r = B.reach(R, r, lambda t: big(np.array([.0, 1.02 + bob[t], .36 + r[t][2] * .6]))); add("carry", R, r, json.load(open(os.path.join(CACHE, "clips_%s.json" % name)))["walk"]["speed"], tool="load")
    R, r = B.cut("18_08", 70, 290, (100, 150), 12); R, r = B.plant(R, r); R = spine_pitch(R, -5, (.2, .4, .7, 1, 1, .7, .3, .1)); T = len(R); ph = np.arange(T) / T
    R, r = B.reach(R, r, lambda t: big(np.array([.0, 1.02 + .003 * np.sin(4 * np.pi * ph[t]), .36]))); add("hold_load", R, r, tool="load")
    # the same load, stepping sideways to his left with a group at a long part (axles, frame, motor of 1913); to the right the clip runs backwards. Pace of the choreography, steps an estimate
    T = 28; S = SIDE * T / 30.; ph = np.arange(T) / T; i_ = (np.linspace(0, 1, T, endpoint=False) * len(R)).astype(int); R, r = R[i_].copy(), r[i_].copy(); r[:, 0] = r[:, 0].mean() + .012 * np.sin(2 * np.pi * ph + .6); r[:, 1] = r[:, 1].mean() - .022 + .008 * np.cos(4 * np.pi * ph); r[:, 2] = r[:, 2].mean()
    for t in range(T):
        P = fk(J, R[t], r[t])
        for q, mid, on, yaw in (("L", .195, .0, 7), ("R", -.165, .5, -7)):
            u = (ph[t] - on) % 1; w = .40; e = u / w; x = mid + S * ((1 - w) * (-.5 + (e * e * (3 - 2 * e)))) if u < w else mid + S * ((1 - w) * .5 - (u - w)); up = .045 * np.sin(np.pi * e) ** 2 if u < w else 0.
            leg_ik(J, R[t], P, q, np.array([x, J[BI["foot." + q]][1] + SOLE + up, .03 if q == "L" else -.02])); R[t][BI["foot." + q]] = R[t][BI["toe." + q]] = rot((0, 1, 0), np.radians(yaw)) @ rot((1, 0, 0), np.radians(9 * np.sin(np.pi * e) if u < w else 0))
    R, r = B.reach(R, r, lambda t: big(np.array([.0, 1.02 + .006 * np.cos(4 * np.pi * ph[t]), .36])), it=0); add("carry_side", R, r, SIDE, tool="load", hits=[dict(phase=.40, hand="L", kind="heel", gain=-3.), dict(phase=.90, hand="R", kind="heel", gain=-3.)])
    # waits with the wrench hanging in his hand, weight on one leg, and looks up the line for the next car
    R, r = B.cut("18_08", 70, 290, (100, 150), 12); R = R.copy(); r = r + [-.035, 0, 0]; R[:, BI["pelvis"]] = rot((0, 0, 1), np.radians(-4.5))[None] @ R[:, BI["pelvis"]]; R, r = B.plant(R, r, {"L": (.17, .09, 24), "R": (-.10, .02, -10)}); T = len(R); ph = np.arange(T) / T; hp = J[BI["hand.R"]]; R = B.hang(R, r, "L")
    x_ = np.stack([.05 + 0 * ph, .52 + .05 * np.sin(2 * np.pi * ph), -.85 + .03 * np.sin(2 * np.pi * ph)], 1); x_ /= np.linalg.norm(x_, axis=1)[:, None]; g_ = np.array([-.265, J[BI["uparm.R"]][1] - .47, .11]) + .006 * np.stack([0 * ph, 0 * ph, np.sin(2 * np.pi * ph)], 1)
    R, r = B.reach(R, r, lambda t: [("R", g_[t], -x_[t], (1., .1, .2), (-.55, -.4, -1.), "wrench")], it=0); R = B.look(R, r, lambda t: np.array([1.6 + 1.2 * np.sin(2 * np.pi * ph[t]), .85, 2.2]), .7); add("stand_tool", R, r, tool="wrench", nut=g_ - x_ * .175, shaft=x_)
    # one hand in the trouser pocket, the other hangs; weight on the other leg than above
    R, r = B.cut("18_08", 70, 290, (100, 150), 12); R = R.copy(); r = r + [.035, 0, 0]; R[:, BI["pelvis"]] = rot((0, 0, 1), np.radians(4.5))[None] @ R[:, BI["pelvis"]]; R, r = B.plant(R, r, {"L": (.10, .02, 10), "R": (-.17, .10, -26)}); T = len(R); ph = np.arange(T) / T; R = B.hang(R, r, "L"); pv = BI["pelvis"]; w_ = np.abs((B.V[:13380] - J[pv])[(np.abs(B.V[:13380, 1] - J[pv][1] + .03) < .015) & (np.abs(B.V[:13380, 2] - J[pv][2] - .04) < .04) & (np.abs(B.V[:13380, 0]) < .26)][:, 0]).max()
    def pocket(t): P = fk(J, R[t], r[t]); return [("R", P[pv] + R[t][pv] @ np.array([-(w_ - .030), -.035, .055]), (-.05, -.40, -.9), (1., 0, .15), (-.8, -.2, -1.), "flat")]
    R, r = B.reach(R, r, pocket, it=0); R = B.look(R, r, lambda t: np.array([-1.5 + 1.3 * np.sin(2 * np.pi * ph[t] + .8), .9, 2.4]), .65); add("stand_pocket", R, r)
    # hammer: blows of S001's riveting and pinning, three hard and one light
    R, r = B.cut("62_07", 90, 205, (70, 100)); R = spine_pitch(R, -14); R, r = B.plant(R, r, {"L": (.16, .17, 10), "R": (-.16, -.14, -20)}); r[:, 2] += .05; R, r = B.legs(R, r); R, r, k = blows(B, R, r, np.array([-.02, .97, .60]), [1, 1.05, .95, .35], len(R), "hammer"); add("line_hammer", R, r, **k)
    # split pins: three short taps, a look, two more (S001 cotters; sizes and rhythm estimate)
    R, r = B.cut("62_01", 110, 300, (100, 130)); R = spine_pitch(R, 6); R, r = B.plant(R, r, {"L": (.15, .16, 10), "R": (-.16, -.14, -18)}); R, r = over_work(B, R, r, np.array([-.02, .955, .62]), .14); R, r, k = blows(B, R, r, np.array([-.02, .955, .62]), [.42, .5, .4, .05, .45, .5, .04], len(R), "tap", loud=6.); k["hits"] = [h for h in k["hits"] if h["gain"] > -12]; add("line_tap", R, r, **k)
    R, r = B.cut("62_25", 80, 270, (100, 130)); R = spine_pitch(R, -18); R, r = B.plant(R, r, {"L": (.15, .14, 12), "R": (-.17, -.10, -16)}); R, r = over_work(B, R, r, np.array([-.03, FRAME_TOP + .01, .45])); R, r, k = blows(B, R, r, np.array([-.03, FRAME_TOP + .01, .45]), [.5, .6, .04, .45, .5, .6, .04], len(R), "tap", loud=5.); k["hits"] = [h for h in k["hits"] if h["gain"] > -12]; add("frame_tap", R, r, **k)
    # fingers on the frame: start a nut, feel it, turn it home
    R, r = B.cut("62_25", 80, 270, (110, 150)); R = spine_pitch(R, -20); R, r = B.plant(R, r, {"L": (.16, .15, 12), "R": (-.16, -.08, -16)}); T = len(R); ph = np.arange(T) / T; c = np.array([0, FRAME_TOP + .01, .45]); R, r = over_work(B, R, r, c)
    def fit(t): a = 2 * np.pi * ph[t]; tw = np.sin(a * 6) * (.5 + .5 * np.cos(a)); p = .010 * np.sin(a * 2); return [("L", c + [.13, .01 + p * .3, .0], (.35, .1, 1.), (-1., -.45, .1), (1, -.3, -.4), "part"), ("R", c + [-.09 + .006 * tw, .02 + p, .0], (np.sin(.6 * tw) * .6, .35, 1.), (.9, -.55, .25), (-1, -.35, -.4), "part")]
    R, r = B.reach(R, r, fit); R = B.look(R, r, c, .6); add("frame_fit", R, r, rail=c, tool="part", hits=[dict(phase=.375, hand="R", kind="set", gain=-9.), dict(phase=.875, hand="R", kind="set", gain=-11.)])
    # the same upright at the frame of the moving line, 1914
    R, r = B.cut("62_01", 110, 300, (110, 150)); R = spine_pitch(R, 4); R, r = B.plant(R, r, {"L": (.14, .15, 10), "R": (-.15, -.12, -14)}); T = len(R); ph = np.arange(T) / T; c = np.array([0, .965, .62]); R, r = over_work(B, R, r, c, .14)
    R, r = B.reach(R, r, fit); R = B.look(R, r, c, .6); add("rail_fit", R, r, rail=c, tool="part", hits=[dict(phase=.375, hand="R", kind="set", gain=-8.), dict(phase=.875, hand="R", kind="set", gain=-10.)])
    # the same beside the car at knee to hip height, 1914
    R, r = B.cut("62_25", 80, 270, (110, 150)); R = spine_pitch(R, -6); R, r = B.plant(R, r, {"L": (.18, .21, 14), "R": (-.17, -.14, -18)}); T = len(R); ph = np.arange(T) / T; c = np.array([0, .74, .66]); R, r = over_work(B, R, r, c)
    R, r = B.reach(R, r, fit); R = B.look(R, r, c, .6); add("low_fit", R, r, rail=c, tool="part", hits=[dict(phase=.375, hand="R", kind="set", gain=-9.), dict(phase=.875, hand="R", kind="set", gain=-11.)])
    # crank brace: the left hand bears on the knob, the right one turns; 2 turns a second (estimate)
    R, r = B.cut("62_01", 110, 300, (118, 122)); R = spine_pitch(R, 10); R, r = B.plant(R, r, {"L": (.15, .20, 10), "R": (-.17, -.16, -18)}); T = len(R); ph = np.arange(T) / T; r[:, 2] += .08; R, r = B.legs(R, r); at = np.array([-.03, .93, .60]); n = 8; a = 2 * np.pi * (n * ph + .035 * np.sin(2 * np.pi * n * ph))
    pin = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    def crank(t): return [("R", at + pin[t] * .095 + [0, .17, 0], (0, 1., .0), (.75, 0, .45), (-1, -.5, -.3), "handle"), ("L", at + [.0, .345, -.01], (1., 0, .15), (0, -1., .12), (1, .1, -.4), REST)]
    R, r = B.reach(R, r, crank); R = B.look(R, r, at, .6); add("line_brace", R, r, rail=at, nut=at, tool="brace", shaft=pin, hits=[dict(phase=round((i + .30) / n, 3), hand="R", kind="brace", gain=round(-1.5 * (i % 3), 1)) for i in range(n)])
    return out


def heels(name, B, z, c):
    """Moments the heels take the ground: the last frame before each foot stays low."""
    R, r = z[c + "_R"], z[c + "_root"]; P = fk_all(B.J, R, r); T = len(R); out = []; J = B.J
    for k in "LR":
        h = P[:, BI["foot." + k]] + np.einsum("tij,j->ti", R[:, BI["foot." + k]], np.array([0, -J[BI["foot." + k]][1], -.05])); y = h[:, 1] - h[:, 1].min(); front = h[:, 2] - r[:, 2]; low = y < .018; i = [t for t in range(T) if low[t] and not low[t - 1]]
        if i: t = max(i, key=lambda q: front[q]); out.append(dict(phase=round(t / T, 3), hand=k, kind="heel", gain=0. if k == "L" else -1.))
    return sorted(out, key=lambda q: q["phase"])


def sheet(path, B, out, col=(.42, .3, .22)):
    P = []; n = list(out); cols = 5; rows = -(-len(n) // cols)
    for i, k in enumerate(n):
        d = out[k]
        for q, (t, yaw) in enumerate(((0, -.75), (len(d["R"]) // 2, 1.2))):
            V = skin(B.V, B.W, B.J, d["R"][t], fk(B.J, d["R"][t], d["root"][t])); M = rot((0, 1, 0), yaw); o = np.array([((i % cols) - 2) * 1.9 + (q - .5) * .9, -(i // cols) * 2.0, 0]); P.append((V @ M.T + o, tri_fan(mh_base()["F"]), col))
            if "shaft" in d: a = np.broadcast_to(d["nut"], (len(d["R"]), 3))[t]; b = a + d["shaft"][t] * .29; P.append(tuple([(lambda X: X[0] @ M.T + o)(_box(a, b)), _box(a, b)[1], (.2, .25, .4)]))
    preview(path, P, (0, 1 - rows + .9 - .9 + .95 - 1 + 1, 40), (0, 1 - rows + .95, 0), fov=float(np.degrees(2 * np.arctan(rows / 40))), W=1900, H=int(1900 * rows * 2 / 9.6), ss=3, nao=4)


def _box(a, b, r=.009):
    d = b - a; d = d / np.linalg.norm(d); u = np.cross(d, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(d, u); V = np.array([p + u * r * i + v * r * j for p in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); return V, np.array([(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7), (4, 5, 6), (4, 6, 7), (0, 2, 1), (0, 3, 2)], np.int32)


def export():
    """The lengths of body A count for all: the runtime stretches the others by a few per cent."""
    c = json.load(open(os.path.join(CACHE, "clips_A.json"))); J_ = np.load(os.path.join(CACHE, "crowd_A.npz"))["J"]; root = os.path.join(BUILD, "..", ".."); z = np.load(os.path.join(CACHE, "crowd_A.npz"))
    def hand(n):
        q = z[n + "_nut"] if n + "_nut" in z and np.ndim(z[n + "_nut"]) == 1 else z[n + "_nut"].mean(0) if n + "_nut" in z else z[n + "_rail"] if n + "_rail" in z else None
        if q is None or n in ("sit", "stand_tool"): return ""
        P = np.stack([fk(J_, a, b) for a, b in zip(z[n + "_R"][::4], z[n + "_root"][::4])]); s_ = (P[:, BI["uparm.L"]] + P[:, BI["uparm.R"]]).mean(0) / 2; low = q[2] - s_[2] < .12   # hands straight under the shoulders: then the back makes the difference
        if low: s_ = P[:, BI["spine2"]].mean(0)
        return ", hand: [%g, %g, %g], pivot: [%g, %g]%s" % (*np.round(q, 3), *np.round(s_[1:], 3), ", back: true" if low else "")
    # D285: the page sets the feet of a walking man itself (men/stride.ts); left heel down 0.7 of a round after he stands on the left foot, right heel 0.2 after. The phases of that stand are PASS in men/timing.ts
    for n, p in {"walk": .09, "walk_fast": .533, "carry": .09, "push": .1, "carry_side": .86, "wheel_roll_r": .1, "wheel_roll_l": .6, "wheel_carry": .09, "push_car_side": .07, "push_car_rear": .09, "fetch_carry_l": .09, "fetch_carry_r": .61, "crew_walk": .08, "crew_side": .7}.items():
        if n in c:
            for h in c[n]["hits"]:
                if h["kind"] == "heel": h["phase"] = round((p + (.2 if h["hand"] == "R" else .7)) % 1, 3)
            c[n]["hits"].sort(key=lambda h: h["phase"])
    json.dump({"version": 1, "clips": {n: {"seconds": d["seconds"], "hits": d["hits"]} for n, d in c.items() if d["hits"]}}, open(os.path.join(root, "assets/stage/men/hits.json"), "w"), indent=1)
    open(os.path.join(root, "world/stage/men/clipdata.ts"), "w").write("// Written by world/blender/stage/men/crowdclips.py: length of every clip (s), ground speed it was made at (m/s), and where the hands work, seen from the man (m; left, up, ahead), and about which line he turns his arms (or bends his back) to work a little higher or lower: up, ahead.\nexport const CLIPS: Record<ClipName, { seconds: number; speed: number; hand?: readonly [number, number, number]; pivot?: readonly [number, number]; back?: true; /** One pass along the phases of world/stage/handling.ts, no loop: where each phase lies in the clip. */ phases?: Readonly<Record<string, readonly [number, number]>> }> = {\n" + "".join("  %s: { seconds: %g, speed: %g%s%s },\n" % (n, d["seconds"], d["speed"], hand(n), ", phases: { %s }" % ", ".join("%s: [%g, %g]" % (k, *v) for k, v in d["phases"].items()) if "phases" in d else "") for n, d in c.items()) + "};\nexport type ClipName = " + " | ".join('"%s"' % n for n in c) + ";\n")


def entry(d): return dict(seconds=round(len(d["R"]) / FPS, 3), speed=round(float(d["speed"]), 4), hits=sorted(d.get("hits", []), key=lambda h: h["phase"]))


if __name__ == "__main__":
    if sys.argv[1:2] == ["fold"]:   # only the crossed arms anew
        for m in sys.argv[2:]:
            V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); R, r = folded(B); f = os.path.join(CACHE, "crowd_%s.npz" % m); z = dict(np.load(f)); assert z["stand_fold_R"].shape == R.shape; z["stand_fold_R"], z["stand_fold_root"] = R.astype(z["stand_fold_R"].dtype), r.astype(z["stand_fold_root"].dtype); np.savez(f, **z); print(m, "stand_fold miss %.3f" % B.miss)
        sys.exit()
    ex = sys.argv[1:2] == ["extra"]   # adds the later clips and marks, leaves every simulated clip as it is
    for m in sys.argv[2 if ex else 1:] or ["A"]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.name = m; f = os.path.join(CACHE, "crowd_%s.npz" % m); g = os.path.join(CACHE, "clips_%s.json" % m)
        old = (json.load(open(g)) if os.path.exists(g) else {}) if ex else {n: entry(d) for n, d in build(m, B).items()}; old.pop("stand_talk", None)
        out = extra(m, B); z = dict(np.load(f)); z.update({n + "_" + q: np.asarray(x) for n, d in out.items() for q, x in d.items() if q not in ("hits", "tool")}); np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); old.update({n: entry(d) for n, d in out.items()})
        for c in ("walk", "walk_fast", "carry", "push"): old.setdefault(c, {})["hits"] = heels(m, B, z, c)
        old.setdefault("line_fit", {})["hits"] = [dict(phase=.375, hand="R", kind="set", gain=-8.), dict(phase=.875, hand="R", kind="set", gain=-10.)]
        json.dump(old, open(g, "w"), indent=1); sheet(os.path.join(BUILD, "clips_%s.png" % m), B, out)
        if m == "A": export()
