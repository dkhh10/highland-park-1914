"""Hands of the crowd clips close up, with what they hold: handsheet.py <body> <out.png>."""
import sys
from crowdclips import *
from crowdclips import _box
m = sys.argv[1]; V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); BF = tri_fan(mh_base()["F"]); P = []
def cyl(a, b, r, n=14): d = b - a; d = d / np.linalg.norm(d); u = np.cross(d, [0, .3, 1.]); u /= np.linalg.norm(u); v = np.cross(d, u); q = 2 * np.pi * np.arange(n) / n; X = np.concatenate([p + r * (np.outer(np.cos(q), u) + np.outer(np.sin(q), v)) for p in (a, b)]); F = [(i, (i + 1) % n, n + i) for i in range(n)] + [((i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; return X, np.array(F, np.int32)
L_ = [("frame_low", "R"), ("frame_low", "L"), ("push", "R"), ("stand_hold", "L"), ("carry", "R"), ("line_hammer", "R"), ("line_fit", "L"), ("stand_rest", "L")]
for i, (c, s) in enumerate(L_):
    R, r = z[c + "_R"], z[c + "_root"]; t = len(R) // 3; Pj = fk(J, R[t], r[t]); X = skin(V, W, J, R[t], Pj); hw = W[:, BI["hand." + s]] + W[:, BI["foreb." + s]] + sum(W[:, q] for b, q in BI.items() if b[0] == "f" and b[1].isdigit() and b.endswith(s)); F = BF[(hw[BF] > .4).all(1)]; c0 = Pj[BI["f31." + s]]; ex = []
    H, gc = hand_frame(J, s); Rh = R[t][BI["hand." + s]]; name = {"frame_lowR": "wrench", "pushR": "handle", "line_hammerR": "hammer"}.get(c + s, "part"); cc = Pj[BI["hand." + s]] + Rh @ (gc + B.grip[(s, name)][2] - J[BI["hand." + s]]); ax = Rh @ H[:, 0]
    if s == "R" or c == "stand_hold": ex = [cyl(cc - ax * .11, cc + ax * .11, BAR[name])]
    elif c == "frame_low": q = z[c + "_rail"]; ex = [_box(q + [c0[0] - .12, -.003, .015], q + [c0[0] + .12, -.003, .015], .016)]
    elif c == "line_fit": ex = [cyl(cc - ax * .11, cc + ax * .11, .03)]
    for k, yaw in ((1, 2.7), (0, .4), (-1, 1.5)):
        M = rot((0, 1, 0), yaw); o = np.array([(i - 3.5) * .24, k * .25, 0]); P.append(((X - c0) @ M.T + o, F, (.42, .28, .2)))
        for a, b in ex: P.append(((a - c0) @ M.T + o, b, (.2, .25, .33)))
preview(sys.argv[2], P, (0, .1, 6), (0, 0, 0), fov=float(np.degrees(2 * np.arctan(.375 / 6))), W=1900, H=740, ss=4, nao=6)
