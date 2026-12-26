"""The driver of 1914 gets on the finished chassis: hand on the rim (or the dash) and hand on the tank, a foot on the running board iron, up, the other leg over the
frame while he turns, down on the tank. Places from the shared table (world/stage/board.ts, sampled by tools/men_board.ts); the body from a standing man
(capture 40_10) and the seated clip, posture by hand (estimate). Two clips: from the car's left and from its right the hands hold different things."""
import json, os, sys
from crewclips import *


def board(B, S, name, at):
    J = B.J; Tb = S[at]; F = Tb["frames"]; n, ix, t = span(F); T = len(ix); ph = Tb["phases"]; (l0, l1), (m0, m1), (s0, s1), (e0, e1) = (ph[k] for k in ("lift", "move", "seat", "release")); g = lambda c: np.array([F[i][c] for i in ix], float); fst, snd = ("L", "R") if at == "l" else ("R", "L")
    R, r = still(B, T, {"L": (.12, .05, 6), "R": (-.12, -.05, -8)}); turn = np.array([F[i]["turn"] for i in ix]); face = turn[0]; h_ = J[BI["foot.L"]][1]
    # both soles stand in the car, he turns over them
    y1 = face * (1 - ramp(t, s0 + .1 * (s1 - s0), s1)); y2 = face * (1 - ramp(t, m0 + .1, m0 + .8 * (m1 - m0))); an, fr = {}, {}
    for k, c, yaw, (a, b) in ((fst, "first", y1, (l0, l0 + .4 * (l1 - l0))), (snd, "second", y2, (m0, m0 + .85 * (m1 - m0)))):
        w = np.where((t > a) & (t < b), np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)), 0.); q = [rot((0, 1, 0), u - v) @ rot((1, 0, 0), .45 * z) for u, v, z in zip(yaw, turn, w)]; fr[k] = np.stack(q); an[k] = g(c) + np.einsum("tij,j->ti", fr[k], np.array([0, h_, -.075]))
    P = fk_all(J, R, r)[:, 0]; r = r + (g("hips") - P) * [1, 1, 1]; up = track(t, [(l0 + .1, 0.), (l0 + .5 * (l1 - l0), .55), (l1, .2), (m0 + .5 * (m1 - m0), .25), (s0, .2), (s1, .1)]); r[:, 1] -= .05
    R = spine_pitch_t(R, 4 + 26 * up); R, r = legs_t(B, R, r, an, fr); R, r = knees(B, R, r, .35)
    P = fk_all(J, R, r)[:, 0]; H, W_ = {}, {}; lap = ramp(t, m0 + .6 * (m1 - m0), s0 + .3 * (s1 - s0))   # a free hand goes to his thigh before he sits down
    for k, c in (("L", "left"), ("R", "right")):
        sg = 1 if k == "L" else -1; H[k] = []; W_[k] = np.array([F[i][c]["w"] for i in ix]); frame = lambda f, o: (lambda x, y: np.stack([x, y, np.cross(x, y)], 1))(across(J, k, f, o), unit3(o))
        for j, i in enumerate(ix):
            h, u = F[i][c], W_[k][j]; A = frame(np.array([0, -.8, .5]), np.array([-sg * .9, -.1, -.2])); p = P[j] + [sg * .27, -.10, .20]; v = lap[j]; A = A @ rexp(rlog((A.T @ frame(np.array([-sg * .15, -.25, 1.]), np.array([-sg * .25, -1., -.2])))[None])[0] * v); p = p + np.array([-sg * .07, .27, .16]) * v; C = frame(np.array(h["fingers"]), np.array(h["out"])); A = A @ rexp(rlog((A.T @ C)[None])[0] * u); p = p * (1 - u) + np.array(h["p"]) * u; H[k].append((p + A[:, 1] * (.0135 + h["thick"] * u * .5), A[:, 0], A[:, 1]))
    pose = {"L": RIM if at == "l" else TOPS, "R": TOPS}; B.loose = {k: W_[k] < .3 for k in "LR"}; R, r = closer(B, R, r, H, most=.25); B.fixed = True   # a hand that holds nothing draws his hips nowhere: they went into the steering column (F77)
    R, r = B.reach(R, r, lambda j: [(k, *H[k][j], (sg * .7, -.6, -.45), mixp(OPEN, pose[k], np.clip(1.6 * W_[k][j] - .6, 0, 1))) for k, sg in (("L", 1), ("R", -1))], lever=.5); B.fixed = False; B.loose = None
    aim = np.array([rot((0, 1, 0), -a) @ np.array([.15 if at == "l" else -.15, 0, 1.4]) for a in turn]) + P * [1, 0, 1]; aim[:, 1] = P[:, 1] + .1 + .5 * ramp(t, m1, s1); R = B.look(R, r, lambda j: aim[j], .5)
    # ends in the first picture of the seated clip
    z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); w = ramp(t, s0 + .45 * (s1 - s0), e0 + .85 * (e1 - e0)); q = z["sit_R"][0]; r = r * (1 - w)[:, None] + z["sit_root"][0] * w[:, None]
    was = None
    for j in range(T):
        if w[j] <= 0: continue
        v = rlog(np.einsum("bji,bjk->bik", R[j], q)); n_ = np.linalg.norm(v, axis=1, keepdims=True)
        if was is not None: v = np.where((v * was).sum(1, keepdims=True) < 0, v * (1 - 2 * np.pi / np.maximum(n_, 1e-9)), v) if n_.max() > 2 else v   # the way round stays the one he began with
        was = v; R[j] = np.einsum("bij,bjk->bik", R[j], rexp(v * w[j]))
    s = slice(PAD, PAD + n); T_ = Tb["seconds"]; b = lambda s_: round(s_ / T_, 3)
    return R[s], r[s], dict(part=np.broadcast_to([0, .5, .8], (n, 3)), phases={k: [round(p / T_, 4), round(q_ / T_, 4)] for k, (p, q_) in ph.items()}, hits=[dict(phase=b(l0 + .4 * (l1 - l0)), hand=fst, kind="heel", gain=2.), dict(phase=b(m0 + .85 * (m1 - m0)), hand=snd, kind="heel", gain=0.), dict(phase=b(s1 - .1), hand="R", kind="set", gain=-6.)])


def board_all(B, name):
    S = json.load(open(os.path.join(CACHE, "handle_board.json"))); out = {}
    for at in "lr": B.miss = 0; out["board_" + at] = board(B, S, name, at); print("  board_%s miss %.3f" % (at, B.miss)); B.miss = 0
    return out


if __name__ == "__main__":
    for m in sys.argv[1]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.misses = []; print("==", m)
        for k, (R, r, d) in board_all(B, m).items(): print(k, len(R)); report(B, R, r, d); m != sys.argv[1][0] or look(sys.argv[2] + "_%s.png" % k, B, dict(R=R, root=r, **d), side=True)
