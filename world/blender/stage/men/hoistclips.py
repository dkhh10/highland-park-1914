"""The motor of 1914 on its hoist (S001 p.144, S147 p.23; D263). `hoist_lead`: one man leads it over the line by its front end, sets one foot on the rail and, a hand on
the casting, lowers his block with the other. `hoist_gear`: the second man on the
platform beside the rear end, a hand on the gear case, the other at his chain; upright while it hangs, bent at the last. Hands, place and turn from the shared table
(world/stage/hoist.ts, sampled by tools/men_hoist.ts); the body from capture 40_10 (a standing man), steps, back and knees by hand (estimate)."""
import json, os, sys
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator
from crewclips import *


def curve(t, keys, soft=2.5):
    """Through keys (time, value) without stopping at each; level before the first and after the last."""
    k = np.array([q[0] for q in keys], float); v = np.array([np.atleast_1d(q[1]) for q in keys], float); out = PchipInterpolator(k, v)(np.clip(t, k[0], k[-1])); out = gaussian_filter1d(out, soft, axis=0, mode="nearest"); return out[:, 0] if np.isscalar(keys[0][1]) else out


LINK = ([(66, 84, 48), (68, 86, 50), (70, 86, 50), (72, 84, 48)], (26, 36, 32, 16))   # round a chain of 2 cm
def hoist_table(): return json.load(open(os.path.join(CACHE, "handle_hoist.json")))
def ended(B, S, R, r, F, ix, at, ph, T_, n, solid, **k):
    s = slice(PAD, PAD + n); return R[s], r[s], dict(solid=solid.cut(s), part=at[s], phases={q: [round(a / T_, 4), round(b / T_, 4)] for q, (a, b) in ph.items()}, **k)


def elbow_back(B, R, r, H, was, w, hold):
    """Direction of the right elbow while his hand works the chain close before his chest: down, a little behind him and out; before and after (`hold`) as at the first and last touch. The hand goes up and down in the plane square to it, so the elbow stays where it is
    when the hand passes the height of the shoulder; with a direction fixed in the hall it whipped from behind him to his side and back with every pull (up to 1,400 degrees a second)."""
    P = np.stack([fk(B.J, R[t], r[t])[BI["uparm.R"]] for t in range(len(R))]); h = (np.array([q[0] for q in H["R"]]) - P) * [1, 0, 1]; at = np.where(hold)[0]; h = h[np.clip(np.arange(len(h)), at[0], at[-1])]; h = np.stack([gaussian_filter1d(h[:, q], 4., mode="nearest") for q in range(3)], 1)
    n = np.cross(h, [0, 1., 0]); n *= np.where(n[:, 0] + n[:, 2] > 0, -1, 1)[:, None]; n /= np.maximum(np.linalg.norm(n, axis=1), 1e-6)[:, None]; n = n * .45 - [0, 1., 0]; n /= np.linalg.norm(n, axis=1)[:, None]; return np.asarray(was) / np.linalg.norm(was) * (1 - w[:, None]) + n * w[:, None]   # hangs under the arm, a little behind him and out: level with the shoulder it did not read as a pull (F84)
def spine_yaw_t(R, deg):
    """Trunk turned about the upright, frame by frame: to the left (+) or to the right (-); hips and head stay."""
    R = R.copy()
    for i, k in ((1, .3), (2, .6), (3, .9), (4, 1.), (5, .6), (6, .2), (BI["clav.L"], 1.), (BI["clav.R"], 1.)): R[:, i] = rot((0, 1, 0), np.radians(np.asarray(deg) * k)) @ R[:, i]
    return R
STEPS = (.66, 1.22), (1.30, 1.92), (2.10, 3.05)   # seconds: left foot to the side, right foot to where it stays, left foot up on the rail while his weight is still over the right one. Estimate: a step 0.6 s, the high one 0.95 s
TURN, BACK, OVER = -25., .015, (.165, .213)   # while he lowers: right shoulder back (deg), hips back from the chain (m); way of the motor (m) over which he does it. Estimates


def one_and_chain(B, R, r, H, W_, poles, lever, solid, right=None, most=.20, chain=None):
    """Left palm flat on the casting, right fist round the hand chain (or, `right(i)`, whatever that hand has just then)."""
    B.loose = {k: W_[k] < .3 for k in "LR"}; pose = lambda k, i: TOPS if k == "L" else right(i) if right else LINK; near = lambda k, i: 1. if right and k == "R" else np.clip(1.6 * W_[k][i] - .6, 0, 1)
    go = lambda R, r, p: B.reach(R, r, lambda i: [(k, *H[k][i], p[k][i] if np.ndim(p[k]) == 2 else p[k], mixp(OPEN, pose(k, i), near(k, i))) for k in "LR"], lever=lever)
    def solve(R, r):
        R, r = closer(B, R, r, H, most=most); B.fixed = True
        if chain is None: R, r = go(R, r, poles)
        else: had = len(B.misses); Q, q = go(R.copy(), r, poles); del B.misses[had:]; R, r = go(R, r, dict(poles, R=elbow_back(B, Q, q, H, poles["R"], *chain)))   # once for the trunk, then with the elbow that goes with it
        B.fixed = False; return R, r
    R, r = keep_out(B, R, r, solve, solid); B.loose = None; return R, r


AFTER = lambda at: dict(ABOUT, R=(at, (.9, .1, .1), (.05, -.3, .95)))   # from the chain the hand goes down before him or out beside him; straight to his side it passed his bent shoulder and the forearm spun
def raised(B, R, r, k, up):
    """A foot set on something high: hip and foot lie nearly level, so the knee points up, ahead and a little out (on the way there along the rail, not over it), and both bones keep the plane of the knee (the rule for standing legs,
    ahead of the hips, turns a thigh there from one picture to the next by half a circle)."""
    J = B.J; sg = 1 if k == "L" else -1
    for t in np.where(up > .02)[0]:
        P = fk(J, R[t], r[t]); h, n, f = (P[BI[b + k]] for b in ("thigh.", "shin.", "foot.")); g = float(np.clip(up[t] * 4, 0, 1)); g = g * g * (3 - 2 * g); ax = unit3(f - h); pr = lambda v: v - ax * (v @ ax); c = (h + ax * ((n - h) @ ax)); k_ = float(ramp(np.array([up[t]]), .5, 1.)[0]); w = unit3(pr(np.array([-.68 * sg, .6, .73]) * (1 - k_) + np.array([.55 * sg, .9, .8]) * k_)); a = pr(n - h); a = unit3(a) * (1 - g) + w * g; n2 = c + unit3(pr(a)) * np.linalg.norm(pr(n - h))
        side = unit3(np.cross(n2 - h, f - n2)); side = side * np.sign(side[0] or 1); fr0 = {b: R[t][BI[b + k]].copy() for b in ("thigh.", "shin.")}
        for b, u, v in (("thigh.", h, n2), ("shin.", n2, f)):
            y = -unit3(v - u); A0 = fr0[b]; b0 = J[BI["shin." + k if b == "thigh." else "foot." + k]] - J[BI[b + k]]; y0 = -unit3(A0 @ b0); M = turn_to(y0, y) @ A0; z = M @ [0, 0, 1.]; z = unit3(z - y * (z @ y)); z2 = np.cross(side, y); R[t][BI[b + k]] = rot(y, np.arctan2(np.cross(z, z2) @ y, z @ z2) * g) @ M
    return R
def turn_to(a, b):
    c = np.cross(a, b); n = np.linalg.norm(c); return np.eye(3) if n < 1e-9 else rot(c / n, np.arctan2(n, a @ b))


def hoist_lead(B, S):
    """At the front end from beginning to end: one palm on the nose of the crankcase and one under it he walks the motor over the line and turns round it, a step with each foot. With the last
    of it the left foot goes up on the rail, then the right hand to the chain; weight on the leg on the floor, that knee nearly straight. He follows the end down with his back."""
    J = B.J; Tb = S["lead"]; F = [dict(f) for f in Tb["frames"]]; n, ix, t = span(F); T = len(ix); ph = Tb["phases"]; (m0, m1), (g0, g1), (s0, s1), (e0, e1) = (ph[k] for k in ("move", "regrip", "seat", "release")); d = m1 - m0; h_ = J[BI["foot.L"]][1] + SOLE
    # the way of the right hand from the nose to the chain: straight over, not by his side
    a_ = np.array([f["a"] for f in F]); under, fist = [i for i in range(n) if a_[i] < .1995], [i for i in range(n) if a_[i] >= .2005]; true = {k: np.array([F[i][q]["w"] for i in ix]) for k, q in (("L", "left"), ("R", "right"))}
    for i in range(n):
        if not .16 < a_[i] < .215: continue
        u, v = F[min(i, under[-1])]["right"], F[max(i, fist[0])]["right"]; q = float(ramp(np.array([a_[i]]), .165, .213)[0]); fr = lambda h: (lambda y, z: np.stack([np.cross(y, z), y, z], 1))(unit3(np.array(h["out"])), unit3(np.array(h["fingers"]) - np.array(h["out"]) * np.dot(h["fingers"], h["out"])))
        A = fr(u); A = A @ rexp(rlog((A.T @ fr(v))[None])[0] * q); F[i]["right"] = dict(p=list(np.array(u["p"]) * (1 - q) + np.array(v["p"]) * q), out=list(A[:, 1]), fingers=list(A[:, 2]), thick=0, w=1.)
    R, r = still(B, T, {"L": (.14, .08, 10), "R": (-.15, -.08, -14)}); mp = np.array([F[i]["man"]["p"] for i in ix]); my = np.array([F[i]["man"]["yaw"] for i in ix]); an, fr_ = {}, {}
    # his feet stand in the hall, he turns over them: the left one goes first, to the side he moves to, then the right one, to where it stays, and from the floor the left one goes up on the rail while the motor comes to rest
    own = lambda q, x, z: q[0] * [1, 0, 1] + rot((0, 1, 0), q[1]) @ [x, 0, z]; im = int(np.argmin(abs(t - (m0 + .5 * d)))); a, b, c = (mp[PAD], my[PAD]), (mp[im], my[im]), (mp[-1], my[-1]); rail, floor = (np.array(Tb["feet"][k]) for k in ("rail", "floor")); (l0, l1), (r0, r1), up1 = STEPS; tq = lambda a: float(np.interp(a, a_, np.arange(n) / 30.)); d0, d1 = tq(.243), tq(.284); dn = ramp(t, d0, d1); up = ramp(t, *up1) * (1 - dn); N_, O_ = np.array([-.813, 0, -.582]), np.array([-.582, 0, .813]); w = np.sin(np.pi * np.clip(up, 0, 1)); deg = np.degrees; from_ = floor * [1, 0, 1] + rot((0, 1, 0), c[1]) @ np.array([.115, 0, -.08])   # beside and a little behind where the right one comes down, or his legs crossed
    A, wa, pa = step(t, l0, l1, own(a, .14, .08), from_, deg(a[1]) + 10, deg(b[1]) + 10, .06); C, wc, pc = step(t, r0, r1, own(a, -.15, -.08), floor, deg(a[1]) - 14, deg(c[1]) - 34, .07)
    for k, q, yaw, pit in (("L", A, wa, pa), ("R", C, wc, pc)):
        if k == "L":   # up along the rail first and then over it: straight across, the knee went through the rail. Down again before the car's front axle has come up behind his foot: after way .285 m his knee would have to go through it
            ax = lambda v: rot((0, 1, 0), c[1]) @ np.array(v, float); low_ = np.where((t < s0)[:, None], from_, own(c, .17, -.10) + O_ * .09); C1 = low_ + ax([-.45, 0, .89]) * .27 + [0, .25, 0]; C2 = rail + ax([-.73, 0, -.68]) * .24 + [0, .23, 0]; u_ = up[:, None];
            q = np.where((t < up1[0])[:, None], q, low_ * (1 - u_) ** 3 + 3 * C1 * u_ * (1 - u_) ** 2 + 3 * C2 * u_ ** 2 * (1 - u_) + rail * u_ ** 3); e = c[1] + np.radians(10); yaw = np.where(t < s0, yaw * (1 - up) + (e + .1) * up, e + .1 * up); pit = pit + .35 * w
        q[:, 1] += h_; an[k] = np.einsum("tij,tj->ti", rot((0, 1, 0), -my), q - mp * [1, 0, 1]); fr_[k] = np.stack([rot((0, 1, 0), u - v) @ rot((1, 0, 0), p) for u, v, p in zip(yaw, my, pit)])
    low = ramp(t, s0 + .35 * (s1 - s0), s1) * (1 - ramp(t, e0, e0 + .8)); P = fk_all(J, R, r)[:, 0]
    # where his hips are in the hall: first over the foot that will stand, only then does the other one leave the floor; between two feet again when it has come down. Over to the rail he leans when the foot is on it
    on = lambda q, y, x, z: q * [1, 0, 1] + rot((0, 1, 0), y) @ [x, 0, z]; ya, yb, yc = a[1], b[1], c[1]; Ro = own(a, -.15, -.08); mid = lambda u, v, k: u * (1 - k) + v * k
    far = float(np.clip(.215 - (np.linalg.norm(J[BI["uparm.L"]] - J[BI["hand.L"]]) - .434), .15, .22))   # a man with longer arms need not lean so far over
    over = [(-.4, own(a, .0, .0)), (.05, own(a, .0, .0)), (l0, on(Ro, ya, .02, .06)), (l0 + .7 * (l1 - l0), on(Ro, ya, .03, .06)), (r0, on(from_, yb, -.06, .0)), (r0 + .6 * (r1 - r0), on(from_, yb, -.05, .02)), (up1[0], on(floor, yc, .05, .0)), (up1[1] - .25, on(floor, yc, .06, .02))]
    hips = curve(t, [(u, v) for u, v in over] + [(up1[1] + .15, on(floor, yc, .12, .04)), (m1 + .25, on(floor, yc, far, far - .10)), (tq(.17), on(floor, yc, far, far - .10)), (tq(.19), on(floor, yc, .15, .05))] + [(d0 - .1, on(floor, yc, .08, -.02)), (d1 + .1, on(floor, yc, .11, -.01)), (s0 + .6 * (s1 - s0), on(floor, yc, .11, -.02)), (e0, on(floor, yc, .11, -.05)), (e1, on(floor, yc, .08, -.06))], 4.)
    # nobody stands still under a load: his weight goes to and fro, he breathes, and each pull on the chain goes through his back (sizes and periods: estimate)
    live = ramp(t, up1[1] + .1, m1 + .4); y_ = np.array([F[i]["right"]["p"][1] if F[i]["right"] and a_[i] > .2005 else 1.45 for i in ix]); pull = gaussian_filter1d(1.45 - y_, 2.) * (a_[ix] > .2005); sx, sz = .024 * np.sin(2 * np.pi * t / 3.1 + .4) + .009 * np.sin(2 * np.pi * t / 1.9), .020 * np.sin(2 * np.pi * t / 4.1 + 1.7); breath = np.sin(2 * np.pi * t / 3.6)
    want = np.einsum("tij,tj->ti", rot((0, 1, 0), -my), hips - mp * [1, 0, 1]); r = r + np.stack([want[:, 0] - P[:, 0] + live * sx, -.012 - .008 * up - .05 * low + .006 * live * np.sin(2 * np.pi * t / 3.7 + 1.9), want[:, 2] - P[:, 2] + live * sz], 1); r[:, 2] -= BACK * ramp(t, tq(OVER[0]), tq(OVER[1])) * (1 - ramp(t, e0 + .1, e1 + .3))
    R = spine_pitch_t(R, 2 + 4 * ramp(t, *ph["reach"]) + 21 * ramp(t, up1[1] - .35, m1 + .3) * (1 - ramp(t, e0 - .2, e0 + .9)) + 5 * low + live * (1.6 * breath + 14 * pull)); R, r = legs_t(B, R, r, an, fr_); R, r = knees(B, R, r, .15)
    raised(B, R, r, "L", up)
    c_ = ramp(t, tq(OVER[0]), tq(OVER[1])) * (1 - ramp(t, e0 + .1, e1 + .3)); R = spine_yaw_t(R, TURN * c_)   # bent over the chain he had the right shoulder 6 to 9 cm from his hand and the arm folded shut
    H, W_ = hands_of(B, F, ix, t, ABOUT, dict(AFTER((-.28, .85, .40)), L=((.40, .90, .30), (-.7, -.6, .1), (-.1, -.35, .9)))); solid = solid_of(B, "motor", F, ix); at_ = a_[ix]; R, r = one_and_chain(B, R, r, H, true, {"L": (.6, -.8, -.3), "R": (-.45, -1., -.3)}, .5, solid, lambda i: mixp(UNDER, LINK, float(np.clip((at_[i] - .185) / .02, 0, 1))), most=.15, chain=(ramp(t, tq(OVER[0]), tq(OVER[1])), (at_ > .2005) & (t < e0)))   # he leans over to it; with the hips there his thigh stood in the rail
   
    # his eyes: the nose of the motor, down to where it has to go, along to the man at its tail, back; with every glance the head goes along
    at = np.array([F[i]["left"]["p"] for i in ix]) + [0, -.05, .1]; at = at + curve(t, [(-.4, (0, 0, 0)), (up1[0] - .25, (0, 0, 0)), (up1[0] + .25, (-.05, -.45, -.10)), (up1[1] - .15, (0, -.25, 0)), (m1 + .2, (0, 0, 0)), (m1 + .7, (0, .02, 0)), (m1 + 1.0, (.30, -.10, .50)), (m1 + 1.6, (.30, -.10, .50)), (m1 + 1.9, (-.12, .12, -.05)), (s0 + .2, (-.10, .05, 0)), (s0 + .5, (0, -.30, .10)), (s0 + 1.2, (0, -.25, .10)), (s0 + 1.5, (.35, -.05, .50)), (s0 + 2.0, (.35, -.05, .50)), (s0 + 2.3, (.05, -.25, .10)), (e0, (.05, -.15, .10)), (e1, (.1, 0, .2))], 4.); R = B.look(R, r, lambda i: at[i], .6); T_ = Tb["seconds"]; hit = lambda s_, h, k, g: dict(phase=round(s_ / T_, 3), hand=h, kind=k, gain=g)
    if B.__dict__.get("tell"): Q = fk_all(J, R, r); print("  t, knees L-R, ankles L-R", [(round(float(t[i]), 1), round(float(Q[i, BI["shin.L"], 0] - Q[i, BI["shin.R"], 0]), 2), round(float(Q[i, BI["foot.L"], 0] - Q[i, BI["foot.R"], 0]), 2)) for i in range(0, T, 6)])
    return ended(B, S, R, r, F, ix, at, ph, T_, n, solid, hits=[hit(l1, "L", "heel", -3.), hit(r1, "R", "heel", -3.)] + [hit(up1[1], "L", "heel", 0.), hit(d1 - .03, "L", "heel", -2.), hit(s1 - .1, "R", "set", 3.)])


def hoist_gear(B, S):
    """On the platform: upright while it hangs, then he bends after it from the hips, the knees give a little; when it is down he straightens, unhooks his sling upright and steps back (F97)."""
    J = B.J; Tb = S["gear"]; F = Tb["frames"]; n, ix, t = span(F); T = len(ix); ph = Tb["phases"]; (g0, g1), (s0, s1), (e0, e1), (h0, h1) = ph["grip"], ph["seat"], ph["release"], ph["start"]
    R, r = still(B, T, {"L": (.14, .08, 8), "R": (-.15, -.08, -14)}); low = ramp(t, s0 + .50 * (s1 - s0), s1) * (1 - ramp(t, e0, e0 + .7)); stoop = 10 * ramp(t, e0, e0 + .7) * (1 - ramp(t, h0 + .2, h0 + 1.0)); r[:, 1] -= .012 + .07 * low; r[:, 2] -= .13 * low; R = spine_pitch_t(R, 2 + 40 * low + stoop); R, r = knees(B, *feet_t(B, R, r))
    H, W_ = hands_of(B, F, ix, t, ABOUT, AFTER((-.28, .92, .5))); solid = solid_of(B, "motor", F, ix); R, r = one_and_chain(B, R, r, H, W_, {"L": (.7, -.7, -.3), "R": np.array([-.6, -1., -.3]) + ramp(t, e0 + .3, e0 + 1.)[:, None] * [-.4, .1, 0.]}, .5, solid)
    at = np.array([F[i]["left"]["p"] for i in ix]) + [-.05, 0, .1]; R = B.look(R, r, lambda i: at[i], .6); T_ = Tb["seconds"]
    return ended(B, S, R, r, F, ix, at, ph, T_, n, solid, hits=[dict(phase=round((s1 - .1) / T_, 3), hand="R", kind="set", gain=2.)])


CLIPS_ = (("hoist_lead", hoist_lead), ("hoist_gear", hoist_gear))
def hoist_all(B, only=None):
    S = hoist_table(); out = {}
    for k, f in CLIPS_:
        if only and k not in only: continue
        B.miss = 0; out[k] = f(B, S); print("  %s miss %.3f" % (k, B.miss)); B.miss = 0
    return out


if __name__ == "__main__":   # hoistclips.py bodies picture [clips]
    for m in sys.argv[1]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.misses = []; B.tell = True; print("==", m)
        for k, (R, r, d) in hoist_all(B, sys.argv[3:]).items():
            print(k, len(R)); report(B, R, r, d); J = B.J; b = J[BI["toe.L"]] - J[BI["foot.L"]]; f_ = lambda q: np.degrees(np.arccos(np.clip(q, -1, 1)))
            for s in "LR": P = fk_all(J, R, r); sh = P[:, BI["shin." + s]] - P[:, BI["foot." + s]]; sh /= np.linalg.norm(sh, axis=1)[:, None]; fw = np.einsum("tij,j->ti", R[:, BI["foot." + s]], [0, 0, 1.]); th = P[:, BI["thigh." + s]] - P[:, BI["shin." + s]]; th /= np.linalg.norm(th, axis=1)[:, None]; print("  leg", s, "ankle bent up (at most 30)", (90 - f_((sh * fw).sum(1)))[::15].astype(int), "knee", (f_((sh * -th).sum(1)) - 180 if False else f_((sh * th).sum(1)))[::15].astype(int))
            m != sys.argv[1][0] or look(sys.argv[2] + "_%s.png" % k, B, dict(R=R, root=r, **dict(d, box=d["part"][:, None] + np.array([[-.17, -.1, .0], [.17, -.1, .0], [.17, .1, .0], [-.17, .1, .0]]))), side=True)
