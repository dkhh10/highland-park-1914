"""Clips in which a man handles a part, from reaching for it to letting go. Trunk and legs from capture, played along the
way of the part (a time warp), hands by IK on the part's grips, fingers from what they close round. One pass, no loop."""
import json, sys
from crowdclips import *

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


def wheel_lift(B, spindle=.70, z0=.46, z1=.40, z2=.50, low=12., knee=.19, dip=(38., 40.)):
    """Phases (s). The hands sit `low` degrees under the middle of the wheel."""
    K = dict(reach=.15, grip=1.0, load=1.40, lift=1.80, aim=2.95, seat=3.35, on=3.85, release=4.05, end=4.95); T = int(K["end"] * FPS) + 1; t = (np.arange(T + 2 * PAD) - PAD) / FPS; J = B.J
    hub = np.zeros((len(t), 3)); wob = np.exp(-((t - 3.12) / .16) ** 2)
    hub[:, 1] = track(t, [(K["load"], HUB0), (K["load"] + .28, HUB0 + .035), (K["lift"], HUB0 + .04), (K["aim"], spindle + .012), (K["seat"], spindle), (9, spindle)]) + .008 * wob; hub[:, 0] = .010 * wob
    hub[:, 2] = track(t, [(K["load"], z0), (K["lift"] + .5, z1), (K["seat"], z1 + .02), (K["on"], z2), (9, z2)])
    R, r = B.cm("115_08"); fw = R[0, 0] @ [0, 0, 1.]; R, r = yaw_fix(R, r, fw); r = r - r[0] * [1, 0, 1] - [0, 0, 0]
    tau = track(t, [(K["reach"], 23.), (K["grip"], 35.), (K["load"], 35.5), (K["load"] + .3, 36.2), (K["lift"], 36.6), (K["aim"], 47.), (K["seat"], 47.2), (K["on"], 47.6), (K["release"] + .1, 48.), (K["end"], 53.)])
    R, r = warp(R, r, tau); T_ = len(t); r = r.copy()
    r[:, 1] -= track(t, [(K["reach"], .06), (K["grip"], .02), (K["lift"], .02), (K["aim"], knee), (K["on"], knee + .02), (K["release"], knee + .02), (K["end"], .06)])   # stays in his knees while he holds the wheel up
    r[:, 2] += track(t, [(-.3, -.02), (K["grip"], -.10), (K["load"], -.10), (K["lift"], -.13), (K["aim"], -.09), (K["seat"], -.08), (K["on"], .0), (9, .0)])   # leans back into the load, then follows the wheel on
    R = spine_pitch_t(R, track(t, [(K["reach"], 0.), (K["grip"], -20.), (K["lift"], -20.), (K["aim"], -4.), (9, 2.)]))
    R, r = B.plant(R, r, {"L": (.21, .12, 20), "R": (-.21, -.10, -24)}); a = np.radians(low); y, z = -np.sin(a), np.cos(a)
    close = ramp(t, K["grip"] - .30, K["grip"] + .12) * (1 - ramp(t, K["release"], K["release"] + .28)); on = ramp(t, K["reach"], K["grip"] - .12) * (1 - ramp(t, K["release"] + .12, K["end"]))
    dn = np.radians(track(t, [(K["lift"], dip[0]), (K["aim"], dip[1]), (9, dip[1])]))
    def hands(i):
        out = []
        for k, sg in (("L", 1), ("R", -1)):
            # on the wheel: palm on the tread, fingers over it to the car and down
            g = hub[i] + np.array([sg * R_TREAD * z, R_TREAD * y, 0]); palm = np.array([-sg * z, -y, 0.]); fin = np.array([0., -np.sin(dn[i]), np.cos(dn[i])]); before = t[i] < 2.5
            # before: right hand on top of the wheel where it has been rolling, left on the way; after: both hands come back to the nut
            if before: f, fp, ff = (hub[i] + [0, R_TREAD, 0], (0, -1., -.12), (.45, -.12, .9)) if k == "R" else (np.array([.34, .78, .22]), (-.8, -.1, -.4), (-.1, -.9, .45))
            else: f, fp, ff = np.array([sg * .11, spindle + .06, z2 - .12]), (-sg * 1., -.3, .2), (-sg * .1, -.25, 1.)
            u = on[i]; w = np.sin(np.pi * u); p = f * (1 - u) + g * u + np.array([sg * .09, 0, -.02]) * w; q = unit3(unit3(fp) * (1 - u) + unit3(palm) * u); b = across(J, k, unit3(ff) * (1 - u) + unit3(fin) * u, q)
            out.append((k, p, b, q, (sg * .95, -.5, -.45), mixp(OPEN, TYRE_GRIP, close[i])))
        return out
    B.fixed = True
    R, r = B.reach(R, r, hands, lever=.5); R = B.look(R, r, lambda i: hub[i] + [0, .1, 0], .6); s = slice(PAD, PAD + T); B.fixed = False
    return R[s], r[s], dict(part=hub[s], phases={k: round(v / K["end"], 4) for k, v in K.items()}, hits=[dict(phase=round(K["on"] / K["end"], 3), hand="R", kind="seat", gain=0.)])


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
    J = B.J; P = fk_all(J, R, r); g = lambda M, v: np.einsum("tij,j->ti", M, v); deg = lambda u, v: np.degrees(np.arccos(np.clip((u * v).sum(1) / np.linalg.norm(u, axis=1) / np.linalg.norm(v, axis=1), -1, 1)))
    for k in "LR": w = deg(g(R[:, BI["hand." + k]], J[BI["f31." + k]] - J[BI["hand." + k]]), P[:, BI["hand." + k]] - P[:, BI["foreb." + k]]); e = deg(P[:, BI["forea." + k]] - P[:, BI["uparm." + k]], P[:, BI["hand." + k]] - P[:, BI["forea." + k]]); print(k, "wrist bend every 10th frame", w[::10].astype(int), "elbow", e[::10].astype(int))
    print("pelvis", P[::10, 0, 1].round(2), "head y", P[::10, BI["head"], 1].round(2), "head z - wheel z", (P[:, BI["head"], 2] - d["part"][:, 2])[::10].round(2))


def look(path, B, d, yaws=(-.9, 1.9), n=10, side=False):
    P = []; T = len(d["R"])
    for row, yaw in enumerate(yaws):
        M = rot((0, 1, 0), yaw)
        for i, t in enumerate(np.linspace(0, T - 1, n).astype(int)):
            o = np.array([(i - (n - 1) / 2) * 1.15, -row * 2., 0]); V = skin(B.V, B.W, B.J, d["R"][t], fk(B.J, d["R"][t], d["root"][t])); P.append((V @ M.T + o, tri_fan(mh_base()["F"]), (.42, .3, .22))); W_, F_ = torus(d["part"][t], side=side); P.append((W_ @ M.T + o, F_, (.10, .10, .11)))
    h = 2. * len(yaws); preview(path, P, (0, 1.9 - h / 2, 40), (0, 1.9 - h / 2, 0), fov=float(np.degrees(2 * np.arctan(h / 2 / 40))), W=2000, H=int(2000 * h / (1.15 * n + .4)), ss=2, nao=3)


if __name__ == "__main__":
    m = sys.argv[1]; V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); R, r, d = wheel_lift(B); report(B, R, r, d); print("miss %.3f" % B.miss, len(R), "frames"); look(sys.argv[2], B, dict(R=R, root=r, **d))
    R, r, d = wheel_roll(B, m); report(B, R, r, d); print("roll miss %.3f" % B.miss, len(R), "frames, %.2f m/s" % d["speed"]); look(sys.argv[2].replace(".png", "_roll.png"), B, dict(R=R, root=r, **d), yaws=(-.9, -2.2), n=8, side=True)
