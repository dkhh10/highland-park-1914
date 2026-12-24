"""The radiator (and with the same body the tank) from the table onto the car of 1914: one hand under the lower corner next to the man, the other
over the top. Hands frame by frame from the shared table (world/stage/fetch.ts, sampled by tools/men_fetch.ts); the body from capture of a standing man, with the
load in back and knees by hand. The man on the car's left; the other one is mirrored."""
import json, os, sys
from handle import *

UNDER = ([(20, 26, 14), (22, 28, 15), (24, 30, 16), (26, 32, 18)], (4, 10, 14, 26))      # palm up below a corner, the fingers a little raised
OVER = ([(34, 34, 18), (36, 36, 20), (38, 38, 20), (40, 40, 22)], (6, 12, 14, 30))       # over the top, the fingers down its far side
FACE = ([(8, 12, 6), (8, 12, 6), (10, 14, 8), (12, 16, 10)], (34, 6, 10, 40))             # flat on the face of the board, the thumb round its edge
def sampled(): return json.load(open(os.path.join(CACHE, "handle_fetch.json")))
def still(B, n, feet, trial="40_10", lo=0, hi=128, calm=15., turns=0):
    """n frames of a man who stands, from the calm beginning of the recording (later he bends over); turns=1: to and fro as a loop. His feet put down as told: {side: (x, z, yaw)}."""
    R, r = B.cut(trial, lo, hi, (90, 118), 12, 0); tm = calm - calm * np.cos(2 * np.pi * np.arange(n) * turns / n) if turns else np.minimum(np.arange(n) * .30, 2 * calm); R, r = warp(R, r, tm); return B.plant(R, r, feet)
def hands_of(B, F, ix, t, free, back):
    """Palms where the table has them, else on their way from and to the body. free: side -> (place, palm, fingers) before; back: after."""
    H, W_ = {}, {}
    for k, name in (("L", "left"), ("R", "right")):
        sg = 1 if k == "L" else -1; H[k] = []; have = [F[i][name] for i in ix]; w = np.array([h["w"] if h else 0. for h in have]); W_[k] = w; mid = np.argmax(w)
        for i in range(len(ix)):
            h, u = have[i], w[i]; fp, fo, ff = (free if i < mid else back)[k]; bow = np.sin(np.pi * u) * np.array([sg * .05, .05 if k == "L" else -.02, -.03]) if 0 < u < 1 else 0
            frame = lambda f, o: (lambda x, y: np.stack([x, y, np.cross(x, y)], 1))(across(B.J, k, f, o), unit3(o)); A = frame(unit3(ff), unit3(fo))
            if u == 0: p = np.array(fp, float)
            else: C = frame(np.array(h["fingers"]), np.array(h["out"])); A = A @ rexp(rlog((A.T @ C)[None])[0] * u); p = np.array(fp) * (1 - u) + np.array(h["p"]) * u + bow   # the hand turns the short way, it never flips over
            H[k].append((p + A[:, 1] * .0135, A[:, 0], A[:, 1]))
    return H, W_
ABOUT = {"L": ((.27, 1.02, .24), (-.8, -.4, .1), (.05, .3, .95)), "R": ((-.26, .90, .20), (.9, .1, .1), (.05, -.3, .95))}   # on their way up already
IDLE_ = {"L": ((.27, .80, .10), (-.9, -.1, -.3), (-.05, -.95, .3)), "R": ((-.27, .80, .10), (.9, -.1, -.3), (.05, -.95, .3))}
DOWN_, OUT_ = np.array([.40, -.90, .20]), np.array([.75, -1., -.15]); DASH_ = np.array([.6, -.7, -.7])   # left elbow: under the hand while he carries; at table and car out over the part, or down and back when the hand lies flat on the dash
POLE = {"L": DOWN_, "R": (-.75, -.6, -.45)}
def solids(B, part, F, more, ix=None):
    """While he stands and walks with it, the radiator's clips also serve for tank and dash (his hands go to it at run time): he is kept out of each."""
    q = solid_of(B, part, F, ix)
    for n, G in more: q = q | solid_of(B, n, G, ix)
    return q
def held(B, R, r, H, W_, lever=.45, out=None, solid=None, loop=False, dash=False):
    B.loose = {k: W_[k] < .3 for k in "LR"}
    if solid is not None: return keep_out(B, R, r, lambda R, r: held(B, R, r, H, W_, lever, out, dash=dash), solid, loop=loop)
    flat = np.clip(1 + np.array([h[2][1] for h in H["L"]]), 0, 1) if dash else np.zeros(len(R))   # palm on the face of the board (looks level) or over its edge (looks down)
    R, r = closer(B, R, r, H); B.fixed = True; R, r = B.reach(R, r, lambda i: [(k, *H[k][i], POLE[k] if k == "R" or out is None else DOWN_ + (OUT_ + (DASH_ - OUT_) * flat[i] - DOWN_) * out[i], mixp(OPEN, UNDER if k == "R" else mixp(OVER, FACE, flat[i]), np.clip(1.6 * W_[k][i] - .6, 0, 1))) for k in "LR"], lever=lever); B.fixed = False; B.loose = None; return R, r
def feet_t(B, R, r):
    an, fr = {k: np.broadcast_to(B.an[k], (len(R), 3)) for k in "LR"}, {k: np.broadcast_to(B.fr[k], (len(R), 3, 3)) for k in "LR"}; return legs_t(B, R, r, an, fr)


def fetch_lift(B, S, part="radiator"):
    """At the table: takes hold, tips it up and gets the hand under, a stop where the load comes, then draws it to his chest and leans back against it."""
    Tb = S[part + "_lift"]; F = Tb["frames"]; n = len(F); ix = np.clip(np.arange(-PAD, n + PAD), 0, n - 1); t = np.arange(-PAD, n + PAD) / FPS; T = len(ix); ph = Tb["phases"]; (g0, g1), (l0, l1) = ph["grip"], ph["lift"]; load = l0 + .30 * (l1 - l0)
    R, r = still(B, T, {"L": (.15, .12, 10), "R": (-.16, -.10, -14)})
    r[:, 1] -= track(t, [(0., .0), (g1, .0), (load, .035), (l1 - .1, .03), (l1 + .3, .028)]); r[:, 2] += track(t, [(0., .0), (g1, .10), (load, .07), (l1 - .1, -.075), (l1 + .3, -.07)])
    R = spine_pitch_t(R, track(t, [(0., 1.), (g1, 3.), (load, 1.), (l1 - .1, -9.), (l1 + .3, -8.)])); R, r = feet_t(B, R, r)
    H, W_ = hands_of(B, F, ix, t, ABOUT, ABOUT); solid = solid_of(B, part, F, ix); R, r = held(B, R, r, H, W_, out=1 - ramp(t, load + .1, l1 + .1), solid=solid, dash=part == "dash"); mid = np.array([F[i]["mid"] for i in ix]); R = B.look(R, r, lambda i: mid[i] + [0, .05, 0], .5); s = slice(PAD, PAD + n)
    return R[s], r[s], dict(solid=solid.cut(s), part=mid[s], box=np.array([F[i]["box"] for i in ix])[s], phases={k: [round(a / Tb["seconds"], 4), round(b / Tb["seconds"], 4)] for k, (a, b) in ph.items()}, hits=[dict(phase=round(load / Tb["seconds"], 3), hand="R", kind="set", gain=-8.)])


def fetch_seat(B, S, part="radiator"):
    """At the car: a long reach over it from the front corner, the weight on the forward foot, lets it down, takes his hands away."""
    Tb = S[part + "_seat"]; F = Tb["frames"]; n = len(F); ix = np.clip(np.arange(-PAD, n + PAD), 0, n - 1); t = np.arange(-PAD, n + PAD) / FPS; T = len(ix); ph = Tb["phases"]; (s0, s1), (e0, e1) = ph["seat"], ph["release"]; over = s0 + .6 * (s1 - s0)
    R, r = still(B, T, {"L": (.13, .15, 6), "R": (-.17, -.13, -16)})
    r[:, 1] -= track(t, [(s0, .035), (s0 + .5, .055), (over, .05), (s1, .06), (e1 + .3, .03)]); r[:, 2] += track(t, [(s0, -.03), (over, .09), (s1, .08), (e1 + .3, .03)])
    R = spine_pitch_t(R, track(t, [(s0, -8.), (s0 + .5, -4.), (over, 4.), (s1, 9.), (e1 + .3, 3.)])); R, r = feet_t(B, R, r)
    H, W_ = hands_of(B, F, ix, t, IDLE_, IDLE_); solid = solid_of(B, part, F, ix); R, r = held(B, R, r, H, W_, .5, out=ramp(t, s0 - .1, over), solid=solid, dash=part == "dash"); mid = np.array([F[i]["mid"] for i in ix]); R = B.look(R, r, lambda i: mid[i] + [0, -.10, 0], .55); s = slice(PAD, PAD + n)
    return R[s], r[s], dict(solid=solid.cut(s), part=mid[s], box=np.array([F[i]["box"] for i in ix])[s], phases={k: [round(a / Tb["seconds"], 4), round(b / Tb["seconds"], 4)] for k, (a, b) in ph.items()}, hits=[dict(phase=round((s1 - .05) / Tb["seconds"], 3), hand="R", kind="set", gain=0.)])


def fetch_hold(B, S, part="radiator"):
    """Stands upright with it before his chest, both feet down side by side, and waits for the car."""
    F = S[part + "_hold"]["frames"][0]; T = 100; R, r = still(B, T, {"L": (.13, .035, 9), "R": (-.14, -.025, -12)}, turns=1); R = spine_pitch(R, -6); r = r - [0, .008, .035]; R, r = B.legs(R, r)
    H, W_ = hands_of(B, [F], [0] * T, np.zeros(T), IDLE_, IDLE_); solid = solids(B, part, [F], [("tank", [S["tank_hold"]["frames"][0]]), ("dash", [S["dash_hold"]["frames"][0]])]); R, r = held(B, R, r, H, W_, solid=solid, loop=True); R = B.look(R, r, np.array([.5, 1.0, 3.]), .35); return R, r, dict(solid=solid, part=np.broadcast_to(F["mid"], (T, 3)), box=np.broadcast_to(F["box"], (T, 4, 3)))


def fetch_carry(B, S, name, part="radiator", slow=1.12):
    """Walks with it: shorter steps, leaning back, the part quiet before him."""
    F = S[part + "_hold"]["frames"][0]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % name)); J = B.J; R0, r0 = z["walk_R"], z["walk_root"]; n = int(round(len(R0) * slow)); R, r = warp(np.concatenate([R0, R0[:2]]), np.concatenate([r0, r0[:2]]), np.arange(n) / n * len(R0)); v = float(z["walk_speed"]) / slow
    an = {k: fk_all(J, R, r)[:, BI["foot." + k]] for k in "LR"}; ft = {k: R[:, BI["foot." + k]].copy() for k in "LR"}; r = r - [0, .03, .05]; R = spine_pitch(R, -8, (.2, .4, .7, 1, 1, .7, .3, .1))
    for t in range(n):
        P = fk(J, R[t], r[t])
        for k in "LR": leg_ik(J, R[t], P, k, an[k][t]); R[t][BI["foot." + k]] = ft[k][t]
    H, W_ = hands_of(B, [F], [0] * n, np.zeros(n), IDLE_, IDLE_); solid = solids(B, part, [F], [("tank", [S["tank_hold"]["frames"][0]]), ("dash", [S["dash_hold"]["frames"][0]])]); R, r = held(B, R, r, H, W_, solid=solid, loop=True); R = B.look(R, r, np.array([0, 1.1, 5.]), .4); return R, r, dict(solid=solid, speed=v, part=np.broadcast_to(F["mid"], (n, 3)), box=np.broadcast_to(F["box"], (n, 4, 3)))


def clips(B, name):
    S = sampled(); out = {}
    for k, f in (("lift", lambda: fetch_lift(B, S)), ("seat", lambda: fetch_seat(B, S)), ("hold", lambda: fetch_hold(B, S)), ("carry", lambda: fetch_carry(B, S, name))): B.miss = 0; out["fetch_%s_l" % k] = f(); print("  fetch %s miss %.3f" % (k, B.miss)); B.miss = 0
    for part in ("dash", "tank"):   # both carried like the radiator
        for k, f in (("lift", fetch_lift), ("seat", fetch_seat)): out["%s_%s_l" % (part, k)] = f(B, S, part); print("  %s %s miss %.3f" % (part, k, B.miss)); B.miss = 0
    for n in list(out): out[n[:-1] + "r"] = mirrored(*out[n])
    return out


if __name__ == "__main__":
    m = sys.argv[1]; V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W)
    for k, (R, r, d) in clips(B, m).items():
        if k.endswith("_r"): continue
        print(k, len(R), "frames"); report(B, R, r, d); look(sys.argv[2] + "_%s.png" % k, B, dict(R=R, root=r, **d), side=True)
