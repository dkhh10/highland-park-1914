"""Free hands move like hands: where a hand is off the part (reaching for it, letting go of it) and an arm bone turns more than MOST degrees from one frame to the
next, the turn is spread over the time in which that hand is free. Hands on their grips, and everything else, stay as solved. `soft.py A B C D` works on the crowd's clip
files, after handle.py. (24 December: arms flicked by up to 50 degrees in a thirtieth of a second when the grip was let go, 73 after packing.)"""
import sys, os
M_ = sys.argv[1:]; sys.argv = ["x"]
import numpy as np
from handle import *
import depth
MOST = 17.   # degrees a frame, 510 a second, for any bone of the arm against the one before it (estimate: a quick turn of forearm or wrist)
ON = .012    # m from the grip of the table: the hand holds
CHAIN = lambda k: ["uparm." + k, "forea." + k, "foreb." + k, "hand." + k] + ["f%d%d.%s" % (i, j, k) for i in range(1, 6) for j in range(1, 4)]
def rel(R, k):
    out = {}; up = "spine4"
    for b in CHAIN(k)[:4]: out[b] = np.einsum("tji,tjk->tik", R[:, BI[up]], R[:, BI[b]]); up = b
    for b in CHAIN(k)[4:]: out[b] = np.einsum("tji,tjk->tik", R[:, BI["hand." + k]], R[:, BI[b]])
    return out
def back(R, k, q):
    R = R.copy(); up = "spine4"
    for b in CHAIN(k)[:4]: R[:, BI[b]] = np.einsum("tij,tjk->tik", R[:, BI[up]], q[b]); up = b
    for b in CHAIN(k)[4:]: R[:, BI[b]] = np.einsum("tij,tjk->tik", R[:, BI["hand." + k]], q[b])
    return R
def turn(x): D = np.einsum("tji,tjk->tik", x[:-1], x[1:]); return np.degrees(np.arccos(np.clip((np.trace(D, axis1=1, axis2=2) - 1) / 2, -1, 1)))
def spread(x, a, b):
    """Frames a..b keep their first and last value; between them every frame moves halfway to the middle of its neighbours until no turn is above MOST."""
    x = x.copy()
    for _ in range(600):
        if turn(x[a:b + 1]).max() <= MOST: break
        y = x[a + 1:b]; m = np.einsum("tij,tjk->tik", x[a:b - 1], rexp(rlog(np.einsum("tji,tjk->tik", x[a:b - 1], x[a + 2:b + 1])) * .5)); x[a + 1:b] = np.einsum("tij,tjk->tik", y, rexp(rlog(np.einsum("tji,tjk->tik", y, m)) * .5))
    return x
def soften(B, name, R, r, grips):
    """grips: {side: (T,3)} palms of the table."""
    J = B.J; P = fk_all(J, R, r); T = len(R); said = []
    for k in "LR":
        h = BI["hand." + k]; palm = P[:, h] + np.einsum("tij,j->ti", R[:, h], hand_frame(J, k)[1] - J[h]); free = np.linalg.norm(palm - grips[k], axis=1) > ON; q = rel(R, k); t = 0
        while t < T:
            if not free[t]: t += 1; continue
            e = t
            while e + 1 < T and free[e + 1]: e += 1
            a, b = max(0, t - 1), min(T - 1, e + 1)
            if b - a > 2:
                was = max(turn(q[n][a:b + 1]).max() for n in CHAIN(k)[:4])
                if was > MOST:
                    for n in q: q[n] = spread(q[n], a, b)
                    said.append("%s %d..%d: %.0f -> %.0f deg" % (k, a, b, was, max(turn(q[n][a:b + 1]).max() for n in CHAIN(k)[:4])))
            t = e + 1
        R = back(R, k, q)
    if said: print("    %-12s %s" % (name, "; ".join(said)), flush=True)
    return R
def grips_of(frames, T): return {k: np.array([frames[min(t, len(frames) - 1)][s]["p"] for t in range(T)], float) for k, s in (("L", "left"), ("R", "right"))}


if __name__ == "__main__":
    for m in M_:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); f = os.path.join(CACHE, "crowd_%s.npz" % m); z = dict(np.load(f)); C = {c[:-2]: 1 for c in z if c.endswith("_R")}
        print("body", m)
        for c, parts in depth.tables().items():
            if c.startswith(("crew", "hoist")): continue   # no quick turns there, and their hands are the mean of several bearers
            fr = parts[0][1]; n = depth.name_in(C, c); R = z[n + "_R"]
            if len(R) < 6: continue
            Q = soften(B, n, R, z[n + "_root"], grips_of(fr, len(R))); z[n + "_R"] = Q
            if n != c: o = n[:-1] + ("l" if n[-1] == "r" else "r"); z[o + "_R"] = mirrored(Q, z[n + "_root"], dict(part=np.zeros((1, 3))))[0]
        np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); print("SOFT", m, flush=True)
