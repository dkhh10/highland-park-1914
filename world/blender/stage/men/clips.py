"""Clips of the prototype: work (bolt with an open-end wrench on a chassis frame, both hands), walk,
push (loaded truck). Mocap gives trunk, legs and weight; hands are placed by IK on real objects."""
import sys
from motion import *
from scipy.ndimage import gaussian_filter1d
from men import MEN

SOLE = .026          # boot sole under the bare foot (m), estimate
FRAME_TOP = .635     # Model T frame top above the tyre plane (Page 1915 fig. 5, cars builder)
FRAME_HALF = .29


def hand_frame(J, s):
    """Rest frame of a hand: columns bar axis (index to little finger), fingers, palm (out of the palm); and the grip centre."""
    g = lambda b: J[BI[b + "." + s]]; k = g("f51") - g("f21"); f = g("f31") - g("hand"); f /= np.linalg.norm(f); k -= f * (k @ f); k /= np.linalg.norm(k); n = np.cross(k, f)
    # thumb side test: the thumb tip lies on the palm side
    n *= np.sign(n @ (g("f13") - g("f21")) + 1e-9); return np.stack([k, f, n], 1), g("f31") * .75 + g("f41") * .25


CURL = {  # degrees at the three joints of index..little, spread; thumb: (base curl, mid, tip, opposition)
    "relax": ([(16, 24, 12), (22, 30, 16), (28, 36, 18), (32, 40, 20)], (8, 12, 14, 18)),
    "grip": ([(62, 74, 38), (66, 78, 42), (70, 80, 44), (74, 80, 44)], (22, 30, 34, 42)),
    "tool": ([(48, 62, 34), (60, 74, 40), (66, 80, 44), (72, 82, 46)], (18, 18, 20, 38)),
    "rest": ([(28, 34, 16), (30, 34, 18), (34, 36, 20), (38, 38, 22)], (10, 16, 12, 24)),
}


def set_fingers(J, R, s, pose, jitter=0., seed=0):
    """Fingers relative to the hand's global rotation; R (nb,3,3) edited in place."""
    H, _ = hand_frame(J, s); k, f, n = H.T; Rh = R[BI["hand." + s]]; rng = np.random.default_rng(seed); c, th = CURL[pose]
    for i in range(2, 6):
        acc = np.eye(3); d0 = J[BI["f%d2.%s" % (i, s)]] - J[BI["f%d1.%s" % (i, s)]]
        for j in range(1, 4):
            d = (J[BI["f%d%d.%s" % (i, j + 1, s)]] - J[BI["f%d%d.%s" % (i, j, s)]]) if j < 3 else d3
            d3 = d; ax = np.cross(d / np.linalg.norm(d), n); a = np.radians(c[i - 2][j - 1] + jitter * rng.normal() * 6); acc = acc @ rot(ax, a); R[BI["f%d%d.%s" % (i, j, s)]] = Rh @ acc
    acc = rot(f, np.radians(th[3]) * (1 if s == "L" else -1) * np.sign(np.cross(f, n) @ k) * (1 if s == "L" else -1)); acc = np.eye(3)
    td = J[BI["f12." + s]] - J[BI["f11." + s]]; td /= np.linalg.norm(td); bend = np.cross(td, n); bend /= np.linalg.norm(bend); opp = np.cross(td, k); opp /= np.linalg.norm(opp)
    acc = rot(bend, np.radians(th[3])) @ rot(opp, np.radians(th[0]))
    for j, a in ((1, 0), (2, th[1]), (3, th[2])): acc = acc @ rot(opp, np.radians(a)); R[BI["f1%d.%s" % (j, s)]] = Rh @ acc


def arm_ik(J, R, P, s, grip, bar, palm, pole, reachback=.0, last=None):
    """Place hand s: grip centre at `grip`, fist axis along bar, palm facing `palm`."""
    H, gc = hand_frame(J, s); bar = bar / np.linalg.norm(bar); palm = palm - bar * (palm @ bar); palm /= np.linalg.norm(palm); fing = np.cross(palm, bar) * np.sign(np.dot(np.cross(H[:, 2], H[:, 0]), H[:, 1])); Rh = np.stack([bar, fing, palm], 1) @ H.T
    i_s, i_e, i_w = BI["uparm." + s], BI["forea." + s], BI["hand." + s]; gc = gc + H[:, 2] * .024; W = grip - Rh @ (gc - J[i_w]); S = P[i_s]; a = np.linalg.norm(J[i_e] - J[i_s]); b = np.linalg.norm(J[i_w] - J[i_e]); d = W - S; D = np.linalg.norm(d); Dm = min(D, (a + b) * .995)
    u = d / D; W = S + u * Dm; ca = (a * a + Dm * Dm - b * b) / (2 * a * Dm); pv = pole - u * (pole @ u); pv /= np.linalg.norm(pv); E = S + u * (a * ca) + pv * (a * np.sqrt(max(0, 1 - ca * ca)))
    # upper arm: carry the elbow hinge so the forearm bends in its own plane
    def limb(i0, i1, q0, q1, hinge0, hinge1):
        x = J[i1] - J[i0]; x /= np.linalg.norm(x); y = q1 - q0; y = y / np.linalg.norm(y); f = lambda e, h: np.stack([e, (h - e * (h @ e)) / np.linalg.norm(h - e * (h @ e)), np.cross(e, (h - e * (h @ e)) / np.linalg.norm(h - e * (h @ e)))], 1); return f(y, hinge1) @ f(x, hinge0).T
    x1, x2 = J[i_e] - J[i_s], J[i_w] - J[i_e]; h0 = np.cross(x1, x2 + np.array([0, 0, .02])); h0 /= np.linalg.norm(h0); h1 = np.cross(E - S, W - E); 
    if np.linalg.norm(h1) < 1e-6: h1 = np.cross(E - S, -pv)
    h1 /= np.linalg.norm(h1); R[i_s] = limb(i_s, i_e, S, E, h0, h1); Rf = limb(i_e, i_w, E, W, h0, h1); ax = (W - E) / np.linalg.norm(W - E)
    # wrist twist spread along the forearm
    rel = Rh @ Rf.T; v = rlog(rel); n_ = np.linalg.norm(v); tw = 2 * np.arctan2(np.sin(n_ / 2) * (v @ ax) / max(n_, 1e-9), np.cos(n_ / 2))   # the turn about the forearm alone, apart from the bend of the wrist: that one does not jump where bend and turn together pass half a circle
    if last is not None:   # the same turn as in the frame before, not the short way round
        if s in last: tw += 2 * np.pi * np.round((last[s] - tw) / (2 * np.pi))
        last[s] = tw
    R[i_e] = rot(ax, tw * .3) @ Rf; R[BI["foreb." + s]] = rot(ax, tw * .75) @ Rf; R[i_w] = Rh; return max(0., D - (a + b) * .99)


def leg_ik(J, R, P, s, ankle):
    h, k, f = BI["thigh." + s], BI["shin." + s], BI["foot." + s]; S, K0 = P[h], P[k]; a = np.linalg.norm(J[k] - J[h]); b = np.linalg.norm(J[f] - J[k]); d = ankle - S; D = np.linalg.norm(d); Dm = min(D, (a + b) * .9995); u = d / D; ca = (a * a + Dm * Dm - b * b) / (2 * a * Dm)
    pv = K0 - S; pv = pv - u * (pv @ u); fw = R[h] @ np.array([0, 0, 1.]); fw = fw - u * (fw @ u); pv = pv / max(1e-6, np.linalg.norm(pv)) * .5 + fw / np.linalg.norm(fw) * .5; pv /= np.linalg.norm(pv); K = S + u * (a * ca) + pv * (a * np.sqrt(max(0, 1 - ca * ca))); A = S + u * Dm
    R[h] = align(P[k] - S, K - S) @ R[h]; R[k] = align(R[k] @ (J[f] - J[k]), A - K) @ R[k]


def loop(R, root, lo, hi, minlen, blend=8, travel=False):
    """Pick the best cyclic segment and cross-fade its end into its start."""
    v = rlog(R[lo:hi][:, :8].reshape(-1, 3, 3)).reshape(hi - lo, -1); leg = rlog(R[lo:hi][:, [BI[b + s] for b in ("thigh.", "shin.", "foot.") for s in "LR"]]).reshape(hi - lo, -1) * 2
    q = np.concatenate([v, leg, root[lo:hi, 1:2] * 3], 1); dv = np.gradient(q, axis=0) * 4; q = np.concatenate([q, dv], 1); best = None
    for a in range(blend, hi - lo - minlen[0]):
        for n in range(minlen[0], min(minlen[1], hi - lo - a)):
            e = np.linalg.norm(q[a] - q[a + n]) + .0008 * n
            if best is None or e < best[0]: best = (e, a, n)
    e, a, n = best; a += lo; Rs, rs = R[a:a + n].copy(), root[a:a + n].copy(); shift = root[a + n] - root[a] if travel else np.zeros(3)
    for i in range(blend):
        w = (i + 1) / (blend + 1); j = n - blend + i; pre = a - blend + i; d = rlog(np.einsum("bij,bkj->bik", R[pre], Rs[j])); Rs[j] = np.einsum("bij,bjk->bik", rexp(d * w), Rs[j]); rs[j] = rs[j] * (1 - w) + (root[pre] + shift) * w
    print("  loop start %d len %d err %.3f" % (a, n, e)); return Rs, rs, shift


def yaw_fix(R, root, d):
    a = np.arctan2(d[0], d[2]); M = rot((0, 1, 0), -a); return np.einsum("ij,tbjk->tbik", M, R), root @ M.T


def smooth_loop(x, s): return gaussian_filter1d(x, s, axis=0, mode="wrap")


def ground(J, R, root, V, W, s=2.):
    """Lift the root so that the sole's lowest point rests at SOLE."""
    ids = np.where((W[:13380, BI["foot.L"]] + W[:13380, BI["toe.L"]] + W[:13380, BI["foot.R"]] + W[:13380, BI["toe.R"]]) > .9)[0]; lo = np.array([skin(V[ids], W[ids], J, r, fk(J, r, p))[:, 1].min() for r, p in zip(R, root)]); root = root.copy(); root[:, 1] += SOLE - smooth_loop(lo, s); return root


def spine_pitch(R, deg, share=(1., .9, .75, .55, .4, .3, .2, .1)):
    """Pitch the trunk forward (+) in world space; legs and arms keep their global rotation except that arms follow the chest."""
    R = R.copy()
    for i, k in enumerate(share): R[:, i] = rot((1, 0, 0), np.radians(np.asarray(deg) * k)) @ R[:, i]
    return R


def lean_to_reach(R, short, lever=.42):
    """Pitch the trunk by the smoothed envelope of the reach shortfall (m)."""
    from scipy.ndimage import maximum_filter1d
    deg = smooth_loop(maximum_filter1d(np.asarray(short), 13, mode="wrap"), 3.5); return spine_pitch(R, np.degrees(deg / lever), (0, .5, .8, 1, 1, .9, .8, .7))


def build(m):
    d = MEN[m]; V, J = body(d["body"], d["height"]); _, W = mh_skel(); out = {}; cm = lambda f: retarget(os.path.join(DL, "cmu", f + ".bvh"), J)
    # ---- walk
    R, r = cm("35_01"); R, r = yaw_fix(R, r, r[-5] - r[5]); R, r, sh = loop(R, r, 8, len(R) - 2, (30, 42), 6, True); T = len(R)
    r = r - np.outer(np.arange(T) / T, sh); r[:, 0] -= r[:, 0].mean(); r[:, 2] -= r[:, 2].mean(); v = sh[2] / (T / FPS)
    for t in range(T):
        for s in "LR":
            sg = 1 if s == "L" else -1; g = R[t]; M = rot((0, 0, 1), -sg * np.radians(5))
            for b in BONES:
                if b.split(".")[0] in ("uparm", "forea", "foreb", "hand") and b[-1] == s: g[BI[b]] = M @ g[BI[b]]
            e, w_ = BI["forea." + s], BI["hand." + s]
            # hands hang with the palm to the thigh: roll the forearm and hand about the arm axis
            ax = g[BI["forea." + s]] @ (J[w_] - J[e]); ax /= np.linalg.norm(ax); H, _ = hand_frame(J, s); want = np.array([-sg * 1., -.05, -.25]); have = g[w_] @ H[:, 2]; pr = lambda x: (x - ax * (x @ ax)) / np.linalg.norm(x - ax * (x @ ax)); a = np.arctan2(np.cross(pr(have), pr(want)) @ ax, pr(have) @ pr(want)); g[BI["forea." + s]] = rot(ax, a * .3) @ g[BI["forea." + s]]; g[BI["foreb." + s]] = rot(ax, a * .75) @ g[BI["foreb." + s]]; g[w_] = rot(ax, a) @ g[w_]
            set_fingers(J, g, s, "relax", .8, seed=ord(m) * 7 + ord(s))
    r = ground(J, R, r, V, W, 1.); out["walk"] = (R, r, v)
    # ---- push: the same gait slowed and lowered, trunk leaning into a truck handle at 1.03 m
    P = fk_all(J, R, r); an = {s: P[:, BI["foot." + s]] for s in "LR"}; n = int(T * 1.22); tm = np.arange(n) / n * T; i0 = tm.astype(int); i1 = (i0 + 1) % T; w = (tm - i0)[:, None]
    lerp = lambda x: x[i0] * (1 - w) + x[i1] * w; R = np.einsum("tbij,tbjk->tbik", rexp(rlog(np.einsum("tbij,tbkj->tbik", R[i1], R[i0])) * w[:, None]), R[i0]); r = lerp(r) - [0, .035, 0]; an = {s: lerp(an[s]) for s in "LR"}; v = v / 1.22; T = n
    R = spine_pitch(R, 24, (.7, .85, .95, 1, 1, .7, .35, .15)); r[:, 2] -= .05
    for t in range(T):
        P = fk(J, R[t], r[t])
        for s in "LR":
            f = R[t][BI["foot." + s]].copy(); leg_ik(J, R[t], P, s, an[s][t]); R[t][BI["foot." + s]] = f
    P = fk_all(J, R, r); sho = (P[:, BI["uparm.L"]] + P[:, BI["uparm.R"]]).mean(0) / 2; hz = sho[2] + .43; miss = 0
    for _ in range(4):
        sf = []
        for t in range(T): P = fk(J, R[t], r[t]); sf.append(max(arm_ik(J, R[t].copy(), P, s, np.array([sg * .235, 1.03, hz]), np.array([sg * 1., 0, 0]), np.array([0, -.45, 1.]), np.array([sg * .75, -1, -.25])) for s, sg in (("L", 1), ("R", -1))))
        R = lean_to_reach(R, sf)
    for t in range(T):
        for s in "LR":
            sg = 1 if s == "L" else -1; P = fk(J, R[t], r[t]); grip = np.array([sg * .235, 1.03, hz]); miss += arm_ik(J, R[t], P, s, grip, np.array([sg * 1., 0, 0]), np.array([0, -.45, 1.]), np.array([sg * .75, -1, -.25])) > .002; set_fingers(J, R[t], s, "grip", .5, seed=ord(s))
    out["push"] = (R, r, v); print("  push reach misses", miss, "handle z", round(hz, 3))
    # ---- work: bent over the frame, right hand on a wrench, left hand holding the rail
    R, r = cm("62_25"); R, r = yaw_fix(R, r, np.array([0, 0, 1.])); fw = (R[80:260, BI["pelvis"]] @ np.array([0, 0, 1.])).mean(0); R, r = yaw_fix(R, r, fw); R, r, _ = loop(R, r, 80, 270, (110, 150), 12); T = len(R)
    R = spine_pitch(R, -26); r = r - r.mean(0) * [1, 0, 1]
    # feet planted: mean ankle positions, natural stance (left foot half a step ahead)
    P = fk_all(J, R, r)
    for s in "LR":
        for b in ("foot.", "toe."): R[:, BI[b + s]] = ortho(R[:, BI[b + s]].mean(0))[None]
    flat = {s: R[0, BI["foot." + s]] for s in "LR"}
    for s in "LR":
        f = J[BI["toe." + s]] - J[BI["foot." + s]]; g = flat[s] @ f; g = np.array([g[0], f[1], g[2]]); R[:, BI["foot." + s]] = align(flat[s] @ f, g) @ flat[s]; R[:, BI["toe." + s]] = R[:, BI["foot." + s]]
    r = ground(J, R, r, V, W, 6.); P = fk_all(J, R, r); an = {s: P[:, BI["foot." + s]].mean(0) for s in "LR"}; an["L"][0] = max(an["L"][0], .11); an["R"][0] = min(an["R"][0], -.12); an["L"][2] += .10; an["R"][2] -= .06
    for s in "LR": an[s][1] = J[BI["foot." + s]][1] + SOLE
    # frame rail in front of the shins, its top at FRAME_TOP; the nut on the outer web, a little to the right
    toe = max(an[s][2] for s in "LR") + .2; rail = np.array([0, FRAME_TOP, toe + .05]); nut = rail + [-.07, -.035, -.012]; ph = np.arange(T) / T; miss = 0; tool = []
    # stroke angle of the wrench: five pulls per loop, quick pull, slower return, one pause
    n = 5; u = (ph * n) % 1; k = np.floor(ph * n); st = np.where(u < .42, .5 - .5 * np.cos(np.pi * u / .42), .5 + .5 * np.cos(np.pi * (u - .42) / .58)); amp = np.array([1, .9, 1.05, .35, .8])[k.astype(int)]; ang = smooth_loop(np.radians(18 - 46 * st * amp), 1.2)
    def grips(t): a = ang[t]; shaft = np.array([-np.cos(a) * .96, np.sin(a), -.28]); shaft /= np.linalg.norm(shaft); return (("R", nut + shaft * .155, -shaft, np.array([0, -.55, 1.]), np.array([-1, .35, -.5])), ("L", rail + [.23 + .004 * np.sin(2 * np.pi * ph[t]), .004, .012], np.array([1., 0, -.12]), np.array([0, -1., .25]), np.array([1, .3, -.55]))), shaft
    for _ in range(4):
        sf = []
        for t in range(T): P = fk(J, R[t], r[t]); sf.append(max(arm_ik(J, R[t].copy(), P, *g) for g in grips(t)[0]))
        R = lean_to_reach(R, sf)
    for t in range(T):
        P = fk(J, R[t], r[t])
        for s in "LR": leg_ik(J, R[t], P, s, an[s])
        P = fk(J, R[t], r[t]); a = ang[t]; shaft = np.array([-np.cos(a) * .96, np.sin(a), -.28]); shaft /= np.linalg.norm(shaft); g = nut + shaft * .155; miss += arm_ik(J, R[t], P, "R", g, -shaft, np.array([0, -.55, 1.]), np.array([-1, .35, -.5])) > .002; set_fingers(J, R[t], "R", "tool", .5, 3); tool.append((nut, shaft))
        g = rail + [.23 + .004 * np.sin(2 * np.pi * ph[t]), .004, .012]; miss += arm_ik(J, R[t], P, "L", g, np.array([1., 0, -.12]), np.array([0, -1., .25]), np.array([1, .3, -.55])) > .002; set_fingers(J, R[t], "L", "rest", .5, 5)
        # eyes on the nut
        P = fk(J, R[t], r[t]); h = BI["head"]; look = R[t][h] @ np.array([0, -1.05, 1.]); want = nut - P[h]; R[t][h] = rexp(rlog(align(look, want)[None])[0] * .55) @ R[t][h]
    out["work"] = (R, r, 0.); print("  work misses", miss, "rail", rail.round(3)); np.savez(os.path.join(CACHE, "tool_%s.npz" % m), nut=nut, shaft=np.array([x[1] for x in tool]), rail=rail, handle=np.array([0, 1.03, hz]))
    np.savez(os.path.join(CACHE, "clips_%s.npz" % m), J=J, **{k + "_" + q: x for k, (a, b, c) in out.items() for q, x in (("R", a), ("root", b), ("speed", np.float64(c)))}); print(m, {k: (len(a), round(float(c), 3)) for k, (a, b, c) in out.items()}); return out


if __name__ == "__main__":
    for m in sys.argv[1:] or MEN: build(m)
