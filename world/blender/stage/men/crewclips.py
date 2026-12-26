"""The motor of 1913 in the hands of its group: up from the floor out of the knees, short steps under the load, over the frame rail and down, and the man who
guides it with flat palms. One set for all three bearers: their grips differ by a hand's breadth, which the arms take up at run time. Hands from the shared
table (world/stage/crew.ts, sampled by tools/men_crew.ts), mean of slots 0 to 2; lifting from capture 115_08, steps from the walk of 35_01."""
import json, os, sys
from functools import reduce
from operator import or_
from fetch import *

HOOK = ([(40, 34, 16), (42, 36, 18), (44, 38, 18), (46, 40, 20)], (6, 14, 18, 30))        # fingers under a lower edge, bent up behind it
TOPS = ([(10, 10, 6), (10, 12, 6), (12, 14, 8), (14, 16, 10)], (2, 6, 8, 24))             # flat palm on a casting
def crew_table(): return json.load(open(os.path.join(CACHE, "handle_crew.json")))
NEAR = .16   # half the way between the feet of the men at the motor: two stand side by side between wheel and running-board bracket (F50)
LOWS = ("front_axle_0", "rear_axle_0", "rear_axle_1", "frame_0")
def bearers(S, clip, who=("0", "1", "2")):
    """Mean of the bearers, mirrored onto itself: left and right hand alike."""
    F = []; q = [S["%s_%s" % (s, clip)]["frames"] for s in who]; m = len(who)
    for i in range(len(q[0])):
        h = {}
        for k, o in (("left", "right"), ("right", "left")): h[k] = {c: np.mean([np.array(q[s][i][k][c]) + np.array(q[s][i][o][c]) * [-1, 1, 1] for s in range(m)], 0) / 2 for c in ("p", "out", "fingers")}; h[k]["w"] = q[0][i][k]["w"]
        F.append(dict(h, mid=(h["left"]["p"] + h["right"]["p"]) / 2))
    return F
DOWN_BY = {"L": ((.27, .74, .16), (-.6, -.1, .5), (-.05, -.95, .3)), "R": ((-.27, .74, .16), (.6, -.1, .5), (.05, -.95, .3))}
def round_them(B, S, clip, ix=None, who=None):
    """The motor as each of the three bearers has it: one clip for all, so head and trunk stay out of all three."""
    if who: return reduce(or_, [solid_of(B, s[:-2], S["%s_%s" % (s, clip)]["frames"], ix) for s in who])
    a, b, c = (solid_of(B, "motor", S["%d_%s" % (s, clip)]["frames"], ix) for s in range(3)); return a | b | c
OWN = .205   # lower arm to the middle of his trunk (m): nearer, and in a jacket it is gone in the cloth (measured as drawn, F96: at 0.15 a tenth of it, at 0.11 half)
def grip(B, R, r, H, W_, pose, pole=(.55, -.35, -.75), lever=.5, solid=None, loop=False):
    B.loose = {k: W_[k] < .3 for k in "LR"}
    if solid is not None: return keep_out(B, R, r, lambda R, r: grip(B, *closer(B, R, r, H), H, W_, pose, pole, lever), solid, loop=loop, own=OWN)
    B.fixed = True; R, r = B.reach(R, r, lambda i: [(k, *H[k][i], (sg * pole[0], pole[1], pole[2]), mixp(OPEN, pose, np.clip(1.6 * W_[k][i] - .6, 0, 1))) for k, sg in (("L", 1), ("R", -1))], lever=lever); B.fixed = False; B.loose = None; return R, r
def span(F): n = len(F); return n, np.clip(np.arange(-PAD, n + PAD), 0, n - 1), np.arange(-PAD, n + PAD) / FPS


def crew_lift(B, S, who=None):
    """who: the parts that lie nearly on the floor (axles, front of the frame), for which he goes down deeper."""
    Tb = S["0_lift"]; F = bearers(S, "lift", who[:1] if who else ("2",))   # of the grips the lowest: an arm bends for a higher one, it does not grow; with the mean the man at the gear case was pulled into the motor, 5 cm
    n, ix, t = span(F); ph = Tb["phases"]; (a0, a1), (g0, g1), (l0, l1) = ph["reach"], ph["grip"], ph["lift"]; load = l0 + .30 * (l1 - l0); up0 = l0 + .45 * (l1 - l0); J = B.J
    R, r = B.cm("115_08"); R, r = yaw_fix(R, r, R[0, 0] @ [0, 0, 1.]); r = r - r[0] * [1, 0, 1]
    R, r = warp(R, r, track(t, [(-.2, 21.), (a1 + .05, 35.), (g1, 35.6), (up0, 36.6), (l1 - .05, 46.), (l1 + .3, 46.6)])); r[:, 0] -= r[:, 0].mean()
    g = who is None   # the motor stands before his chest: down with the knees, trunk up; bent over it his chin lay on the casting, and no turn of the neck freed it (24 Dec)
    r[:, 1] -= track(t, [(0., .02), (a1, .12 if g else .055), (load, .14 if g else .075), (up0, .125 if g else .06), (l1, .065), (l1 + .3, .065)]) + (0 if who is None else .07 * ramp(t, a0, a1) * (1 - ramp(t, load, l1))); r[:, 2] += track(t, [(0., -.10), *([(.5 * a1, -.21)] if g else []), (a1, -.22 if g else -.16), (load, -.25 if g else -.19), (l1, -.13), (l1 + .3, -.13)])
    R = spine_pitch_t(R, track(t, [(0., 0.), (a1, -33. if g else -14.), (load, -36. if g else -17.), (up0, -34. if g else -15.), (l1, -7.), (l1 + .3, -6.)]) + (0 if who is None else 22 * ramp(t, a0, a1) * (1 - ramp(t, up0, l1))))
    e = .23 if who else NEAR; R, r = B.plant(R, r, {"L": (e, .05, 18 if who else 8), "R": (-e, -.05, -20 if who else -10)}); R, r = feet_t(B, R, r)
    H, W_ = hands_of(B, F, ix, t, DOWN_BY, DOWN_BY); solid = round_them(B, S, "lift", ix, who); R, r = grip(B, R, r, H, W_, HOOK, (.6, -.35, -.65), solid=solid); up = ramp(t, a1 - .3, g1) * (1 - .15 * ramp(t, up0, l1)); mid = np.array([F[i]["mid"] for i in ix]); R = B.look(R, r, lambda i: mid[i] * (1 - up[i]) + np.array([0, .75, 1.5]) * up[i], .6); s = slice(PAD, PAD + n); T_ = Tb["seconds"]
    return R[s], r[s], dict(solid=solid.cut(s), part=mid[s], phases={k: [round(a / T_, 4), round(b / T_, 4)] for k, (a, b) in ph.items()})


def crew_seat(B, S, who=None):
    """Against the frame rail (0.65 m high, a hand's breadth before his thighs): his knees go no farther forward than that, his hips go back and down, and the back does the rest."""
    Tb = S["0_seat"]; F = bearers(S, "seat", who or ("2",)); n, ix, t = span(F); ph = Tb["phases"]; (s0, s1), (e0, e1) = ph["seat"], ph["release"]
    g = who is None; e = .23 if who else NEAR; R, r = still(B, len(ix), {"L": (e, .05, 16 if who else 8), "R": (-e, -.05, -18 if who else -10)}); R = spine_pitch_t(R, track(t, [(s0 + .1, 2.), (s1 - .05, 14. if g else 29.), (e0 + .1, 13. if g else 28.), (e1 + .3, 12.)]))
    r[:, 1] -= track(t, [(s0 + .1, .05), (s1 - .05, .32 if g else .24), (e0 + .1, .32 if g else .24), (e1 + .3, .05)]); r[:, 2] += track(t, [(s0 + .1, -.05), (s1 - .05, -.28 if g else -.20), (e0 + .1, -.28 if g else -.20), (e1 + .3, -.05)]); R, r = knees(B, *feet_t(B, R, r))
    H, W_ = hands_of(B, F, ix, t, DOWN_BY, DOWN_BY); solid = round_them(B, S, "seat", ix, who); R, r = grip(B, R, r, H, W_, HOOK, (.6, -.35, -.65), solid=solid); mid = np.array([F[i]["mid"] for i in ix]); R = B.look(R, r, lambda i: mid[i] + ([0, .3, .3] if g else [0, .1, .1]), .5); s = slice(PAD, PAD + n); T_ = Tb["seconds"]
    return R[s], r[s], dict(solid=solid.cut(s), part=mid[s], phases={k: [round(a / T_, 4), round(b / T_, 4)] for k, (a, b) in ph.items()}, hits=[dict(phase=round((s1 - .1) / T_, 3), hand="R", kind="set", gain=3.)])


def crew_guide(B, S):
    Tb = S["3_seat"]; F = Tb["frames"]; n, ix, t = span(F); ph = Tb["phases"]; (s0, s1), (e0, e1) = ph["seat"], ph["release"]
    R, r = still(B, len(ix), {"L": (.15, .14, 8), "R": (-.17, -.14, -16)}); R = spine_pitch_t(R, track(t, [(s0, 3.), (s1 - .05, 24.), (e0 + .1, 24.), (e1 + .3, 6.)])); r[:, 1] -= track(t, [(s0, .01), (s1, .05), (e1 + .3, .02)]); r[:, 2] += track(t, [(s0, .03), (s1, -.03), (e1 + .3, .0)]); R, r = knees(B, *feet_t(B, R, r))
    H, W_ = hands_of(B, F, ix, t, ABOUT, ABOUT); solid = solid_of(B, "motor", F, ix); R, r = grip(B, R, r, H, W_, TOPS, (.95, -.1, -.35), solid=solid); mid = np.array([F[i]["mid"] for i in ix]); R = B.look(R, r, lambda i: mid[i] + [0, -.1, 0], .55); s = slice(PAD, PAD + n); T_ = Tb["seconds"]
    return R[s], r[s], dict(solid=solid.cut(s), part=mid[s], phases={k: [round(a / T_, 4), round(b / T_, 4)] for k, (a, b) in ph.items()})


def crew_walk(B, S, name, slow=1.1, stride=.52, wide=.11):
    """Short flat steps, feet wide, knees bent, leaning back against the load."""
    F = bearers(S, "move")[0]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); J = B.J; R0, r0 = z["walk_R"], z["walk_root"]; n = int(round(len(R0) * slow)); R, r = warp(np.concatenate([R0, R0[:2]]), np.concatenate([r0, r0[:2]]), np.arange(n) / n * len(R0)); v = float(z["walk_speed"]) / slow * stride
    P = fk_all(J, R, r); an, ft = {}, {}
    for k, sg in (("L", 1), ("R", -1)): a = P[:, BI["foot." + k]].copy(); h0 = J[BI["foot." + k]][1] + SOLE; a[:, 2] = a[:, 2] * stride; a[:, 0] += sg * wide; low = a[:, 1].min(); a[:, 1] = low + (a[:, 1] - low) * .6; an[k] = a; q = R[:, BI["foot." + k]]; ft[k] = np.stack([rot((0, 1, 0), sg * .14) @ rexp(rlog(x[None])[0] * .55) for x in q])
    r = r * [1, 1, .6] - [0, .06, .06]; bob = r[:, 1] - r[:, 1].mean(); r[:, 1] -= .5 * bob; R = spine_pitch(R, -4, (.2, .4, .7, 1, 1, .7, .3, .1))
    for t in range(n):
        P_ = fk(J, R[t], r[t])
        for k in "LR": leg_ik(J, R[t], P_, k, an[k][t]); R[t][BI["foot." + k]] = R[t][BI["toe." + k]] = ft[k][t]
    R, r = knees(B, R, r, .16)
    H, W_ = hands_of(B, [F], [0] * n, np.zeros(n), DOWN_BY, DOWN_BY); solid = round_them(B, S, "move"); R, r = grip(B, R, r, H, W_, HOOK, solid=solid, loop=True); R = B.look(R, r, np.array([0, .7, 2.2]), .5); return R, r, dict(solid=solid, speed=v, part=np.broadcast_to(F["mid"], (n, 3)))


def crew_side(B, S, name, v=.8, T=24, mid=(.215, -.205)):
    """With the load sideways to his left (to the right it runs backwards): who holds the end of a long part goes across his own facing. In `crew_walk` his legs swung ahead of him instead, into the wheel he had to go past (F96). Steps as in
    `carry_side`, longer, for the pace of the group; pace and step are estimates."""
    F = bearers(S, "move")[0]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); J = B.J; R0, r0 = z["hold_load_R"], z["hold_load_root"]; i_ = (np.linspace(0, 1, T, endpoint=False) * len(R0)).astype(int); R, r = R0[i_].copy(), r0[i_].copy(); ph = np.arange(T) / T; step_ = v * T / FPS
    r[:, 0] = r[:, 0].mean() + .015 * np.sin(2 * np.pi * ph + .6); r[:, 1] = r[:, 1].mean() - .06 + .010 * np.cos(4 * np.pi * ph); r[:, 2] = r[:, 2].mean() - .05
    for t in range(T):
        P = fk(J, R[t], r[t])
        for q, m, on, yaw in (("L", mid[0], .0, 9), ("R", mid[1], .5, -9)):
            u = (ph[t] - on) % 1; w = .40; e = u / w; x = m + step_ * ((1 - w) * (-.5 + e * e * (3 - 2 * e)) if u < w else (1 - w) * .5 - (u - w)); up = .05 * np.sin(np.pi * e) ** 2 if u < w else 0.
            leg_ik(J, R[t], P, q, np.array([x, J[BI["foot." + q]][1] + SOLE + up, .03 if q == "L" else -.02])); R[t][BI["foot." + q]] = R[t][BI["toe." + q]] = rot((0, 1, 0), np.radians(yaw)) @ rot((1, 0, 0), np.radians(9 * np.sin(np.pi * e) if u < w else 0))
    R, r = knees(B, R, r, .16); H, W_ = hands_of(B, [F], [0] * T, np.zeros(T), DOWN_BY, DOWN_BY); solid = round_them(B, S, "move"); R, r = grip(B, R, r, H, W_, HOOK, solid=solid, loop=True); R = B.look(R, r, np.array([.5, .7, 2.0]), .5)
    return R, r, dict(solid=solid, speed=v, part=np.broadcast_to(F["mid"], (T, 3)), hits=[dict(phase=.40, hand="L", kind="heel", gain=-1.), dict(phase=.90, hand="R", kind="heel", gain=-1.)])


def crew_all(B, name):
    S = crew_table(); out = {}
    for k, f in (("crew_lift", lambda: crew_lift(B, S)), ("crew_walk", lambda: crew_walk(B, S, name)), ("crew_side", lambda: crew_side(B, S, name)), ("crew_seat", lambda: crew_seat(B, S)), ("crew_guide", lambda: crew_guide(B, S)), ("crew_floor", lambda: crew_lift(B, S, LOWS)), ("crew_down", lambda: crew_seat(B, S, LOWS[:3]))): B.miss = 0; out[k] = f(); print("  %s miss %.3f" % (k, B.miss)); B.miss = 0
    return out


if __name__ == "__main__":
    m = sys.argv[1]; V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W)
    for k, (R, r, d) in crew_all(B, m).items(): print(k, len(R), "frames v %.2f" % d.get("speed", 0)); report(B, R, r, d); look(sys.argv[2] + "_%s.png" % k, B, dict(R=R, root=r, **dict(d, box=d["part"][:, None] + np.array([[-.25, .0, .05], [.25, .0, .05], [.25, .3, .05], [-.25, .3, .05]]))), side=True)
