"""How the men stand and hold their hands at work: twelve clips, made after all others (24 December).

Stance. The captured men stand in a lunge, knees 50 to 67 degrees bent at work of hip height; many of them side by side looked like a hall of fencers. So
only the small movements of trunk and head come from the capture, and the stance from the height of the work against his own hip joint: from the hip upward
the legs are nearly straight, the feet hip-wide to one short step apart and he bends from the hips; below that the knees join in, the more the lower.
Each body has its habit. All of it estimates; the build stops when a knee is bent more than STRAIGHT at work of hip height.

Fingers at a nut: the right hand holds a nut on its bolt between thumb and two fingertips, exactly at the work, and turns it home; the left hand steadies the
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
LAY = ([(12, 14, 8), (13, 15, 8), (15, 17, 9), (18, 20, 11)], (2, 8, 10, 22))   # the left hand lies on the part, fingers a little bent over it
STRAIGHT = 20.        # most bend of a knee (deg) in any frame at work from the hip upward; the average is 11 to 15
SHARE = np.array([.62, .74, .84, .92, 1., 1., .92, .80])   # how much of the stoop each bone of the trunk takes, pelvis first: from the hips, a little from the back
# habits: length of the step (m, negative: right foot ahead), how dear a bend of the knees is, how much he may lean (deg) before he minds. B stands nearly upright at work of hip height, so that not every back along the line is bent alike
HABIT = {"A": (.05, 3.6, 50), "B": (.13, .9, 24), "C": (.09, 2.2, 42), "D": (-.10, 2.8, 46)}
TRUNK = ["pelvis", "spine1", "spine2", "spine3", "spine4", "neck", "neck2", "head", "clav.L", "clav.R"]


def stand_at(B, at, move=.6, eyes=.36, far=.50, clear=.17):
    """Stance for work at `at` (his space, m). -> R, r with both feet planted. Tried are the stoop, the bend of the knees and a step nearer or back."""
    J = B.J; at = np.asarray(at, float); hip = J[BI["thigh.L"]][1]; h = at[1] / hip; step, dear, most = HABIT[getattr(B, "name", "C")]; R, r = B.cut("62_01", 110, 300, (110, 150)); T = len(R); R = R.copy(); sway = (r - r.mean(0)) * [.3, 0, .3]
    for n in TRUNK:   # upright on the average; what is left is how he moves
        M = ortho(R[:, BI[n]].mean(0)); R[:, BI[n]] = np.stack([rexp(rlog((x @ M.T)[None])[0] * (.3 if n == "pelvis" else move)) for x in R[:, BI[n]]])   # a rolling pelvis bends one knee and stretches the other
    deep = float(np.clip((.97 - h) / .5, 0, 1)); step = np.sign(step) * (abs(step) + .10 * deep); wide = .115 + .05 * deep; lowest = float(np.interp(h, [.45, .68, .80, .97], [.30, .20, .10, 0.])); arm = np.linalg.norm(J[BI["forea.L"]] - J[BI["uparm.L"]]) + np.linalg.norm(J[BI["hand.L"]] - J[BI["forea.L"]])
    stoop = lambda a: spine_pitch(R, a, SHARE); i = np.linspace(0, T - 1, 5).astype(int); best = None
    for a in range(0, 90, 4):
        Q = spine_pitch(R[i], a, SHARE); P0 = fk_all(J, Q, np.zeros((len(i), 3)) + [0, J[0][1], 0]); tr = P0[:, BI["neck"]] - P0[:, 0]; lean = np.degrees(np.arctan2(tr[:, 2], tr[:, 1])).mean()
        for low in np.arange(0, lowest + .001, .02):
            for near in np.arange(-.20, .21, .04):
                z = near + .03 - .16 * np.sin(np.radians(lean)); X = P0 + [0, .015 - low, z]; eye = X[:, BI["head"]] + np.einsum("tij,j->ti", Q[:, BI["head"]], np.array([0, .04, .09])); d = np.linalg.norm(eye - at, axis=1).mean(); sh = np.linalg.norm((X[:, BI["uparm.L"]] + X[:, BI["uparm.R"]]) / 2 - at, axis=1).max()
                c = 40 * max(0, sh - (arm + .02)) + 25 * max(0, .30 - sh) + 30 * max(0, eyes - d) + 2.5 * max(0, d - far) + max(0, lean - most) / 40. + lean / 160. + low * dear + .8 * abs(near) + 12 * max(0, z + clear - at[2]) + 20 * max(0, (eye[:, 2] - at[2]).max() + .06)
                if best is None or c < best[0]: best = (c, a, low, near, lean, d, z)
    _, a, low, near, lean, d, z = best; R = stoop(a); r = np.array([0, J[0][1] + .06, z]) + sway
    for k, yaw in (("L", 12.), ("R", -16.)): R[:, BI["thigh." + k]] = R[:, BI["shin." + k]] = rot((0, 1, 0), np.radians(yaw))   # the knee goes where the foot points; left to the captured thigh, both knees swung across each other in a deep bend
    feet = {"L": (wide, near + step / 2, 9), "R": (-wide - .01, near - step / 2, -15)}; R, r = B.plant(R, r, feet)
    if low: R, r = B.legs(R, r - [0, low, 0])   # first stretched down to the floor, then the wanted bend
    print("  work at %.2f m = %.2f of his hip: stoop %d, lean %.0f, pelvis %.2f lower, step %.2f, %.2f nearer, eyes %.2f from the work" % (at[1], h, a, lean, low, step, near, d)); return R, r, h
def knees_of(B, R, r):
    P = fk_all(B.J, R, r); u = lambda v: v / np.linalg.norm(v, axis=1)[:, None]; return [float(np.degrees(np.arccos(np.clip((u(P[:, BI["shin." + k]] - P[:, BI["thigh." + k]]) * u(P[:, BI["foot." + k]] - P[:, BI["shin." + k]])).sum(1), -1, 1))).max()) for k in "LR"]


def atwork(B, add):
    from handle import across
    bad = []; pose, off = pinch(B); print("  pinch: %s, %.0f mm off" % (pose, 1000 * off), flush=True); down = (-.10, -1., .12); lay = across(B.J, "L", (-.30, -.10, 1.), down); POLE = (.45, -1., -.35)
    def left(p): return ("L", p, lay, down, POLE, LAY)
    def put(name, R, r, h, **k):
        q = knees_of(B, R, r); print("  %-11s knees %.0f %.0f" % (name, *q), flush=True); add(name, R, r, **k)
        P = fk_all(B.J, R, r); gap = (P[:, BI["shin.L"], 0] - P[:, BI["shin.R"], 0]).min()
        if gap < .16: bad.append("%s, knees %.2f m apart" % (name, gap))
        if h > .97 and max(q) > STRAIGHT: bad.append("%s %.0f deg" % (name, max(q)))
    def fit(name, c, gains=(-9., -11.)):
        c = np.array(c); R, r, h = stand_at(B, c, far=.45); T = len(R); ph = np.arange(T) / T; tw = np.sin(2 * np.pi * ph * 6) * (.5 + .5 * np.cos(2 * np.pi * ph)); go = np.radians(28) * tw; R0, r0 = R, r; s_ = np.zeros((T, 3)) + [-.05, .05, -.10]
        for _ in range(5):   # the palm goes where the fingertips then meet at the work
            def hands(t): f = rot((0, 0, 1), go[t]); o = f @ np.array([.9, -.30, .25]); return [("R", c + s_[t], np.cross(o, [.30, -.45, .85]), o, (-1, -.45, -.4), pose), left(c + [.16, .004 * np.sin(2 * np.pi * ph[t]), 0])]
            R, r = B.reach(R0.copy(), r0, hands); e = []
            for t in range(T): p = tips(B, R[t], r[t]); e.append(c - (p[0] + (p[1] + p[2]) / 2) / 2)
            e = np.array(e); m = np.linalg.norm(e, axis=1).max(); s_ = s_ + e
            if m < .002: break
        R = B.look(R, r, c, .6); F, A = [], []
        for t in range(T):   # the nut between the tips: its axis at right angles to the line thumb to fingers, along the hand
            p = tips(B, R[t], r[t]); q = (p[1] + p[2]) / 2; x = unit3_(q - p[0]); z = np.cross(x, p[1] - p[2]); z = unit3_(z - x * (x @ z)); F.append(np.stack([x, np.cross(z, x), z], 1)); A.append((p[0] + q) / 2)
        F = np.array(F); along = np.einsum("tij,j->ti", R[:, BI["hand.R"]], B.J[BI["f21.R"]] - B.J[BI["hand.R"]])
        if (F[:, :, 2] * along).sum() < 0: F[:, :, 1:] *= -1   # one sign for the whole clip: chosen frame by frame the bolt turned end for end when its axis stood square to the hand (body C)
        print("  %s: fingertips %.1f mm from the work" % (name, 1000 * m)); put(name, R, r, h, rail=c, tool="bolt", frame=F, at=np.array(A), hits=[dict(phase=.375, hand="R", kind="set", gain=gains[0]), dict(phase=.875, hand="R", kind="set", gain=gains[1])])
    def pull(name, nut, rail, amps, aside=.23, **k):
        nut, rail = np.array(nut), np.array(rail); R, r, h = stand_at(B, (nut + rail) / 2 if name.startswith("line_w") else nut); T = len(R); ph = np.arange(T) / T; st, _ = strokes(ph, amps); ang = smooth_loop(np.radians(18 - 46 * st), 1.1); x = np.stack([-np.cos(ang) * .96, np.sin(ang), np.full(T, -.28)], 1); x /= np.linalg.norm(x, axis=1)[:, None]
        R, r = B.reach(R, r, lambda t: [("R", nut + x[t] * .175, -x[t], (0, -.55, 1.), (-1, .1, -.5), "wrench"), left(rail + [aside + .004 * np.sin(2 * np.pi * ph[t]), .004, .012])]); R = B.look(R, r, nut, .55)
        put(name, R, r, h, rail=rail if name in ("line_wrench", "frame_low") else nut, tool="wrench", nut=nut, shaft=x, hits=[dict(phase=round((i + .04) / len(amps), 3), hand="R", kind="wrench", gain=round(20 * np.log10(max(a, .2)) * .6, 1)) for i, a in enumerate(amps)] + [dict(phase=round((int(np.argmax(amps)) + .40) / len(amps), 3), hand="R", kind="tighten", gain=0.)])
    def blows(name, at, amp, kind, loud=0., up_=.62, lo=4, hi=58, lift=.30):
        at = np.array(at); R, r, h = stand_at(B, at, clear=.20); T = len(R); ph = np.arange(T) / T; n = len(amp); u = (ph * n) % 1; q = np.floor(ph * n).astype(int); up = np.where(u < up_, .5 - .5 * np.cos(np.pi * u / up_), .5 + .5 * np.cos(np.pi * ((u - up_) / .24).clip(0, 1) ** 1.6)); up = smooth_loop(up * np.array(amp)[q], .6); ang = np.radians(lo - hi * up)   # the head rises more than the hand
        x = np.stack([-np.full(T, .55) * np.cos(ang), np.sin(ang), -np.cos(ang) * .75], 1); x /= np.linalg.norm(x, axis=1)[:, None]
        def ham(t): v = x[t]; g = at + [0, .03 + lift * up[t], -.05 * up[t]] + v * .25; side = np.cross(v, [0, 1., 0]); return [("R", g, -v, np.cross(-v, np.cross([0, -1., 0], -v)) * .25 + side, (-1, -.4, -.4), "hammer"), left(at + [.17, .0, .01])]
        R, r = B.reach(R, r, ham); R = B.look(R, r, at, .6); hits = [dict(phase=round((i + up_ + .24) / n, 3), hand="R", kind=kind, gain=round(loud + 20 * np.log10(a), 1)) for i, a in enumerate(amp)]
        put(name, R, r, h, rail=at, tool="hammer", nut=at, head=at + np.stack([0 * up, .03 + lift * up, -.05 * up], 1), shaft=x, hits=[q for q in hits if q["gain"] > -12] if kind == "tap" else hits)
    def brace(at, n=8):
        at = np.array(at); R, r, h = stand_at(B, at + [0, .17, 0], clear=.22); T = len(R); ph = np.arange(T) / T; a = 2 * np.pi * (n * ph + .035 * np.sin(2 * np.pi * n * ph)); pin = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        R, r = B.reach(R, r, lambda t: [("R", at + pin[t] * .095 + [0, .17, 0], (0, 1., .0), (.75, 0, .45), (-1, -.5, -.3), "handle"), ("L", at + [.0, .345, -.01], (1., 0, .15), (0, -1., .12), (1, -.2, -.4), REST)]); R = B.look(R, r, at, .6)
        put("line_brace", R, r, h, rail=at, nut=at, tool="brace", shaft=pin, hits=[dict(phase=round((i + .30) / n, 3), hand="R", kind="brace", gain=round(-1.5 * (i % 3), 1)) for i in range(n)])
    fit("line_fit", [0, 1.12, .58], (-8., -10.)); fit("rail_fit", [0, .965, .62], (-8., -10.)); fit("low_fit", [0, .74, .66]); fit("frame_fit", [0, FRAME_TOP + .01, .45])
    pull("line_wrench", [-.07, .925, .648], [0, .955, .66], [1, .9, 1.05, .35, .8]); pull("frame_low", [-.07, FRAME_TOP - .035, .418], [0, FRAME_TOP, .43], [1, .9, 1.05, .35, .8])
    pull("line_low", [-.06, .73, .70], [-.01, .85, .67], [.9, 1.05, .85, 1, .4], .16); pull("bend_low", [-.06, .43, .44], [-.01, .53, .46], [1, .85, 1.05, .9, .4], .12)
    blows("line_hammer", [-.02, .97, .60], [1, 1.05, .95, .35], "hammer"); blows("line_tap", [-.02, .955, .62], [.42, .5, .4, .05, .45, .5, .04], "tap", 6.); blows("frame_tap", [-.03, FRAME_TOP + .01, .45], [.5, .6, .04, .45, .5, .6, .04], "tap", 5.); brace([-.03, .93, .60])
    if bad: raise SystemExit("body %s, knees: %s" % (getattr(B, "name", "?"), bad))
def unit3_(v): return v / np.linalg.norm(v)


if __name__ == "__main__":   # atwork.py A B C D : puts the twelve clips into the crowd's clip files, everything else in them stays
    import json, os, sys
    for m in sys.argv[1:]:
        V, J = body(MEN[m]["body"], MEN[m]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.name = m; out = {}; f = os.path.join(CACHE, "crowd_%s.npz" % m); g = os.path.join(CACHE, "clips_%s.json" % m)
        def add(n, R, r, **k): out[n] = dict(R=R, root=r, speed=0., **k); print("  %-10s %d frames, miss %.3f, wrists %s" % (n, len(R), B.miss, B.wrist), flush=True)
        atwork(B, add); z = dict(np.load(f)); z.update({n + "_" + q: np.asarray(x) for n, d in out.items() for q, x in d.items() if q not in ("hits", "tool")}); np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f)
        old = json.load(open(g)); old.update({n: entry(d) for n, d in out.items()}); json.dump(old, open(g, "w"), indent=1); print("ATWORK", m, flush=True)
