"""Clips in which a man handles a part, from reaching for it to letting go. Trunk and legs from capture, played along the
way of the part (a time warp), hands by IK on the part's grips, fingers from what they close round. One pass, no loop."""
import json, sys
from crowdclips import *
from solid import Solid
from scipy.ndimage import gaussian_filter1d

R_TREAD, TYRE, HUB0 = .381, .080, .381   # wheel 30 in (S131 Fig.2), thickness of tyre and rim, hub above the floor
PAD = 14                                 # frames held before and after: the loop filters must not mix end and start
TYRE_GRIP = ([(38, 52, 26), (40, 54, 28), (42, 54, 28), (44, 52, 26)], (10, 14, 16, 34))   # fingers over a round tread 8 cm thick, thumb on the outer face
mixp = lambda a, b, u: ([tuple(x * (1 - u) + y * u for x, y in zip(p, q)) for p, q in zip(a[0], b[0])], tuple(x * (1 - u) + y * u for x, y in zip(a[1], b[1])))
unit3 = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def ramp(t, a, b): u = np.clip((np.asarray(t, float) - a) / (b - a), 0, 1); return u * u * u * (u * (6 * u - 15) + 10)
def track(t, keys):
    """Value through keys (time, value): stands still at every key, smooth between."""
    out = np.full(np.shape(t), float(keys[0][1])) if np.isscalar(keys[0][1]) else np.zeros(np.shape(t) + (3,)) + keys[0][1]
    for (a, x), (b, y) in zip(keys, keys[1:]): u = ramp(t, a, b); out = out + (np.subtract(y, x)) * (u if np.isscalar(y) else np.asarray(u)[..., None])
    return out


def across(J, k, fin, palm):
    """Fist axis for fingers pointing along `fin` and the palm facing `palm`."""
    q = unit3(palm); e = np.asarray(fin, float); e = unit3(e - q * (e @ q)); H = hand_frame(J, k)[0]; return np.cross(e, q) * np.sign(np.cross(H[:, 1], H[:, 2]) @ H[:, 0])


def warp(R, r, tau):
    """Capture at the frame numbers tau (fractions allowed)."""
    i = np.clip(tau.astype(int), 0, len(R) - 2); w = tau - i; d = rexp(rlog(np.einsum("tbij,tbkj->tbik", R[i + 1], R[i])) * w[:, None, None]) if False else np.einsum("tbij,tbjk->tbik", rexp(rlog(np.einsum("tbij,tbkj->tbik", R[i + 1], R[i])) * w[:, None, None]), R[i])
    return d, r[i] * (1 - w[:, None]) + r[i + 1] * w[:, None]


def table(): return json.load(open(os.path.join(CACHE, "handle_wheel.json")))


def legs_t(B, R, r, an, fr, slack=.997):
    """Feet at given places and turns in every frame; the pelvis comes down where a leg would be too short, without a jerk."""
    J = B.J; r = r.copy(); need = np.zeros(len(R)); l = lambda k: (np.linalg.norm(J[BI["shin." + k]] - J[BI["thigh." + k]]) + np.linalg.norm(J[BI["foot." + k]] - J[BI["shin." + k]])) * slack
    for t in range(len(R)):
        P = fk(J, R[t], r[t])
        for k in "LR": h = P[BI["thigh." + k]]; hor = np.hypot(h[0] - an[k][t][0], h[2] - an[k][t][2]); need[t] = min(need[t], an[k][t][1] + np.sqrt(max(0, l(k) ** 2 - hor ** 2)) - h[1])
    r[:, 1] += gaussian_filter1d(-maximum_filter1d(-need, 7, mode="nearest"), 2.5, mode="nearest")
    for t in range(len(R)):
        P = fk(J, R[t], r[t])
        for k in "LR": leg_ik(J, R[t], P, k, an[k][t]); R[t][BI["foot." + k]] = R[t][BI["toe." + k]] = fr[k][t]
    return R, r


def knees(B, R, r, out=.30, own=0.):
    """Turns each leg about the line from hip to ankle so that the knee points over the foot, `out` (rad) outward: the solver keeps the way the knee had in the capture. own: share of that kept."""
    J = B.J
    for t in range(len(R)):
        P = fk(J, R[t], r[t]); pv = R[t][0] @ [0, 0, 1.]; yaw = np.arctan2(pv[0], pv[2])
        for k, sg in (("L", 1), ("R", -1)):
            h, n, f = (P[BI[b + k]] for b in ("thigh.", "shin.", "foot.")); ax = unit3(f - h); pr = lambda v: v - ax * (v @ ax); a = pr(n - h); w = pr(np.array([np.sin(yaw + sg * out), 0, np.cos(yaw + sg * out)]))
            if np.linalg.norm(a) > .004:
                M = rot(ax, np.arctan2(np.cross(a, w) @ ax, a @ w) * (1 - own))
                for b in ("thigh.", "shin."): R[t][BI[b + k]] = M @ R[t][BI[b + k]]
                n = h + M @ (n - h)
            for b, u, v in (("thigh.", h, n), ("shin.", n, f)):   # the front of the bone the same way: a leg that is nearly straight has no knee to go by
                e = unit3(v - u); c = lambda q: q - e * (q @ e); fr_ = c(R[t][BI[b + k]] @ [0, 0, 1.]); R[t][BI[b + k]] = rot(e, np.arctan2(np.cross(fr_, c(w)) @ e, fr_ @ c(w)) * (1 - own)) @ R[t][BI[b + k]]
    return R, r


def closer(B, R, r, H, most=.20, spare=.03):
    """Where the arms are too short the hips go to the part, the feet stay: a small man steps in with his weight before he bends. spare: arm left over (m), for men of another size and for the way from clip to clip. H: side -> frames of (grip, bar, palm), or one for all."""
    J = B.J; T = len(R); at = lambda k, t: H[k][t] if isinstance(H[k], list) else H[k]; P0 = fk_all(J, R, r); an = {k: P0[:, BI["foot." + k]].copy() for k in "LR"}; fr = {k: R[:, BI["foot." + k]].copy() for k in "LR"}; go = np.zeros((T, 3))
    for _ in range(8):
        need = np.zeros((T, 3))
        tt = sorted({*range(0, T, 3), T - 1})
        for t in tt:
            P = fk(J, R[t], r[t] + go[t])
            for k, sg in (("L", 1), ("R", -1)):
                if k not in H or B.idle(k, t): continue
                g, b, p = at(k, t); w = np.asarray(g) - P[BI["uparm." + k]]; g = g + w / np.linalg.norm(w) * spare; m = arm_ik(J, R[t].copy(), P, k, g, b, p, np.array([sg * .8, -.6, -.35])); d = (np.asarray(g) - P[BI["uparm." + k]]) * [1, 0, 1]
                if m > np.linalg.norm(need[t]): need[t] = d / max(np.linalg.norm(d), 1e-6) * m
        need = np.stack([np.interp(np.arange(T), tt, need[tt, q]) for q in range(3)], 1)   # every third picture is enough
        if np.linalg.norm(need, axis=1).max() < .002: break
        go = go + (np.stack([gaussian_filter1d(need[:, q], 3., mode="nearest") for q in range(3)], 1) if getattr(B, "once", False) else smooth_loop(need, 3.)) * 1.1; go = go * np.minimum(1, most / np.maximum(np.linalg.norm(go, axis=1), 1e-6))[:, None]
    if not go.any(): return R, r
    return legs_t(B, R, r + go, an, fr)
SOFT = .02   # a load held against the body presses the clothes in so far (m); head and neck give way to nothing. The clash list allows 3 cm and 1 cm
HARD = ("head", "neck", "neck2", "pelvis", "spine1", "spine2", "spine3", "spine4", "clav.L", "clav.R")
LEGS_ = ("thigh.L", "thigh.R")   # looked after by the solver too (a man at the wheel had his thigh 5 to 6 cm in the tyre), but the build does not stop for them
def inside(B, R, r, part, own=None):
    """How deep (m) head, neck and trunk are in the part, frame by frame; below 0 they are clear of it (the trunk may be SOFT deeper). part(t, X) -> distance of the points X from its surface."""
    if getattr(B, "hard", None) is None: B.hard = np.where(np.isin(np.asarray(B.W).argmax(1), [BI[b] for b in HARD + LEGS_]))[0][::3]; B.give = np.where(np.isin(np.asarray(B.W).argmax(1)[B.hard], [BI[b] for b in ("head", "neck", "neck2")]), 0., SOFT); B.thigh = np.isin(np.asarray(B.W).argmax(1)[B.hard], [BI[b] for b in LEGS_]); B.give[B.thigh] = .03   # as much as the clash list allows
    V, W = B.V[B.hard], np.asarray(B.W)[B.hard]; d = [part(t, skin(V, W, B.J, R[t], fk(B.J, R[t], r[t]))) + B.give for t in range(len(R))]; B.above = np.array([-q[~B.thigh].min() for q in d]); return np.array([-q.min() for q in d])   # `above`: without the thighs
def worst(B, R, r, hands, n=4):
    J = B.J; e = []
    for t in range(len(R)):
        P = fk(J, R[t], r[t])
        for h in hands(t): i = BI["hand." + h[0]]; e.append((round(float(np.linalg.norm(P[i] + R[t][i] @ (hand_frame(J, h[0])[1] - J[i]) - h[1])), 3), t - PAD, h[0]))
    return sorted(e, reverse=True)[::3][:n]
def solid_of(B, name, F, ix=None): return Solid(name=name, cache=CACHE, M=np.array([F[i]["m"] for i in (range(len(F)) if ix is None else ix)]).reshape(-1, 3, 4))
def own_arms(B, R, r):
    """Shortest way (m) from the lower arms, elbow to the last third, to the line from the hips to the shoulders, frame by frame."""
    P = fk_all(B.J, R, r); q = lambda b: P[:, BI[b]]; lo = (q("thigh.L") + q("thigh.R")) / 2; hi = (q("uparm.L") + q("uparm.R")) / 2; hi = hi + (lo - hi) * .15; ax = hi - lo; out = np.full(len(R), 9.)
    for k in "LR":
        e, w = q("forea." + k), q("hand." + k)
        for u in np.linspace(0, .67, 6): p = e + (w - e) * u; v = np.clip(((p - lo) * ax).sum(1) / (ax * ax).sum(1), 0, 1); out = np.minimum(out, np.linalg.norm(p - lo - ax * v[:, None], axis=1))
    return out
def keep_out(B, R, r, solve, solid, gap=.015, most=9, loop=False, own=None):
    """A man does not put his face through what he lifts. solve(R, r) brings the palms to the grips; where head, neck or chest then come nearer to the part than
    `gap` (cloth and air) his hips go back from it, the feet stay (up to 15 cm), and if that is not enough he straightens his back; the hands are solved anew each time. The best try counts.
    own: so far (m) his lower arms stay from the middle of his own trunk, by the same means."""
    T = len(R); R0, r0 = R, r; J = B.J; P0 = fk_all(J, R, r); an = {k: P0[:, BI["foot." + k]].copy() for k in "LR"}; fr = {k: R[:, BI["foot." + k]].copy() for k in "LR"}; back = np.zeros(T); off = np.zeros(T); best = None; had = len(B.misses)
    c = solid.middle(T); d = (P0[:, 0] - c) * [1, 0, 1]; d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]; d = np.stack([gaussian_filter1d(d[:, q], 4., mode="nearest") for q in range(3)], 1); B.once = not loop; soft = lambda q: gaussian_filter1d(maximum_filter1d(q, 9, mode="nearest"), 3., mode="nearest")
    for i in range(most):
        Q, q = (spine_pitch_t(R0, -back) if back.any() else R0.copy()), r0 + d * off[:, None]
        if off.any(): Q, q = legs_t(B, Q, q, an, fr)
        R, r = solve(Q, q); e = inside(B, R, r, solid) + gap; e = e if own is None else np.maximum(e, own - own_arms(B, R, r)); u_ = B.above + gap; m = max(B.misses[had:] or [0]); del B.misses[had:]; c = max(u_.max(), 0) + .5 * max(e.max(), 0) + 5 * max(0, m - .004) + .0002 * back.max()
        if best is None or c < best[0]: best = (c, R, r, m, e.max() - gap, back.max(), off.max())
        print("    try %d: nearest %.3f at %d, miss %.3f, hips back %.3f, trunk up %.0f" % (i, gap - e.max(), e.argmax(), m, off.max(), back.max()), flush=True)
        if e.max() < .003 and m < .01: break
        w = soft(np.maximum(e, 0)); full = np.clip((off - .11) / .04, 0, 1); off = np.minimum(.15, off + (1.2 if i < 2 else 2.4) * w); back = np.minimum(55, back + soft(np.maximum(u_, 0)) * 260 * full)   # a thigh in the part is no reason to straighten the back
        if loop: off[:] = off.max(); back[:] = back.max()
    B.once = False; print("  kept out: nearest %.3f m, hips back %.3f, trunk up %.0f deg, miss %.3f" % (-best[4], best[6], best[5], best[3])); B.miss = best[3]; B.misses.append(best[3]); return best[1], best[2]
def head_back(B, R, r, solid, loop=False, gap=.006, most=26., again=True):
    """After everything else, the look at the work included: whose face or neck is still in the part, or nearly, holds his head away from it, as far as it
    takes and no farther than `most` degrees; the hands and the trunk are not touched."""
    inside(B, R[:1], r[:1], solid); H = B.hard[B.give == 0]; V, W = B.V[H], np.asarray(B.W)[H]; T = len(R); ax, an = np.zeros((T, 3)), np.zeros(T)
    def turned(t, w): G = R[t].copy(); [G.__setitem__(BI[b], rexp(w * k) @ G[BI[b]]) for b, k in (("neck", .3), ("neck2", .65), ("head", 1.))]; return G
    near = lambda t, G: solid(t, skin(V, W, B.J, G, fk(B.J, G, r[t])))
    for t in range(T):
        d = near(t, R[t])
        if d.min() >= gap: continue
        P = fk(B.J, R[t], r[t]); x = skin(V, W, B.J, R[t], P)[d.argmin()]; g = np.array([solid(t, (x + e)[None])[0] - solid(t, (x - e)[None])[0] for e in np.eye(3) * .01]); a = np.cross(x - P[BI["neck"]], g); ax[t] = unit3(a)
        an[t] = next((q for q in np.arange(2., most + .1, 2.) if near(t, turned(t, ax[t] * np.radians(q))).min() >= gap), most)
    if not an.any(): return R
    mode = "wrap" if loop else "nearest"; f = lambda q, s: gaussian_filter1d(q, s, mode=mode); A = np.stack([f(ax[:, i] * an, 5.) for i in range(3)], 1); A /= np.maximum(np.linalg.norm(A, axis=1), 1e-9)[:, None]; k = f(maximum_filter1d(an, 7, mode=mode), 2.5)
    print("    head held back: up to %.0f deg in %d of %d frames" % (k.max(), (an > 0).sum(), T), flush=True); Q = np.stack([turned(t, A[t] * np.radians(k[t])) for t in range(T)]); return head_back(B, Q, r, solid, loop, gap, 8., False) if again else Q
def step(t, a, b, p0, p1, y0, y1, up=.075):
    """One step of a foot: place and yaw (deg) before and after, seconds a..b; leaves with the heel, lands flat. -> places (n,3), yaw (rad), pitch (rad)."""
    u = ramp(t, a, b); w = np.where((t > a) & (t < b), np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)), 0.)
    return np.asarray(p0, float) * (1 - u)[:, None] + np.asarray(p1, float) * u[:, None] + np.stack([0 * u, up * w ** 1.3, 0 * u], 1), np.radians(y0 + (y1 - y0) * u), np.radians(22) * w * (1 - u)


SPOKE_GRIP = ([(52, 68, 36), (54, 70, 38), (56, 70, 38), (58, 68, 36)], (20, 28, 24, 30))   # a fist round a spoke of 30 mm
def wheel_lift(B):
    """From rolling to the wheel on its hub, frame by frame along the shared table (world/stage/handling.ts, sampled by tools/men_handle.ts): he steps up to
    the wheel and turns, goes down with his knees, takes the load (short stop), lifts from the legs, slides it on, lets go. In the frame of the place the table gives him."""
    J = B.J; Tb = table(); F = Tb["frames"]; n = len(F); ph = Tb["phases"]; ix = np.clip(np.arange(-PAD, n + PAD), 0, n - 1); t = np.arange(-PAD, n + PAD) / FPS; T = len(ix); g = lambda f: np.array([f(F[i]) for i in ix], float)
    hub = g(lambda f: f["hub"]); mp = g(lambda f: f["man"]["p"]); my = g(lambda f: f["man"]["yaw"]); my = np.unwrap(my); (r0, r1), (l0, l1), (s0, s1), (e0, e1) = (ph[k] for k in ("regrip", "lift", "seat", "release")); held = l0 + .47 * (l1 - l0); z_hub = Tb["hub"][1]
    R, r = B.cm("115_08"); R, r = yaw_fix(R, r, R[0, 0] @ [0, 0, 1.]); r = r - r[0] * [1, 0, 1]
    tau = track(t, [(.36 * r1, 19.), (r1 - .15, 35.), (l0 + .20, 35.6), (held, 36.6), (l1 - .05, 46.5), (s0 + .2, 47.), (s1, 47.6), (e0 + .1, 47.8), (e1 + .1, 49.)])
    # the crouch of the recording takes 0.3 s: he goes down evenly from the first step to the grip instead
    f_ = np.linspace(19., 35., 65); y_ = np.minimum.accumulate(np.interp(f_, np.arange(len(r)), r[:, 1])) - 1e-5 * np.arange(65); k_ = ramp(t, .30 * r1, r1 - .05); mid = (t > .30 * r1) & (t < r1 - .05); tau[mid] = np.interp(-(y_[0] + (y_[-1] - y_[0]) * k_[mid]), -y_, f_); tau = np.maximum.accumulate(tau); R, r = warp(R, r, tau)
    r[:, 1] -= track(t, [(0., .05), (r1, .02), (held, .02), (l1, .245), (s1, .265), (e1, .23)])                                        # stays in his knees while he holds the wheel up
    r[:, 2] += track(t, [(0., .0), (.40 * r1, -.03), (.62 * r1, -.17), (.80 * r1, -.16), (r1, -.05), (l0 + .1, -.05), (held, -.08), (l1, -.05), (s0 + .1, -.05), (s1, .0), (e1, .0)])       # leans back into the load, then follows the wheel on
    r[:, 0] += track(t, [(l0, 0.), (held, .012), (l1, -.006), (s1, 0.)])
    R = spine_pitch_t(R, track(t, [(.1, 0.), (.65 * r1, -30.), (held, -25.), (l1, -4.), (e1, 0.)]))
    # feet in the place's own frame: left foot, then right, one step each while he turns; then they stand
    q = np.array([[np.cos(my[0]), 0, np.sin(my[0])], [0, 1, 0], [-np.sin(my[0]), 0, np.cos(my[0])]]); from_ = lambda x, z: mp[0] * [1, 0, 1] + q @ [x, 0, z]; h_ = J[BI["foot.L"]][1] + SOLE
    f0 = {"L": from_(.10, .16), "R": from_(-.10, -.16)}; f1 = {"L": np.array([.21, 0, .10]), "R": np.array([-.21, 0, -.10])}; when = {"L": (.02, .40 * r1), "R": (.35 * r1, .74 * r1)}; yaw1 = {"L": 20., "R": -24.}; an, fr = {}, {}
    for k in "LR":
        x, w, p = step(t, *when[k], f0[k], f1[k], np.degrees(my[0]) + (6 if k == "L" else -6), yaw1[k]); x[:, 1] += h_; an[k] = np.einsum("tij,tj->ti", rot((0, 1, 0), -my), x - mp * [1, 0, 1]); fr[k] = np.stack([rot((0, 1, 0), a - b) @ rot((1, 0, 0), c) for a, b, c in zip(w, my, p)])
    R, r = legs_t(B, R, r, an, fr); R, r = knees(B, R, r, .30); inv = rot((0, 1, 0), -my); loc = lambda v: np.einsum("tij,tj->ti", inv, v); hub_ = loc(hub - mp * [1, 0, 1])
    # hands: where the table has them, else on their way from and to the body
    Pb = fk_all(J, R, r)
    def hand(k, name, free0, free1):
        have = [F[i][name] or dict(p=[0, 0, 0], out=[0, -1, 0], fingers=[0, 0, 1], w=0) for i in ix]; w = np.array([h["w"] for h in have]); p, o, f = (np.array([h[c] for h in have], float) for c in ("p", "out", "fingers")); p, o, f = loc(p - mp * [1, 0, 1]), loc(o), loc(f); res = []; sg = 1 if k == "L" else -1
        for i in range(T):
            fp, fo, ff = free0 if t[i] < (l0 + l1) / 2 else free1; u = w[i]; fp = Pb[i, BI["uparm." + k]] + np.array([sg * .09, -.40, .10]) if t[i] < (l0 + l1) / 2 else fp; bow = np.sin(np.pi * u) * np.array([sg * .09, 0, -.03]) if 0 < u < 1 else 0
            if u == 0: po, ou, fi = np.array(fp, float), unit3(fo), unit3(ff)
            else: po, ou, fi = np.array(fp) * (1 - u) + p[i] * u + bow, unit3(unit3(fo) * (1 - u) + unit3(o[i]) * u), unit3(ff) * (1 - u) + unit3(f[i]) * u
            res.append((po + ou * .0135, across(J, k, fi, ou), ou))
        return res, w
    side = ("L", "left"), ("R", "right"); after = lambda sg: (np.array([sg * .13, z_hub + .10, .33]), (-sg * 1., -.35, .2), (-sg * .1, -.2, 1.)); H, W_ = {}, {}
    H["L"], W_["L"] = hand("L", "left", (np.array([.27, .80, .16]), (-.9, -.1, -.3), (-.05, -.9, .4)), after(1)); H["R"], W_["R"] = hand("R", "right", (np.array([-.27, .80, .16]), (.9, -.1, -.3), (.05, -.9, .4)), after(-1))
    off = {"L": ramp(t, r0 + .50 * (r1 - r0), r0 + .70 * (r1 - r0)), "R": ramp(t, r0 + .86 * (r1 - r0), r1 + .04)}; go = 1 - ramp(t, e0 - .02, e0 + .16); move = ramp(t, r0 + .68 * (r1 - r0), r0 + .77 * (r1 - r0))
    def hands(i):
        out = []
        for k, sg in (("L", 1), ("R", -1)):
            c = mixp(OPEN, SPOKE_GRIP, off[k][i] * go[i]) if k == "L" or move[i] >= 1 else mixp(TOP_GRIP, OPEN, move[i]); g_, b_, o_ = H[k][i]; q = ramp(t[i], r0 + .50 * (r1 - r0), r1) if k == "R" else 1.; out.append((k, g_, b_, o_, tuple(np.array([-1., .25, -.55]) * (1 - q) + np.array([sg * .55, -.35, -.9]) * q), c))
        return out
    def solve(R, r):
        H_ = {k: [] for k in "LR"}
        for i in range(T):
            for h in hands(i): H_[h[0]].append(h[1:4])
        R, r = closer(B, R, r, H_, .30, .01); R, r = knees(B, R, r, .30); B.fixed = True; R, r = B.reach(R, r, hands, lever=.5); B.fixed = False; return R, r
    B.loose = {k: W_[k] < .3 for k in "LR"}; B.hands = hands; solid = solid_of(B, "wheel", F, ix); R, r = keep_out(B, R, r, solve, solid); B.hands = B.loose = None; up = ramp(t, r0 + .5 * (r1 - r0), r1) * (1 - ramp(t, l1 - .1, s0 + .35))     # going down and lifting he looks over the tyre at the axle, not into it
    R = B.look(R, r, lambda i: (hub_[i] + [0, .1, 0]) * (1 - up[i]) + np.array([0, .62, 1.5]) * up[i], .55 + .25 * up.max()); s = slice(PAD, PAD + n); B.world = (mp[s], my[s])
    return R[s], r[s], dict(solid=solid.cut(s), part=hub_[s], phases={k: [round(a / Tb["seconds"], 4), round(b / Tb["seconds"], 4)] for k, (a, b) in ph.items()}, hits=[dict(phase=round((s1 - .06) / Tb["seconds"], 3), hand="R", kind="set", gain=0.)])


HUB_Y = .657   # lowest hub in the hall; higher ones only bend the arms more
NUT = np.array([0., HUB_Y, .40]); TYRE_AT = lambda deg: np.array([R_TREAD * np.cos(np.radians(deg)), HUB_Y + R_TREAD * np.sin(np.radians(deg)), .50])
KNEES = knees
CROUCH = {"L": (.155, .04, 16.), "R": (-.155, -.05, -18.)}   # feet before the wheel (x, z, turn in degrees): under his shoulders and nearly side by side. Until 26 December .42 m apart and .20 m one behind the other: near the lens a lunge (F85)
def stoop(B, trial="62_01", lo=110, hi=300, n=(110, 150), knees=.205, back=4, z=-.10):
    R, r = B.cut(trial, lo, hi, n); R = spine_pitch(R, back); R, r = B.plant(R, r, CROUCH); r = r + [0, -knees, z]; return KNEES(B, *B.legs(R, r))
def on_tyre(deg, wob=0.):
    a = np.radians(deg); o = np.array([-np.cos(a), -np.sin(a), 0]); return TYRE_AT(deg) + o * .0135 + [0, wob, 0], o
def on_axle():
    """The wheel as it stands before him at the end of `wheel_lift`, moved to where the clips at the nut have it."""
    F = table()["frames"][-1]; w = F["man"]["yaw"]; h = rot((0, 1, 0), -w) @ (np.array(F["hub"]) - np.array(F["man"]["p"]) * [1, 0, 1]); M = np.array(F["m"], float).reshape(3, 4).copy(); M[:, 3] += np.array([0, HUB_Y, .50]) - h; return M
def clear_of_wheel(B, R, r, hands, fixed):
    """His thighs and trunk stay out of the wheel he works at: hips back, the hands where they are."""
    s = Solid(name="wheel", cache=CACHE, M=on_axle()[None]); n = len(B.misses)
    def solve(R, r): B.fixed = fixed; R, r = B.reach(R, r, hands); B.fixed = False; return R, r
    R, r = keep_out(B, R, r, solve, s, loop=True); return R, r
def wheel_nut(B):
    """Fingers put the axle nut on and spin it; the left hand lies on the tyre."""
    R, r = stoop(B); T = len(R); ph = np.arange(T) / T; J = B.J; g, o = on_tyre(52)
    # feels for the thread with a small turn to and fro, then five times a third of a turn: closes his fingers, turns, opens them, goes back (a wrist turns no farther). The nut goes on only while he holds it, one whole turn over the clip (estimates)
    q = np.clip((ph - .30) / .70, 0, 1) * 5; c = q % 1.; go = np.where(c < .55, .5 - .5 * np.cos(np.pi * np.clip(c / .55, 0, 1)), .5 + .5 * np.cos(np.pi * np.clip((c - .55) / .45, 0, 1))); tw = np.where(ph < .30, .12 * np.sin(2 * np.pi * ph / .30), go); hold = np.where((ph >= .30) & (c > .55), np.cos(np.pi * np.clip((c - .55) / .45, 0, 1)) ** 2, 1.)
    tw, hold = smooth_loop(tw, .8), smooth_loop(hold, .8); a_ = np.radians(-30 + 72 * tw); on = np.concatenate([[0.], np.cumsum(np.where(c[1:] < .55, np.maximum(np.diff(go), 0), 0) * (ph[1:] > .30))]); on = on / on[-1] * 2 * np.pi; inn = .005 * (.5 + .5 * np.cos(2 * np.pi * ph))
    def hands(t): a = a_[t]; ou = rot((0, 0, 1), a) @ np.array([.35, .90, .15]); return [("R", NUT + [0, 0, -.060 - inn[t]] - ou * (.012 + .012 * (1 - hold[t])), across(J, "R", (0, -.12, 1.), ou), ou, (-1., -.7, -.45), "part"), ("L", g, across(J, "L", (-.2, .1, 1.), o), o, (1, -.1, -.5), TOP_GRIP)]
    R, r = clear_of_wheel(B, R, r, hands, True); R = B.look(R, r, NUT, .6); return R, r, dict(nut=NUT, frame=np.stack([rot((0, 0, 1), w) for w in on]), at=NUT - inn[:, None] * [0, 0, 1.4], part=np.broadcast_to([0, HUB_Y, .50], (T, 3)), hits=[dict(phase=.30, hand="R", kind="set", gain=-9.)])
def wheel_wrench(B):
    R, r = stoop(B); T = len(R); J = B.J; g, o = on_tyre(52); ph = np.arange(T) / T; amps = [1, .95, 1.05, .9, 1.]; st, at = strokes(ph, amps); ang = smooth_loop(np.radians(22 - 54 * st), 1.0); x = np.stack([-np.cos(ang), np.sin(ang), np.full(T, -.22)], 1); x /= np.linalg.norm(x, axis=1)[:, None]; nut = NUT + [0, 0, -.02]
    def hands(t): v = x[t]; return [("R", nut + v * .285, -v, (0, -.55, 1.), (-1, -.7, -.45), "wrench"), ("L", g, across(J, "L", (-.2, .1, 1.), o), o, (1, -.1, -.5), TOP_GRIP)]
    B.turned = None; R, r = clear_of_wheel(B, R, r, hands, False); R = B.look(R, r, nut, .55); return R, r, dict(nut=nut, shaft=x, tool="wrench", part=np.broadcast_to([0, HUB_Y, .50], (T, 3)), hits=[dict(phase=round((i + .04) / 5, 3), hand="R", kind="wrench", gain=round(-1. * (i % 2), 1)) for i in range(5)] + [dict(phase=round(2.40 / 5, 3), hand="R", kind="tighten", gain=0.)])


def wheel_pocket(B, nut, wr):
    """Between nut and wrench: the hand goes from the hub to the hip pocket (wheel_fetch), and comes back with the wrench (wheel_draw). Played backwards it takes the nut out and puts the wrench away. That the wrench is carried in the hip pocket is an estimate."""
    J = B.J; (Rn, rn, _), (Rw, rw, dw) = nut, wr; R1, r1 = Rn[:1].copy(), rn[:1].copy(); P = fk(J, R1[0], r1[0]); q = R1[0][0]; at = P[0] + q @ np.array([-.155, .015, -.13]); o = q @ np.array([.55, 0, .85]); f = q @ np.array([.12, -1., .10]); pole = q @ np.array([-.75, .15, -1.])
    B.fixed = True; Rp, rp = B.reach(np.repeat(R1, 2, 0), np.repeat(r1, 2, 0), lambda t: [("R", at, across(J, "R", f, o), o, pole, "wrench")], it=0); B.fixed = False; Rp, rp = Rp[0], rp[0]; Rp[BI["head"]] = Rn[0][BI["head"]]; arm = [i for i, b in enumerate(BONES) if b.endswith(".R") and not b.startswith(("thigh", "shin", "foot", "toe"))]
    def way(a, ra, b, rb, n=15):
        u = np.linspace(0, 1, n); u = u * u * (3 - 2 * u); v = rlog(np.einsum("bij,bkj->bik", b, a)); out = np.stack([rexp(v * w) @ a for w in u]); r_ = ra + (rb - ra) * u[:, None]; swing = np.sin(np.pi * u)   # round the hip, not through it
        for t in range(n):
            M = rot((0, 0, 1), -.32 * swing[t])
            for i in arm: out[t][i] = M @ out[t][i]
        return out, r_
    Rf, rf = way(Rn[0], rn[0], Rp, rp); Rd, rd = way(Rp, rp, Rw[0], rw[0]); T = len(Rd); h = BI["hand.R"]; x = dw["shaft"]; a = np.cross(x, np.roll(x, -4, 0)); a *= np.sign(a @ a[np.argmax(np.linalg.norm(a, axis=1))])[:, None]; a = a.sum(0); a *= np.sign(a[1] + 1e-6); k = unit3(a - x[0] * (x[0] @ a)); M = np.stack([x[0], np.cross(k, x[0]), k], 1)
    H = np.array([fk(J, Rd[t], rd[t])[h] for t in range(T)]); own = Rw[0][h].T; F = np.einsum("tij,jk->tik", Rd[:, h], own @ M); A = H + np.einsum("tij,j->ti", Rd[:, h], own @ (dw["nut"] - fk(J, Rw[0], rw[0])[h])); part = np.broadcast_to([0, HUB_Y, .50], (T, 3))
    return (Rf, rf, dict(nut=NUT, part=part)), (Rd, rd, dict(nut=dw["nut"], frame=F, at=A, part=part, hits=[dict(phase=.96, hand="R", kind="set", gain=-6.)]))


def mirrored(R, r, d):
    """The same clip for the other side of the car: left and right change places."""
    M = np.diag([-1., 1, 1]); sw = [BI[b[:-1] + {"L": "R", "R": "L"}[b[-1]]] if b[-2:] in (".L", ".R") else i for i, b in enumerate(BONES)]; q = dict(d)
    for k in ("part",): q[k] = d[k] * [-1, 1, 1]
    if "solid" in d: q["solid"] = d["solid"].flip()
    q["hits"] = [dict(h, hand={"L": "R", "R": "L"}[h["hand"]]) for h in d.get("hits", [])]; return np.einsum("ij,tbjk,kl->tbil", M, R[:, sw], M), r * [-1, 1, 1], q


ROLL_AT = np.array([-.33, R_TREAD, .50])   # hub of the rolling wheel seen from the man: at his right, a little ahead; it rolls the way he walks
TOP_GRIP = ([(24, 30, 14), (26, 32, 15), (28, 34, 16), (30, 36, 18)], (4, 10, 12, 20))   # palm on the round of the tread
def wheel_roll(B, name, slow=1.18, stoop=17):
    """Walks beside the wheel, right palm on the tread: it goes forward with the wheel and slips back, once each step of the left foot."""
    z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); J = B.J; R0, r0 = z["walk_R"], z["walk_root"]; n = int(round(len(R0) * slow)); tm = np.arange(n) / n * len(R0); W = len(R0); Rl = np.concatenate([R0, R0[:2]]); rl = np.concatenate([r0, r0[:2]]); R, r = warp(Rl, rl, tm); v = float(z["walk_speed"]) / slow; ph = np.arange(n) / n; an = {k: fk_all(J, R, r)[:, BI["foot." + k]] for k in "LR"}; ft = {k: R[:, BI["foot." + k]].copy() for k in "LR"}
    r = r - [0, .055, .03]; R = spine_pitch(R, stoop, (.4, .6, .8, 1, 1, .6, .3, .1))
    for i, q in enumerate((.1, .4, .7, 1, 1, .5, .2, 0)): R[:, i] = rot((0, 0, 1), np.radians(-7) * q) @ R[:, i]   # leans over to the wheel
    for t in range(n):
        P = fk(J, R[t], r[t])
        for k in "LR": leg_ik(J, R[t], P, k, an[k][t]); R[t][BI["foot." + k]] = ft[k][t]
    push = .045 * np.sin(2 * np.pi * ph) + .012 * np.sin(4 * np.pi * ph)
    def hand(t): a = push[t] / R_TREAD; g = ROLL_AT + R_TREAD * np.array([0, np.cos(a), np.sin(a)]); pm = (0, -np.cos(a), -np.sin(a) - .10); return [("R", g, across(J, "R", (.15, 0, 1.), pm), pm, (-.8, .1, -1.), TOP_GRIP)]
    B.fixed = True; R, r = B.reach(R, r, hand); B.fixed = False; R = B.look(R, r, np.array([-.25, .3, 2.2]), .5); return R, r, dict(speed=v, part=np.broadcast_to(ROLL_AT, (n, 3)))


def wheel_hold(B):
    """Waits for the car with the wheel at his hand: the weight on both feet, the palm on the tread, he looks at what comes and shifts a little."""
    J = B.J; R, r = B.cut("40_10", 0, 128, (90, 118), 12, 0); R = spine_pitch(R, 9, (.4, .6, .8, 1, 1, .6, .3, .1)); R, r = B.plant(R, r, {"L": (.12, .03, 10), "R": (-.11, -.05, -14)}); T = len(R); ph = np.arange(T) / T
    for i, q in enumerate((.1, .4, .7, 1, 1, .5, .2, 0)): R[:, i] = rot((0, 0, 1), np.radians(-7) * q) @ R[:, i]
    sway = np.sin(2 * np.pi * ph); r = r - [0, .035, .02] + np.stack([.050 * sway, -.016 * sway ** 2, .010 * np.sin(4 * np.pi * ph)], 1); R[:, 0] = rot((0, 0, 1), np.radians(-4.5) * sway) @ R[:, 0]; R, r = B.legs(R, r); R = B.hang(R, r, "L")
    def hand(t): a = .006 * np.sin(2 * np.pi * ph[t]) / R_TREAD; pm = (0, -np.cos(a), -np.sin(a) - .10); return [("R", ROLL_AT + R_TREAD * np.array([0, np.cos(a), np.sin(a)]), across(J, "R", (.15, 0, 1.), pm), pm, (-.8, .1, -1.), TOP_GRIP)]
    B.fixed = True; R, r = B.reach(R, r, hand); B.fixed = False
    down = ramp(ph, .52, .62) * (1 - ramp(ph, .80, .90)); return eyes_on(R, r, J, lambda i: np.array([-1.05, .95, 2.6]) * (1 - down[i]) + np.array([-1.0, .70, 1.0]) * down[i]), r, dict(part=np.broadcast_to(ROLL_AT, (T, 3)))


def eyes_on(R, r, J, at, low=12., most=(55., 30.)):
    """Head and neck turned so that he looks at `at(i)`, his eyes `low` degrees below the way the face points; neck and head each take a half. For a man who looks ahead: `Body.look` reckons with eyes
    lowered by 37 degrees, right for one who bends over his work, and put the face of a waiting man up to the ceiling."""
    for t in range(len(R)):
        P = fk(J, R[t], r[t]); yaw0 = np.arctan2(R[t][BI["pelvis"]][0, 2], R[t][BI["pelvis"]][2, 2]); v = np.asarray(at(t), float) - P[BI["head"]] - [0, .10, .08]; yaw = np.arctan2(v[0], v[2]) - yaw0; yaw = np.clip((yaw + np.pi) % (2 * np.pi) - np.pi, *np.radians([-most[0], most[0]])); pit = np.clip(np.arctan2(-v[1], np.hypot(v[0], v[2])) - np.radians(low), *np.radians([-10, most[1]]))
        want = rot((0, 1, 0), yaw0 + yaw) @ rot((1, 0, 0), pit); q = rlog((want @ R[t][BI["head"]].T)[None])[0]; n1, n2 = R[t][BI["neck"]].copy(), R[t][BI["neck2"]].copy(); R[t][BI["neck"]] = rexp(q * .3) @ n1; R[t][BI["neck2"]] = rexp(q * .65) @ n2; R[t][BI["head"]] = want
    return R


def spine_pitch_t(R, deg):
    """Trunk bent on (+) or straightened (-) by so many degrees, frame by frame."""
    return np.concatenate([spine_pitch(R[i:i + 1].copy(), float(d), (.0, .3, .6, .9, 1, .9, .8, .7)) for i, d in enumerate(deg)])


def fingersto(bar, palm, k):
    """Sign of the fist axis so that the fingers point away from the man (to the car, +z)."""
    return bar if k == "L" else -bar


def torus(c, r=R_TREAD - TYRE / 2, q=TYRE / 2, n=48, m=10, side=False):
    a, b = np.meshgrid(np.arange(n) * 2 * np.pi / n, np.arange(m) * 2 * np.pi / m, indexing="ij"); V = np.stack([(r + q * np.cos(b)) * np.cos(a), (r + q * np.cos(b)) * np.sin(a), q * np.sin(b)], -1).reshape(-1, 3); V = (V[:, [2, 1, 0]] if side else V) + c
    i = lambda x, y: (x % n) * m + y % m; F = [f for x in range(n) for y in range(m) for f in ((i(x, y), i(x + 1, y), i(x + 1, y + 1)), (i(x, y), i(x + 1, y + 1), i(x, y + 1)))]; return V, np.array(F, np.int32)


def report(B, R, r, d):
    J = B.J; P = fk_all(J, R, r); side = np.einsum("tij,j->ti", R[:, 0], [1., 0, 0]); gap_ = ((P[:, BI["shin.L"]] - P[:, BI["shin.R"]]) * side).sum(1); print("knees apart, least %.2f" % gap_.min(), "CROSSED" if gap_.min() < .07 else ""); g = lambda M, v: np.einsum("tij,j->ti", M, v); deg = lambda u, v: np.degrees(np.arccos(np.clip((u * v).sum(1) / np.linalg.norm(u, axis=1) / np.linalg.norm(v, axis=1), -1, 1)))
    for k in "LR": w = deg(g(R[:, BI["hand." + k]], J[BI["f31." + k]] - J[BI["hand." + k]]), P[:, BI["hand." + k]] - P[:, BI["foreb." + k]]); e = deg(P[:, BI["forea." + k]] - P[:, BI["uparm." + k]], P[:, BI["hand." + k]] - P[:, BI["forea." + k]]); print(k, "wrist bend every 10th frame", w[::10].astype(int), "elbow", e[::10].astype(int))
    tn = np.degrees(np.linalg.norm(rlog(np.einsum("tbij,tbkj->tbik", R[1:], R[:-1])), axis=2)); w = np.argsort(-tn.max(1))[:5]; print("quickest turns", [(int(i), BONES[tn[i].argmax()], int(tn[i].max())) for i in w])
    print("pelvis", P[::10, 0, 1].round(2), "head y", P[::10, BI["head"], 1].round(2), "head z - wheel z", (P[:, BI["head"], 2] - d["part"][:, 2])[::10].round(2))


def slab(q, h=.045):
    """A flat part drawn as a plate: its four corners in the middle plane."""
    q = np.asarray(q, float); n = unit3(np.cross(q[1] - q[0], q[3] - q[0])) * h; return np.concatenate([q - n, q + n]), np.array([[0, 1, 2], [0, 2, 3], [6, 5, 4], [7, 6, 4], *[x for i in range(4) for x in ([i, i + 4, (i + 1) % 4], [(i + 1) % 4, i + 4, (i + 1) % 4 + 4])]])
def look(path, B, d, yaws=(-.9, 1.9), n=10, side=False):
    P = []; T = len(d["R"])
    for row, yaw in enumerate(yaws):
        M = rot((0, 1, 0), yaw)
        for i, t in enumerate(np.linspace(0, T - 1, n).astype(int)):
            o = np.array([(i - (n - 1) / 2) * 1.15, -row * 2., 0]); V = skin(B.V, B.W, B.J, d["R"][t], fk(B.J, d["R"][t], d["root"][t])); P.append((V @ M.T + o, tri_fan(mh_base()["F"]), (.42, .3, .22))); W_, F_ = slab(d["box"][t]) if "box" in d else torus(d["part"][t], side=side); P.append((W_ @ M.T + o, F_, (.10, .10, .11)))
    h = 2. * len(yaws); preview(path, P, (0, 1.9 - h / 2, 40), (0, 1.9 - h / 2, 0), fov=float(np.degrees(2 * np.arctan(h / 2 / 40))), W=2000, H=int(2000 * h / (1.15 * n + .4)), ss=2, nao=3)


# ---- the finished car of 1913, pushed out by two men (PUSH in world/stage/handling.ts): places and grips in the car's frame
PUSHERS = [dict(at=(.8, -.25), turn=-.2, R=((.3665, 1.3107, -.077), (0, -.6428, .766), (-.8693, .3785, .3176), "RIM")),
           dict(at=(0., -2.03), turn=0., L=((.16, .728, -1.341), (0, -.7071, .7071), (-.1, .7036, .7036), "EDGE"), R=((-.16, .728, -1.341), (0, -.7071, .7071), (.1, .7036, .7036), "EDGE"))]
FLAT = ([(6, 10, 6), (6, 10, 6), (8, 12, 8), (10, 14, 10)], (2, 6, 8, 24)); EDGE = ([(26, 24, 12), (26, 26, 14), (28, 28, 14), (30, 30, 16)], (4, 8, 10, 30)); RIM = ([(46, 62, 34), (48, 64, 36), (50, 64, 36), (52, 62, 34)], (18, 26, 22, 40))
def push_car(B, name, who, walks):
    """Leans into the car: the hips behind the hands, arms nearly straight, the back leg driving. The man at the side goes the car's way and turns his chest to it."""
    J = B.J; q = PUSHERS[who]; tn = q["turn"]; own = rot((0, 1, 0), -tn); go = own @ [0, 0, 1.]; rear = who == 1; bend, drop, back = (56, .085 if walks else .125, -.27) if rear else (17, .05, -.06)
    if walks:
        z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); R0, r0 = z["walk_R"], z["walk_root"]; slow = 1.30 if rear else 1.22; n = int(round(len(R0) * slow)); tm = np.arange(n) / n * len(R0); R, r = warp(np.concatenate([R0, R0[:2]]), np.concatenate([r0, r0[:2]]), tm); v = float(z["walk_speed"]) / slow
        yaw = rot((0, 1, 0), np.arctan2(go[0], go[2])); R = np.einsum("ij,tbjk->tbik", yaw, R); r = r @ yaw.T; P = fk_all(J, R, r); an = {k: P[:, BI["foot." + k]] + go * (back * .55) for k in "LR"}; ft = {k: R[:, BI["foot." + k]].copy() for k in "LR"}
    else:
        R, r = B.cut("18_08", 70, 290, (100, 150), 12, 0); R, r = B.plant(R, r, {"L": (.12, .16 + back * .3, 8), "R": (-.13, -.36 + back * .5, -14)} if rear else {"L": (.10, .16, 0), "R": (-.10, -.24, -22)}); n = len(R); v = 0.; P = fk_all(J, R, r); an = {k: P[:, BI["foot." + k]].copy() for k in "LR"}; ft = {k: R[:, BI["foot." + k]].copy() for k in "LR"}
    R = spine_pitch(R, bend, (.72, .86, .94, 1, 1, .62, .3, .1)); r = r - [0, drop, 0] + go * back
    if not rear:
        for i, w in enumerate((.15, .4, .7, .9, 1, 1, 1, 1)): R[:, i] = rot((0, 1, 0), -np.arctan2(go[0], go[2]) * w) @ R[:, i]
    for t in range(n):
        P = fk(J, R[t], r[t])
        for k in "LR": leg_ik(J, R[t], P, k, an[k][t]); R[t][BI["foot." + k]] = ft[k][t]
    if rear and not walks: R, r = legs_t(B, R, r + [0, .14, 0], an, ft)   # as high as he will walk: the car starts without a jump in his hips
    if rear: R, r = knees(B, R, r, .12)
    pose = dict(FLAT=FLAT, EDGE=EDGE, RIM=RIM); H = []
    for k, sg in (("L", 1), ("R", -1)):
        if k not in q: continue
        g, o, f, h = q[k]; g = own @ (np.array(g) - [q["at"][0], 0, q["at"][1]]); o, f = own @ np.array(o), own @ np.array(f); H.append((k, g + o * .0135, across(J, k, f, o), o, q.get("pole" + k, (sg * .8, -.6, -.35)), pose[h]))
    R, r = closer(B, R, r, {h[0]: h[1:4] for h in H})
    if rear: R, r = knees(B, R, r, .12)
    B.fixed = True; R, r = B.reach(R, r, lambda t: H, lever=.5); B.fixed = False; R = B.look(R, r, own @ np.array([0., .9 if rear else 1.1, 5.]), .55)
    return R, r, dict(speed=v, part=np.broadcast_to(own @ (np.array([0, .6, -.9]) - [q["at"][0], 0, q["at"][1]]), (n, 3)))


def clips(B, name):
    """name -> (R, root, dict): the wheel of 1914, op 33."""
    out = {}; out["wheel_roll_r"] = wheel_roll(B, name); print("  roll miss %.3f" % B.miss); B.miss = 0; out["wheel_lift_r"] = wheel_lift(B); print("  lift miss %.3f" % B.miss); B.miss = 0
    out["wheel_hold_r"] = wheel_hold(B); print("  hold miss %.3f" % B.miss); B.miss = 0
    for k in ("roll", "lift", "hold"): out["wheel_%s_l" % k] = mirrored(*out["wheel_%s_r" % k])
    for w, k in ((0, "side"), (1, "rear")):
        out["push_car_" + k] = push_car(B, name, w, True); out["push_car_%s_stand" % k] = push_car(B, name, w, False); print("  push %s miss %.3f" % (k, B.miss)); B.miss = 0
    out["wheel_nut"] = wheel_nut(B); print("  nut miss %.3f" % B.miss); B.miss = 0; out["wheel_wrench"] = wheel_wrench(B); print("  wrench miss %.3f" % B.miss, B.wrist); B.miss = 0
    out["wheel_fetch"], out["wheel_draw"] = wheel_pocket(B, out["wheel_nut"], out["wheel_wrench"]); print("  pocket miss %.3f" % B.miss); B.miss = 0; return out


def kept(B, m, name, make, module, tables):
    """The clips of one group, from the last run if neither its code nor its tables have changed since."""
    import hashlib, pickle
    here = os.path.dirname(os.path.abspath(__file__)); src = [os.path.join(here, x) for x in ("handle.py", "crowdclips.py", "solid.py", "fetch.py")] + ([module.__file__] if module else []) + [os.path.join(CACHE, "handle_%s.json" % t) for t in tables]
    read = lambda x: open(x, "rb").read().split(b"def kept(")[0] if x.endswith("handle.py") else open(x, "rb").read(); key = hashlib.sha256(b"".join(read(x) for x in src if os.path.exists(x))).hexdigest(); f = os.path.join(CACHE, "kept_%s_%s.pkl" % (m, name))
    if os.path.exists(f):
        k, C, misses = pickle.load(open(f, "rb"))
        if k == key: print("  %s: as before" % name); B.misses += misses; return C
    n = len(B.misses); C = make()
    for q, (R, r, d) in C.items():
        if "solid" in d: R = head_back(B, R, r, d["solid"], d.get("speed", 0) > 0 or "hold" in q); C[q] = R, r, d; d["deep"] = round(float(inside(B, R, r, d.pop("solid")).max()), 3)
    pickle.dump((key, C, B.misses[n:]), open(f, "wb")); return C


def add(m):
    """Puts the clips into the crowd's clip file of body m; everything else in it stays as it is."""
    import depth, fetch, crewclips, hoistclips, boardclips, wheelclips, kitclips
    V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.misses = []; C = {}
    for name, make, module, tables in (("wheel", lambda: wheelclips.all_(B, m), wheelclips, ("wheel",)), ("fetch", lambda: fetch.clips(B, m), fetch, ("fetch",)), ("crew", lambda: crewclips.crew_all(B, m), crewclips, ("crew",)), ("hoist", lambda: hoistclips.hoist_all(B), hoistclips, ("hoist", "crew")), ("board", lambda: boardclips.board_all(B, m), boardclips, ("board",)), ("kit", lambda: kitclips.kit_all(B), kitclips, ("kit",))): C.update(kept(B, m, name, make, module, tables))
    f = os.path.join(CACHE, "crowd_%s.npz" % m); g = os.path.join(CACHE, "clips_%s.json" % m); z = dict(np.load(f)); old = json.load(open(g)); [old.pop(q, None) for q in ("hoist_chain", "hoist_front")]
    depth.heads(B, C); bad = depth.measure(m, B, C); print("  head, neck and trunk, every point: %s" % (bad or "clear in all clips"), flush=True)
    if bad: sys.exit("body %s, inside the part" % m)
    for n, (R, r, d) in C.items():
        z[n + "_R"], z[n + "_root"], z[n + "_speed"] = R, r, np.float64(d.get("speed", 0.))
        for q in ("nut", "shaft", "frame", "at"):
            if q in d: z[n + "_" + q] = np.asarray(d[q])
        e = entry(dict(R=R, speed=d.get("speed", 0.), hits=d.get("hits", []))); old[n] = e
        if "phases" in d: e["phases"] = d["phases"]
        if d.get("speed", 0.) > 0: e["hits"] = heels(m, B, z, n)
    if max(B.misses) > .01: sys.exit("body %s, hands miss their grips by %s m" % (m, B.misses))   # nothing written
    np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); json.dump(old, open(g, "w"), indent=1)


if __name__ == "__main__" and sys.argv[1] == "add":
    for m in sys.argv[2:] or "ABCD": print("body", m); add(m)
    export()
elif __name__ == "__main__":
    m = sys.argv[1]; V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); C = clips(B, m)
    for k, (R, r, d) in C.items():
        if len(sys.argv) > 3 and not any(q in k for q in sys.argv[3].split(",")): continue
        print(k, len(R), "frames"); report(B, R, r, d); look(sys.argv[2] + "_%s.png" % k, B, dict(R=R, root=r, **d), side="roll" in k)
