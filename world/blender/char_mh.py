"""MakeHuman (CC0) base mesh for the worker bodies.

Data: build_paths.makehuman_dir() ($HP_MAKEHUMAN_DIR, build/assets/char/makehuman/ or the legacy
assets/char/src/makehuman/; base.obj hm08 and macro targets, CC0 1.0; fetched by
world/tools/fetch_makehuman.sh; licence note in that folder), read in place. Only data files are read here;
no MakeHuman code is used.

Frames: MakeHuman is Y up, decimetres, the figure faces +Z, his left is +X. The character
frame here is Z up, metres, facing -Y, his left +X: (x, y, z)_MH -> 0.1 * (x, -z, y).

This module is bpy-free (numpy + mathutils); the skinning and decimation that need Blender
live in char_mh_build.py.
"""
import math
import os

import numpy as np
from mathutils import Vector

import build_paths

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = build_paths.makehuman_dir(REPO)

# Body type -> macro target weights. The male young/old targets carry the male shape at
# gender 1; the universal targets add weight and muscle; the height targets stretch the
# figure (the final stature is set by scaling to the body type's H anyway, so the height
# targets act on proportions: long legs and neck for tall men, compact for short).
MIX = {
    "b1": {"caucasian-male-young": 1.0},
    "b2": {"caucasian-male-young": 1.0, "universal-male-young-averagemuscle-minweight": 0.7,
           "male-young-averagemuscle-averageweight-maxheight": 0.6},
    "b3": {"caucasian-male-young": 0.6, "caucasian-male-old": 0.4,
           "universal-male-young-maxmuscle-averageweight": 0.7,
           "universal-male-young-averagemuscle-maxweight": 0.35,
           "male-young-averagemuscle-averageweight-minheight": 0.6},
    "b4": {"caucasian-male-young": 0.3, "caucasian-male-old": 0.7,
           "universal-male-old-averagemuscle-maxweight": 0.95},
    "b5": {"caucasian-male-young": 1.0, "universal-male-young-minmuscle-averageweight": 0.6,
           "universal-male-young-averagemuscle-minweight": 0.4},
}


# Face variants (QA round 05: "doll-like uniform faces"): MakeHuman CC0 face targets
# (<makehuman dir>/face/, fetch_makehuman.sh) mixed per body type so the five bodies
# carry five distinct faces; weights are estimates chosen for plain, weathered working faces
# (longer or broader noses, stronger chins and jaws, lower brows), not portraits of anyone.
FACE = {
    "b1": {"face/nose-hump-incr": 0.45, "face/chin-prominent-incr": 0.35, "face/eyebrows-trans-down": 0.4},
    "b2": {"face/head-oval": 0.6, "face/nose-scale-vert-incr": 0.6, "face/l-cheek-bones-incr": 0.6,
           "face/r-cheek-bones-incr": 0.6},
    "b3": {"face/head-square": 0.7, "face/chin-width-incr": 0.6, "face/nose-scale-horiz-incr": 0.5,
           "face/mouth-scale-horiz-incr": 0.35, "face/eyebrows-trans-down": 0.5},
    "b4": {"face/nose-scale-horiz-incr": 0.6, "face/nose-hump-incr": 0.5, "face/eyebrows-trans-down": 0.7,
           "face/chin-width-incr": 0.35, "face/head-square": 0.3},
    "b5": {"face/nose-scale-vert-incr": 0.45, "face/chin-prominent-incr": 0.6, "face/l-cheek-bones-incr": 0.4,
           "face/r-cheek-bones-incr": 0.4, "face/head-oval": 0.3},
}


def available():
    return os.path.exists(os.path.join(SRC, "base.obj"))


_OBJ = None


def load_obj():
    """-> dict(V (n,3) MH units, faces per group {group: [(v...)]}, groups list)."""
    global _OBJ
    if _OBJ is not None:
        return _OBJ
    V, groups, cur = [], {}, None
    with open(os.path.join(SRC, "base.obj")) as f:
        for line in f:
            if line.startswith("v "):
                V.append([float(x) for x in line.split()[1:4]])
            elif line.startswith("g "):
                cur = line.split()[1]
                groups.setdefault(cur, [])
            elif line.startswith("f "):
                groups[cur].append(tuple(int(t.split("/")[0]) - 1 for t in line.split()[1:]))
    _OBJ = dict(V=np.array(V, dtype=np.float64), groups=groups)
    return _OBJ


_TGT = {}


def load_target(name):
    if name not in _TGT:
        idx, d = [], []
        cc0 = False
        with open(os.path.join(SRC, name + ".target")) as f:
            for line in f:
                if line.startswith("#"):
                    cc0 = cc0 or "released as CC0" in line
                    continue
                if not line.strip():
                    continue
                if not cc0:
                    raise RuntimeError("%s.target: header does not state CC0; refused" % name)
                p = line.split()
                idx.append(int(p[0]))
                d.append([float(x) for x in p[1:4]])
        _TGT[name] = (np.array(idx, dtype=np.int64), np.array(d, dtype=np.float64))
    return _TGT[name]


def to_char(V):
    """MH (n,3) -> character frame metres."""
    return 0.1 * np.stack([V[:, 0], -V[:, 2], V[:, 1]], axis=1)


def morphed(bid):
    """Morphed vertex positions (MH units) for a body type."""
    o = load_obj()
    V = o["V"].copy()
    mix = dict(MIX[bid])
    if os.path.isdir(os.path.join(SRC, "face")):
        mix.update(FACE.get(bid, {}))
    for name, w in mix.items():
        idx, d = load_target(name)
        V[idx] += w * d
    return V


def group_verts(group):
    o = load_obj()
    return sorted({i for f in o["groups"][group] for i in f})


def joint(Vc, name):
    return Vector(Vc[group_verts("joint-" + name)].mean(axis=0))


def _seg_dist(P, a, b):
    """Distance of points P (n,3) to segment a-b and the signed progress past a along it (metres)."""
    d = b - a
    L = np.linalg.norm(d)
    u = (P - a) @ (d / L)
    q = a + np.clip(u, 0.0, L)[:, None] * (d / L)
    return np.linalg.norm(P - q, axis=1), u


def finger_of(Vc, side, idx):
    """Nearest finger (2..5) of each vertex in idx, its distance to that finger's MCP-tip line and
    its progress past the MCP and past the PIP joint (metres)."""
    best_d = np.full(len(idx), 1e9)
    best_k = np.zeros(len(idx), dtype=np.int64)
    s1 = np.zeros(len(idx))
    s2 = np.zeros(len(idx))
    P = Vc[idx]
    for k in (2, 3, 4, 5):
        m = np.array(joint(Vc, "%s-finger-%d-1" % (side, k)))
        p = np.array(joint(Vc, "%s-finger-%d-2" % (side, k)))
        t = np.array(joint(Vc, "%s-finger-%d-4" % (side, k)))
        t = t + (t - p) * 0.3
        d, u = _seg_dist(P, m, t)
        u2 = (P - p) @ ((t - p) / np.linalg.norm(t - p))
        sel = d < best_d
        best_d[sel], best_k[sel], s1[sel], s2[sel] = d[sel], k, u[sel], u2[sel]
    return best_k, best_d, s1, s2


def _ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# how much of each finger's spread from the middle finger is closed (MakeHuman's rest hand is
# open; a working hand at rest holds the fingers nearly together)
CLOSE = 0.75


def close_fingers(Vc, H):
    """Bring the index, ring and little fingers towards the middle finger (rotation about each
    finger's knuckle, blended in over the knuckle) so a relaxed hand is not splayed."""
    from mathutils import Matrix
    Vc = Vc.copy()
    for side in "lr":
        hand = np.array(joint(Vc, side + "-hand"))
        idx = np.where(np.linalg.norm(Vc - hand, axis=1) < 0.16 * H / 1.7)[0]
        k, d, s1, _ = finger_of(Vc, side, idx)
        m3 = np.array(joint(Vc, side + "-finger-3-1"))
        d3 = np.array(joint(Vc, side + "-finger-3-4")) - m3
        d3 /= np.linalg.norm(d3)
        new = Vc[idx].copy()
        for kk in (2, 4, 5):
            m = np.array(joint(Vc, "%s-finger-%d-1" % (side, kk)))
            dk = np.array(joint(Vc, "%s-finger-%d-4" % (side, kk))) - m
            dk /= np.linalg.norm(dk)
            ang = math.acos(max(-1.0, min(1.0, float(dk @ d3))))
            ax = np.cross(dk, d3)
            if np.linalg.norm(ax) < 1e-6:
                continue
            R = np.array(Matrix.Rotation(CLOSE * ang, 3, Vector(ax / np.linalg.norm(ax))))
            sel = (k == kk) & (d < 0.014 * H / 1.7)
            w = _ramp(s1[sel], -0.006 * H / 1.7, 0.010 * H / 1.7)
            P = Vc[idx[sel]]
            rot = (P - m) @ R.T + m
            new[sel] = P + w[:, None] * (rot - P)
        Vc[idx] = new
    return Vc


def fitted(bid, H):
    """Character-frame vertices scaled to stature H, ankle midpoint at x = y = 0, soles at z = 0.
    Returns (Vc, joints dict name -> Vector)."""
    Vc = to_char(morphed(bid))
    body = group_verts("body")
    zmin, zmax = Vc[body, 2].min(), Vc[body, 2].max()
    Vc = (Vc - np.array([0, 0, zmin])) * (H / (zmax - zmin))
    am = 0.5 * (np.array(joint(Vc, "l-ankle")) + np.array(joint(Vc, "r-ankle")))
    Vc = Vc - np.array([am[0], am[1], 0.0])
    Vc = close_fingers(Vc, H)
    names = sorted({g[len("joint-"):] for g in load_obj()["groups"] if g.startswith("joint-")})
    return Vc, {n: joint(Vc, n) for n in names}


# our bone -> (MH joint at the head, MH joint at the tail); side bones use l-/r-
BONE_JOINTS = {
    "hips": ("pelvis", "spine-3"), "spine": ("spine-3", "spine-2"), "spine1": ("spine-2", "spine-1"),
    "chest": ("spine-1", "neck"), "neck": ("neck", "head"), "head": ("head", "head-2"),
    "clavicle": ("%s-clavicle", "%s-shoulder"), "upperarm": ("%s-shoulder", "%s-elbow"),
    "forearm": ("%s-elbow", "%s-hand"), "hand": ("%s-hand", "%s-finger-3-1"),
    "fingers": ("%s-finger-3-1", "%s-finger-3-2"), "fingers2": ("%s-finger-3-2", "%s-finger-3-4"),
    "thumb": ("%s-finger-1-1", "%s-finger-1-4"),
    "thigh": ("%s-upper-leg", "%s-knee"), "shin": ("%s-knee", "%s-ankle"),
    "foot": ("%s-ankle", "%s-foot-1"), "toe": ("%s-foot-1", "%s-foot-2"),
}

_FIT = {}


def fit(bid, H):
    key = (bid, round(H, 4))
    if key not in _FIT:
        _FIT[key] = fitted(bid, H)
    return _FIT[key]


def bone_points(bid, H):
    """{bone: (head, tail)} in the character frame for our bone set (no root/prop)."""
    _, J = fit(bid, H)
    out = {}
    for b, (h, t) in BONE_JOINTS.items():
        if "%s" in h:
            for s, m in (("L", "l"), ("R", "r")):
                out[b + "_" + s] = (J[h % m].copy(), J[t % m].copy())
        else:
            out[b] = (J[h].copy(), J[t].copy())
    # the finger chain ends at the last joint, not the nail tip: extend by a phalanx
    for s in "LR":
        h, t = out["fingers2_" + s]
        out["fingers2_" + s] = (h, t + (t - h) * 0.28)
    return out
