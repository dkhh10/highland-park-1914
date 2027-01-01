"""The wheel of 1914 (op 33) in one man's hands, as ONE movement (F42, F44): he walks beside it, stands with his hand on it, steps round to it with two steps, goes down when he faces it,
takes it by the tyre, his hands at ten and two (D487), lifts, slides it on. Walk, wait and lift share one stand (HOLD, AT), so nothing has to be blended between them. Everything is laid out in the hall (the frame of the place where he
lifts: x to his left, z to the hub, sampled by tools/men_handle.ts): the hips along a curve, each foot from print to print, never both in the air. All values estimates unless a source is given."""
from scipy.interpolate import PchipInterpolator
from scipy.optimize import minimize
from hoistclips import *

AT = np.array([-.08, 0., .30])                                  # he stands this far ahead of his place, so that his arm hangs down to the tread: from the place itself he had to lean over, the other shoulder went up
LEAN = 9.                                                       # bent forward so far beside the wheel (degrees)
SIDE, SINK = 14., .08                                             # bent over to it (degrees) and down in his knees (m)
HOLD = {"L": (.125, .055, 12.), "R": (-.105, -.055, -16.)}       # feet beside the wheel, seen from AT (x, z, turn in degrees)
LIFT = CROUCH                                                    # feet before the wheel: those of the clips at the nut
def over_top(J, a):
    """Right palm over the crown of the tyre as in handling.ts (`wheel_top`, DRAPE), a rad of the tread ahead of the top."""
    q = np.radians(35); up = np.array([0, np.cos(a), np.sin(a)]); n = up * np.cos(q) + np.array([-np.sin(q), 0, 0]); f = np.array([-np.sin(.8 * np.pi / 2), 0, np.cos(.8 * np.pi / 2)]); f = unit3(f - n * (f @ n)); return [("R", ROLL_AT + up * (R_TREAD - TYRE / 2) + n * TYRE / 2, across(J, "R", f, -n), -n, (-.8, .1, -1.), TOP_GRIP)]
own_ = lambda q: rot((0, 1, 0), q)
def print_(J, k, xz, yaw, heel=0., up=0.):
    """Ankle and turn of a foot whose place (under the ankle, when flat) is xz, turned by yaw (rad), the heel raised by `heel` (rad) about the ball, `up` metres off the floor."""
    f = J[BI["foot." + k]]; b = J[BI["toe." + k]] - f; b = np.array([b[0], -(f[1]), b[2]]); Y = own_(yaw); return np.array([xz[0], f[1] + SOLE + up, xz[1]]) + Y @ b - Y @ rot((1, 0, 0), heel) @ b, Y @ rot((1, 0, 0), heel)
def stride(J, k, t, steps, first, heels=()):
    """A foot from print to print. steps: (from, until, (x, z, yaw deg)); it peels off with the heel, swings low, comes down nearly flat. heels: (time, rad) keys of a heel raised while it stands."""
    T = len(t); an, fr = np.zeros((T, 3)), np.zeros((T, 3, 3)); stand_ = curve(t, heels, 2.) if len(heels) else np.zeros(T)
    for i in range(T):
        x = np.array(first, float); heel, up = stand_[i], 0.
        for a, b, to in steps:
            u = np.clip((t[i] - a) / (b - a), 0, 1); m = float(ramp(np.array([u]), .16, 1.)[0]); x = x * (1 - m) + np.array(to, float) * m
            if 0 < u < 1: heel += np.radians(30) * float(ramp(np.array([u]), 0, .28)[0]) * (1 - float(ramp(np.array([u]), .30, .85)[0])); up += .055 * np.sin(np.pi * np.clip((u - .12) / .88, 0, 1)) ** 1.5
        an[i], fr[i] = print_(J, k, x[:2], np.radians(x[2]), heel, up)
    return an, fr


def upright(B, n, loop_=False):
    """A man who stands, from the calm beginning of capture 40_10; his arms hang."""
    R, r = B.cut("40_10", 0, 128, (90, 118), 12, 0); T = len(R); R, r = warp(np.concatenate([R, R[:2]]), np.concatenate([r, r[:2]]), np.arange(n) / n * T if loop_ else 12 - 12 * np.cos(np.pi * np.arange(n) / n)); r = r * [0, 1, 0]
    for k in "LR": R = B.hang(R, r, k)
    return R, r
def tilt(R, deg, hips=.35):
    """Bent forward from the hips: the pelvis takes a share."""
    d = np.radians(np.broadcast_to(np.asarray(deg, float), (len(R),))); R = R.copy()
    for i, s in enumerate((hips, .55, .75, .9, 1., .9, .7, .5)): R[:, i] = np.einsum("tij,tjk->tik", rot((1, 0, 0), d * s), R[:, i])
    for k in ("clav.L", "clav.R", "uparm.L", "uparm.R", "forea.L", "forea.R", "foreb.L", "foreb.R", "hand.L", "hand.R"): R[:, BI[k]] = np.einsum("tij,tjk->tik", rot((1, 0, 0), d * (1. if k.startswith("clav") else .25)), R[:, BI[k]])
    return R
def free_hand(B, R, r, k):
    """The hand as it hangs: place, way of the palm, way of the fingers, frame by frame, in the form the grips have."""
    J = B.J; H, gc = hand_frame(J, k); i = BI["hand." + k]; P = fk_all(J, R, r); o = R[:, i] @ H[:, 2]; return P[:, i] + np.einsum("tij,j->ti", R[:, i], gc + H[:, 2] * .024 - J[i]) - o * .0135, o, R[:, i] @ H[:, 1]
def toes(R, k, heel_up, yaw):
    """The toes stay flat under a raised heel."""
    q = BI["toe." + k]
    for t in np.where(heel_up)[0]: R[t][q] = own_(yaw[t])
    return R


def wheel_roll(B, name, slow=1.18):
    """Walks beside the wheel, right palm on the tread: it goes forward with the wheel and slips back, once each step of the left foot."""
    z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); J = B.J; R0, r0 = z["walk_R"], z["walk_root"]; n = int(round(len(R0) * slow)); tm = np.arange(n) / n * len(R0); Rl = np.concatenate([R0, R0[:2]]); rl = np.concatenate([r0, r0[:2]]); R, r = warp(Rl, rl, tm); v = float(z["walk_speed"]) / slow; ph = np.arange(n) / n
    r = r + AT; P = fk_all(J, R, r); an = {k: P[:, BI["foot." + k]].copy() for k in "LR"}; ft = {k: R[:, BI["foot." + k]].copy() for k in "LR"}; r = r - [0, .05, 0]; R = spine_pitch(R, LEAN, (.4, .6, .8, 1, 1, .6, .3, .1)); R, r = legs_t(B, R, r, an, ft)
    push = .045 * np.sin(2 * np.pi * ph) + .012 * np.sin(4 * np.pi * ph)
    B.fixed = True; R, r = B.reach(R, r, lambda i: over_top(J, push[i] / R_TREAD)); B.fixed = False; R = eyes_on(R, r, J, lambda i: np.array([-.35, .3, 2.6])); return R, r, dict(speed=v, part=np.broadcast_to(ROLL_AT, (n, 3)))


TYRE_BACK, _ROUND = .04, {}   # BACK in handling.ts
def round_tyre(B, k):
    """The hand closed round the tyre (D487). Where its middle lies under the roots of the fingers they touch it before they bend and stay straight (the hold of D483: 0 to 32 degrees a joint); with the tyre 4 cm
    further in they go round it. Each finger lies on the tyre along its whole length, pressed in by at most 3 mm, bent evenly; the thumb lies on his side of it."""
    if (id(B), k) in _ROUND: return _ROUND[id(B), k]
    J, r = B.J, .0385; H, gc = hand_frame(J, k); kk, ff, n = H.T; c = gc + n * (.0105 + r) - ff * TYRE_BACK; out = []
    for i in range(2, 6):
        q = [J[BI["f%d%d.%s" % (i, j, k)]] for j in (1, 2, 3)] + [B.tip[k][i - 1]]
        def cost(v):
            acc, p, e = np.eye(3), q[0].copy(), 0
            for j, th in enumerate((.0098, .0088, .0078)):
                d = q[j + 1] - q[j]; acc = acc @ rot(np.cross(d / np.linalg.norm(d), n), np.radians(v[j])); x = p + np.linspace(.1, 1, 6)[:, None] * (acc @ d) - c; g = np.linalg.norm(x - np.outer(x @ kk, kk), axis=1) - r - th; e += (g.min() / .003) ** 2 + (np.minimum(g + .003, 0) ** 2).sum() / .001 ** 2; p = p + acc @ d
            return e + .6 * ((v[0] - v[1]) / 30) ** 2 + .6 * ((v[1] * .8 - v[2]) / 30) ** 2 + sum(min(0, a) ** 2 for a in v) / 9
        out.append(tuple(min((minimize(cost, x0, method="Nelder-Mead", options=dict(maxiter=600)) for x0 in ([30, 35, 30], [45, 20, 30], [20, 45, 30])), key=lambda z: z.fun).x))
    print("  round the tyre", k, np.round(out).tolist()); _ROUND[id(B), k] = out, (10., 14., 16., 34.); return _ROUND[id(B), k]
CARRY_BACK, CARRY_STEP = -7., .72   # he leans back against the weight (degrees), and his steps are this much shorter than without it: his shins stay clear of the tyre (estimates)
def wheel_carry(B, name):
    """1913: the wheel before him in both hands, against his body (`BORNE` in handling.ts): round the tyre at ten and two, short steps, the trunk back, he looks over it to where he goes."""
    z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); J = B.J; R, r = z["walk_R"].copy(), z["walk_root"].copy(); v = float(z["walk_speed"]) * CARRY_STEP; T = len(R); P = fk_all(J, R, r); an, ft = {}, {k: R[:, BI["foot." + k]].copy() for k in "LR"}
    for k in "LR": a = P[:, BI["foot." + k]].copy(); a[:, 2] = (a[:, 2] - a[:, 2].mean()) * CARRY_STEP + a[:, 2].mean() * CARRY_STEP - .02; an[k] = a
    r = r - [0, .022, .02]; R = spine_pitch(R, CARRY_BACK, (.2, .5, .8, 1, 1, .7, .3, .1)); R, r = legs_t(B, R, r, an, ft)
    Tb = table(); F = Tb["frames"]; f = [q for q in F if q["phase"] == "lift"][-1]; inv = own_(-f["man"]["yaw"]); at = lambda q: inv @ (np.array(q) - np.array(f["man"]["p"]) * [1, 0, 1]); hub = at(f["hub"]); up = np.array([0, 1.06, .44]) - hub * [0, 1, 1]; grip = {k: (at(f[n]["p"]) + up, inv @ np.array(f[n]["out"]), inv @ np.array(f[n]["fingers"])) for k, n in (("L", "left"), ("R", "right"))}; M = np.array(f["m"], float).reshape(3, 4); M = np.concatenate([inv @ M[:, :3], (at(M[:, 3]) + up)[:, None]], 1)
    def hands(i): return [(k, grip[k][0], across(J, k, grip[k][2], grip[k][1]), grip[k][1], (sg * 1., -.35, -.7), round_tyre(B, k)) for k, sg in (("L", 1), ("R", -1))]
    B.fixed = True; R, r = B.reach(R, r, hands, lever=.5); B.fixed = False; R = eyes_on(R, r, J, lambda i: np.array([0., .75, 2.8])); s = Solid(name="wheel", cache=CACHE, M=np.broadcast_to(M, (T, 3, 4))); d = inside(B, R, r, s); print("  carry: deepest %.3f m at %d, trunk %.3f" % (d.max(), d.argmax(), B.above.max())); return R, r, dict(speed=v, part=np.broadcast_to(hub + up, (T, 3)), solid=s)


def over_side(R, deg):
    """The trunk bent to his right, from the hips up; the head stays nearly upright."""
    R = R.copy(); d = np.radians(deg)
    for i, s in enumerate((.25, .5, .75, .9, 1., .7, .4, .2)): R[:, i] = rot((0, 0, 1), d * s) @ R[:, i]
    for k in ("clav.L", "clav.R", "uparm.L", "uparm.R", "forea.L", "forea.R", "foreb.L", "foreb.R", "hand.L", "hand.R"): R[:, BI[k]] = rot((0, 0, 1), d * (1. if k.startswith("clav") else .2)) @ R[:, BI[k]]
    return R
def beside(B, R, r, sway):
    """Stands at AT beside the wheel, the weight `sway` metres to his left; the free arm hangs."""
    J = B.J; T = len(R); r = r + AT + np.stack([sway, -SINK - .8 * sway ** 2, 0 * sway], 1); R = over_side(tilt(R, LEAN), SIDE); R[:, 0] = np.einsum("tij,tjk->tik", rot((0, 0, 1), -sway * 1.1), R[:, 0]); an, fr = {}, {}
    for k in "LR": x, z, y = HOLD[k]; a, f = print_(J, k, (x + AT[0], z + AT[2]), np.radians(y)); an[k], fr[k] = np.broadcast_to(a, (T, 3)), np.broadcast_to(f, (T, 3, 3))
    return knees(B, *legs_t(B, R, r, an, fr), .18)
def wheel_hold(B, n=118):
    """Waits for the car, his hand on the tread: upright, the weight goes from one leg to the other, he looks at what comes, down at the wheel, and up again. The loop is played slowly (timing.ts). Of the capture only the first picture: in the middle of it that man bends forward by 25 degrees more, which was drawn as hanging over the wheel (F85)."""
    J = B.J; R, r = upright(B, n, True); R, r = np.repeat(R[:1], n, 0), np.repeat(r[:1], n, 0); ph = np.arange(n) / n; w = lambda q: np.sin(2 * np.pi * (ph + q)); sway = .038 * w(0) + .010 * np.sin(4 * np.pi * ph); breath = .5 * np.sin(6 * np.pi * ph)
    R, r = beside(B, R, r, sway); R = spine_yaw_t(R, 4. * w(.18)); R = spine_pitch_t(R, breath)
    B.fixed = True; R, r = B.reach(R, r, lambda i: over_top(J, .006 * np.sin(2 * np.pi * ph[i]) / R_TREAD)); B.fixed = False; down = ramp(ph, .44, .54) * (1 - ramp(ph, .64, .76))
    return eyes_on(R, r, J, lambda i: np.array([-1.05, .95, 2.6]) * (1 - down[i]) + np.array([-.45, .70, .95]) * down[i]), r, dict(part=np.broadcast_to(ROLL_AT, (n, 3)))


def wheel_lift(B, nut):
    """nut: the clip in which he starts the nut; his body ends as that one begins."""
    J = B.J; Tb = table(); F = Tb["frames"]; n = len(F); ph = Tb["phases"]; ix = np.clip(np.arange(-PAD, n + PAD), 0, n - 1); t = np.arange(-PAD, n + PAD) / FPS; T = len(ix); g = lambda f: np.array([f(F[i]) for i in ix], float); (r0, r1), (l0, l1), (s0, s1), (e0, e1) = (ph[k] for k in ("regrip", "lift", "seat", "release")); held = l0 + .47 * (l1 - l0)
    hub, mp = g(lambda f: f["hub"]), g(lambda f: f["man"]["p"]) * [1, 0, 1]; my = np.unwrap(g(lambda f: f["man"]["yaw"])); inv = own_(-my); loc = lambda v: np.einsum("tij,tj->ti", inv, v); hub_ = loc(hub - mp); u = r1 / 2.
    # the hips in the hall: over the right foot, round to the wheel over the left one, then down behind it, and up again with the load
    y0 = my[0]; a = mp[0] + own_(y0) @ AT; low = .37 * J[BI["thigh.L"]][1] / .926
    size = J[BI["thigh.L"]][1] / .926; hip = curve(t, [(-.4, (a[0], -.055, a[2])), (.0, (a[0], -.055, a[2])), (.16 * u, (a[0], -.055, a[2] + .035)), (.36 * u, (a[0] + .09, -.055, a[2] + .035)), (.62 * u, (-.03, -.06, .075)), (.86 * u, (.065, -.085, .03)), (1.08 * u, (.055, -.15, -.055)), (1.32 * u, (.025, -.26, -.15)), (1.60 * u, (.0, -.35, -.195)), (1.88 * u, (.0, -low / size, -.20)), (l0 + .22, (.0, -low / size, -.20)), (held, (.004, -low / size + .012, -.21)), (held + .28, (.0, -.25, -.19)), (l1 - .05, (-.004, -.165, -.13)), (s0 + .3, (.0, -.16, -.10)), (s1, (.0, -.17, -.07))], 2.5)
    turn_ = y0 * (1 - curve(t, [(.02, 0.), (.16 * u, .035), (.40 * u, .25), (.64 * u, .52), (.90 * u, .80), (1.10 * u, .955), (1.28 * u, 1.)], 3.)); lead = -np.degrees(np.gradient(gaussian_filter1d(-turn_, 3.), 1 / FPS)) * .10   # the shoulders go a little before the hips
    bend = curve(t, [(.0, LEAN), (.5 * u, 15.), (.9 * u, 20.), (1.2 * u, 25.), (1.6 * u, 36.), (1.96 * u, 38.), (held, 36.), (held + .3, 30.), (l1, 13.), (s1, 14.)], 3.)
    R, r = upright(B, T); r[:, 1] += hip[:, 1] * size; r[:, [0, 2]] = 0; R = spine_yaw_t(tilt(R, bend), -lead); yaw = own_(turn_ - my); R = np.einsum("tij,tbjk->tbik", yaw, R); r = np.einsum("tij,tj->ti", yaw, r) + loc(hip * [1, 0, 1] - mp)
    # at the end his body is the one of the clips at the nut
    Rn, rn = nut[0][0], nut[1][0]; k_ = ramp(t, s0 + .15, e1 + .12); core_ = [i for i, b in enumerate(BONES) if not b.endswith((".L", ".R"))]; mix_ = lambda A, Z, w: np.einsum("tij,tjk->tik", rexp(rlog(np.einsum("ij,tkj->tik", Z, A)) * w[:, None]), A)
    for i in core_: R[:, i] = mix_(R[:, i], Rn[i], k_)
    r = r * (1 - k_)[:, None] + rn * k_[:, None]
    # feet: the left one goes round to the wheel, then the right one; both stand before his hips go down; down there the heel of the right foot, a step behind, is off the floor
    from_ = lambda k: (lambda q: (q[0], q[2], np.degrees(y0) + HOLD[k][2]))(mp[0] + own_(y0) @ (AT + [HOLD[k][0], 0, HOLD[k][1]])); an, fr = {}, {}; h_ = {"L": [(-.4, 0.), (e1, 0.)], "R": [(-.4, 0.), (.16 * u, 0.), (.45 * u, .10), (.62 * u, .20), (1.2 * u, 0.), (1.25 * u, .02), (1.75 * u, .50), (1.96 * u, .56), (held, .54), (held + .35, .16), (l1, .0), (e1, 0.)]}; w_ = {}
    pivot = ramp(t, .22 * u, .66 * u) * 34.   # the foot he turns on turns with him on its ball
    for k, st in (("L", [(.12 * u, .64 * u, LIFT["L"])]), ("R", [(.70 * u, 1.20 * u, LIFT["R"])])):
        A, f_ = stride(J, k, t, st, from_(k), h_[k])
        if k == "R":
            m = np.array([1. if q < .70 * u else 0. for q in t]); done = ramp(t, .70 * u, 1.20 * u); y_ = np.radians(-pivot * (1 - done)); ball = J[BI["toe.R"]] - J[BI["foot.R"]]
            for i in range(T): Y = own_(y_[i]); c = A[i] + f_[i] @ ball; A[i] = c + Y @ (A[i] - c); f_[i] = Y @ f_[i]
        an[k] = loc(A - mp); fr[k] = np.einsum("tij,tjk->tik", inv, f_); w_[k] = np.arctan2(fr[k][:, 0, 2], fr[k][:, 2, 2]); w_[k] = np.arctan2((fr[k] @ [1., 0, 0])[:, 2] * -1, (fr[k] @ [1., 0, 0])[:, 0])
    R, r = legs_t(B, R, r, an, fr); out_ = .30 * ramp(t, .9 * u, 1.7 * u) + .10; kn = lambda R, r: knees_t(B, R, r, out_); R, r = kn(R, r)
    # hands: where the table has them; before, the far one hangs; afterwards they go to where the nut is started
    hang = {k: free_hand(B, R, r, k) for k in "LR"}; side = (("L", "left"), ("R", "right")); H, W_ = {}, {}
    # afterwards the left palm goes to the tyre, where it steadies the wheel, the right one towards the pocket with the nut (wheel_pocket)
    fm = lambda k, f, o: (lambda x, y: np.stack([x, y, np.cross(x, y)], 1))(across(J, k, f, o), unit3(o)); q0 = Rn[0]; tyre, away = on_tyre(52); Pn = fk(J, Rn, rn); after = {"L": (tyre - away * .0135, away, np.array([-.2, .1, 1.])), "R": (Pn[0] + q0 @ POCKET_AT, np.array([1., 0, -.10]), np.array([.1, -.35, 1.]))}
    grips_ = {(k, i): (inv[i] @ (np.array(F[ix[i]][name]["p"]) - mp[i]), fm(k, inv[i] @ np.array(F[ix[i]][name]["fingers"]), inv[i] @ np.array(F[ix[i]][name]["out"]))) for k, name in side for i in range(T) if F[ix[i]][name]}
    ia, ib = PAD + int(.76 * r1 * FPS), PAD + int(round(r1 * FPS)); over_ = ramp(t, .76 * r1 - .02, r1)
    for k, name in side:
        sg = 1 if k == "L" else -1; w = np.array([(F[i][name] or {"w": 0.})["w"] for i in ix]); W_[k] = w; H[k] = []
        for i in range(T):
            first = t[i] < (l0 + l1) / 2; fp, fo, ff = [x[i] for x in hang[k]] if first else after[k]; e = w[i]; A0 = fm(k, ff, fo)
            if k == "R" and ia < i < ib: a_, b_ = grips_[k, ia], grips_[k, ib]; e = over_[i]; p = a_[0] * (1 - e) + b_[0] * e + np.sin(np.pi * e) * np.array([-.04, .07, -.03]); A0 = a_[1] @ rexp(rlog((a_[1].T @ b_[1])[None])[0] * e)   # lifted off the tread and laid over it again beside its top
            elif e == 0: p = fp
            else: tp, A1 = grips_[k, i]; A0 = A0 @ rexp(rlog((A0.T @ A1)[None])[0] * e); p = fp * (1 - e) + tp * e + np.sin(np.pi * e) * np.array([sg * .07, .06, -.03])
            H[k].append((p + A0[:, 1] * .0135, A0[:, 0], A0[:, 1]))
    close = {"L": ramp(t, r0 + .62 * r1, r0 + .78 * r1), "R": ramp(t, r0 + .92 * r1, r1 + .05)}; go = 1 - ramp(t, e0 - .02, e0 + .16); move = ramp(t, r0 + .75 * r1, r0 + .84 * r1); q_ = ramp(t, r0 + .60 * r1, r1); far = ramp(t, r0 + .40 * r1, r0 + .75 * r1)
    def hands(i):
        out = []
        for k, sg in (("L", 1), ("R", -1)):
            c = mixp(OPEN, round_tyre(B, k), close[k][i] * go[i]) if k == "L" or move[i] >= 1 else mixp(TOP_GRIP, OPEN, move[i]); at_ = np.array([sg * 1., -.35, -.7]); pole = yaw[i] @ np.array([-1., .15, -.8]) * (1 - q_[i]) + at_ * q_[i] if k == "R" else yaw[i] @ np.array([.45, -.3, -1.]) * (1 - far[i]) + at_ * far[i]; out.append((k, *H[k][i], tuple(pole), c))
        return out
    def solve(R, r):
        H_ = {k: [h[k == "R"][1:4] for h in map(hands, range(T))] for k in "LR"}; R, r = closer(B, R, r, H_, .06, .01); R, r = kn(R, r); B.fixed = True; R, r = B.reach(R, r, hands, lever=.5); B.fixed = False; return R, r
    B.loose = {k: W_[k] < .3 for k in "LR"}; solid = solid_of(B, "wheel", F, ix); R, r = keep_out(B, R, r, solve, solid); B.loose = None
    for k in "LR": R = toes(R, k, np.abs(np.einsum("tij,j->ti", fr[k], [0, 0, 1.])[:, 1]) > .01, w_[k])
    # the eyes go first: from the line round to the wheel, down to his hands on the tyre, over the tyre at the axle while he lifts, then to the hub
    P = fk_all(J, R, r); hd = P[:, BI["head"]] + [0, .10, .08]; yaw_ = (np.degrees(y0) - 22.) * (1 - curve(t, [(-.05, 0.), (.25 * u, .22), (.55 * u, .62), (.85 * u, .92), (1.05 * u, 1.)], 3.)); down = curve(t, [(0., 4.), (.35 * u, 24.), (.9 * u, 42.), (1.6 * u, 48.), (r1, 34.), (held, 16.), (l1, 24.), (s0 + .3, 34.), (e1, 40.)], 3.); ya = np.radians(yaw_) - my; do = np.radians(down); look_ = hd + 2 * np.stack([np.sin(ya) * np.cos(do), -np.sin(do), np.cos(ya) * np.cos(do)], 1)
    R = eyes_on(R, r, J, lambda i: look_[i], 14.)
    s = slice(PAD, PAD + n); B.hall = (mp[s], my[s], hub[s]); B.how = dict(hub=hub_[s])
    return R[s], r[s], dict(solid=solid.cut(s), part=hub_[s], phases={k: [round(a / Tb["seconds"], 4), round(b / Tb["seconds"], 4)] for k, (a, b) in ph.items()}, hits=[dict(phase=round(.64 * u / Tb["seconds"], 3), hand="L", kind="heel", gain=-2.), dict(phase=round(1.20 * u / Tb["seconds"], 3), hand="R", kind="heel", gain=-2.), dict(phase=round((s1 - .06) / Tb["seconds"], 3), hand="R", kind="set", gain=0.)])
def knees_t(B, R, r, out):
    """`knees` with another splay in every frame."""
    Q, q = [], []
    for i in range(len(R)): a, b = knees(B, R[i:i + 1].copy(), r[i:i + 1], float(out[i])); Q.append(a); q.append(b)
    return np.concatenate(Q), np.concatenate(q)


def film(path, B, R, r, mp, my, hub, times, yaw=.6, cell=(1.35, 2.0), cols=8, pitch=0., W=2000):
    """Consecutive pictures in the hall, seen from a camera that stands still: body, wheel, floor."""
    P = []; rows = (len(times) + cols - 1) // cols; M = rot((1, 0, 0), pitch) @ own_(yaw)
    for n, tt in enumerate(times):
        i = min(len(R) - 1, int(round(tt * FPS))); o = np.array([(n % cols - (cols - 1) / 2) * cell[0], -(n // cols) * cell[1], 0]); V = skin(B.V, B.W, B.J, R[i], fk(B.J, R[i], r[i])); V = V @ own_(my[i]).T + mp[i]; P.append((V @ M.T + o, tri_fan(mh_base()["F"]), (.42, .3, .22)))
        if hub is not None: w, f = torus(hub[i]); P.append((w @ M.T + o, f, (.10, .10, .11)))
        q = np.array([[-.62, -.005, -.55], [.62, -.005, -.55], [.62, -.005, .55], [-.62, -.005, .55]]); P.append((q @ M.T + o, np.array([[0, 2, 1], [0, 3, 2]]), (.25, .25, .25)))
    h = cell[1] * rows; preview(path, P, (0, 1.85 - h / 2, 40), (0, 1.85 - h / 2, 0), fov=float(np.degrees(2 * np.arctan(h / 2 / 40))), W=W, H=int(W * h / (cell[0] * cols)), ss=2, nao=3)


POCKET_AT, POCKET_IN = np.array([-.195, .045, .085]), 15   # opening of the side pocket seen from the pelvis (m: to his right, up, forward), frames from there to the hub or back (estimates)
def wheel_pocket(B, nut, wr):
    """Between nut and wrench: the hand goes from the hub to the side pocket on his right hip (wheel_fetch) and comes back with the wrench (wheel_draw). Played backwards it takes the nut out and
    puts the wrench away. The hand runs above the thigh, the elbow behind it, and the wrench stands up out of the fist until it tips over to the hub. Until 26 December the pocket was behind the hip
    and the joints were turned straight from one pose to the other: squatting, the arm hung stiffly behind him and hand and wrench went through the thigh (F108). Pocket and way are estimates."""
    J = B.J; (Rn, rn, _), (Rw, rw, dw) = nut, wr; n = POCKET_IN; u = np.linspace(0, 1, n); u = u * u * (3 - 2 * u); arm = [i for i, b in enumerate(BONES) if b.endswith(".R") and not b.startswith(("thigh", "shin", "foot", "toe"))]
    P = fk(J, Rn[0], rn[0]); q = Rn[0][0]; at = P[0] + q @ POCKET_AT; frame = lambda a, o: (lambda o_, a_: np.stack([a_, o_, np.cross(a_, o_)], 1))(unit3(o), unit3(np.asarray(a, float) - unit3(o) * (np.asarray(a, float) @ unit3(o))))
    up, inw = unit3([.06, 1., .30]), np.array([1., 0, -.10]); own = lambda R, r: (lambda p, h: (p + R[h] @ (hand_frame(J, "R")[1] - J[h]) + R[h] @ hand_frame(J, "R")[0][:, 2] * .0105, R[h] @ hand_frame(J, "R")[0]))(fk(J, R, r)[BI["hand.R"]], BI["hand.R"])
    def way(R1, r1, pose):
        """From the pocket to the first picture of a clip: the body eased over, the palm on a bow over the thigh, the arm solved for it, its end made equal to that of the clip."""
        body_, r_ = np.repeat(R1[None], n, 0), np.repeat(r1[None], n, 0); r_ = rn[0] + (r1 - rn[0]) * u[:, None]
        for i in range(len(BONES)):
            if i not in arm: body_[:, i] = np.einsum("tij,jk->tik", rexp(rlog((R1[i] @ Rn[0][i].T)[None]) * u[:, None]), Rn[0][i])
        g1, H1 = own(R1, r1); A0, A1 = frame(-up, inw), frame(H1[:, 0], H1[:, 2]); sg = np.sign(A1[:, 0] @ H1[:, 0]); D = rlog((A1 @ A0.T)[None])[0]; bow = np.sin(np.pi * u)
        def hands(t): M = rexp((D * u[t])[None])[0] @ A0; return [("R", at * (1 - u[t]) + g1 * u[t] + np.array([-.02, .075, 0]) * bow[t], M[:, 0] * sg, M[:, 1], np.array([-.55, .05, -1.]) * (1 - u[t]) + np.array([-1., -.7, -.45]) * u[t], pose)]
        B.fixed = True; Q, r_ = B.reach(body_, r_, hands, it=0); B.fixed = False
        for i in arm: Q[:, i] = np.einsum("tij,tjk->tik", rexp(rlog((R1[i] @ Q[-1, i].T)[None]) * (u ** 2)[:, None]), Q[:, i])
        return Q, r_
    Rf, rf = way(Rn[0], rn[0], "part"); Rf, rf = Rf[::-1].copy(), rf[::-1].copy(); Rd, rd = way(Rw[0], rw[0], "wrench"); T = n; h = BI["hand.R"]
    x = dw["shaft"]; a = np.cross(x, np.roll(x, -4, 0)); a *= np.sign(a @ a[np.argmax(np.linalg.norm(a, axis=1))])[:, None]; a = a.sum(0); a *= np.sign(a[1] + 1e-6); k = unit3(a - x[0] * (x[0] @ a)); M = np.stack([x[0], np.cross(k, x[0]), k], 1)
    H = np.array([fk(J, Rd[t], rd[t])[h] for t in range(T)]); mine = Rw[0][h].T; F = np.einsum("tij,jk->tik", Rd[:, h], mine @ M); A = H + np.einsum("tij,j->ti", Rd[:, h], mine @ (dw["nut"] - fk(J, Rw[0], rw[0])[h])); part = np.broadcast_to([0, HUB_Y, .50], (T, 3))
    return (Rf, rf, dict(nut=NUT, part=part)), (Rd, rd, dict(nut=dw["nut"], frame=F, at=A, part=part, hits=[dict(phase=.96, hand="R", kind="set", gain=-6.)]))


BACK = .020   # so far (m) the wrench lies from the roots of the fingers towards the wrist
def fist(B, R, r):
    """The right hand closes round the wrench (D485). The solver put the handle right under the roots of the fingers, where the first bones touch it before they bend: the little finger stayed
    straight, the others hooked, an open hand lying on the tool. The hand goes on by BACK along its fingers, tool and turn of the hand stay, the elbow keeps its side."""
    J = B.J; pose = close_on(J, B.tip, "R", BAR["wrench"], back=BACK)[:2]; H, gc = hand_frame(J, "R"); h, e, u = BI["hand.R"], BI["forea.R"], BI["uparm.R"]; R = R.copy(); last = {}; miss = 0
    for t in range(len(R)):
        P = fk(J, R[t], r[t]); M = R[t][h] @ H; to = P[h] + M[:, 1] * BACK; pole = P[e] - (P[u] + P[h]) / 2; g = to + R[t][h] @ (gc - J[h])
        for _ in range(3): Q = R[t].copy(); la = dict(last); arm_ik(J, Q, fk(J, Q, r[t]), "R", g, M[:, 0], M[:, 2], pole, last=la); d = to - fk(J, Q, r[t])[h]; g = g + d
        R[t], last = Q, la; miss = max(miss, np.linalg.norm(d)); B.hold(R[t], "R", pose, t / len(R))
    print("  fist %s, hand off by %.4f" % (np.round(pose[0]).tolist(), miss)); return R


TURNS, SETON = 3, .16   # so many turns of the hand start the nut, after this share of the clip in which it is put on the axle (estimates)
def one_hand(B, R, r, only=None):
    """The left hand holds the wheel on the axle all the time the right one is busy (D488): the grip of the lift, unchanged, his fingers round the tyre."""
    J = B.J; g = table()["frames"][-1]["left"]; p, o, f = (np.array(g[q], float) for q in ("p", "out", "fingers")); pose = round_tyre(B, "L"); last = {}; miss = 0; R = R.copy()
    for t in range(len(R)) if only is None else only: Q = R[t].copy(); miss = max(miss, arm_ik(J, Q, fk(J, Q, r[t]), "L", p + o * .0135, across(J, "L", f, o), o, np.array([1, -.35, -.7]), last=last)); R[t] = Q; B.hold(R[t], "L", pose, 0.)
    print("  one hand on the wheel, off by %.4f" % miss); return R
def start_nut(B, R, r):
    """He brings the nut to the end of the axle, his hand over it, puts it on and starts it with three turns of the wrist: closes his fingers, turns, opens them, goes back. Played once, from the first picture to the
    last (timing.ts). Before 29 December it was a loop that began anywhere, with a searching to and fro and an open palm turned up: it looked as if he fumbled at the wheel (D488). R, r: body of the clips at the nut."""
    J = B.J; T = len(R); ph = np.arange(T) / (T - 1); on = ramp(ph, 0, SETON); c = np.clip((ph - SETON) / (.97 - SETON), 0, 1) * TURNS; k, c = np.minimum(np.floor(c), TURNS - 1), c - np.minimum(np.floor(c), TURNS - 1)
    go = np.where(c < .52, ramp(c, 0, .52), 1 - ramp(c, .56, 1.)); hold = np.where(c < .52, 1., 1 - np.sin(np.pi * np.clip((c - .52) / .48, 0, 1))); hold = np.where((k == TURNS - 1) & (c > .56), np.minimum(hold, 1 - ramp(c, .56, .8)), hold); a = np.radians(-12 + 80 * go); deep = (k + np.where(c < .52, go, 1.)) / TURNS; out = .055 * (1 - on) + .012 * (1 - deep)
    R = one_hand(B, R, r); last = {}; miss = 0
    for t in range(T):
        ou = np.array([np.sin(a[t]), -np.cos(a[t]), 0]); g = NUT + [0, 0, -.060 - out[t]] - ou * (.012 + .012 * (1 - hold[t])); Q = R[t].copy()
        miss = max(miss, arm_ik(J, Q, fk(J, Q, r[t]), "R", g, across(J, "R", (0, -.30, 1.), ou), ou, np.array([-1., -.35, -.5]), last=last)); R[t] = Q; B.hold(R[t], "R", mixp(OPEN, B.grip[("R", "part")][:2], hold[t]), 0.)
    print("  nut started, hand off by %.4f" % miss); w = np.radians(80) * (k + np.where(c < .52, go, 1.))
    return R, r, dict(nut=NUT, frame=np.stack([rot((0, 0, 1), q) for q in w]), at=NUT - out[:, None] * [0, 0, 1.], part=np.broadcast_to([0, HUB_Y, .50], (T, 3)), hits=[dict(phase=round(SETON, 2), hand="R", kind="set", gain=-9.)])
def in_hand(B, R, r, nut):
    """Where the nut is while the hand of `wheel_fetch` brings it (played backwards): as it lies in the fingers in the first picture at the axle."""
    Rn, rn, d = nut; J = B.J; h = BI["hand.R"]; H0 = fk(J, Rn[0], rn[0])[h]; q = Rn[0][h].T; return dict(frame=np.stack([x[h] @ q @ d["frame"][0] for x in R]), at=np.stack([fk(J, x, y)[h] + x[h] @ q @ (d["at"][0] - H0) for x, y in zip(R, r)]))
def let_go(B, R, r, wheel_right):
    """The last pictures of the lift, `release`: the left hand stays, the right one leaves the tyre for his pocket. In the clip for the other side of the car it was the other way round, and then the hands changed over."""
    ph = table()["phases"]["release"]; T = len(R); i0 = min(T - 2, int(round(ph[0] * FPS))); J = B.J; R = one_hand(B, R, r, range(i0, T)); h = BI["hand.R"]; H, gc = hand_frame(J, "R"); own = lambda t: (fk(J, R[t], r[t])[h] + R[t][h] @ (gc - J[h] + H[:, 2] * .024), R[t][h] @ H)
    p0, A0 = own(i0); o1 = np.array([1., 0, -.10]); o1 /= np.linalg.norm(o1); f1 = np.array([.1, -.75, .6]); f1 -= o1 * (f1 @ o1); f1 /= np.linalg.norm(f1); A1 = np.stack([np.cross(f1, o1), f1, o1], 1); A1[:, 0] *= np.sign(np.linalg.det(np.stack([np.cross(f1, o1), f1, o1], 1)) * np.linalg.det(H)); D = rlog((A1 @ A0.T)[None])[0]; last = {}; fin = round_tyre(B, "R"); P = fk(J, R[i0], r[i0]); e0 = P[BI["forea.R"]] - (P[BI["uparm.R"]] + P[h]) / 2; e0 /= np.linalg.norm(e0); e1 = np.array([-.55, .05, -1.]) / 1.14   # the elbow from where it is to where `wheel_pocket` has it
    for t in range(i0 + 1, T):
        v = (t - i0) / (T - 1 - i0); u = .7 * (.6 * v + .4 * v * v * (3 - 2 * v));   # the rest of the way in the change to the next clip (change.ts) P = fk(J, R[t], r[t]); p1 = P[0] + R[t][0] @ POCKET_AT; M = rexp((D * u)[None])[0] @ A0; Q = R[t].copy(); arm_ik(J, Q, P, "R", p0 * (1 - u) + p1 * u + np.array([-.07, .03, -.06]) * np.sin(np.pi * u), M[:, 0], M[:, 2], e0 * (1 - u) + e1 * u, last=last); R[t] = Q; B.hold(R[t], "R", mixp(fin, OPEN, min(1., u * 2.5)), 0.)
    return R


def all_(B, m):
    """name -> (R, root, dict): what `handle.clips` made until 26 December, walk, wait and lift now from here."""
    out = {}; miss = lambda k: (print("  %s miss %.3f" % (k, B.miss)), setattr(B, "miss", 0)); nut = wheel_nut(B); nut = start_nut(B, *nut[:2]); miss("nut"); out["wheel_roll_r"] = wheel_roll(B, m); miss("roll"); out["wheel_lift_r"] = wheel_lift(B, nut); miss("lift"); out["wheel_hold_r"] = wheel_hold(B); miss("hold"); out["wheel_carry"] = wheel_carry(B, m); miss("carry")
    for k in ("roll", "lift", "hold"): out["wheel_%s_l" % k] = mirrored(*out["wheel_%s_r" % k])
    for w, k in ((0, "side"), (1, "rear")): out["push_car_" + k] = push_car(B, m, w, True); out["push_car_%s_stand" % k] = push_car(B, m, w, False); miss("push " + k)
    out["wheel_nut"] = nut; out["wheel_wrench"] = wheel_wrench(B); miss("wrench"); out["wheel_fetch"], out["wheel_draw"] = wheel_pocket(B, out["wheel_nut"], out["wheel_wrench"]); miss("pocket")
    for q in ("wheel_wrench", "wheel_draw"): out[q] = (one_hand(B, fist(B, *out[q][:2]), out[q][1]), *out[q][1:])
    Rf, rf, d = out["wheel_fetch"]; out["wheel_fetch"] = Rf, rf, dict(d, **in_hand(B, Rf, rf, out["wheel_nut"]))
    for q in ("wheel_lift_r", "wheel_lift_l"): out[q] = (let_go(B, *out[q][:2], q), *out[q][1:])
    return out


if __name__ == "__main__":   # wheelclips.py bodies picture
    for m in sys.argv[1]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.name = m; B.misses = []; print("==", m); nut = wheel_nut(B); R, r, d = wheel_lift(B, nut); mp, my, hub = B.hall; print("misses", B.misses); report(B, R, r, d)
        for q, yaw in (("a", -.7), ("b", 2.2)): film(sys.argv[2] + "_%s_%s.png" % (m, q), B, R, r, mp, my, hub, np.arange(0, 3.95, .125), yaw)
        R, r, d = wheel_hold(B); n = len(R); film(sys.argv[2] + "_%s_h.png" % m, B, R, r, np.zeros((n, 3)), np.zeros(n), np.broadcast_to(0., (n, 3)), np.linspace(0, n - 1, 8) / FPS, .5); film(sys.argv[2] + "_%s_i.png" % m, B, R, r, np.zeros((n, 3)), np.zeros(n), None, np.linspace(0, n - 1, 8) / FPS, 0.)
        for q, (R, r, d) in (("c", wheel_carry(B, m)), ("n", nut), ("w", wheel_wrench(B)), ("r", wheel_roll(B, m))): n = len(R); hub = np.broadcast_to(d["part"][0], (n, 3)); [film(sys.argv[2] + "_%s_%s%d.png" % (m, q, j), B, R, r, np.zeros((n, 3)), np.zeros(n), hub, np.linspace(0, n - 1, 8) / FPS, yaw) for j, yaw in ((0, -1.2), (1, 2.5))]
