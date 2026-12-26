"""The dash of 1913 (F88): up from the floor beside the stand and down on the frame, in the hands of one man: the left one over the top edge of the board, the right one behind the edge next to him, all the way
(world/stage/kit.ts, sampled by tools/men_kit.ts). In between he walks and stands as with the dash of 1914 (fetch_carry_l, fetch_hold_l). Lifting from capture 115_08, back and knees by hand (estimate)."""
import json, os, sys
from crewclips import *

def kit_table(): return json.load(open(os.path.join(CACHE, "handle_kit.json")))
def kit_lift(B, S):
    Tb = S["lift"]; F = Tb["frames"]; n, ix, t = span(F); ph = Tb["phases"]; (a0, a1), (g0, g1), (l0, l1) = ph["reach"], ph["grip"], ph["lift"]; load = l0 + .25 * (l1 - l0); up0 = l0 + .5 * (l1 - l0)
    R, r = B.cm("115_08"); R, r = yaw_fix(R, r, R[0, 0] @ [0, 0, 1.]); r = r - r[0] * [1, 0, 1]
    R, r = warp(R, r, track(t, [(-.2, 21.), (a1 + .05, 35.), (g1, 35.6), (load, 36.6), (l1 - .1, 46.), (l1 + .3, 46.6)])); r[:, 0] -= r[:, 0].mean()
    low = ramp(t, a0, a1) * (1 - ramp(t, load, l1 - .1)); r[:, 1] -= .02 + .04 * low; r[:, 2] -= .10 + .18 * low; R = spine_pitch_t(R, -6 + 16 * low)
    R, r = B.plant(R, r, {"L": (.21, .06, 18), "R": (-.21, -.08, -20)}); R, r = feet_t(B, R, r)
    H, W_ = hands_of(B, F, ix, t, DOWN_BY, ABOUT); solid = solid_of(B, "dash", F, ix); R, r = held(B, R, r, H, W_, .5, solid=solid); mid = np.array([F[i]["mid"] for i in ix]); up = ramp(t, load, l1); R = B.look(R, r, lambda i: mid[i] * (1 - up[i]) + np.array([.1, 1.1, 2.4]) * up[i], .55); s = slice(PAD, PAD + n); T_ = Tb["seconds"]
    return R[s], r[s], dict(solid=solid.cut(s), part=mid[s], box=np.array([F[i]["box"] for i in ix])[s], phases={k: [round(a / T_, 4), round(b / T_, 4)] for k, (a, b) in ph.items()}, hits=[dict(phase=round(load / T_, 3), hand="R", kind="set", gain=-8.)])
def kit_all(B):
    S = kit_table(); out = {}
    for k, f in (("kit_lift", lambda: kit_lift(B, S)), ("kit_seat", lambda: fetch_seat(B, {"dash_seat": S["seat"]}, "dash"))): B.miss = 0; out[k] = f(); print("  %s miss %.3f" % (k, B.miss)); B.miss = 0
    return out

if __name__ == "__main__":
    for m in sys.argv[1]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.misses = []; print("==", m)
        for k, (R, r, d) in kit_all(B).items(): print(k, len(R), "frames"); report(B, R, r, d); m != sys.argv[1][0] or look(sys.argv[2] + "_%s.png" % k, B, dict(R=R, root=r, **d), side=True)
