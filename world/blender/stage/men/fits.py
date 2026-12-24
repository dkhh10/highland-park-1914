"""Fingers at a nut: the right hand holds a nut on its bolt between thumb and two fingertips, exactly at the work, and turns it home; the left hand steadies the
part beside it. Before 24 December both hands stood 11 cm to each side of the work and closed round something that was not drawn, so the visitor saw empty hands.
Clips line_fit, rail_fit, frame_fit, low_fit. Way of turning, sizes and rhythm are estimates (S001 names the bolting, not the hands)."""
import numpy as np
from crowdclips import *

NUT_W = .020          # what the fingertips close on: a nut 19 mm over the flats, on a half-inch bolt (estimate)
_pads = {}
def pads(B):
    """Points of the skin under thumb, index and middle fingertip, right hand."""
    k = id(B)
    if k not in _pads:
        own = np.asarray(B.W).argmax(1); P = []; M, gc = hand_frame(B.J, "R")
        for f in "123":
            b = BI["f%s3.R" % f]; i = np.where(own == b)[0]; d = B.V[i] - B.J[b]; n = np.linalg.norm(d, axis=1); e = d[n.argsort()[-12:]].mean(0); P.append(i[(d @ e) / (e @ e) > .55])
        _pads[k] = P
    return _pads[k]
def tips(B, R, r):
    P = fk(B.J, R, r); return [skin(B.V[i], np.asarray(B.W)[i], B.J, R, P).mean(0) for i in pads(B)]
def pinch(B):
    """Bends of the fingers at which the pads of index and middle finger stand NUT_W and a fingertip's half thickness from the pad of the thumb."""
    best = None; I = np.broadcast_to(np.eye(3), (len(BONES), 3, 3)); r = B.J[0]
    for a in (30, 42, 54, 66):
        for b in (20, 34, 48, 62):
            for t1 in (-6, 8, 22, 36):
                for t2 in (4, 20, 36):
                    for t3 in (24, 38):
                        g = ([(a, b, b * .5), (a + 4, b + 2, b * .5), (a + 16, b + 14, 24), (a + 22, b + 18, 26)], (t1, t2, 24, t3)); R = I.copy(); fingers(B.J, R, "R", g, np.zeros(6)); p = tips(B, R, r)
                        want = NUT_W + .012; c = abs(np.linalg.norm(p[0] - p[1]) - want) + abs(np.linalg.norm(p[0] - p[2]) - want) + .00004 * (a + b)
                        if best is None or c < best[0]: best = (c, g)
    return best[1], best[0]
REST = ([(12, 14, 8), (13, 15, 8), (15, 17, 9), (18, 20, 11)], (2, 8, 10, 22))   # the left hand lies on the part, fingers a little bent over it
def fits(B, add):
    from handle import across
    lay = across(B.J, "L", (-.30, -.10, 1.), (-.10, -1., .12))
    pose, off = pinch(B); print("  pinch: %s, %.0f mm off" % (pose, 1000 * off), flush=True)
    def work(name, cut, pitch, feet, c, near=None, hits=(-9., -11.), left=(.16, .0, .0)):
        R, r = B.cut(*cut); R = spine_pitch(R, pitch); R, r = B.plant(R, r, feet); T = len(R); ph = np.arange(T) / T; c = np.array(c); left = np.array(left)
        if name == "line_fit": r[:, 2] += .05; R, r = B.legs(R, r)
        else: R, r = over_work(B, R, r, c, *([] if near is None else [near]))
        tw = np.sin(2 * np.pi * ph * 6) * (.5 + .5 * np.cos(2 * np.pi * ph)); go = np.radians(28) * tw; R0, r0 = R, r; s_ = np.zeros((T, 3)); s_ += [-.05, .05, -.10]
        for _ in range(4):   # the palm goes where the fingertips then meet at the work
            def hands(t):
                f = rot((0, 0, 1), go[t]); return [("R", c + s_[t], np.cross(f @ np.array([.9, -.30, .25]), [.30, -.45, .85]), f @ np.array([.9, -.30, .25]), (-1, -.45, -.4), pose), ("L", c + left + [0, .004 * np.sin(2 * np.pi * ph[t]), 0], lay, (-.10, -1., .12), (1, -.25, -.4), REST)]
            R, r = B.reach(R0.copy(), r0, hands); e = []
            for t in range(T): p = tips(B, R[t], r[t]); e.append(c - (p[0] + (p[1] + p[2]) / 2) / 2)
            e = np.array(e); m = np.linalg.norm(e, axis=1).max(); s_ = s_ + e
            if m < .002: break
        R = B.look(R, r, c, .6); F, A = [], []
        for t in range(T):   # the nut between the tips: its axis at right angles to the line thumb to fingers, along the hand
            p = tips(B, R[t], r[t]); q = (p[1] + p[2]) / 2; x = q - p[0]; x /= np.linalg.norm(x); h = R[t][BI["hand.R"]] @ (B.J[BI["f21.R"]] - B.J[BI["hand.R"]]); z = np.cross(x, p[1] - p[2]); z = z * np.sign(z @ h); z = z - x * (x @ z); z = unit3_(z); F.append(np.stack([x, np.cross(z, x), z], 1)); A.append((p[0] + q) / 2)
        print("  %s: fingertips %.1f mm from the work" % (name, 1000 * m)); add(name, R, r, rail=c, tool="bolt", frame=np.array(F), at=np.array(A), hits=[dict(phase=.375, hand="R", kind="set", gain=hits[0]), dict(phase=.875, hand="R", kind="set", gain=hits[1])])
    A62, B62 = ("62_01", 110, 300, (110, 150)), ("62_25", 80, 270, (110, 150))
    work("line_fit", A62, 2, {"L": (.14, .15, 10), "R": (-.15, -.12, -14)}, [0, 1.12, .58], hits=(-8., -10.))
    work("frame_fit", B62, -20, {"L": (.16, .15, 12), "R": (-.16, -.08, -16)}, [0, FRAME_TOP + .01, .45])
    work("rail_fit", A62, 4, {"L": (.14, .15, 10), "R": (-.15, -.12, -14)}, [0, .965, .62], .14, (-8., -10.))
    work("low_fit", B62, -6, {"L": (.18, .21, 14), "R": (-.17, -.14, -18)}, [0, .74, .66])
def unit3_(v): return v / np.linalg.norm(v)


if __name__ == "__main__":   # fits.py A B C D : puts the four clips into the crowd's clip files, everything else in them stays
    import json, os, sys
    for m in sys.argv[1:]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.name = m; out = {}; f = os.path.join(CACHE, "crowd_%s.npz" % m); g = os.path.join(CACHE, "clips_%s.json" % m)
        def add(n, R, r, **k): out[n] = dict(R=R, root=r, speed=0., **k); print("  %-10s %d frames, miss %.3f, wrists %s" % (n, len(R), B.miss, B.wrist), flush=True)
        fits(B, add); z = dict(np.load(f)); z.update({n + "_" + q: np.asarray(x) for n, d in out.items() for q, x in d.items() if q not in ("hits", "tool")}); np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f)
        old = json.load(open(g)); old.update({n: entry(d) for n, d in out.items()}); json.dump(old, open(g, "w"), indent=1); print("FITS", m, flush=True)
