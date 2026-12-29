"""Bakes the crowd (D252): every outfit with all its clips in one set of 32 cloth movements, the bodies' clips, and
the list the packer reads.   crew.py bodies | outfit <names> | maps <names> | arms | list | look <outfit> <png>
What is laid on the simulated cloth here: turn-down collars, lapels, brace leathers with their buttons, the
waistcoat's back strap and buckle, tie, badge. Cut: estimates after the census (docs/research/costume_census.md)."""
import sys
from sim import *
import wardrobe as wd, men, heads, crewheads as ch
from bake import MAT, THICK, untangle, hems, lift, iron, boundary, cloth_part, cloth_weights, close_loop, disc, top4, tri_fan
from scipy.ndimage import gaussian_filter1d as gf
from scipy.spatial import cKDTree

K, GAIT = 32, ("walk", "carry", "push", "carry_side", "wheel_roll_r", "wheel_roll_l", "wheel_carry", "wheel_lift_r", "wheel_lift_l", "push_car_side", "push_car_rear", "fetch_carry_l", "fetch_carry_r", "crew_walk", "crew_side", "walk_fast"); ROWS = 12
RAW = os.path.join(BUILD, "raw"); WEAR = os.path.join(CACHE, "wear"); os.makedirs(RAW, exist_ok=True)
CLIPN = ["stand_rest", "stand_hips", "stand_fold", "stand_watch", "stand_look", "stand_wipe", "stand_hold", "walk", "walk_fast", "carry", "push", "push_stand", "frame_low", "bend_low", "kneel", "line_wrench", "line_low", "line_fit", "line_hammer", "sit", "line_tap", "frame_tap", "frame_fit", "low_fit", "rail_fit", "line_brace", "hold_load", "stand_tool", "stand_pocket", "carry_side", "wheel_roll_r", "wheel_roll_l", "wheel_lift_r", "wheel_lift_l", "wheel_nut", "wheel_wrench", "wheel_hold_r", "wheel_hold_l", "wheel_carry", "push_car_side", "push_car_side_stand", "push_car_rear", "push_car_rear_stand", "fetch_lift_l", "fetch_lift_r", "fetch_seat_l", "fetch_seat_r", "fetch_hold_l", "fetch_hold_r", "fetch_carry_l", "fetch_carry_r", "crew_lift", "crew_walk", "crew_side", "crew_seat", "crew_guide", "crew_floor", "crew_down", "tank_lift_l", "tank_seat_l", "tank_lift_r", "tank_seat_r", "kit_lift", "kit_seat", "dash_lift_l", "dash_seat_l", "dash_lift_r", "dash_seat_r", "wheel_fetch", "wheel_draw", "hoist_lead", "hoist_gear", "board_l", "board_r", "wait_shift", "wait_hips", "wait_fold", "wait_wipe", "wait_talk", "wait_hear", "wait_post", "wait_sill", "wait_squat"]
once = lambda c: "_lift" in c or "_seat" in c or c in ("crew_guide", "crew_floor", "crew_down", "wheel_nut", "wheel_fetch", "wheel_draw", "hoist_lead", "hoist_gear", "board_l", "board_r")   # played through once, never as a loop
# simulations that failed (sleeves torn off in the squat, 23 Dec) or no longer fit the pose; the men who play these clips wear no apron (cast.ts)
FAILED = {("apron_c", c) for c in ("wheel_lift_l", "wheel_nut", "wheel_wrench")}
LINING, CANVAS = (.050, .046, .044), (.36, .32, .235)
# what sets an outfit apart beyond its cut: dyes (linear colours to choose from) and fabrics; estimates inside the census tone shares
WHITE, STRIPE, GREY, BLUE, TAN, DARK_ = (.52, .50, .45), (.33, .34, .36), (.22, .22, .22), (.150, .172, .210), (.34, .28, .20), (.085, .085, .09)
SH = [WHITE, STRIPE, GREY, BLUE, TAN, DARK_]; TRO = [(.060, .055, .052), (.085, .070, .055), (.045, .044, .047), (.10, .092, .080), (.055, .060, .070)]
INFO = {
    "shirt_a": dict(shirt=SH, trousers=TRO, outer=[(.12, .085, .055), (.17, .15, .13), (.05, .045, .045)], collar="soft"),
    "shirt_d": dict(shirt=SH, trousers=TRO, outer=[(1, 1, 1)], collar="soft"),
    "shirt_c": dict(shirt=SH, trousers=TRO, outer=[(.12, .085, .055), (.17, .15, .13)], collar=None),
    "apron_c": dict(shirt=SH, trousers=TRO, outer=[CANVAS, (.25, .215, .15), (.40, .37, .30), (.17, .14, .10)], collar="soft"),
    "bib_d": dict(shirt=SH, trousers=[(.40, .37, .30), (.10, .12, .165), (.075, .085, .11), (.30, .27, .21)], outer=None, denim=True, collar="soft"),
    "jumper_b": dict(shirt=SH, trousers=[(.38, .35, .28), (.31, .29, .24), (.13, .15, .19)], outer=None, denim=True, collar="soft"),
    "jacket_a": dict(shirt=SH, trousers=TRO, outer=[(.12, .115, .11), (.17, .145, .11), (.09, .10, .12), (.24, .21, .16)], collar="soft"),
    "sack_b": dict(shirt=SH, trousers=TRO, outer=[(.052, .049, .048), (.075, .062, .050), (.045, .048, .055)], collar="soft"),
    "vest_d": dict(shirt=SH, trousers=TRO, outer=[(.050, .046, .044), (.085, .068, .050), (.055, .055, .060)], collar="soft"),
    "vest_b": dict(shirt=[(.62, .61, .58)], trousers=[(.050, .047, .046), (.040, .040, .043)], outer=[(.046, .043, .043), (.040, .042, .048)], collar="stiff", foreman=True),
}
# men of twelve in this cut (facts_workforce.md 2.3, an estimate from the counts in 2.1): overalls 3, aprons 1.7, jackets and coats 2.8; the foreman is dealt apart
SHARE = {"shirt_a": 1.5, "shirt_d": 1, "shirt_c": 0.7, "apron_c": 1.7, "bib_d": 2, "jumper_b": 1, "jacket_a": 1.8, "sack_b": 1, "vest_d": 1.5, "vest_b": 0}

CAPS = [(.070, .064, .055), (.050, .050, .052), (.040, .040, .046), (.095, .080, .060), (.060, .052, .044), (.034, .032, .032), (.080, .075, .068)]; EYES = [(.10, .13, .15), (.12, .16, .19), (.055, .034, .018), (.075, .055, .030), (.09, .12, .10)]


def resampled(A, n):
    """n even samples of a closed loop."""
    T = len(A); t = np.arange(n) * T / n; a = np.floor(t).astype(int); w = (t - a).reshape((-1,) + (1,) * (A.ndim - 1)); return (A[a % T] * (1 - w) + A[(a + 1) % T] * w).astype(np.float32)


def clips_of(m):
    z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); out, at = {}, 0
    for c in CLIPN: T = len(z[c + "_R"]); every = 1 if c in GAIT else 3 if c.startswith("wait_") else 2; n = int(round(T / every)); out[c] = (at, n, 30 // every); at += n   # slow waiting: ten pictures a second
    return z, out, at


def tool_frames(z, c, J):
    """Where the tool is in every frame of a clip, as axes and origin in the man's space. Wrench: x along the handle from the nut, z out of
    its flat side. Hammer: x from the head to the hand, y the way it strikes. Brace: y up its axis, x to the crank. Else the right hand."""
    R, r = z[c + "_R"], z[c + "_root"]; T = len(R); h = BI["hand.R"]; M = np.zeros((T, 3, 3)); u = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
    if c + "_frame" in z: return np.broadcast_to(z[c + "_frame"], (T, 3, 3)), np.broadcast_to(z[c + "_at"], (T, 3))
    if c + "_shaft" not in z: P = np.stack([fk(J, a, b)[h] for a, b in zip(R, r)]); return R[:, h], P + np.einsum("tij,j->ti", R[:, h], np.array([0, -.09, .02]))
    x = u(z[c + "_shaft"]); nut = np.broadcast_to(z[c + "_nut"], (T, 3))
    if c in WRENCHES: a = np.cross(x, np.roll(x, -4, 0)); a *= np.sign(a @ a[np.argmax(np.linalg.norm(a, axis=1))])[:, None]; a = a.sum(0); a *= np.sign(a[1] + 1e-6); k = u(a - x * (x @ a)[:, None]); return np.stack([x, np.cross(k, x), k], 2), nut
    if c == "line_brace": y = np.tile([0, 1., 0], (T, 1)); return np.stack([x, y, np.cross(x, y)], 2), nut
    d = np.array([0, -1., 0]); y = u(d - x * (x @ d)[:, None]); return np.stack([x, y, np.cross(x, y)], 2), z[c + "_head"]


def level(c, R):
    """The captured heads look over the horizon. Men who stand, walk or drive look level or a little down: 4 degrees on the average of the clip."""
    h, n = BI["head"], BI["neck2"]; f = R[:, h] @ np.array([0, 0, 1.]); up = float(np.degrees(np.arcsin(f[:, 1])).mean()); d = np.radians(max(0, up + 4)) if c.startswith("stand") or c in ("walk", "walk_fast", "carry", "hold_load", "sit", "push", "push_stand") else 0.
    if d <= 0: return R
    R = R.copy()
    for t in range(len(R)):
        s = np.cross([0, 1., 0], f[t]); s /= np.linalg.norm(s); R[t, n] = rexp(s[None] * d * .4)[0] @ R[t, n]; R[t, h] = rexp(s[None] * d)[0] @ R[t, h]
    print("  %-12s gaze %5.1f deg -> %5.1f" % (c, up, np.degrees(np.arcsin((R[:, h] @ np.array([0, 0, 1.]))[:, 1])).mean())); return R


def bodies():
    for m in "ABCD":
        z, cl, n = clips_of(m); f = figure(m); J = f["J"]; rows = np.zeros((n, len(BONES) + 1, 3, 4), np.float32); ref = figure("9" if m == "C" else "0")["J"][BI["head"]]
        for c, (a, k, _) in cl.items():
            R, r = level(c, z[c + "_R"]), z[c + "_root"]; P = np.stack([fk(J, x, y) for x, y in zip(R, r)]); Bt = P - np.einsum("tbij,bj->tbi", R, J); Rt, pt = tool_frames(z, c, J); rows[a:a + k] = resampled(np.concatenate([np.concatenate([R, Bt[..., None]], 3), np.concatenate([Rt, pt[..., None]], 2)[:, None]], 1), k)
        d = J[BI["head"]] - ref; name = "body_" + m; man = dict(frames=n, clips={c: dict(at=a, frames=k, fps=q) for c, (a, k, q) in cl.items()}, head=[round(float(x), 5) for x in d], files={"rows": [0, "f4", [n, (len(BONES) + 1) * 12]]})
        open(os.path.join(RAW, name + ".bin"), "wb").write(rows.astype("<f4").tobytes()); json.dump(man, open(os.path.join(RAW, name + ".json"), "w")); print(name, n, "frames, head offset mm", (d * 1000).round(1))


class Lay:
    """Things laid on a simulated garment: points on its first standing frame, carried along by triangle and offset."""
    def __init__(s, G, X, W): s.G, s.X, s.W = G, X, W; s.x = X[0].astype(float); s.F = G.Fs; s.b = BVH(s.x, s.F); s.N0 = vnormals(s.x, s.F); s.N = None
    def on(s, P): q, t, w, _ = s.b.closest(np.asarray(P, float)); n = np.einsum("nk,nkj->nj", w, s.N0[s.F[t]]); return q, t, w, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    def walk(s, P, D, d, step=.004):
        """From points P along the cloth in direction D by distance d (per point)."""
        P, D = np.array(P, float), np.array(D, float); d = np.asarray(d, float); n = int(np.ceil(d.max() / step))
        for i in range(n): _, _, _, N = s.on(P); D -= N * (D * N).sum(1, keepdims=True); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9); P = s.on(P + D * np.clip(d - i * step, 0, step)[:, None])[0]
        return P
    def part(s, name, P, off, F, uv, mat, smooth=None, up=None):
        """P on the cloth, off = height above it, up = extra shift (n,3) in the frame of the cloth's triangle."""
        if s.N is None: s.N = np.stack([vnormals(x, s.F) for x in s.X]).astype(np.float32)
        _, t, w, n = s.on(P); f = s.F[t]; X = np.einsum("nk,tnkj->tnj", w, s.X[:, f]); N = np.einsum("nk,tnkj->tnj", w, s.N[:, f]); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); X = X + N * np.asarray(off)[None, :, None]
        if up is not None:
            e = lambda x: (lambda a, b: np.stack([a, np.cross(b, a), b], -1))(*(lambda u, v: (u / np.linalg.norm(u, axis=-1, keepdims=True), v / np.linalg.norm(v, axis=-1, keepdims=True)))(x[..., f[:, 1], :] - x[..., f[:, 0], :], np.cross(x[..., f[:, 1], :] - x[..., f[:, 0], :], x[..., f[:, 2], :] - x[..., f[:, 0], :])))
            l = np.einsum("nij,ni->nj", e(s.x), up); X = X + np.einsum("tnij,nj->tni", e(s.X), l)
        if smooth: r, c, sg = smooth; X = gf(X.reshape(len(X), r, c, 3), sg, axis=2, mode="nearest").reshape(len(X), r * c, 3)
        F = np.asarray(F, np.int32); NN = np.stack([vnormals(x, F) for x in X]); flip = np.sign((NN[0] * n).sum()); W = np.einsum("nk,nkb->nb", w, s.W[f]); a, b, c_ = top4(W)
        if flip < 0: F = F[:, ::-1]; NN = -NN
        return dict(name=name, F=F, uv=np.asarray(uv, float), uv2=np.tile([-3., 0.], (len(P), 1)), mat=np.full(len(P), MAT[mat]), X=X.astype(np.float32), N=NN.astype(np.float32), W4=a, wi=b, ww=c_, dyn=True)


def grid(r, c): i = (np.arange(r - 1)[:, None] * c + np.arange(c - 1)).ravel(); return np.concatenate([np.stack([i, i + c, i + 1], 1), np.stack([i + 1, i + c, i + c + 1], 1)])


def collar(L_, ids, n, width, stand, mat, name="collar", tip=0., lapel=None):
    """Turn-down collar along the edge `ids` (left front, round the nape, right front): it stands `stand`, folds and falls by width(s)."""
    P = L_.x[ids]; keep = np.r_[True, np.linalg.norm(np.diff(P, axis=0), axis=1) > 1e-4]; P = P[keep]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = np.linspace(0, 1, n); E = np.stack([np.interp(s * l[-1], l, gf(P[:, k], 1., mode="nearest")) for k in range(3)], 1); T = np.gradient(E, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); _, _, _, N = L_.on(E); D = np.cross(N, T); c = L_.x.mean(0); probe = L_.on(E + D * .01)[0]; D *= np.sign((((probe - E) * D).sum(1) - .004).mean()); D = gf(D, 1.5, axis=0, mode="nearest"); D -= T * (D * T).sum(1, keepdims=True); D /= np.linalg.norm(D, axis=1, keepdims=True)
    w = np.array([width(x) for x in s]); st = np.array([stand(x) for x in s]); m = 6; rows, off, up, uv = [], [], [], []
    end = np.clip(1 - np.minimum(s, 1 - s) / .06, 0, 1); Dt = D + T * (np.where(s < .5, -1, 1) * end * tip)[:, None]   # the points of the collar reach forward
    rows.append(E); off.append(np.full(n, -.002)); up.append(-D * (st * .55)[:, None]); rows.append(E); off.append(np.full(n, .0015)); up.append(-D * st[:, None]); rows.append(E); off.append(np.full(n, .0065)); up.append(-D * (st * .8)[:, None])
    for k in range(1, m + 1): q = k / m; rows.append(L_.walk(E, Dt, w * q)); off.append(np.full(n, .0075 - .003 * q)); up.append(0 * E)
    d = [-st * .55, -st, -st * .8] + [w * k / m for k in range(1, m + 1)]; uv = np.concatenate([np.stack([s * l[-1], x], 1) for x in d]); r = len(rows); return L_.part(name, np.concatenate(rows), np.concatenate(off), grid(r, n), uv, mat, smooth=(r, n, .8), up=np.concatenate(up))


def ribbon(L_, name, C, half, off, mat):
    """Flat ribbon along centre points C (n,3), half widths (n)."""
    C = np.asarray(C, float); n = len(C); T = np.gradient(C, axis=0); _, _, _, N = L_.on(C); S = np.cross(T, N); S /= np.linalg.norm(S, axis=1, keepdims=True); h = np.broadcast_to(half, (n,)); o = np.broadcast_to(off, (n,)); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    P = np.concatenate([C - S * h[:, None], C - S * h[:, None], C + S * h[:, None], C + S * h[:, None]]); uv = np.concatenate([np.stack([x, l], 1) for x in (-h, -h, h, h)]); return L_.part(name, P, np.concatenate([o * 0, o, o, o * 0]), grid(4, n), uv, mat)


BADGE = np.array([(0, 17.5), (7, 17.5), (8.5, 14), (8.5, 8), (13.5, 7.5), (14, 3), (11, 1), (13, -4), (14, -12), (10, -14), (9, -17.5)]) / 1000
def badge(L_, p):
    q, _, _, N = L_.on(p[None]); N = N[0]; up = np.array([0, 1., 0]) - N * N[1]; up /= np.linalg.norm(up); sd = np.cross(up, N); o = np.concatenate([BADGE, BADGE[1:][::-1] * [-1, 1]]); n = len(o); P = np.concatenate([q[0] + (o[:, :1] * sd + o[:, 1:] * up) * k for k in (1., 1., .88, .80)] + [q]); i = np.arange(n); j = (i + 1) % n; F = np.concatenate([np.stack([a * n + i, a * n + j, a * n + n + i], 1) for a in range(3)] + [np.stack([a * n + j, a * n + n + j, a * n + n + i], 1) for a in range(3)] + [np.stack([3 * n + i, 3 * n + j, np.full(n, 4 * n)], 1)])
    X = L_.part("badge", np.tile(q, (len(P), 1)), np.r_[np.full(n, .0005), np.full(n, .0052), np.full(n, .0055), np.full(n, .0044), .0050], F, P[:, :2], "metal", up=P - q); return X


def under_neck(V, body, neck, limb):
    """The head brings its own neck down to the pit of the throat: there the skin of the body runs under it, so that one edge shows and not two surfaces cutting each other."""
    h = figure("9" if body == "C" else "0"); X = h["X"][:14062]; F = np.asarray(h["skinF"]); nk = h["J"][BI["neck"]]; Q = V - neck + nk; c, t, _, _ = BVH(X, F).closest(Q); n = np.cross(X[F[t, 1]] - X[F[t, 0]], X[F[t, 2]] - X[F[t, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    y = V[:, 1] - neck[1]; w = np.clip((y + .150) / .045, 0, 1) * np.clip((V[:, 2] - neck[2]) / .02, 0, 1) * (np.linalg.norm(c - Q, axis=1) < .045) * (limb < .3) * (y < .10); d = np.interp(y, [-.11, -.08], [.0015, .010]); return V + (c - n * d[:, None] - Q) * w[:, None]


def throat_uv(uv, V, limb, neck):
    """Skin in the open neck lies flat on the chest corner of the arm map; by the body's own layout its edges ran into the grimy hands."""
    c = limb < .3; uv = uv.copy(); uv[c] = np.stack([.15 + np.clip(V[c, 0] / .24, -.5, .5) * .26, .10 + np.clip((V[c, 1] - neck[1] + .09) / .32, -.5, .5) * .16], 1); return uv


def outfit(name, log=True):
    t0 = time.time(); o, m, f, Ft = wd.fitted(name); f0 = figure(m); J = f["J"]; z, cl, nT = clips_of(m); info = INFO[name]; GS = wd.suit(o, Ft); by = {g.name: g for g in GS}; from maps import Atlas, arm_uv; at = Atlas(name, GS, Ft); used = np.unique(f["CF"]); mp = np.full(len(f["CV"]), -1); mp[used] = np.arange(len(used)); btr = i32(mp[f["CF"]]); cV, cW = f["CV"][used], f["CW"][used]
    if "bib" in by: by["bib"].mat = "trousers"
    if "coat" in by: by["coat"].mat = "trousers" if info.get("denim") else "vest"
    # ---- tracks of all simulated clips, brought to the file's frame rate, one clip after the other
    have = [c for c in CLIPN if (name, c) not in FAILED and os.path.exists(os.path.join(WEAR, "%s-%s.npz" % (name, c)))]; TR = {g.name: [] for g in GS}; Rs, rs, rng_ = [], [], {}; a0 = 0
    for c in have:
        d = np.load(os.path.join(WEAR, "%s-%s.npz" % (name, c))); n = cl[c][1]; rng_[c] = (a0, n); a0 += n; Rs.append(resampled(z[c + "_R"], n)); rs.append(resampled(z[c + "_root"], n))
        for g in GS: TR[g.name].append(resampled(d[g.name].astype(np.float32) if once(c) else close_loop(d[g.name].astype(np.float32)), n))
    R, r = np.concatenate(Rs).astype(float), np.concatenate(rs).astype(float); T = len(R); P = np.stack([fk(J, a, b) for a, b in zip(R, r)]); Bt = P - np.einsum("tbij,bj->tbi", R, J); body_t = [skin(cV, cW, J, R[t], P[t]).astype(np.float32) for t in range(T)]
    for g in GS:
        X = np.concatenate(TR[g.name]).astype(np.float64); q = g.name
        if q == "apron": X = iron(X, g, ["loop"])
        if q == "braces": X = iron(X, g, list(g.panels))
        else: X = hems(untangle(X, g), g)
        if q in ("trousers", "shirt"): X = lift(X, body_t, btr, .0032)
        elif q == "bib": X = lift(X, TR["shirt"], by["shirt"].Fs, .004)
        else: X = lift(X, TR["shirt"], by["shirt"].Fs, .0065 if q in ("waistcoat", "coat") else .0035)
        if q == "coat": X = lift(X, TR["trousers"], by["trousers"].Fs, .005)
        if q in ("waistcoat", "coat"): i = g.part[g.ids("fL")]; a = np.clip((.050 - np.abs(g.panels["fL"].uv[:, 0])) / .02, 0, 1); X = X + np.stack([vnormals(x, g.Fs) for x in X]) * np.bincount(i, a * .006, g.n)[None, :, None].clip(0, .006)
        TR[q] = X.astype(np.float32)
    print("%s: %d clips, %d frames, tracks %.0f s" % (name, len(have), T, time.time() - t0), flush=True)
    # ---- cloth that no frame shows under another garment is not exported (it is what pokes through)
    for u in ("shirt", "trousers"):
        dead = np.zeros(by[u].n, bool)
        for q in ("waistcoat", "coat", "bib", "apron"):
            if q not in by or (u, q) in (("trousers", "waistcoat"), ("trousers", "bib")): continue
            V = by[q]; bd = np.unique(boundary(V.Fs)); d_ = np.ones(by[u].n, bool)
            for t in range(0, T, max(1, T // 60)): x = TR[u][t].astype(float); d_ &= (np.linalg.norm(BVH(TR[q][t].astype(float), V.Fs).closest(x)[0] - x, axis=1) < .035) & (cKDTree(TR[q][t][bd]).query(x)[0] > .030)
            dead |= d_
        names = list(by[u].panels); no = np.isin(by[u].pid, [i for i, q in enumerate(names) if q in ("band", "wband")]); dead[np.unique(by[u].part[np.flatnonzero(no)])] = False; by[u].hide = dead; print("  hidden %s: %d of %d" % (u, dead.sum(), by[u].n))
    if "apron" in by: h_ = np.zeros(by["apron"].n, bool); h_[by["apron"].part[by["apron"].ids("loop")]] = True; by["apron"].hide = h_   # the simulated neck loop ended twisted 5 cm above the bib: laid anew below
    parts, LA = [], {}
    for g in GS:
        W = cloth_weights(g, g.X0, cV, btr, cW, 4 if g.name == "braces" else 10); p = cloth_part(g, TR[g.name], at); p["W4"], p["wi"], p["ww"] = top4(W[p["part"]]); p["dyn"] = True; p["X"] = p["X"].astype(np.float32); p["N"] = p["N"].astype(np.float32); parts.append(p); LA[g.name] = Lay(g, TR[g.name], W)
    def button(q, i, rad, h, mat="button"):   # i = particle
        L_ = LA[q]; X = TR[q][:, i].astype(float); N = L_.N[:, i] if L_.N is not None else np.stack([vnormals(x, L_.F) for x in L_.X])[:, i]; a, b, c = top4(L_.W[i][None]); d = disc(X, N.astype(float), rad, h, mat, a[0], b[0], c[0]); d["uv2"][:] = [-3, 0]; d["X"] = d["X"].astype(np.float32); d["N"] = d["N"].astype(np.float32); parts.append(d)
    near = lambda q, pn, x, y: int(by[q].part[by[q].ids(pn)[np.argmin(np.linalg.norm(by[q].panels[pn].uv - [x, y], axis=1))]])
    # ---- what is laid on the cloth
    sh = by["shirt"]; Ls = LA["shirt"]; pn = sh.panels["front"]; y1 = pn.uv[pn.edge["slitL"]][-1][1]
    if info["collar"]:
        e = sh.part[sh.ids("band", "top")]; stiff = info["collar"] == "stiff"; parts.append(collar(Ls, e, 44, (lambda s: .043 + .022 * np.clip(1 - min(s, 1 - s) / .16, 0, 1)) if not stiff else (lambda s: .046 + .006 * np.clip(1 - min(s, 1 - s) / .1, 0, 1)), lambda s: .012 if not stiff else .004, "shirt", tip=.35 if not stiff else .1))
        for q in ("braces", "apron"):   # the collar falls over straps and neck loop
            if q in by: c = parts[-1]; c["X"] = lift(c["X"].astype(float), TR[q], by[q].Fs, .0030).astype(np.float32); c["N"] = np.stack([vnormals(x, c["F"]) for x in c["X"]]).astype(np.float32)
    if "coat" not in by and "waistcoat" not in by or not stiff_(info):
        for dy in (-.075, -.012, .048): button("shirt", near("shirt", "front", .012, y1 + dy), .0058, .0022)
    if "waistcoat" in by:
        g = by["waistcoat"]
        for b in g.buttons: button("waistcoat", int(g.part[b]), .0082, .003)
        L_ = LA["waistcoat"]; pb = g.panels["back"]; hw = np.abs(pb.uv[:, 0]).max(); ys = Ft.waist + .018; X0 = L_.x
        for sg in (1, -1): C = np.array([X0[near("waistcoat", "back", sg * x, ys)] for x in np.linspace(hw * .72, .012, 9)]); C = gf(C, 1., axis=0, mode="nearest"); parts.append(ribbon(L_, "strap", C, .011, .0030, "vestback"))
        c = L_.on(X0[near("waistcoat", "back", .0, ys)][None])[0][0]; _, _, _, N = L_.on(c[None]); N = N[0]; sd = np.cross([0, 1., 0], N); sd /= np.linalg.norm(sd); up = np.cross(N, sd)
        for a, b in (((-.014, -.012), (.014, -.012)), ((-.014, .012), (.014, .012)), ((-.014, -.012), (-.014, .012)), ((.014, -.012), (.014, .012)), ((0, -.012), (0, .012))): C = np.array([c + (sd * (a[0] + (b[0] - a[0]) * u) + up * (a[1] + (b[1] - a[1]) * u)) for u in (0, .5, 1)]); parts.append(ribbon(L_, "buckle", C, .0013, .0058, "metal"))
    if "apron" in by:   # the strings end 3 cm either side of the spine: joined there, a knot, two loops and two ends (estimate)
        A = by["apron"]; L_ = LA["trousers"]; X0 = TR["apron"][0].astype(float); e = []
        for q in ("tieL", "tieR"): i = np.unique(A.part[A.ids(q)]); i = i[np.argsort(np.abs(X0[i, 0]))[:2]]; e.append(X0[i].mean(0))
        L_ = max((LA["trousers"], LA["shirt"]), key=lambda l: -np.linalg.norm(l.b.closest(np.mean(e, 0)[None])[0][0] - np.mean(e, 0))); c = np.mean(e, 0); c[0] = 0; put = lambda xy: L_.on(np.array([c + [x, y, 0] for x, y in xy]))[0]
        lp = A.panels["loop"]; C = X0[A.part[A.ids("loop")]].reshape(lp.m, lp.n, 3).mean(0); C = gf(C, 2., axis=0, mode="nearest")[4:-4:3]; k_ = A.part[A.ids("skirt")]; top = [X0[k_[np.argmin(np.linalg.norm(A.panels["skirt"].uv - [sg * .113, A.panels["skirt"].uv[:, 1].max()], axis=1))]] for sg in (1, -1)]
        Ls_ = LA["shirt"]; q = Ls_.on(np.array(top) - [0, .012, 0])[0]; run_ = lambda a, b, n: a + (b - a) * np.linspace(0, 1, n, endpoint=False)[:, None]; a, b = (0, -1) if C[0, 0] > 0 else (-1, 0); C = np.concatenate([run_(q[0], C[a], 5), C[::1 if a == 0 else -1], run_(q[1], C[b], 5)[::-1]])
        parts.append(ribbon(Ls_, "braces", Ls_.on(gf(C, 1., axis=0, mode="nearest"))[0], .012, .0045, "apron"))
        parts.append(ribbon(L_, "string", L_.on(e[0] + (e[1] - e[0]) * np.linspace(-.15, 1.15, 7)[:, None])[0], .009, .0045, "apron"))
        for sg in (1, -1):
            th = np.linspace(0, 1, 11); lp = np.stack([sg * .052 * np.sin(np.pi * th), -.030 * th - .012 * np.sin(2 * np.pi * th) * .5 + .026 * th ** 3], 1); parts.append(ribbon(L_, "string", put(lp), .0048, .0060 + .004 * np.sin(np.pi * th), "apron"))
            parts.append(ribbon(L_, "string", put([(sg * (.002 + .024 * u ** .7), -.004 - (.095 if sg > 0 else .078) * u) for u in np.linspace(0, 1, 8)]), .0055, .0050, "apron"))
        parts.append(ribbon(L_, "string", put([(0, y) for y in np.linspace(.008, -.010, 5)]), .0075, .0085, "apron"))
    if "tie" in o:
        ys = np.linspace(Ft.neck[1] + .004, Ft.armpit - .10, 12); C = np.array([Ls.b.closest(np.array([[0, y, Ft.neck[2] + .4]]))[0][0] for y in ys]); C[:, 0] = 0; C = gf(C, 1., axis=0, mode="nearest"); C[:, 0] = 0; h = np.interp(np.arange(12), [0, 1, 1.6, 11], [.013, .011, .010, .026]); parts.append(ribbon(Ls, "tie", C, h, np.interp(np.arange(12), [0, 1, 2, 11], [.013, .012, .006, .006]), "vestback"))
    if "coat" in by:
        g = by["coat"]; L_ = LA["coat"]; ids = np.r_[g.part[g.ids("fL", "neck")][::-1], g.part[g.ids("back", "neck")][1:], g.part[g.ids("fR", "neck")][1:]]; mat = g.mat
        if g.kind == "jumper": parts.append(collar(L_, ids, 52, lambda s: .058 + .020 * np.clip(1 - min(s, 1 - s) / .12, 0, 1), lambda s: .016 * np.clip(min(s, 1 - s) / .12, .2, 1), mat, tip=.30))
        else:   # notch lapel: collar round the neck, a cut, then the lapel running out to the button
            def wl(s): q = min(s, 1 - s); return .052 if q > .30 else .026 if q > .275 else .078 * np.clip(q / .22, 0, 1) ** .8
            parts.append(collar(L_, ids, 72, wl, lambda s: .018 * np.clip((min(s, 1 - s) - .25) / .10, 0, 1) + .001, mat))
        for a, b in g.buttons: button("coat", int(g.part[a]), .0095, .003)
    if "braces" in by:
        # leather ends run inside the waistband, no button shows (S382); in front a slide buckle three inches above the leather
        g = by["braces"]; Lb = LA["braces"]
        for pn_ in ("bL", "bR"):
            q = g.panels[pn_]; mid = Lb.x[g.part[g.off[pn_] + q.n + np.arange(q.n)]];
            for e, order in (("start", 1), ("end", -1)):
                if "bib" in by and e == "start": continue
                C = mid[::order]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; at_ = lambda d: np.stack([np.interp(d, l, C[:, k]) for k in range(3)], -1)
                parts.append(ribbon(Lb, "tab", at_(np.linspace(0, .064, 6)), np.array([.0185, .0185, .0185, .0185, .0180, .0130]), .0022, "leather"))
                if e == "start": c = at_(.140); u_ = at_(.150) - c; u_ /= np.linalg.norm(u_); N = Lb.on(c[None])[3][0]; sd = np.cross(u_, N)
                if e == "start":
                    for a, b in (((-.021, -.010), (.021, -.010)), ((-.021, .010), (.021, .010)), ((-.021, -.010), (-.021, .010)), ((.021, -.010), (.021, .010)), ((-.021, 0), (.021, 0))): D_ = np.array([c + sd * (a[0] + (b[0] - a[0]) * u) + u_ * (a[1] + (b[1] - a[1]) * u) for u in (0, .5, 1)]); parts.append(ribbon(Lb, "buckle", D_, .0014, .0030, "metal"))
    if "bib" in by:
        g = by["bib"]; pb = g.panels["skirt"]; yt = pb.uv[:, 1].max()
        for sg in (1, -1): button("bib", near("bib", "skirt", sg * .094, yt - .016), .0098, .0050, "metal")
    if "belt" in o:
        g = by["trousers"]; wbv = g.part[g.ids("wband")]; x = LA["trousers"].x[np.unique(wbv)]; th = np.linspace(-np.pi, np.pi, 49); c = x.mean(0); d = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); yb = np.median(x[:, 1]) - .002; C = LA["trousers"].on(c * [1, 0, 1] + [0, yb, 0] + d * .16)[0]; parts.append(ribbon(LA["trousers"], "belt", C, .0165, .0046, "leather")); q = C[24]
        for a, b in (((-.018, -.017), (.018, -.017)), ((-.018, .017), (.018, .017)), ((-.018, -.017), (-.018, .017)), ((.018, -.017), (.018, .017))): D_ = np.array([q + [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0] for u in (0, .5, 1)]); parts.append(ribbon(LA["trousers"], "buckle", D_, .0018, .0085, "metal"))
    # the badge, high on the left breast (S001 p.44; shape and size facts_workforce.md)
    q, pt = ("coat", ("fL", .108, Ft.armpit + .005)) if "coat" in by else ("waistcoat", ("fL", .090, Ft.armpit - .035)) if "waistcoat" in by else ("bib", ("skirt", .062, Ft.armpit + .012)) if "bib" in by else ("apron", ("skirt", .080, Ft.armpit - .085)) if "apron" in by else ("shirt", ("front", .088, Ft.armpit - .005)); parts.append(badge(LA[q], LA[q].x[near(q, *pt)]))
    # ---- hands, forearms, throat and boots: skinned only
    def stat(nm, V, F, uv, mat, W, uv2=None, N=None): a, b, c = top4(W); parts.append(dict(name=nm, F=np.asarray(F, np.int32), uv=uv, uv2=np.full((len(V), 2), -1.) if uv2 is None else uv2, mat=np.full(len(V), MAT[mat]) if isinstance(mat, str) else mat, V=V, N0=vnormals(V, F) if N is None else N, W4=a, wi=b, ww=c, dyn=False))
    base = mh_base(); BT = tri_fan(base["F"]); BTt = tri_fan(base["FT"]); Wb = f0["W"]; hw = Wb[:, BI["head"]] + Wb[:, BI["neck2"]] + Wb[:, BI["neck"]] * .6; ft = sum(Wb[:, BI[b + s]] for b in ("foot.", "toe.") for s in "LR"); hid = sum(Wb[:, i] for q, i in BI.items() if q.split(".")[0] in ("pelvis", "thigh", "shin", "foot", "toe")) > .3; V0 = f0["V"]; ua = np.zeros(len(V0), bool)
    for s in "LR": a_, e_ = J[BI["uparm." + s]], J[BI["forea." + s]]; ua |= (((V0 - a_) @ (e_ - a_)) / ((e_ - a_) @ (e_ - a_)) < .86) & (sum(Wb[:, i] for q, i in BI.items() if q.endswith("." + s) and q.split(".")[0] in ("uparm", "forea", "foreb")) > .3)
    limb = sum(Wb[:, i] for q, i in BI.items() if q.split(".")[0] in ("uparm", "forea", "foreb", "hand") or q[0] == "f" and q[1].isdigit()); neck = J[BI["neck"]]; vee = (np.abs(V0[:, 0]) < .115) & (V0[:, 1] > neck[1] - .24) & ((V0[:, 2] > neck[2]) | (V0[:, 1] > neck[1] - .02)); hid |= ua | ((limb < .3) & ~vee); keep = (hw[BT].max(1) < .5) & (ft[BT].max(1) < .3) & ~hid[BT].any(1); BT, BTt = BT[keep], BTt[keep]; vis = np.zeros(len(BT), bool); top = np.zeros(len(V0)); usual = []; dynF = [p for p in parts if p["dyn"]]; ids = np.unique(BT)
    for t in np.linspace(0, T - 1, 9).astype(int):
        CVt = np.concatenate([p["X"][t] for p in dynF]); oo = np.cumsum([0] + [len(p["X"][t]) for p in dynF]); CF = np.concatenate([p["F"] + k for p, k in zip(dynF, oo)]); Vt = skin(V0, Wb, J, R[t], P[t]); Nt = vnormals(Vt, BT); a = np.zeros(len(Vt)); a[ids] = BVH(np.concatenate([CVt, Vt]), np.concatenate([CF, BT + len(CVt)])).ao(Vt[ids], Nt[ids], 64, 2., .0005); top = np.maximum(top, a); usual.append(a); vis |= (a[BT] > .015).any(1)
    from scipy.sparse.csgraph import connected_components as cc
    import scipy.sparse as sp
    tv = BT[vis]; _, lab = cc(sp.coo_matrix((np.ones(2 * len(tv)), (np.r_[tv[:, 0], tv[:, 0]], np.r_[tv[:, 1], tv[:, 2]])), (len(V0),) * 2), directed=False); size = np.bincount(lab[tv[:, 0]], minlength=lab.max() + 1); vis &= size[lab[BT[:, 0]]] > 150; v = np.zeros(len(V0), bool); v[BT[vis]] = True; vis |= v[BT].any(1)
    F_, Ft_ = BT[vis], BTt[vis]; eb = np.unique(np.sort(np.concatenate([BT[:, [0, 1]], BT[:, [1, 2]], BT[:, [2, 0]]]), 1), axis=0); Ab = sp.coo_matrix((np.ones(2 * len(eb)), (np.r_[eb[:, 0], eb[:, 1]], np.r_[eb[:, 1], eb[:, 0]])), (len(Wb),) * 2).tocsr(); Ab = sp.diags(1 / np.maximum(np.asarray(Ab.sum(1)).ravel(), 1)) @ Ab; fw = sum(Wb[:, i] for q, i in BI.items() if q[0] == "f" and q[1].isdigit()); fk_ = np.clip(1 - fw * 1.5, 0, 1)[:, None]; Wb = Wb.copy()
    for _ in range(14): Wb += (Ab @ Wb - Wb) * .6 * fk_
    pr, inv = np.unique(np.stack([F_.ravel(), Ft_.ravel()], 1), axis=0, return_inverse=True); NB = vnormals(V0, BT); T0 = under_neck(V0, m, neck, limb); tuck = T0 - NB * np.maximum(.009 * np.clip(1 - top / .12, 0, 1), .020 * np.clip(1 - np.median(usual, 0) / .16, 0, 1) * np.clip(1 - limb / .3, 0, 1))[:, None];   # breast and shoulder skin that lies under cloth most of the time goes deeper, or it comes through when the cloth moves
    stat("arm", tuck[pr[:, 0]], inv.reshape(-1, 3), throat_uv(arm_uv(base["T"][pr[:, 1]]), V0[pr[:, 0]], limb[pr[:, 0]], neck), "arm", Wb[pr[:, 0]], N=NB[pr[:, 0]])
    from boots import boot
    for s in "LR": b = boot(f0, s, cap=m != "A", seed=ord(m) - 65); mt = np.array([MAT[{"upper": "leather", "sole": "sole", "lace": "lace"}[t]] for t in b["tag"]]); stat("boot" + s, b["V"], b["F"], np.stack([b["loc"][:, 2] * .28 + b["V"][:, 0], b["V"][:, 1]], 1), mt, b["W"], uv2=np.stack([-1 - np.clip(b["loc"][:, 1] + .026, 0, .2) * 5, b["loc"][:, 2]], 1))
    # ---- light that reaches every point, on some frames; a stand-in for the head throws its share
    nd = sum(len(p["mat"]) for p in parts if p["dyn"]); nv = sum(len(p["mat"]) for p in parts); allF, oo = [], 0
    for p in parts: allF.append(p["F"] + oo); oo += len(p["mat"])
    F = np.concatenate(allF); hF = np.asarray(f0["skinF"]); hX = f0["X"][:14062]; dyn = [p for p in parts if p["dyn"]]; sta = [p for p in parts if not p["dyn"]]; assert [p["dyn"] for p in parts] == [True] * len(dyn) + [False] * len(sta)
    def frame(t):
        X = [p["X"][t] for p in dyn]; N = [p["N"][t] for p in dyn]
        for p in sta: M = np.einsum("nb,bij->nij", p["W4"], R[t]); X.append(np.einsum("nij,nj->ni", M, p["V"]) + p["W4"] @ Bt[t]); N.append(np.einsum("nij,nj->ni", M, p["N0"]))
        N = np.concatenate(N).astype(float); return np.concatenate(X).astype(float), N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    # a cuff can slip off the hand in the cloth simulation: below the elbow no point strays more than 6 cm from where it lies in the other frames
    for p in dyn:
        if p["name"] not in ("shirt", "coat"): continue
        q = np.where((p["W4"] @ np.array([b.split(".")[0] in ("hand", "foreb", "forea") or b[0] == "f" and b[1].isdigit() for b in BONES])) > .5)[0]
        if not len(q): continue
        X_ = np.asarray(p["X"], float)[:, q]; Mt = np.einsum("nb,tbij->tnij", p["W4"][q], R); off = np.einsum("nb,tbj->tnj", p["W4"][q], Bt); u = np.linalg.solve(Mt, (X_ - off)[..., None])[..., 0]; med = np.median(u, 0); d = u - med; l = np.linalg.norm(d, axis=2); far = l > .06
        if far.any(): u = med + d * np.minimum(1, .06 / np.maximum(l, 1e-9))[..., None]; X_ = np.einsum("tnij,tnj->tni", Mt, u) + off; p["X"] = np.array(p["X"]); p["X"][:, q] = X_; print("  cuffs of the %s held in %d of %d frames, had strayed %.2f m" % (p["name"], far.any(1).sum(), T, l.max()), flush=True)
    AO = np.zeros((T, nv), np.float32); allFh = np.concatenate([F, hF + nv])
    for c, (a, n) in rng_.items():
        k = max(3, n // 8); fr = [int(i * n / k) for i in range(k)]; Q = []
        for i in fr: X, N = frame(a + i); hd = skin(hX, f0["HW"], J, R[a + i], P[a + i]); Q.append(BVH(np.concatenate([X, hd]), allFh).ao(X, N, 24, .45, .004))
        for i in range(n): u = i * k / n; j = int(u); AO[a + i] = Q[j % k] * (1 - (u - j)) + Q[(j + 1) % k] * (u - j)
    print("  light %.0f s" % (time.time() - t0), flush=True)
    # ---- the residual: cloth seen from the bones, its mean and the best 32 movements
    Wd = np.concatenate([p["W4"] for p in dyn]); A = np.empty((T, nd * 7), np.float32)
    for t in range(T): X, N = frame(t); u, M = unskin(X[:nd], Wd, J, R[t], P[t]); n_ = np.linalg.solve(M, N[:nd][..., None])[..., 0]; n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-9); A[t, :3 * nd] = u.ravel(); A[t, 3 * nd:6 * nd] = n_.ravel() * .012; A[t, 6 * nd:] = AO[t, :nd] * .02
    mean = A.mean(0); A -= mean; g_ = (A @ A.T).astype(float); s_, u = np.linalg.eigh(g_); o_ = np.argsort(-s_)[:min(K, T - 1)]; k = len(o_); w = u[:, o_] * np.sqrt(np.maximum(s_[o_], 1e-12)); B = np.linalg.lstsq(w.astype(np.float32), A, rcond=None)[0]; sc = np.abs(w).max(0); w = w / sc; B *= sc[:, None].astype(np.float32); err = {}
    for kk in (0, 8, 16, 24, k): e = np.zeros((0,)); d = (w[::7, :kk].astype(np.float32) @ B[:kk, :3 * nd] - A[::7, :3 * nd]).reshape(-1, nd, 3); e = np.linalg.norm(d, axis=2); err[kk] = (round(float(np.sqrt((e ** 2).mean()) * 1000), 2), round(float(np.quantile(e, .99) * 1000), 2))
    # clips without a simulation take the folds of the simulated poses most like theirs
    feat = lambda R: (R[:, [BI[b] for b in ("pelvis", "spine2", "chest", "uparm.L", "uparm.R", "forea.L", "forea.R", "thigh.L", "thigh.R", "shin.L", "shin.R") if b in BI]]).reshape(len(R), -1); fs = feat(R); W_, meta, a1 = [], {}, 0
    for c in CLIPN:
        n = cl[c][1]
        if c in rng_: q = w[rng_[c][0]:rng_[c][0] + n]
        else: d = ((feat(resampled(z[c + "_R"], n))[:, None] - fs[None]) ** 2).sum(2); h = np.exp(-(d - d.min(1, keepdims=True)) / .35); q = gf(h @ w / h.sum(1, keepdims=True), 1.2, axis=0, mode="nearest" if once(c) else "wrap")
        W_.append(q); meta[c] = dict(at=a1, frames=n, fps=cl[c][2]); a1 += n
    W_ = np.concatenate(W_); cat = lambda q: np.concatenate([p[q] for p in parts]); V = np.concatenate([mean[:3 * nd].reshape(-1, 3)] + [p["V"] for p in sta]); N = np.concatenate([mean[3 * nd:6 * nd].reshape(-1, 3) / .012] + [p["N0"] for p in sta]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); ao = np.r_[mean[6 * nd:] / .02, AO[:, nd:].mean(0)]; pid = np.concatenate([np.full(len(p["mat"]), i) for i, p in enumerate(parts)])
    man = dict(name=name, nv=nv, nd=nd, k=k, parts=[p["name"] for p in parts], clips=meta, err=err, simulated=have, files={})
    with open(os.path.join(RAW, "part_%s.bin" % name), "wb") as fh:
        for n, a, ty in (("pos", V, "f4"), ("nrm", N, "f4"), ("uv", cat("uv"), "f4"), ("uv2", cat("uv2"), "f4"), ("mat", cat("mat"), "u2"), ("part", pid, "u2"), ("ao", ao, "f4"), ("wi", cat("wi"), "u2"), ("ww", cat("ww"), "f4"), ("idx", F, "u4"), ("bp", B[:, :3 * nd].reshape(k, nd, 3), "f4"), ("bn", B[:, 3 * nd:6 * nd].reshape(k, nd, 3) / .012, "f4"), ("ba", B[:, 6 * nd:] / .02, "f4"), ("w", W_, "f4")): a = np.ascontiguousarray(a, "<" + ty); man["files"][n] = [fh.tell(), ty, list(a.shape)]; fh.write(a.tobytes())
    json.dump(man, open(os.path.join(RAW, "part_%s.json" % name), "w")); print("  %s verts %d moving %d tris %d, rest mm (rms, p99) by movements %s, %.0f s" % (name, nv, nd, len(F), err, time.time() - t0), flush=True)
    at.write(os.path.join(CACHE, "outfit_" + name)); return parts


def first(F_, but=()):
    """`under` keeps the first lists as `wi0` and so on; back to them before anything is worked out anew."""
    for q in ("wi", "ww", "bp", "bn"): F_[q] = F_.pop(q + "0", F_[q])
    for q in ("lm", "lb", "lw"): F_.pop(q, None)   # the light is worked out last


def hanging(man, w):
    """Movements of the cloth on a man who stands: the state for every clip without folds of its own. Not the average of all poses, for in that the apron lay behind the left knee."""
    d = man["clips0"]["stand_rest"]; return w[d["at"] + d["frames"] // 2]


def newcomers(name):
    """Clips that this outfit was never simulated in get no folds: its cloth hangs as on a man who stands and goes with the bones. An apron does so in all clips. Folds borrowed from the nearest simulated pose tore sleeves and apron open (F31, F32: up to 918 cm2 of trousers through the apron), for they belong to another bend of the elbow and the knee."""
    jp, bp = (os.path.join(RAW, "part_%s.%s" % (name, e)) for e in ("json", "bin")); man = json.load(open(jp)); F_ = man["files"]; raw = open(bp, "rb").read(); z, cl, _ = clips_of(name[-1].upper())
    # the first weights stay in the file as `w0`, so this can run again; what `hide` wrote after them goes, so run `hide` afterwards
    F_.setdefault("w0", F_["w"]); man.setdefault("clips0", man["clips"]); first(F_); F_["idx"], F_["pos"] = F_.pop("idx0", F_["idx"]), F_.pop("pos0", F_["pos"]); a, ty, s = F_["w0"]; end = a + int(np.prod(s)) * 4; assert end <= len(raw), name; w = np.frombuffer(raw, "<f4", int(np.prod(s)), a).reshape(s); old = man["clips0"]; man.pop("base", None)
    have = [c for c in man["simulated"] if (name, c) not in FAILED and c not in ("frame_low", "bend_low", "line_low", "line_fit", "line_wrench")]; W_, meta, at, still = [], {}, 0, hanging(man, w)
    for c in CLIPN:
        n = cl[c][1]; W_.append(w[old[c]["at"]:old[c]["at"] + n] if c in have and "apron" not in man["parts"] else np.tile(still, (n, 1))); meta[c] = dict(at=at, frames=n, fps=cl[c][2]); at += n
    W_ = np.concatenate(W_).astype("<f4"); man["clips"] = meta; F_["w"] = [end, "f4", list(W_.shape)]
    with open(bp, "r+b") as fh: fh.truncate(end); fh.seek(end); fh.write(W_.tobytes())
    json.dump(man, open(jp, "w"))


def calm(name):
    """A sleeve or hem that snaps within one frame of the cloth simulation: that clip's movements are smoothed over a few frames."""
    jp, bp = (os.path.join(RAW, "part_%s.%s" % (name, e)) for e in ("json", "bin")); man = json.load(open(jp)); a, _, s = man["files"]["w"]
    with open(bp, "r+b") as fh:
        fh.seek(a); w = np.frombuffer(fh.read(int(np.prod(s)) * 4), "<f4").reshape(s).copy(); n = 0
        for c, d in man["clips"].items():
            once_ = once(c); snap = lambda q: np.abs(np.diff(q, axis=0) if once_ else np.roll(q, -1, 0) - q).max(); q = w[d["at"]:d["at"] + d["frames"]]; had = snap(q); tries = 0
            while snap(q) > .85 and tries < 6: q[:] = gf(q, .7, axis=0, mode="nearest" if once_ else "wrap"); tries += 1
            if tries: n += 1; print("  %s %s: a jump of %.2f smoothed %d times" % (name, c, had, tries))
        if n: fh.seek(a); fh.write(w.astype("<f4").tobytes())


COVERS = ("coat", "waistcoat", "apron", "bib")
def hide(name):
    """Takes out the cloth that lies under a coat, waistcoat, apron or bib in every pose, as the viewer rebuilds it: nobody sees it, and in the
    few movements the viewer keeps it would come through. The first lists stay in the file as `idx0` and `pos0`, so this can run again."""
    jp, bp = (os.path.join(RAW, "part_%s.%s" % (name, e)) for e in ("json", "bin")); man = json.load(open(jp)); raw = open(bp, "rb").read(); F_ = man["files"]; first(F_); man.setdefault("base", F_["idx"][0] if "idx0" in F_ else len(raw)); F_.setdefault("idx0", F_["idx"]); F_.setdefault("pos0", F_["pos"])
    g = lambda n: np.frombuffer(raw, "<" + F_[n][1], int(np.prod(F_[n][2])), F_[n][0]).reshape(F_[n][2]); nd = man["nd"]; idx, part = g("idx0").reshape(-1, 3), g("part"); pos, nrm, wi, ww, W, B, Bn = g("pos0"), g("nrm"), g("wi"), g("ww"), g("w"), g("bp"), g("bn")
    cov = [i for i, n in enumerate(man["parts"]) if n in COVERS]; inner = np.isin(part, [i for i, n in enumerate(man["parts"]) if n in ("trousers", "shirt", "button", "braces")]); v = np.where(inner)[0]; skin_ = np.where((part == man["parts"].index("arm")) & ~hands_of(wi, ww))[0]; ns = len(v); v = np.r_[v, skin_]
    CF = idx[np.isin(part[idx[:, 0]], cov)] if cov else idx[:0]; SF = idx[np.isin(part[idx[:, 0]], cov + [man["parts"].index("shirt")])]; m = name[-1].upper(); J = figure(m)["J"]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); ok = np.zeros(len(v)); n_ = 0; D = np.array([(np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)) for e in np.radians((0, 28, 58)) for a in np.arange(12) * np.pi / 6])
    for c, d in man["clips"].items():
        R = resampled(z[c + "_R"], d["frames"]); r = resampled(z[c + "_root"], d["frames"])
        for t in range(0, d["frames"], max(4, d["frames"] // 6)):
            P = fk(J, R[t], r[t]); w = W[d["at"] + t]; X0 = pos.copy(); X0[:nd] += np.tensordot(w, B, 1); N0 = nrm.copy(); N0[:nd] += np.tensordot(w, Bn, 1); Bt = P - np.einsum("bij,bj->bi", R[t], J); M = np.einsum("nk,nkij->nij", ww, R[t][wi]); X = np.einsum("nij,nj->ni", M, X0) + np.einsum("nk,nkj->nj", ww, Bt[wi]); N = np.einsum("nij,nj->ni", M, N0); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            # seen from any side at eye height or above? Counted from 25 mm inside the cloth, so that a place which comes through counts as covered
            for lo, hi, C_ in ((0, ns, CF), (ns, len(v), SF)):
                if not len(C_) or hi == lo: continue
                q = v[lo:hi]; O = X[q] - N[q] * .025; b = BVH(X.astype(float), C_); a = N[q] @ D.T > .35; k, e = np.nonzero(a); t_ = b.rays(O[k], D[e], 2.)[0]; free = np.zeros(len(q), bool); free[k[~((t_ > 0) & (t_ < 1.9))]] = True; ok[lo:hi] += ~free
            n_ += 1
    h = np.zeros(len(g("pos")), bool); h[v[ok >= n_ * np.where(np.arange(len(v)) >= ns, .97, np.where((part[v] == man["parts"].index("shirt")) & ("coat" in man["parts"]), .60, .85))]] = True; drop = h[idx].all(1); new = idx[~drop].astype("<u4").tobytes(); base = man["base"]
    with open(bp, "r+b") as fh: fh.truncate(base); fh.seek(base); fh.write(new)
    F_["pos"] = F_["pos0"]; F_["idx"] = [base, "u4", [int((~drop).sum()), 3]]; json.dump(man, open(jp, "w")); print("  %s: %d of %d triangles lie hidden" % (name, drop.sum(), len(idx)), flush=True)


def under(name):
    """Runs after `hide`. With cloth that goes with the bones, what lies under it must keep out of the way: skin and inner cloth that nobody sees on a man who stands or walks is
    left out from 4 cm (arms), 2 cm (other skin, which has no folds to follow the shirt with) or 8 cm (cloth) inside the last place one sees, and what is left there is drawn in towards the bone the more, the deeper it lies (estimates). It also takes over the bones of the cloth above it, so that both bend in the same places and the one
    cannot come through the other; without that a bent elbow and knee still broke through."""
    from scipy.spatial import cKDTree
    jp, bp = (os.path.join(RAW, "part_%s.%s" % (name, e)) for e in ("json", "bin")); man = json.load(open(jp)); raw = open(bp, "rb").read(); F_ = man["files"]
    g = lambda n: np.frombuffer(raw, "<" + F_[n][1], int(np.prod(F_[n][2])), F_[n][0]).reshape(F_[n][2]); idx, part = g("idx").reshape(-1, 3), g("part"); pos, nrm, wi, ww, bp_, bn_ = g("pos0").copy(), g("nrm"), g("wi").copy(), g("ww").copy(), g("bp").copy(), g("bn").copy(); nd = man["nd"]; add = np.zeros_like(pos); hang = hanging(man, g("w0")); add[:nd] = np.tensordot(hang, bp_, 1); base_ = pos + add; P_ = lambda q: [i for i, n in enumerate(man["parts"]) if n in q]
    J_ = figure(name[-1].upper())["J"]; old_ = np.zeros(0, int)   # edges of the simulated neck loop of an apron
    # braces had folds of their own beside those of the shirt: at the shoulder up to a third of them lay under it, up to 4 cm deep (dark ragged seam). They lie on the shirt: its bones, its movement, at least 5 mm above it
    # A band spans a crease: taking the bones of the shirt point by point, it was drawn into the fold before the shoulder and tore, up to 3.7 times its width. So bones and movement are averaged along the band.
    # Apron: neck loop and strings hung 15 to 25 mm in the air; they lie on the cloth beneath as the braces do
    def lay(b, S_, h):
        """Points b on the cloth S_; h(height now, normal of the cloth) = height above it."""
        nonlocal base_
        q, tk, w_, _d = BVH(base_.astype(float), S_).closest(base_[b].astype(float)); f_ = S_[tk]; n_ = np.cross(base_[f_[:, 1]] - base_[f_[:, 0]], base_[f_[:, 2]] - base_[f_[:, 0]]); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-12); o_ = ((base_[b] - q) * n_).sum(1); near = _d < .03
        base_[b] += n_ * ((h(o_, n_) - o_) * near)[:, None]; b, f_, w_ = b[near], f_[near], w_[near]
        full = np.zeros((len(b), len(BONES))); rows = np.arange(len(b))[:, None]
        for e in range(3): np.add.at(full, (np.repeat(rows, wi.shape[1], 1), wi[f_[:, e]]), ww[f_[:, e]] * w_[:, e:e + 1])
        D2 = ((base_[b][:, None] - base_[b][None]) ** 2).sum(2); K = np.exp(-D2 / (2 * .022 ** 2)) * (D2 < .05 ** 2); K /= K.sum(1, keepdims=True); full = K @ full
        for k_ in 'LR': full[:, BI["clav." + k_]] += full[:, BI["uparm." + k_]]; full[:, BI["uparm." + k_]] = 0   # a band goes with the collar bone, not with the arm
        top = np.argsort(-full, 1)[:, :wi.shape[1]]; t_ = np.take_along_axis(full, top, 1); wi[b] = top; ww[b] = t_ / t_.sum(1, keepdims=True); on = (f_ < nd).all(1); k = b < nd
        for b_ in (bp_, bn_): b_[:, b[k]] = np.einsum("bf,mfj->mbj", K, (b_[:, np.where(on[:, None], f_, 0)] * (w_ * on[:, None])[None, :, :, None]).sum(2))[:, k]
        b = b[k]; pos[b] = base_[b] - np.tensordot(hang, bp_[:, b], 1)
    b = np.where(np.isin(part, P_(("braces", "tab", "buckle"))))[0]; S_ = idx[part[idx[:, 0]] == man["parts"].index("shirt")]
    if len(b): web = np.isin(part[b], P_(("braces",))); lay(b, S_, lambda o, n: np.where(web, np.clip(o, .006, .009), np.maximum(o, .011)))   # leather and buckles over the web
    if P_(("braces",)) and not P_(("bib",)):   # buttoned inside the waistband: with the shirt the ends came 3 cm out of it when he bent. The last 14 cm pass over to the bones and the movement of the trousers, the ends lie close on its edge
        t = np.where(part == man["parts"].index("trousers"))[0]; ang = lambda v: np.arctan2(base_[v, 0], base_[v, 2] - J_[BI["spine4"], 2]); near_ = np.abs((ang(b)[:, None] - ang(t)[None] + np.pi) % (2 * np.pi) - np.pi) < .12; top_ = np.where(near_, base_[t, 1][None], 0).max(1)
        g_ = np.clip((top_ + .12 - base_[b, 1]) / .14, 0, 1); g_ = g_ * g_ * (3 - 2 * g_); d_, k = cKDTree(base_[t]).query(base_[b], k=6); k = t[k]; a_ = 1 / np.maximum(d_, 1e-3); a_ /= a_.sum(1, keepdims=True); full = np.zeros((len(b), len(BONES))); rows = np.arange(len(b))[:, None]; np.add.at(full, (np.repeat(rows, wi.shape[1], 1), wi[b]), ww[b] * (1 - g_)[:, None])
        for e in range(6): np.add.at(full, (np.repeat(rows, wi.shape[1], 1), wi[k[:, e]]), ww[k[:, e]] * (g_ * a_[:, e])[:, None])
        top = np.argsort(-full, 1)[:, :wi.shape[1]]; t_ = np.take_along_axis(full, top, 1); wi[b] = top; ww[b] = t_ / t_.sum(1, keepdims=True); m_ = b < nd; on = k < nd
        for b_ in (bp_, bn_): b_[:, b[m_]] = b_[:, b[m_]] * (1 - g_[m_])[None, :, None] + (b_[:, np.where(on, k, 0)] * (a_ * on)[None, :, :, None]).sum(2)[:, m_] * g_[m_][None, :, None]
        base_[b, 1] = np.maximum(base_[b, 1] - .022 * g_, top_ - .018); ax = np.array([0, J_[BI["spine4"], 2]]); flat = base_[b][:, [0, 2]] - ax; l_ = np.linalg.norm(flat, axis=1); wall = np.where(near_ & (np.abs(base_[t, 1][None] - top_[:, None]) < .03), np.linalg.norm(base_[t][:, [0, 2]] - ax, axis=1)[None], 0.).max(1)   # outer face of the waistband
        go = np.minimum(wall + np.where(web, .001, .0035) - l_, 0) * np.clip((top_ + .012 - base_[b, 1]) / .025, 0, 1); base_[b[:, None], [0, 2]] += (flat / l_[:, None] * go[:, None]).astype(base_.dtype); pos[b[m_]] = base_[b[m_]] - np.tensordot(hang, bp_[:, b[m_]], 1); pos[b[~m_]] = base_[b[~m_]]   # sent inside the band they went under the shirt, which bags over it, and came out ragged
        l = np.where(np.isin(part, P_(("tab",))))[0]; w_ = b[web]
        if len(l): d_, k = cKDTree(base_[l]).query(base_[w_]); old_ = w_[(d_ < .014) & (base_[w_, 1] < top_[web] + .030)]   # webbing under the leather
    if P_(("coat",)) and P_(("collar",)):   # at the nape the shirt collar ended 5 mm above the collar of the coat and one looked down into the gap: there its lower edge goes 11 mm down, inside the coat's
        b = np.where(part == man["parts"].index("collar"))[0]; c_ = J_[BI["neck"]]; ang = np.arctan2(base_[b, 0], base_[b, 2] - c_[2] - .02); near_ = np.abs((ang[:, None] - ang[None] + np.pi) % (2 * np.pi) - np.pi) < .15; top_ = np.where(near_, base_[b, 1][None], 0).max(1); low = np.clip((top_ - base_[b, 1]) / .035, 0, 1) ** 1.5; back = np.clip((np.abs(ang) - 1.5) / .6, 0, 1); back = back * back * (3 - 2 * back)
        base_[b, 1] -= .011 * low * back; f = base_[b][:, [0, 2]] - [c_[0], c_[2] + .02]; base_[b[:, None], [0, 2]] -= (f / np.linalg.norm(f, axis=1, keepdims=True) * (.003 * low * back)[:, None]).astype(base_.dtype); m_ = b < nd; pos[b[m_]] = base_[b[m_]] - np.tensordot(hang, bp_[:, b[m_]], 1); pos[b[~m_]] = base_[b[~m_]]
    if P_(("apron",)):
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        A_ = idx[part[idx[:, 0]] == man["parts"].index("apron")]; e = np.r_[A_[:, :2], A_[:, 1:]]; lab = connected_components(coo_matrix((np.ones(len(e)), e.T), (len(pos),) * 2))[1]; v = np.where(part == man["parts"].index("apron"))[0]; bands = [v[lab[v] == q] for q in np.unique(lab[v])]
        bands = [q for q in bands if base_[q, 1].min() > .75 * J_[BI["spine4"], 1]]; b = np.concatenate(bands); S_ = idx[np.isin(part[idx[:, 0]], P_(("shirt", "trousers")))]; J0 = np.concatenate([np.full(len(q), i) for i, q in enumerate(bands)])
        q, tk, _u, _d = BVH(base_.astype(float), S_).closest(base_[b].astype(float)); f_ = S_[tk]; n_ = np.cross(base_[f_[:, 1]] - base_[f_[:, 0]], base_[f_[:, 2]] - base_[f_[:, 0]]); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-12); o_ = ((base_[b] - q) * n_).sum(1); face = np.array([(nrm[x] * n_[J0 == i]).sum(1).mean() for i, x in enumerate(bands)])[J0]
        # tied at the waist, the apron goes with the pelvis there: with the thighs its corners sank 8 cm away from the strings when the man bent. From 4 to 16 cm below the string the thighs take over
        skirt = np.setdiff1d(v, b); low_ = np.concatenate([q for q in bands if base_[q, 1].mean() < .88 * J_[BI["spine4"], 1]]); old_ = np.concatenate([q for q in bands if base_[q, 1].mean() >= .88 * J_[BI["spine4"], 1]] + [np.zeros(0, int)]); tie = base_[low_, 1].mean(); g_ = np.clip((base_[skirt, 1] - tie + .16) / .12, 0, 1); g_ = g_ * g_ * (3 - 2 * g_); full = np.zeros((len(skirt), len(BONES))); np.add.at(full, (np.arange(len(skirt))[:, None], wi[skirt]), ww[skirt])
        for t_ in [i for i, n in enumerate(BONES) if n.split(".")[0] in ("thigh", "shin", "foot", "toe")]: full[:, BI["pelvis"]] += full[:, t_] * g_; full[:, t_] *= 1 - g_
        top = np.argsort(-full, 1)[:, :wi.shape[1]]; t_ = np.take_along_axis(full, top, 1); wi[skirt] = top; ww[skirt] = t_ / t_.sum(1, keepdims=True)
        up_, dn_ = (cKDTree(base_[b[m_]]) for m_ in (face > .3, face < -.3)); outer = up_.query(base_[b])[0] <= dn_.query(base_[b])[0]
        free = np.clip((base_[b, 2] - J_[BI["spine4"], 2] - .04) / .05, 0, 1) * (base_[b, 1] > J_[BI["spine4"], 1])   # where the loop reaches the bib it stays as sewn
        lay(b, S_, lambda o, n: np.where(outer, .0065, .003) * (1 - free) + np.maximum(o, .003) * free)
        pre_ = base_[skirt].copy()
        for sg in (1, -1):   # the corners hung 5 cm below the ends of the strings and off to the side, also on a man who stands: the corner goes to the string, the cloth within about 20 cm follows
            t_ = low_[base_[low_, 0] * sg > 0]; end = base_[t_[np.argsort(-base_[t_, 2])[:8]]].mean(0); u = skirt[(base_[skirt, 0] * sg > 0) & (np.abs(base_[skirt, 1] - tie) < .08) & (base_[skirt, 2] < end[2] + .03)]; k = base_[u[np.argmax(base_[u, 1])]].copy(); print("   corner %s moves %.0f mm" % ("RL"[sg > 0], 1000 * np.linalg.norm(end - k)))
            d_ = np.linalg.norm((base_[skirt] - k) * [1, .8, 1], axis=1); base_[skirt] += ((end - k) * np.exp(-d_ ** 2 / (2 * .09 ** 2))[:, None]).astype(base_.dtype)
            t_ = np.where(part == man["parts"].index("braces"))[0]; t_ = t_[(base_[t_, 0] * sg > 0) & (base_[t_, 2] > J_[BI["spine4"], 2])]; end = base_[t_[np.argsort(base_[t_, 1])[:8]]].mean(0) + [0, .012, .006]; u = skirt[(base_[skirt, 0] * sg > .06) & (base_[skirt, 1] > base_[skirt, 1].max() - .05)]; k = base_[u[np.argmax(base_[u, 0] * sg * .6 + base_[u, 1])]].copy()
            print("   bib %s moves %.0f mm" % ("RL"[sg > 0], 1000 * np.linalg.norm(end - k))); d_ = np.linalg.norm(base_[skirt] - k, axis=1); base_[skirt] += ((end - k) * np.exp(-d_ ** 2 / (2 * .05 ** 2))[:, None]).astype(base_.dtype)
        o_ = lambda: (lambda q, t, _w, d: (((base_[skirt] - q) * (lambda f: (lambda n: n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12))(np.cross(base_[f[:, 1]] - base_[f[:, 0]], base_[f[:, 2]] - base_[f[:, 0]])))(S_[t])).sum(1), q, d))(*BVH(base_.astype(float), S_).closest(base_[skirt].astype(float)))
        for _ in range(10):   # out of the trousers, spread over 3 cm so that both faces of the cloth move together
            o, q, d = o_(); v_ = (d < .04) & (o < .006) & (base_[skirt, 1] > tie - .30) & (base_[skirt, 1] < tie + .06); f = np.zeros((len(skirt), 3)); dir_ = (base_[skirt] - q) * np.sign(o)[:, None]; f[v_] = dir_[v_] / np.maximum(np.linalg.norm(dir_[v_], axis=1, keepdims=True), 1e-6) * (.006 - o[v_])[:, None]
            if not v_.any(): break
            d_, k = cKDTree(base_[skirt]).query(base_[skirt], k=90); w_ = np.exp(-d_ ** 2 / (2 * .015 ** 2)); base_[skirt] += (f[k] * w_[:, :, None]).sum(1) / w_.sum(1)[:, None]
        print("   apron under the trousers after that: %d points, deepest %.0f mm" % (v_.sum(), -1000 * min(o[v_].min(), 0) if v_.any() else 0))
        k = np.where(part == man["parts"].index("badge"))[0]; d_, t_ = cKDTree(pre_).query(base_[k].mean(0), k=12); base_[k] += (base_[skirt[t_]] - pre_[t_]).mean(0).astype(base_.dtype); skirt = np.r_[skirt, k]   # the badge goes with the bib
        k = skirt[skirt < nd]; pos[k] = base_[k] - np.tensordot(hang, bp_[:, k], 1); k = skirt[skirt >= nd]; pos[k] = base_[k]
    # the shoulder of a shirt under a waistcoat belongs to the upper arm and lies under cloth all the same; at apron and bib an upper arm only hangs beside them
    cov = P_(COVERS); cloth = np.where(np.isin(part, P_(("trousers", "shirt", "button", "braces", "tab", "buckle"))))[0] if cov else np.zeros(0, int); sleeve = (ww * np.isin(wi, [i for i, b in enumerate(BONES) if b.split(".")[0] in (("forea", "foreb", "hand") if P_(("waistcoat",)) else ("uparm", "forea", "foreb", "hand")) or b[0] == "f" and b[1].isdigit()])).sum(1) > .3; cloth = cloth[~sleeve[cloth]] if not P_(("coat",)) else cloth; skin_ = np.where((part == man["parts"].index("arm")) & ~hands_of(wi, ww))[0]
    CF = idx[np.isin(part[idx[:, 0]], cov)]; SF = idx[np.isin(part[idx[:, 0]], P_(("coat", "shirt")))]; m = name[-1].upper(); J = figure(m)["J"]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); D = np.array([(np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)) for e in np.radians((-15, 5, 28, 58)) for a in np.arange(16) * np.pi / 8]); seen = np.zeros(len(pos), int); shut = np.zeros(len(pos)); used = np.zeros(len(pos), bool); used[idx.ravel()] = True
    for c, t in (("stand_rest", 0.), ("walk", 0.), ("walk", .25), ("walk", .5), ("walk", .75)):
        n = man["clips"][c]["frames"]; R, r = resampled(z[c + "_R"], n)[int(t * n)], resampled(z[c + "_root"], n)[int(t * n)]; P = fk(J, R, r); Bt = P - np.einsum("bij,bj->bi", R, J); M = np.einsum("nk,nkij->nij", ww, R[wi]); X = np.einsum("nij,nj->ni", M, base_) + np.einsum("nk,nkj->nj", ww, Bt[wi]); N = np.einsum("nij,nj->ni", M, nrm); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        for v, C_ in ((cloth, CF), (skin_, SF)):
            if not len(v) or not len(C_): continue
            b = BVH(X.astype(float), C_); k, e = np.nonzero(N[v] @ D.T > .3); t_ = b.rays(X[v[k]] - N[v[k]] * .02, D[e], 2.)[0]; free = np.bincount(k[~((t_ > 0) & (t_ < 1.9))], minlength=len(v)); seen[v] += free > 1; shut[v] += (1 - free / np.maximum(np.bincount(k, minlength=len(v)), 1)) / 5
    out = np.zeros(len(pos), bool); out[old_] = True; Vs = figure(m)["V"]; Ns = vnormals(Vs, tri_fan(mh_base()["F"]))
    for v, far, cap, k_ in ((cloth, .080, .034, .5), (skin_, .040, .014, .5)):
        v = v[used[v]]
        if not len(v): continue
        s_ = v[seen[v] > 0]; d = cKDTree(base_[s_]).query(base_[v])[0] if len(s_) else np.full(len(v), 9.); limb = sleeve[v] | ((ww[v] * np.isin(wi[v], [BI["uparm.L"], BI["uparm.R"]])).sum(1) > .3); out[v[d > (np.where(limb, far, .020) if v[0] in set(skin_) else far)]] = True; C_ = SF if v[0] in set(skin_) else CF; bare = v[0] in set(skin_); n_ = nrm[v].copy() if bare else Ns[cKDTree(Vs).query(base_[v], k=12)[1]].mean(1); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-9)   # out of the body, for the folded edge of a cloth has normals every way
        th, tk, _u = BVH(base_.astype(float), C_).rays((base_[v] - n_ * .03).astype(float), n_.astype(float), .09); fn = np.cross(base_[C_[np.maximum(tk, 0), 1]] - base_[C_[np.maximum(tk, 0), 0]], base_[C_[np.maximum(tk, 0), 2]] - base_[C_[np.maximum(tk, 0), 0]])
        beside = limb & ~((th > 0) & (th < .09) & ((fn * n_).sum(1) > 0)); d = np.where(beside, 0, d); shut[v[beside]] = 0; out[v[beside]] = False   # an arm that hangs beside the trunk faces the waistcoat, it does not lie under it
        c_ = np.clip((shut[v] - .2) / .3, 0, 1); move = -n_ * (np.minimum(np.maximum(d - .004, 0) * k_, cap) + (0. if bare else .010) * c_)[:, None]
        back = np.where(sleeve[v], .025, .05)[:, None]
        for dir_ in () if bare else (n_, np.tile([0., 0., 1.], (len(v), 1))):   # at least 16 mm under the cloth of a standing man, square to the body and seen from in front
            o_ = base_[v] + move; t_ = BVH(base_.astype(float), C_).rays((o_ - dir_ * back).astype(float), dir_.astype(float), .08)[0]; t_ = np.where((t_ > 0) & (t_ < .08), t_, .08); move -= dir_ * (np.maximum(back[:, 0] + .016 - t_, 0) * c_ * np.clip((n_ * dir_).sum(1) / .3, 0, 1))[:, None]   # on his back `ahead` leads out of the waistcoat, not into it
        C_ = np.unique(C_); q = np.clip(d / (.4 * far), 0, 1); q = np.maximum(q * q * (3 - 2 * q), 0 if bare else np.clip((shut[v] - .35) / .25, 0, 1))[:, None]; dd, kk = cKDTree(base_[C_]).query(base_[v], k=8); a_ = 1 / np.maximum(dd, 1e-3); a_ /= a_.sum(1, keepdims=True)
        full = np.zeros((len(v), len(BONES))); rows = np.arange(len(v))[:, None]; np.add.at(full, (np.repeat(rows, wi.shape[1], 1), wi[v]), ww[v] * (1 - q))
        for e in range(8): cv = C_[kk[:, e]]; np.add.at(full, (np.repeat(rows, wi.shape[1], 1), wi[cv]), ww[cv] * q * a_[:, e:e + 1])
        top = np.argsort(-full, 1)[:, :wi.shape[1]]; t_ = np.take_along_axis(full, top, 1); wi[v] = top; ww[v] = t_ / t_.sum(1, keepdims=True); m_ = v < nd; u = v[m_]; k_c = C_[kk[m_]]; a_c = (a_[m_] * (k_c < nd))[None, :, :, None]; q_ = q[m_][None]; k_c = np.minimum(k_c, nd - 1)   # and it moves as the cloth above moves: standing still beneath a waistcoat that has its folds, the shirt came through at the shoulder
        for b_ in (bp_, bn_): b_[:, u] = b_[:, u] * (1 - q_) + (b_[:, k_c] * a_c).sum(2) * q_
        pos[u] = base_[u] + move[m_] - np.tensordot(hang, bp_[:, u], 1); done = v[~m_]; pos[done] = base_[done] + move[~m_]
    drop = out[idx].all(1); new = idx[~drop].astype("<u4").tobytes(); a = len(raw)
    with open(bp, "r+b") as fh:
        fh.seek(a); fh.write(new); F_["idx"] = [a, "u4", [int((~drop).sum()), 3]]
        for n, q in (("pos", pos), ("wi", wi), ("ww", ww), ("bp", bp_), ("bn", bn_)):
            if n != "pos": F_[n + "0"] = F_[n]
            fh.write(b"\0" * (-fh.tell() % 4)); F_[n] = [fh.tell(), F_[n][1], list(q.shape)]; fh.write(q.astype("<" + F_[n][1]).tobytes())
    json.dump(man, open(jp, "w")); print("  %s: %d of %d more triangles left out, %d points drawn in" % (name, drop.sum(), len(idx), (~out[np.r_[cloth, skin_]]).sum()), flush=True)


LIGHTS = 8
def light(name):
    """Runs last. A clip without folds of its own had the light of a man who stands with his arms down: in a fast walk his side and the inside of his thigh stayed black after the arm had left them (F129). So
    the light on the cloth is worked out on a few frames of every clip, as the viewer rebuilds it, and what is missing is kept as movements that change the light only."""
    t0 = time.time(); jp, bp = (os.path.join(RAW, "part_%s.%s" % (name, e)) for e in ("json", "bin")); man = json.load(open(jp)); raw = open(bp, "rb").read(); F_ = man["files"]; end = F_["lm"][0] if "lm" in F_ else len(raw)
    g = lambda n: np.frombuffer(raw, "<" + F_[n][1], int(np.prod(F_[n][2])), F_[n][0]).reshape(F_[n][2]); nd = man["nd"]; idx, part = g("idx").reshape(-1, 3), g("part"); pos, nrm, wi, ww, W, B, Bn, ao, ba = (g(q) for q in ("pos", "nrm", "wi", "ww", "w", "bp", "bn", "ao", "ba")); K_ = 24
    m = name[-1].upper(); f0 = figure(m); J = f0["J"]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); hF = np.asarray(f0["skinF"]); hX = f0["X"][:14062]; u = np.zeros(len(pos), bool); u[idx.ravel()] = True; u = np.where(u[:nd])[0]; allF = np.concatenate([idx, hF + len(pos)]); E, at = [], {}
    for c, d in man["clips"].items():
        n = d["frames"]; k = int(np.clip(round(n / 10), 6, 14)); R = resampled(z[c + "_R"], n); r = resampled(z[c + "_root"], n); at[c] = (len(E), k)
        for t in [int(i * n / k) for i in range(k)]:
            P = fk(J, R[t], r[t]); w = W[d["at"] + t][:K_]; X0 = pos.copy(); X0[:nd] += np.tensordot(w, B[:K_], 1); N0 = nrm.copy(); N0[:nd] += np.tensordot(w, Bn[:K_], 1); Bt = P - np.einsum("bij,bj->bi", R[t], J); M = np.einsum("nk,nkij->nij", ww, R[t][wi]); X = np.einsum("nij,nj->ni", M, X0) + np.einsum("nk,nkj->nj", ww, Bt[wi]); N = np.einsum("nij,nj->ni", M, N0); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            X = X.astype(float); E.append(BVH(np.concatenate([X, skin(hX, f0["HW"], J, R[t], P)]), allF).ao(X[u], N[u].astype(float), 32, .45, .004) - ao[u] - w @ ba[:K_][:, u])
    E = np.array(E); mean = E.mean(0); U, S_, V_ = np.linalg.svd(E - mean, full_matrices=False); q = U[:, :LIGHTS] * S_[:LIGHTS]; sc = np.abs(q).max(0); q /= sc; left = E - mean - (q * sc) @ V_[:LIGHTS]; LW = np.zeros((len(W), LIGHTS), "<f4")
    for c, d in man["clips"].items():
        a, k = at[c]; n = d["frames"]
        for i in range(n): x = i * k / n; j = int(x); LW[d["at"] + i] = q[a + j] * (1 - x + j) + q[a + (min(j + 1, k - 1) if once(c) else (j + 1) % k)] * (x - j)
    lm = np.zeros(nd, "<f4"); lm[u] = mean; lb = np.zeros((LIGHTS, nd), "<f4"); lb[:, u] = V_[:LIGHTS] * sc[:, None]
    with open(bp, "r+b") as fh:
        fh.truncate(end); fh.seek(end); fh.write(b"\0" * (-end % 4))
        for n, a in (("lm", lm), ("lb", lb), ("lw", LW)): F_[n] = [fh.tell(), "f4", list(a.shape)]; fh.write(a.tobytes())
    json.dump(man, open(jp, "w")); print("  %s: light off by %.3f (rms) before, %.3f with %d movements, %.0f s" % (name, np.sqrt((E ** 2).mean()), np.sqrt((left ** 2).mean()), LIGHTS, time.time() - t0), flush=True)


def own_first(X, f_, P, N, d):
    """True where a ray inwards leaves the man's own hand, sleeve or leg again before the distance d: what lies there is another limb upon the cloth, not cloth that comes through."""
    b = BVH(X.astype(float), f_); O = np.array(P, float); go = np.zeros(len(P)); out = np.zeros(len(P), bool); on = np.ones(len(P), bool)
    for _ in range(4):
        t, k, _u = b.rays(O - N * .0004, -N, .06); go += np.where(t < .06, t, 9.) + .0004; on &= go < d
        if not on.any(): break
        v = f_[np.maximum(k, 0)]; fn = np.cross(X[v[:, 1]] - X[v[:, 0]], X[v[:, 2]] - X[v[:, 0]]); out |= on & ((fn * N).sum(1) < 0); O = O - N * (np.where(on, t, 0) + .0004)[:, None]
    return out


def hands_of(wi, ww):
    """Points of hands and fingers: they rest on cloth, press into it and hold things, so they are never cloth's business."""
    return (ww * np.isin(wi, [i for i, b in enumerate(BONES) if b.split(".")[0] == "hand" or b[0] == "f" and b[1].isdigit()])).sum(1) > .15


LAYER = {"arm": 0, "trousers": 1, "shirt": 1, "waistcoat": 2, "apron": 2, "bib": 2, "coat": 2}
def through(name, K_=32, look=None):
    """How much of the cloth and skin beneath comes through the outer garments, in cm2 per clip (worst frame), as the viewer rebuilds it with K_ movements."""
    man = json.load(open(os.path.join(RAW, "part_%s.json" % name))); raw = open(os.path.join(RAW, "part_%s.bin" % name), "rb").read(); F_ = man["files"]
    g = lambda n: np.frombuffer(raw, "<" + F_[n][1], int(np.prod(F_[n][2])), F_[n][0]).reshape(F_[n][2]); nd, nv = man["nd"], man["nv"]; idx, part = g("idx").reshape(-1, 3), g("part"); pos, nrm, wi, ww, W, B, Bn = (g(q) for q in ("pos", "nrm", "wi", "ww", "w", "bp", "bn")); lay = np.array([{"trousers": 1, "shirt": 1, "waistcoat": 2, "apron": 2, "bib": 2, "coat": 2}.get(n, 0 if n == "arm" else -1) for n in man["parts"]])[part]; lay[hands_of(wi, ww) & (lay == 0)] = -1
    m = name[-1].upper(); J = figure(m)["J"]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); T_ = lay[idx].min(1); same = lay[idx].max(1) == T_; D = np.array([(np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)) for e in np.radians((0, 28, 58)) for a in np.arange(12) * np.pi / 6]); out = {}; worst = (0, None)
    for c, d in man["clips"].items():
        R = resampled(z[c + "_R"], d["frames"]); r = resampled(z[c + "_root"], d["frames"]); big = 0
        for t in range(0, d["frames"], max(3, d["frames"] // 10)):
            P = fk(J, R[t], r[t]); w = W[d["at"] + t][:K_]; X0 = pos.copy(); X0[:nd] += np.tensordot(w, B[:K_], 1); Bt = P - np.einsum("bij,bj->bi", R[t], J); M = np.einsum("nk,nkij->nij", ww, R[t][wi]); X = np.einsum("nij,nj->ni", M, X0) + np.einsum("nk,nkj->nj", ww, Bt[wi]); area = 0.; hit = np.zeros(len(idx), bool); al = BVH(X.astype(float), idx)
            for lo, hi in ((0, 1), (0, 2), (1, 2)):
                a, b = same & (T_ == lo), same & (T_ == hi)
                if not a.any() or not b.any(): continue
                q = np.where(a)[0]; C = X[idx[q]].mean(1); n_ = np.cross(X[idx[q, 1]] - X[idx[q, 0]], X[idx[q, 2]] - X[idx[q, 0]]); A = np.linalg.norm(n_, axis=1); n_ /= np.maximum(A, 1e-12)[:, None]; o_ = idx[b]; th, tk, _ = BVH(X.astype(float), o_).rays((C - n_ * .0006).astype(float), (-n_).astype(float), .03); bad = (th > 0) & (th < .03)
                if bad.any(): f_ = o_[np.maximum(tk[bad], 0)]; fn = np.cross(X[f_[:, 1]] - X[f_[:, 0]], X[f_[:, 2]] - X[f_[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]; bad[bad] = (fn * n_[bad]).sum(1) > .3
                if bad.any(): k = np.where(bad)[0]; bad[k[own_first(X, idx[a], C[k], n_[k], th[k])]] = False
                if bad.any(): k = np.where(bad)[0]; u_, v_ = np.meshgrid(k, np.arange(len(D)), indexing="ij"); u_, v_ = u_.ravel(), v_.ravel(); w_ = (n_[u_] * D[v_]).sum(1) > .2; tt = al.rays((C[u_[w_]] + n_[u_[w_]] * .001).astype(float), D[v_[w_]], 3.)[0]; sees = np.zeros(len(q), bool); sees[u_[w_][tt > 2.9]] = True; bad &= sees
                hit[q[bad]] = True
            area = .5 * np.linalg.norm(np.cross(X[idx[hit, 1]] - X[idx[hit, 0]], X[idx[hit, 2]] - X[idx[hit, 0]]), axis=1).sum() * 1e4; big = max(big, area)
            if area > worst[0]: worst = (area, (c, t, X, hit))
        out[c] = round(float(big), 1)
    print("%-9s K %2d  worst %s" % (name, K_, sorted(out.items(), key=lambda q: -q[1])[:6]), flush=True); return worst, idx, lay


# ------------------------------------------------------------------ what the hands hold
WRENCHES = ("wheel_wrench", "line_wrench", "frame_low", "line_low", "bend_low", "kneel", "stand_tool")


def tools():
    """Open-end wrench (0.30 m), hammer (0.33 m) and crank brace on the tool bone, whose way is part of every clip, and a cotton rag that
    hangs from the left hand. Shapes are the common ones of the time, sizes estimates."""
    W1 = np.eye(len(BONES))
    def write(name, V, F, mat, bone, uv, uv2=None):
        n = len(V); N = vnormals(V, F); man = dict(name=name, nv=n, nd=0, k=0, parts=["cloth" if isinstance(mat, str) and mat == "vestback" else "tool"], files={}); w4 = np.zeros((n, 4)); w4[:, 0] = 1; wi = np.zeros((n, 4), int); wi[:, 0] = len(BONES) if bone == "tool" else BI[bone]
        with open(os.path.join(RAW, "part_%s.bin" % name), "wb") as fh:
            for q, a, ty in (("pos", V, "f4"), ("nrm", N, "f4"), ("uv", uv, "f4"), ("uv2", np.tile([-3., 0], (n, 1)), "f4"), ("mat", np.full(n, MAT[mat]) if isinstance(mat, str) else mat, "u2"), ("part", np.zeros(n), "u2"), ("ao", np.ones(n) * .85, "f4"), ("wi", wi, "u2"), ("ww", w4, "f4"), ("idx", F, "u4")): a = np.ascontiguousarray(a, "<" + ty); man["files"][q] = [fh.tell(), ty, list(a.shape)]; fh.write(a.tobytes())
        json.dump(man, open(os.path.join(RAW, "part_%s.json" % name), "w"))
    # wrench in its own plane: x along the handle from the nut, y across; an open jaw, a slim handle, a closed far end
    xs = [.022, .040, .070, .150, .225, .252, .268, .284, .296, .302]; hw = [.022, .0125, .0095, .0092, .0098, .0125, .0190, .0200, .0140, .0050]; pr = [(.004, .0118), (-.014, .0125), (-.010, .021), (.004, .026), (.022, .022), (.010, 0.)]
    pts = [(x, y) for x, y in zip(xs, hw)] + [(x, -y) for x, y in zip(xs, hw)] + pr + [(x, -y) for x, y in pr]; k = len(xs); tri = []
    for i in range(k - 1): tri += [(i, k + i, i + 1), (i + 1, k + i, k + i + 1)]
    a, b = 2 * k, 2 * k + 6; tri += [(a, a + i, a + i + 1) for i in range(1, 5)] + [(b, b + i + 1, b + i) for i in range(1, 5)] + [(a + 5, 0, k)]; O = np.array(pts); tri = np.array(tri); c = O[tri]; ar = (c[:, 1, 0] - c[:, 0, 0]) * (c[:, 2, 1] - c[:, 0, 1]) - (c[:, 1, 1] - c[:, 0, 1]) * (c[:, 2, 0] - c[:, 0, 0]); tri[ar < 0] = tri[ar < 0][:, ::-1]
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); key = {(round(O[x][0], 5), round(O[x][1], 5), round(O[y][0], 5), round(O[y][1], 5)) for x, y in e}; e = np.array([x for x in e if (round(O[x[1]][0], 5), round(O[x[1]][1], 5), round(O[x[0]][0], 5), round(O[x[0]][1], 5)) not in key]); n = len(O); th = np.where((O[:, 0] > .05) & (O[:, 0] < .24), .0034, .0052)
    flat = np.concatenate([np.column_stack([O, th]), np.column_stack([O, -th]), np.column_stack([O * [1, 1.0], th * .7]), np.column_stack([O, -th * .7])]); F = np.concatenate([tri, tri[:, ::-1] + n, np.concatenate([np.stack([e[:, 0] + 2 * n, e[:, 0] + 3 * n, e[:, 1] + 2 * n], 1), np.stack([e[:, 1] + 2 * n, e[:, 0] + 3 * n, e[:, 1] + 3 * n], 1)])]).astype(np.int32); flat[:2 * n, 1] *= .93
    # Rag: held in the middle by the left fist, both ends hang from it in folds, 0.17 m (estimate). A turned body whose radius goes in folds, flat against the leg, its hem uneven. Origin in the grip, y up: the viewer
    # hangs it straight down from the hand in every pose (men/index.ts). Until 26 December it was a flat sheet fixed to the hand as it lies in `stand_wipe`; with the arm down it stood out stiffly before the thigh, darker than the trousers, and looked like an angular hole (F123)
    rv, ra = np.linspace(0, 1, 15), np.arange(26) * 2 * np.pi / 26; V_, A_ = np.meshgrid(rv, ra, indexing="ij"); e_ = np.clip((V_ - .18) / .82, 0, 1); q_ = .011 + .030 * e_ ** .75; fold = 1 + (.10 + .34 * e_) * np.sin(3 * A_ + 1.3 + 1.1 * V_) + .20 * e_ * np.sin(5 * A_ - 2.1 * V_) + .08 * e_ * np.sin(9 * A_ + 4 * V_); fall = .024 - V_ * (.166 + .022 * np.sin(2 * A_ + .6) * e_ + .012 * np.sin(5 * A_) * e_)
    rag = np.stack([q_ * fold * np.cos(A_) * .52 + .006 * np.sin(4 * V_), fall, q_ * fold * np.sin(A_) * 1.05 + .010 * np.sin(3.1 * V_ + .5)], -1).reshape(-1, 3); n_ = len(ra); Fr = np.array([t for i in range(len(rv) - 1) for j in range(n_) for t in ((i * n_ + j, i * n_ + (j + 1) % n_, (i + 1) * n_ + j), ((i + 1) * n_ + j, i * n_ + (j + 1) % n_, (i + 1) * n_ + (j + 1) % n_))], np.int32); c_ = rag[Fr]; Fr = Fr if (np.cross(c_[:, 1] - c_[:, 0], c_[:, 2] - c_[:, 0]) * (c_.mean(1) * [1, 0, 1])).sum() > 0 else Fr[:, ::-1]
    write("wrench", flat, F, "steel", "tool", flat[:, :2])
    big = flat * [1.38, 1.55, 1.5]; write("hub_wrench", big, F, "steel", "tool", big[:, :2])   # for the nut on the axle: 0.42 m long, a wide jaw (estimate)
    def lathe(axis, prof, mat, n=10, at=(0, 0, 0), squash=1.):
        """Turned body: (place along the axis, radius) from end to end."""
        a = np.arange(n) * 2 * np.pi / n; k = "xyz".index(axis); o = [q for q in range(3) if q != k]; V_ = np.zeros((len(prof) * n, 3)); 
        for i, (p, q) in enumerate(prof): V_[i * n:(i + 1) * n, k] = p; V_[i * n:(i + 1) * n, o[0]] = q * np.cos(a); V_[i * n:(i + 1) * n, o[1]] = q * np.sin(a) * squash
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)] + [((i + 1) * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n) for i in range(len(prof) - 1) for j in range(n)]; f = np.array(f)
        if ((V_[f[:, 1]] - V_[f[:, 0]]) * 0 + np.cross(V_[f[:, 1]] - V_[f[:, 0]], V_[f[:, 2]] - V_[f[:, 0]]) * (V_[f].mean(1) * [(q != k) for q in range(3)])).sum() < 0: f = f[:, ::-1]
        return V_ + at, f, np.full(len(V_), MAT[mat]), np.stack([V_[:, k], np.tile(a, len(prof)) * .02], 1)
    def rod(P, q, mat, n=8):
        P = np.asarray(P, float); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; e = np.array([0, 0, 1.]); g_ = np.cross(e, d); a = np.arange(n) * 2 * np.pi / n; V_ = (P[:, None] + q * (np.cos(a)[None, :, None] * g_[:, None] + np.sin(a)[None, :, None] * e)).reshape(-1, 3); L_ = len(P)
        f = np.array([t for i in range(L_ - 1) for j in range(n) for t in ((i * n + j, (i + 1) * n + j, i * n + (j + 1) % n), ((i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))]); c = V_[f]; s_ = (np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]) * (c.mean(1) - P[f[:, 0] // n])).sum(); f = f if s_ > 0 else f[:, ::-1]
        return V_, f, np.full(len(V_), MAT[mat]), np.stack([np.repeat(np.arange(L_) * .02, n), np.tile(a, L_) * .01], 1)
    def many(name, L_): o = np.cumsum([0] + [len(l[0]) for l in L_]); write(name, np.concatenate([l[0] for l in L_]), np.concatenate([l[1] + q for l, q in zip(L_, o)]).astype(np.int32), np.concatenate([l[2] for l in L_]), "tool", np.concatenate([l[3] for l in L_]))
    # hexagon nut of the front axle, 36 mm over the corners, 16 mm thick, with its hole (estimate, the same as AXLE_NUT of the cars); its axis is z
    a_ = np.arange(6) * np.pi / 3; ring = lambda q, z_: np.stack([q * np.cos(a_), q * np.sin(a_), np.full(6, z_)], 1); Vn = np.concatenate([ring(.018, -.008), ring(.018, .008), ring(.010, -.008), ring(.010, .008)]); Fn = []
    for i in range(6): j = (i + 1) % 6; Fn += [(i, j, 6 + i), (6 + i, j, 6 + j), (6 + i, 6 + j, 18 + i), (18 + i, 6 + j, 18 + j), (j, i, 12 + i), (j, 12 + i, 12 + j), (12 + j, 12 + i, 18 + i), (12 + j, 18 + i, 18 + j)]
    Fn = np.array(Fn); write("nut", Vn[Fn].reshape(-1, 3), np.arange(len(Fn) * 3).reshape(-1, 3).astype(np.int32), "steel", "tool", Vn[Fn].reshape(-1, 3)[:, :2])
    # nut on a half-inch bolt between the fingertips: 19 mm over the flats, bolt 60 mm (estimate); origin in the nut, z along the bolt, away from the hand
    many("bolt", [lathe("z", [(-.0056, 0), (-.0055, .0098), (-.0040, .0110), (.0040, .0110), (.0055, .0098), (.0056, .0063)], "steel", 6), lathe("z", [(-.0120, 0), (-.0118, .0052), (-.0105, .0063), (.0465, .0063), (.0480, .0052), (.0482, 0)], "steel", 10)])
    many("hammer", [lathe("y", [(-.050, 0), (-.049, .007), (-.043, .012), (-.034, .014), (-.024, .010), (-.014, .015), (.014, .015), (.024, .0115), (.032, .0155), (.050, .0160), (.053, .0140), (.053, 0)], "steel", 12), lathe("x", [(-.022, 0), (-.021, .008), (.016, .0085), (.08, .0085), (.17, .0120), (.25, .0140), (.300, .0135), (.312, .0100), (.314, 0)], "leather", 8, squash=.72)])
    many("brace", [lathe("y", [(-.012, 0), (-.012, .013), (.030, .015), (.034, .011), (.075, .010), (.080, .006)], "steel", 10), rod([(0, .070, 0), (0, .098, 0), (.012, .110, 0), (.083, .112, 0), (.095, .124, 0), (.095, .216, 0), (.083, .228, 0), (.012, .230, 0), (0, .242, 0), (0, .322, 0)], .0062, "steel"), lathe("y", [(.126, .007), (.128, .013), (.150, .0165), (.190, .0165), (.212, .013), (.214, .007)], "leather", 10, at=(.095, 0, 0)), lathe("y", [(.312, .008), (.316, .026), (.326, .034), (.338, .032), (.344, .018), (.345, 0)], "leather", 12)])
    from clips import hand_frame
    write("rag", rag, Fr, "vestback", "tool", np.stack([A_.ravel() * .024, V_.ravel() * .19], 1))
    for m in "ABCD": M, gc = hand_frame(figure(m)["J"], "L"); print(m, "grip of the left hand, for GRIP in men/index.ts:", (gc + M[:, 2] * .012).round(4).tolist())
    for m in "ABCD":   # how far the grip of the right hand strays from the handle, all clips
        J = figure(m)["J"]; z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); M, gc = hand_frame(J, "R"); far = {}
        for c in WRENCHES + ("line_hammer", "line_tap", "frame_tap", "line_brace"): Rt, pt = tool_frames(z, c, J); h = BI["hand.R"]; P = np.stack([fk(J, a, b)[h] for a, b in zip(z[c + "_R"], z[c + "_root"])]); g = P + np.einsum("tij,j->ti", z[c + "_R"][:, h], gc - J[h]); want = np.array([.095, .17, 0] if c == "line_brace" else [.175 if c in WRENCHES else .25, 0, 0]); far[c] = round(float(np.linalg.norm(pt + Rt @ want - g, axis=1).max() * 1000), 1)
        print(m, "grip off the handle, mm:", far)


def stiff_(info): return info["collar"] == "stiff"


def listing():
    """raw/crew.json: order of outfits (the foreman last) and heads, their colours and map layers."""
    P = []; outs = [n for n in INFO if n != "vest_b"] + ["vest_b"]
    for i, n in enumerate(outs):
        d = INFO[n]; lk = {}
        if d.get("denim"): lk = dict(trousers=dict(layer=4, tile=.22, gain=1.6, sheen=.2), vest=dict(layer=4, tile=.22, gain=1.6, sheen=.2))
        P.append(dict(name=n, kind="outfit", body=n[-1].upper(), layer=i, arm=0, looks=lk, dyes=dict(shirt=d["shirt"], trousers=d["trousers"], outer=d["outer"]), foreman=bool(d.get("foreman")), share=SHARE[n]))
    for i, (k, d) in enumerate(ch.HEADS.items()): l = d["look"]; P.append(dict(name="head_" + k, kind="head", body=d.get("body", "A"), layer=0, arm=i, looks=dict(hair=dict(colour=l["hair"]), brow=dict(colour=[round(c * .75 * l["brow"], 5) for c in l["hair"]]), cap=dict(colour=CAPS[i % len(CAPS)]), eye=dict(colour=EYES[i % len(EYES)])), tone=l["tone"], bare=d["hat"] is None, age=d["age"]))
    ash, iron = dict(colour=[.23, .155, .085], rough=.5, layer=-1), dict(colour=[.20, .19, .18], rough=.42); bright = dict(colour=[.36, .345, .33], rough=.38)   # steel worn clean by hands and nuts, no brighter than that is: bare iron reflects .5 to .56, oil and scratches take a third (estimate)
    for n in ("wrench", "hub_wrench", "nut", "bolt", "hammer", "brace"): P.append(dict(name=n, kind="tool", body="A", layer=0, arm=0, looks=dict(steel=bright if n in ("hub_wrench", "nut", "bolt") else iron, leather=ash)))
    P.append(dict(name="rag", kind="tool", body="A", layer=0, arm=0, looks=dict(vestback=dict(colour=[.37, .33, .27], layer=2, tile=.2, rough=.95))))   # cotton that has wiped oil: half as light as clean cotton (estimate). At .20 .165 .12 it was darker than the trousers behind it
    json.dump(dict(bones=len(BONES) + 1, arms=[i for i, b in enumerate(BONES) if b.split(".")[0] in ("uparm", "forea", "foreb", "hand") or b[0] == "f" and b[1].isdigit()] + [len(BONES)], legs=[i for i, b in enumerate(BONES) if b.split(".")[0] in ("pelvis", "spine", "spine1", "thigh", "shin", "foot", "toe", "hip", "root")], bodies=list("ABCD"), parts=P), open(os.path.join(RAW, "crew.json"), "w")); print(len(outs), "outfits", len(ch.HEADS), "heads")


def pictures():
    """Maps of all parts that are baked, at the sizes the viewer uses."""
    from PIL import Image
    out = os.path.join(HERE_, "../../../../assets/stage/men"); d = json.load(open(os.path.join(RAW, "crew.json"))); tot = 0
    def put(src, dst, size, q):
        nonlocal tot
        im = Image.open(os.path.join(CACHE, src + ".png")).convert("RGB"); im = im.resize(size, Image.LANCZOS) if im.size != size else im; p = os.path.join(out, dst + ".webp"); im.save(p, quality=q, method=6); tot += os.path.getsize(p)
    for p in d["parts"]:
        n = p["name"]
        if not os.path.exists(os.path.join(RAW, "part_%s.json" % n)) or not os.path.exists(os.path.join(CACHE, ("outfit_%s_mac2.png" if p["kind"] == "outfit" else "%s_nrm.png") % n)): continue
        if p["kind"] == "outfit": put("outfit_%s_mac" % n, "outfit_%s_mac" % n, (1024, 1024), 80); put("outfit_%s_mac2" % n, "outfit_%s_mac2" % n, (512, 512), 80)
        else: put(n + "_col", n + "_col", (1024, 512), 84); put(n + "_nrm", n + "_nrm", (1024, 512), 78)
    put("arm_neutral_col", "arm_neutral_col", (512, 512), 84); put("arm_neutral_nrm", "arm_neutral_nrm", (512, 512), 82); print("maps %.2f MB" % (tot / 1e6))


HERE_ = os.path.dirname(os.path.abspath(__file__))
if __name__ == "__main__":
    a = sys.argv[1]
    if a == "bodies": bodies()
    elif a == "list": listing()
    elif a == "pictures": pictures()
    elif a == "tools": tools()
    elif a == "through":
        for n in sys.argv[2:] or INFO: through(n)
    elif a == "newcomers":
        for n in sys.argv[2:] or INFO:
            if os.path.exists(os.path.join(RAW, "part_%s.json" % n)): newcomers(n)
    elif a == "hide":
        for n in sys.argv[2:] or INFO:
            if os.path.exists(os.path.join(RAW, "part_%s.json" % n)): calm(n); hide(n); under(n)
    elif a == "light":
        for n in sys.argv[2:] or INFO:
            if os.path.exists(os.path.join(RAW, "part_%s.json" % n)): light(n)
    elif a == "outfit":
        for n in sys.argv[2:]: outfit(n)
    elif a == "maps":
        from maps import Atlas
        for n in sys.argv[2:]: o, m, f, Ft = wd.fitted(n); Atlas(n, wd.suit(o, Ft), Ft).write(os.path.join(CACHE, "outfit_" + n))
