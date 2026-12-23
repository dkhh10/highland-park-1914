"""The motor of 1914 on its hoist: one man leads it over the line by its tail with flat palms, two steps with it, then bends after it as it goes down; the other
stands at the hand chain, a fist above the other. Hands, place and turn from the shared table (world/stage/hoist.ts, sampled by tools/men_hoist.ts); the body
from capture 40_10 (a standing man), steps, back and knees by hand (estimate)."""
import json, os, sys
from crewclips import *

FIST = ([(56, 74, 40), (58, 76, 42), (60, 76, 42), (62, 74, 40)], (22, 30, 26, 14))
def hoist_table(): return json.load(open(os.path.join(CACHE, "handle_hoist.json")))


def hoist_lead(B, S):
    J = B.J; Tb = S["lead"]; F = Tb["frames"]; n, ix, t = span(F); T = len(ix); ph = Tb["phases"]; (m0, m1), (s0, s1), (e0, e1) = ph["move"], ph["seat"], ph["release"]
    R, r = still(B, T, {"L": (.14, .14, 8), "R": (-.16, -.14, -14)}); mp = np.array([F[i]["man"]["p"] for i in ix]); my = np.array([F[i]["man"]["yaw"] for i in ix]); h_ = J[BI["foot.L"]][1] + SOLE; an, fr = {}, {}
    # his feet stand in the hall, he turns over them: the right foot goes first to the side he moves to, the left one follows, each twice
    own = lambda q, x, z: q[0] * [1, 0, 1] + rot((0, 1, 0), q[1]) @ [x, 0, z]; mid = m0 + .5 * (m1 - m0); im = int(np.argmin(abs(t - mid))); a, b, c = (mp[PAD], my[PAD]), (mp[im], my[im]), (mp[-1], my[-1]); d = m1 - m0
    for k, (x, z, w), t1, t2 in (("R", (-.16, -.14, -14), m0 + .06 * d, m0 + .54 * d), ("L", (.14, .16, 8), m0 + .30 * d, m0 + .78 * d)):
        p0, p1, p2 = own(a, x, z), own(b, x, z), own(c, x, z); y = [np.degrees(q[1]) + w for q in (a, b, c)]; A, wa, pa = step(t, t1, t1 + .24 * d, p0, p1, y[0], y[1], .06); C, wc, pc = step(t, t2, t2 + .24 * d, p1, p2, y[1], y[2], .06); late = t >= t2
        q = np.where(late[:, None], C, A); yaw = np.where(late, wc, wa); pit = np.where(late, pc, pa); q[:, 1] += h_; an[k] = np.einsum("tij,tj->ti", rot((0, 1, 0), -my), q - mp * [1, 0, 1]); fr[k] = np.stack([rot((0, 1, 0), u - v) @ rot((1, 0, 0), p) for u, v, p in zip(yaw, my, pit)])
    r[:, 0] += .35 * (an["L"][:, 0] + an["R"][:, 0]) / 2; r[:, 2] += .5 * ((an["L"][:, 2] + an["R"][:, 2]) / 2)   # his weight goes over the foot that bears
    low = ramp(t, s0 + .35 * (s1 - s0), s1); r[:, 1] -= .015 + .07 * low - .05 * ramp(t, e0, e1 + .3); r[:, 2] -= .07 * low; R = spine_pitch_t(R, 2 + 30 * low * (1 - .6 * ramp(t, e0, e1 + .3))); R, r = legs_t(B, R, r, an, fr); R, r = knees(B, R, r)
    H, W_ = hands_of(B, F, ix, t, ABOUT, DOWN_BY); solid = solid_of(B, "motor", F, ix); R, r = grip(B, R, r, H, W_, TOPS, (.8, -.5, -.35), solid=solid); at = np.array([F[i]["mid"] for i in ix]); R = B.look(R, r, lambda i: at[i], .6); s = slice(PAD, PAD + n); T_ = Tb["seconds"]
    return R[s], r[s], dict(solid=solid.cut(s), part=at[s], phases={k: [round(p / T_, 4), round(q / T_, 4)] for k, (p, q) in ph.items()}, hits=[dict(phase=round((s1 - .1) / T_, 3), hand="R", kind="set", gain=3.)])


def hoist_chain(B, S, T=120):
    """At the hand chain, a fist above the other in the middle of their way; the arms follow the chain at run time (the grips move), shoulders and hips sway a little with it."""
    c = S["chain"]; m = (c["lo"] + c["hi"]) / 2; R, r = still(B, T, {"L": (.15, .12, 10), "R": (-.16, -.12, -16)}, turns=1); ph = 2 * np.pi * np.arange(T) / T * 6; q = .10 * np.sin(ph); r = r - [0, .02, .03]; r[:, 1] -= .008 * (1 + np.cos(2 * ph)); R, r = B.legs(R, r); R, r = knees(B, R, r)
    H = {k: [(np.array([sg * .012, m + sg * q[i], c["ahead"]]), np.array([0, 1., 0]) , unit3((-sg * .8, 0, .6))) for i in range(T)] for k, sg in (("L", 1), ("R", -1))}; R, r = closer(B, R, r, H); B.fixed = True; R, r = B.reach(R, r, lambda i: [(k, *H[k][i], (sg * .8, -.75, -.2), FIST) for k, sg in (("L", 1), ("R", -1))], lever=.5); B.fixed = False
    R = B.look(R, r, np.array([.5, 1.35, 1.2]), .5); return R, r, dict(part=np.broadcast_to([0, m, c["ahead"]], (T, 3)))


def hoist_all(B):
    S = hoist_table(); out = {}
    for k, f in (("hoist_lead", hoist_lead), ("hoist_chain", hoist_chain)): B.miss = 0; out[k] = f(B, S); print("  %s miss %.3f" % (k, B.miss)); B.miss = 0
    return out


if __name__ == "__main__":
    for m in sys.argv[1]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.misses = []; print("==", m)
        for k, (R, r, d) in hoist_all(B).items(): print(k, len(R)); report(B, R, r, d); m != sys.argv[1][0] or look(sys.argv[2] + "_%s.png" % k, B, dict(R=R, root=r, **dict(d, box=d["part"][:, None] + (np.array([[-.17, -.1, .0], [.17, -.1, .0], [.17, .1, .0], [-.17, .1, .0]]) if k == "hoist_lead" else np.array([[-.01, -.6, 0], [.01, -.6, 0], [.01, .6, 0], [-.01, .6, 0]])))), side=True)
