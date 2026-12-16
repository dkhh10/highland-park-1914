"""crowd r22: the per-man stance variation of world/src/stanceVary.ts, in Python, for check_workers.py's man-against-man
measure (HP_R22_STANCE=1). Same parameters, same hash, same steps; poses are char_bake.sample dicts (bone ->
armature-space Matrix, Blender frame: +X his left, +Z up, -Y forward). Kept in step with the TypeScript by
world/test/stanceVary.test.ts (parameter table) and by build use only: the runtime never reads this file."""
import math
import os as _os

from mathutils import Matrix, Vector

import char_rig as cr

SPINE = (4.0, 3.0, 5.0)        # flex, side, twist (deg)
HEAD = (8.0, 7.0, 6.0)         # yaw, nod, tilt (crowd r32: nod 4 -> 7, tilt 4 -> 6)
WIDTH_LO, WIDTH_HI, STAGGER = -0.02, 0.005, 0.06     # m (crowd r23: stagger from 0.04; see stanceVary.ts STANCE_VARY.pelvis)
TOE_MIN, TOE_MAX = (float(x) for x in _os.environ.get("HP_R22_TOE", "-2,3").split(","))   # deg
TUCK_MIN, TUCK_MAX = (float(x) for x in _os.environ.get("HP_R22_TUCK", "5,14").split(","))
REACH = 0.995
# crowd r23: the pelvis move (stanceVary.ts step 0) and the gaze rule (step 3)
DROP_LO, DROP_HI, SHIFT_LO, SHIFT_HI, ROLL_LO, ROLL_HI, COUNTER = -0.04, 0.0, 0.0, 0.0, 1.0, 3.0, 0.8
GAZE_MAX_OFF, GAZE_MIN_WORK = 3.0, 0.12
# crowd r32 (stanceVary.ts STANCE_VARY lean, shoulder, sway; estimates with the reasoning there)
LEAN_LO, LEAN_HI = -4.0, 8.0                       # deg, trunk flex at the lower spine (+ forward)
SHOULDER_LO, SHOULDER_HI, SHOULDER_DIFF = -4.0, 6.0, 3.0   # deg, clavicle elevation (+ up), common and per side
SWAY_AMP_LO, SWAY_AMP_HI, SWAY_PERIOD_LO, SWAY_PERIOD_HI = 0.6, 1.6, 7.0, 15.0   # deg, s
L, U, F = Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0))
# the head bone's forward in its own frame: char_rig.frame puts Z toward the bone's zhint (FRONT for the head)
HEAD_F = Vector((0, 0, 1))


def _fnv(s):
    h = 0x811c9dc5
    for ch in s:
        h ^= ord(ch) & 0xFF
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def _fmix(h):
    h ^= h >> 16
    h = (h * 0x85ebca6b) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 0xc2b2ae35) & 0xFFFFFFFF
    h ^= h >> 16
    return h


def u(wid, k):
    return _fmix((_fnv(wid) ^ ((0x9e3779b9 * (k + 1)) & 0xFFFFFFFF)) & 0xFFFFFFFF) / 4294967296.0


def params(wid):
    sym = lambda k, a: (2 * u(wid, k) - 1) * a
    rng = lambda k, lo, hi: lo + (hi - lo) * u(wid, k)
    p = _params(wid, sym, rng)
    import os
    for part in filter(None, os.environ.get("HP_R22_STANCE_OFF", "").split(",")):
        # diagnosis: one component off (spine, head, legs, toe, tuck)
        if part == "spine":
            p["spine"] = (0.0, 0.0, 0.0)
        elif part == "head":
            p["head"] = (0.0, 0.0, 0.0)
        elif part == "legs":
            p["width"], p["stagger"] = 0.0, 0.0
        elif part == "toe":
            p["toe"] = (0.0, 0.0)
        elif part == "tuck":
            p["tuck"] = (0.0, 0.0)
        elif part == "pelvis":
            p["pelvis"] = (0.0, 0.0, 0.0)
    return p


def _params(wid, sym, rng):
    return dict(spine=(sym(0, SPINE[0]), sym(1, SPINE[1]), sym(2, SPINE[2])), head=(sym(3, HEAD[0]), sym(4, HEAD[1]), sym(5, HEAD[2])),
                width=rng(6, WIDTH_LO, WIDTH_HI), toe=(rng(7, TOE_MIN, TOE_MAX), rng(8, TOE_MIN, TOE_MAX)), stagger=sym(9, STAGGER),
                tuck=(rng(10, TUCK_MIN, TUCK_MAX), rng(11, TUCK_MIN, TUCK_MAX)),
                # crowd r23 (appended keys): drop, shift, roll; shift and roll share the side
                pelvis=(rng(12, DROP_LO, DROP_HI), (1 if u(wid, 13) < 0.5 else -1) * rng(14, SHIFT_LO, SHIFT_HI),
                        (1 if u(wid, 13) < 0.5 else -1) * rng(15, ROLL_LO, ROLL_HI)),
                # crowd r32 (appended keys 16..22)
                lean=rng(16, LEAN_LO, LEAN_HI),
                shoulder=(lambda c: (c + sym(18, SHOULDER_DIFF), c + sym(19, SHOULDER_DIFF)))(rng(17, SHOULDER_LO, SHOULDER_HI)),
                sway=(rng(20, SWAY_AMP_LO, SWAY_AMP_HI), rng(21, SWAY_PERIOD_LO, SWAY_PERIOD_HI), 2 * math.pi * u(wid, 22)))


CHILDREN = {}
for c, p in cr.PARENT.items():
    if p:
        CHILDREN.setdefault(p, []).append(c)


def _sub(b):
    out = [b]
    i = 0
    while i < len(out):
        out += CHILDREN.get(out[i], [])
        i += 1
    return out


def _rot(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def _rot3(a1, d1, a2, d2, a3, d3):
    return _rot(a1, d1) @ _rot(a2, d2) @ _rot(a3, d3)


def _turn(P, b, R, p):
    M = Matrix.Translation(p) @ R @ Matrix.Translation(-p)
    for n in _sub(b):
        P[n] = M @ P[n]


def _at(P, b):
    return P[b].translation.copy()


def _restore_rot(P, b, target):
    cur = P[b].to_3x3()
    want = target.to_3x3()
    _turn(P, b, (want @ cur.transposed()).to_4x4(), _at(P, b))


def _aim(P, b, pivot, a, c):
    q = a.normalized().rotation_difference(c.normalized())
    _turn(P, b, q.to_matrix().to_4x4(), pivot)


def sway_roll(sp, t):
    """crowd r32: the weight-shift roll (deg) at time t (s); stanceVary.ts swayRoll."""
    s = sp.get("sway")
    return s[0] * math.sin(2 * math.pi * t / s[1] + s[2]) if s else 0.0


def _move_body(P, sp, k, t=0.0):
    """Steps 0 and 1 at scale k: pelvis drop, shift, roll (spine counter-roll), then the trunk turn."""
    pv = sp.get("pelvis")
    if pv:
        drop, shift, roll = pv
        roll = roll + sway_roll(sp, t)
        M = Matrix.Translation(U * (-drop * k) + L * (shift * k))
        for n in _sub("hips"):
            P[n] = M @ P[n]
        _turn(P, "hips", _rot(F, roll * k), _at(P, "hips"))
        _turn(P, "spine", _rot(F, -roll * k * COUNTER), _at(P, "spine"))
    if sp.get("lean"):
        _turn(P, "spine", _rot(L, sp["lean"] * k), _at(P, "spine"))
    _turn(P, "spine1", _rot3(U, sp["spine"][2] * k, L, sp["spine"][0] * k, F, sp["spine"][1] * k), _at(P, "spine1"))
    for i, s in enumerate(("L", "R")):
        if sp.get("shoulder") and ("clavicle_" + s) in P:
            _turn(P, "clavicle_" + s, _rot(F, (1 if s == "L" else -1) * sp["shoulder"][i] * k), _at(P, "clavicle_" + s))


def apply(P, sp):
    """Varies pose dict P (copied) by params sp; returns the new dict."""
    P = {k: v.copy() for k, v in P.items()}
    hands = []
    for s in "LR":
        hands.append(dict(s=s, W=_at(P, "hand_" + s), M=P["hand_" + s].copy(),
                          a=(_at(P, "upperarm_" + s) - _at(P, "forearm_" + s)).length,
                          b=(_at(P, "forearm_" + s) - _at(P, "hand_" + s)).length))
    feet = []
    for s in "LR":
        feet.append(dict(A=_at(P, "foot_" + s), M=P["foot_" + s].copy(),
                         a=(_at(P, "thigh_" + s) - _at(P, "shin_" + s)).length,
                         b=(_at(P, "shin_" + s) - _at(P, "foot_" + s)).length))
    k = 1.0
    for it in range(6):
        Q = {n: m.copy() for n, m in P.items()}
        _move_body(Q, sp, k)
        ok = all((_at(Q, "upperarm_" + h["s"]) - h["W"]).length <= REACH * (h["a"] + h["b"]) for h in hands) and \
            all((_at(Q, "thigh_" + s) - f["A"]).length <= REACH * (f["a"] + f["b"]) for s, f in zip("LR", feet))
        if ok:
            break
        k = 0.0 if it == 4 else k * 0.5
    if k > 0:
        _move_body(P, sp, k)
    mid = _at(P, "chest")
    for h in hands:
        s = h["s"]
        S, E0 = _at(P, "upperarm_" + s), _at(P, "forearm_" + s)
        axis = h["W"] - S
        d = min(max(axis.length, abs(h["a"] - h["b"]) + 1e-4), (h["a"] + h["b"]) * 0.9995)
        axis.normalize()
        tuck = sp["tuck"][0 if s == "L" else 1]
        lat = lambda p: abs((p - mid).dot(L))
        c1 = (Matrix.Rotation(math.radians(tuck), 3, axis) @ (E0 - S)) + S
        c2 = (Matrix.Rotation(math.radians(-tuck), 3, axis) @ (E0 - S)) + S
        pole = c1 if lat(c1) <= lat(c2) else c2
        cosA = max(-1.0, min(1.0, (h["a"] ** 2 + d * d - h["b"] ** 2) / (2 * h["a"] * d)))
        perp = pole - S
        perp = perp - axis * perp.dot(axis)
        if perp.length < 1e-6:
            continue
        perp.normalize()
        E = S + axis * (h["a"] * cosA) + perp * (h["a"] * math.sqrt(max(0.0, 1 - cosA * cosA)))
        _aim(P, "upperarm_" + s, S, E0 - S, E - S)
        Wc = _at(P, "hand_" + s)
        _aim(P, "forearm_" + s, E, Wc - E, h["W"] - E)
        _restore_rot(P, "hand_" + s, h["M"])
    neck = _at(P, "neck")
    _turn(P, "neck", _rot(L, sp["head"][1]) @ _rot(F, sp["head"][2]), neck)
    yaw = sp["head"][0]
    lev = lambda v: v - U * v.dot(U)
    g = lev(P["head"].to_3x3() @ HEAD_F)
    w = lev((hands[0]["W"] + hands[1]["W"]) * 0.5 - neck)
    if g.length > 1e-6 and w.length >= GAZE_MIN_WORK:
        tw = math.degrees(math.atan2(g.cross(w).dot(U), g.dot(w)))
        yaw = max(-HEAD[0], min(HEAD[0], max(tw - GAZE_MAX_OFF, min(tw + GAZE_MAX_OFF, yaw))))
    else:
        yaw = max(-GAZE_MAX_OFF, min(GAZE_MAX_OFF, yaw))     # hands not at a work point: the clip's own gaze
    _turn(P, "neck", _rot(U, yaw), neck)
    for s, ft in zip("LR", feet):
        sg = 1 if s == "L" else -1
        foot = ft["M"]
        toe = sp["toe"][0 if s == "L" else 1] * sg
        H = _at(P, "thigh_" + s)
        _turn(P, "thigh_" + s, _rot(U, toe), H)
        # crowd r23: the target is the clip's foot (before the pelvis move)
        K0, A0 = _at(P, "shin_" + s), ft["A"].copy()
        a, b = ft["a"], ft["b"]
        off = L * (sp["width"] * sg) + F * (sp["stagger"] * sg)
        T = A0 + off
        it = 0
        while it < 4 and (T - H).length > 0.999 * (a + b):
            T = A0 + off * (0.5 ** (it + 1))
            it += 1
        if (T - H).length > 0.999 * (a + b):
            T = A0.copy()
        axis = T - H
        d = min(max(axis.length, abs(a - b) + 1e-4), (a + b) * 0.9995)
        axis.normalize()
        perp = K0 - H
        perp = perp - axis * perp.dot(axis)
        if perp.length > 1e-6:
            perp.normalize()
            cosA = max(-1.0, min(1.0, (a * a + d * d - b * b) / (2 * a * d)))
            K = H + axis * (a * cosA) + perp * (a * math.sqrt(max(0.0, 1 - cosA * cosA)))
            _aim(P, "thigh_" + s, H, K0 - H, K - H)
            Ac = _at(P, "foot_" + s)
            _aim(P, "shin_" + s, K, Ac - K, T - K)
        _restore_rot(P, "foot_" + s, _rot(U, toe) @ foot.to_3x3().to_4x4())
    return P
