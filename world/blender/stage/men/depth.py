"""Every clip in which a man holds a part, every point of his head, neck and trunk against that part, frame by frame. The solver looks at each third point only,
to be quick; what it calls clear is measured here in full. `depth.py A B C D` ends with an error when head or neck are in a part at all or the trunk is
deeper than his clothes give way (SOFT in handle.py)."""
import os, sys, json, pickle
BODIES = sys.argv[1:] or list("ABCD")
if __name__ == "__main__": sys.argv = ["x"]
from functools import reduce
from operator import or_
import numpy as np
from handle import *
import fetch, crewclips

FETCHED = {"fetch": ("radiator", "tank", "dash"), "dash": ("dash",), "tank": ("tank",)}
def tables():
    """clip -> [(part, frames)], on the side it was made for (the wheel right, all else left); the other side is its mirror image."""
    S = fetch.sampled(); K = crewclips.crew_table(); out = {"wheel_lift": [("wheel", table()["frames"])], **{"hoist_" + k: [("motor", json.load(open(os.path.join(CACHE, "handle_hoist.json")))[k]["frames"])] for k in ("lead", "gear")}}
    for c in ("fetch_lift", "fetch_seat", "dash_lift", "dash_seat", "tank_lift", "tank_seat"): p, k = c.split("_"); p = "radiator" if p == "fetch" else p; out[c] = [(p, S["%s_%s" % (p, k)]["frames"])]
    out["fetch_hold"] = [(p, S[p + "_hold"]["frames"]) for p in FETCHED["fetch"]]; m = lambda k, who: [("motor", K["%s_%s" % (i, k)]["frames"]) for i in who if "%s_%s" % (i, k) in K]
    out["crew_lift"], out["crew_seat"], out["crew_guide"] = m("lift", "012"), m("seat", "012"), m("seat", "3")
    for c, k, who in (("crew_floor", "lift", crewclips.LOWS), ("crew_down", "seat", crewclips.LOWS[:3])): out[c] = [(w.rsplit("_", 1)[0], K["%s_%s" % (w, k)]["frames"]) for w in who]
    P = json.load(open(os.path.join(CACHE, "handle_kit.json"))); out.update({"kit_" + k: [("dash", P[k]["frames"])] for k in ("lift", "seat")}); return out


def solids_of(B, parts): return [solid_of(B, p, F) for p, F in parts]
def name_in(C, c): return c if c in C else c + ("_r" if c == "wheel_lift" else "_l")
def full(B):
    own = np.asarray(B.W).argmax(1); B.hard = np.where(np.isin(own, [BI[b] for b in HARD]))[0]; B.give = np.where(np.isin(own[B.hard], [BI[b] for b in ("head", "neck", "neck2")]), 0., SOFT); B.thigh = np.zeros(len(B.hard), bool)   # no thighs here: the solver has them
def heads(B, C):
    """The last word on the head, with every point: held back from the part where the quick look had missed it; the other side is mirrored anew."""
    full(B)
    for c, parts in tables().items():
        n = name_in(C, c); R, r, d = C[n]; S = reduce(or_, solids_of(B, parts)); Q = R
        for _ in range(12):   # a little at a time: between two parts one long turn away from the first would end in the second
            was = Q; Q = head_back(B, Q, r, S, "hold" in c, .002, 6., False)
            if Q is was: break
        if Q is not R: C[n] = Q, r, d; print("    " + n)
        if n != c: o = n[:-1] + ("l" if n[-1] == "r" else "r"); C[o] = (*mirrored(Q, r, d)[:2], C[o][2])
def measure(m, B, C):
    full(B); H, g, W = B.hard, B.give, np.asarray(B.W); hd = g == 0; bad = []
    for c, parts in tables().items():
        R, r, _ = C[name_in(C, c)]
        for i, s in enumerate(solids_of(B, parts)):
            e = np.array([[-(q := s(t, skin(B.V[H], W[H], B.J, R[t], fk(B.J, R[t], r[t]))))[hd].min(), -q[~hd].min() - SOFT] for t in range(len(R))]); late = (e > 0).any(1); over = e.max(0)
            if late.any(): bad.append("%s, %s %d: head %.1f cm, trunk %.1f cm too deep, %d of %d frames (%s)" % (c, parts[i][0], i, 100 * max(0, over[0]), 100 * max(0, over[1]), late.sum(), len(R), " ".join(map(str, np.where(late)[0][:12]))))
    return bad


if __name__ == "__main__":
    n = 0
    for m in BODIES:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); C = {}
        for g in ("wheel", "fetch", "crew", "hoist", "kit"): C.update(pickle.load(open(os.path.join(CACHE, "kept_%s_%s.pkl" % (m, g)), "rb"))[1])
        heads(B, C); bad = measure(m, B, C); n += len(bad); print("body", m, bad or "clear", flush=True)
    sys.exit("%d grips not clear" % n if n else 0)
