"""Garment ease report (crowd r14): girth of each garment against the bare body at fixed body
landmarks, rest pose, lod0 as built (after the clearance pass), in cm of circumference.

    blender -b --factory-startup -P world/blender/diag_ease.py -- [--bodies b1,b3] [--out build/r14/ease.json]

Girth = perimeter of the convex hull of the section of the mesh by a plane (horizontal for the
torso and legs, perpendicular to the upper arm for the sleeve); torso levels leave out arm-weighted
faces (sleeves, arms and hands) of the body and of the garment. Ease = garment girth - body girth.
The convex hull ignores hollows (a gluteal cleft or the spine groove do not count as ease); a
second figure, 'dev', is the mean distance of the garment section from its own convex hull (mm): a
garment that copies the anatomy has hollows (dev > 0), a loose one hangs as a convex tube (dev ~ 0).
Levels: seat (widest hip section between 0.46 H and 0.56 H), thigh (5 cm below the crotch, one
leg), knee (knee joint, one leg), hem (3 cm above the trouser hem, one leg), chest (chest joint),
waist (char_rig.WAIST_Z_H + 3 cm: the shirt's blouse just above the waistband), upper arm (mid
upper arm, perpendicular to it).
"""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import char_mh_build as mb  # noqa: E402
import char_rig as cr  # noqa: E402
import char_garments as cg  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))


def section(V, F, p, n):
    """Points where the triangle edges cross the plane (p, n)."""
    d = (V - p) @ n
    pts = []
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    a, b = E[:, 0], E[:, 1]
    m = (d[a] * d[b]) < 0
    a, b = a[m], b[m]
    t = d[a] / (d[a] - d[b])
    return V[a] + (V[b] - V[a]) * t[:, None]


def hull2(P):
    P = sorted(map(tuple, P))
    if len(P) < 3:
        return np.array(P)

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for q in P:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], q) <= 0:
            lo.pop()
        lo.append(q)
    for q in reversed(P):
        while len(up) >= 2 and cross(up[-2], up[-1], q) <= 0:
            up.pop()
        up.append(q)
    return np.array(lo[:-1] + up[:-1])


def perim(H):
    return float(np.linalg.norm(np.roll(H, -1, axis=0) - H, axis=1).sum()) if len(H) >= 3 else 0.0


def dev_from_hull(P2, H):
    """Mean distance (m) of section points inside the hull from the hull boundary."""
    if len(H) < 3 or len(P2) == 0:
        return 0.0
    A, Bv = H, np.roll(H, -1, axis=0)
    out = []
    for q in P2:
        e = Bv - A
        t = np.clip(((q - A) * e).sum(axis=1) / np.maximum((e * e).sum(axis=1), 1e-12), 0, 1)
        c = A + e * t[:, None]
        out.append(np.min(np.linalg.norm(c - q, axis=1)))
    return float(np.mean(out))


def plane_basis(n):
    a = np.array([1.0, 0, 0]) if abs(n[0]) < 0.9 else np.array([0, 1.0, 0])
    u = np.cross(n, a)
    u /= np.linalg.norm(u)
    return u, np.cross(n, u)


def girth(V, F, p, n, keep=None):
    S = section(V, F, p, n)
    if keep is not None and len(S):
        S = S[keep(S)]
    if len(S) < 3:
        return None, None
    u, w = plane_basis(n)
    P2 = np.stack([(S - p) @ u, (S - p) @ w], axis=1)
    H = hull2(P2)
    return perim(H), dev_from_hull(P2, H)


def report(bid):
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    arr = mb.body_arrays(sk, 0)
    b = mb._base(sk)
    L = cg.landmarks(sk, b)
    H, s = L["H"], L["s"]
    ref = arr["REF"]
    pcs = {name: i for i, name in enumerate(cr.PIECES)}

    arm_ids = [cr.BONE_ORDER.index(a_ + sd) for a_ in ("upperarm_", "forearm_", "hand_", "fingers_", "fingers2_",
                                                       "thumb_") for sd in "LR"]

    def arm_w(A):
        w = np.zeros(len(A["V"]))
        for k in range(A["J"].shape[1]):
            w += np.where(np.isin(A["J"][:, k], arm_ids), A["W"][:, k], 0.0)
        return w
    a_garm = arm_w(arr)

    def mesh_of(piece, noarm=False):
        sel = (arr["PIECE"] == pcs[piece]) & ((a_garm < 0.5) if noarm else True)
        tri = sel[arr["F"]].all(axis=1)
        return arr["V"], arr["F"][tri]
    z = np.array([0, 0, 1.0])
    J = b["J"]
    # crotch: lowest point of the body section on the midline between the legs (x ~ 0, y ~ mid)
    mid = ref["V"][(np.abs(ref["V"][:, 0]) < 0.012 * s) & (ref["V"][:, 2] < 0.60 * H) & (ref["V"][:, 2] > 0.35 * H)]
    crotch = float(mid[:, 2].min()) if len(mid) else 0.47 * H
    knee = float(sk.bones["shin_L"][0].z)
    sideL = np.sign(sk.bones["thigh_L"][0].x)
    # seat: widest body section between 0.46 H and 0.56 H
    best = (0, 0.5 * H)
    am0 = arm_w(ref)
    F_noarm = ref["F"][(am0[ref["F"]] < 0.5).all(axis=1)]
    for zz in np.linspace(max(crotch + 0.01, 0.46 * H), 0.56 * H, 12):
        g, _ = girth(ref["V"], F_noarm, np.array([0, 0, zz]), z)
        if g and g > best[0]:
            best = (g, zz)
    levels = {
        "seat": (np.array([0, 0, best[1]]), z, None),
        "thigh": (np.array([0, 0, crotch - 0.05 * s]), z, lambda S: np.sign(S[:, 0]) == sideL),
        "knee": (np.array([0, 0, knee]), z, lambda S: np.sign(S[:, 0]) == sideL),
        "hem": (np.array([0, 0, L["hem"] + 0.03 * s]), z, lambda S: np.sign(S[:, 0]) == sideL),
        "chest": (np.array([0, 0, sk.bones["chest"][0].z]), z, None),
        "waist": (np.array([0, 0, L["waist"] + 0.03 * s]), z, None),
    }
    sh, el = L["sh_l"], L["el_l"]
    ax = (el - sh) / np.linalg.norm(el - sh)
    levels["upper_arm"] = ((sh + el) / 2, ax, lambda S: np.linalg.norm(S - (sh + el) / 2, axis=1) < 0.12 * s)
    garments = {"trousers": ("seat", "thigh", "knee", "hem", "waist"), "overalls": ("seat", "thigh", "knee", "hem"),
                "shirt_rolled": ("chest", "waist", "upper_arm"), "shirt_long": ("chest", "waist", "upper_arm"),
                "jacket": ("chest", "waist", "seat", "upper_arm"), "waistcoat": ("chest", "waist")}
    out = {"body": bid, "crotch_z": crotch, "seat_z": best[1], "knee_z": knee, "levels": {}}
    # torso levels: the bare body and the garments without the arms (sleeves, hands beside the hips)
    for lv, (p, n, keep) in levels.items():
        g, dv = girth(ref["V"], F_noarm if lv in ("seat", "chest", "waist") else ref["F"], p, n, keep)
        out["levels"][lv] = {"body_cm": None if g is None else round(100 * g, 1),
                             "body_dev_mm": None if dv is None else round(1000 * dv, 1)}
    for gid, lvs in garments.items():
        for lv in lvs:
            V, F = mesh_of(gid, noarm=lv in ("seat", "chest", "waist"))
            p, n, keep = levels[lv]
            g, dv = girth(V, F, p, n, keep)
            bg = out["levels"][lv]["body_cm"]
            out["levels"][lv][gid] = None if g is None else {
                "girth_cm": round(100 * g, 1), "ease_cm": None if bg is None else round(100 * g - bg, 1),
                "dev_mm": round(1000 * dv, 1)}
    return out


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    bodies = argv[argv.index("--bodies") + 1].split(",") if "--bodies" in argv else ["b1"]
    path = argv[argv.index("--out") + 1] if "--out" in argv else os.path.join(REPO, "build", "r14", "ease.json")
    res = [report(b) for b in bodies]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(res, open(path, "w"), indent=1)
    for r in res:
        print("EASE", r["body"], json.dumps(r["levels"]))


main()
