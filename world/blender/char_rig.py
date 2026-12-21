"""Procedural 1913/14 factory worker: body types, skeleton, mesh, skin weights, pose solver.

Pure Python + mathutils + numpy (runs inside Blender's Python; no bpy needed here), so the
same code produces the near-camera skinned glb, the far-crowd vertex animation textures and
the preview renders. Everything is generated from the tables below; nothing is scanned,
downloaded or captured (rights are clean by construction). When the MakeHuman CC0 data is
present (build_paths.makehuman_dir(), see char_mh.py) the skeleton joints come from the
MakeHuman body instead and char_mh_build.py builds the mesh; CHAR_PROCEDURAL=1 forces the
procedural body.

Character frame (Blender convention, metres): Z up, the man faces -Y, his left side is +X.
glTF output converts (x, y, z) -> (x, z, -y), so he faces glTF +Z ("front towards +Z",
world_scene.md sec.6) and his right hand is at glTF -X.
"""

import math
import os

import numpy as np
from mathutils import Matrix, Quaternion, Vector

FRONT = Vector((0, -1, 0))
UP = Vector((0, 0, 1))

# --------------------------------------------------------------------- body types
# Proportions: Drillis & Contini segment ratios (stature fractions), applied to statures
# typical of American industrial workers born 1870-1895 (mean about 1.70 m). Five builds
# seen in R001/R003/R053: average, tall and lean, short and stocky, heavy, and a youth.
BODY_TYPES = {
    "b1": dict(id="b1", label="average", H=1.70, girth=1.00, shoulder=1.00, hip=1.00, belly=0.000,
               limb=1.00, head=1.00, neck=1.00),
    "b2": dict(id="b2", label="tall_lean", H=1.80, girth=0.88, shoulder=0.97, hip=0.95, belly=0.000,
               limb=0.88, head=0.97, neck=1.05),
    "b3": dict(id="b3", label="short_stocky", H=1.62, girth=1.12, shoulder=1.07, hip=1.05, belly=0.006,
               limb=1.13, head=1.04, neck=0.85),
    "b4": dict(id="b4", label="heavy", H=1.73, girth=1.15, shoulder=1.03, hip=1.10, belly=0.028,
               limb=1.10, head=1.02, neck=0.92),
    "b5": dict(id="b5", label="youth", H=1.65, girth=0.86, shoulder=0.93, hip=0.93, belly=0.000,
               limb=0.86, head=1.04, neck=1.00),
}

# vertex regions (TEXCOORD_0.x = (region + 0.5) / 16); colours come from the outfit palette
REGIONS = ["skin_head", "skin_hands", "forearm_lower", "torso_upper", "sleeve_upper",
           "trousers", "boots", "hair", "cap", "apron", "waistcoat", "moustache", "neck",
           "overall_bib", "eyes", "cap_band"]
R = {n: i for i, n in enumerate(REGIONS)}

# optional geometry pieces (TEXCOORD_1.y = piece id); the frontend hides a piece by mask
# (append only: the index is in the shipped meshes and the runtime's piece mask)
# 2026-12-10: garments became their own meshes (char_garments.py); slots 1, 2, 6, 7 changed
# meaning (face_detail, cuff_roll, overall_bib, jacket_hem -> shirt_rolled, shirt_long, overalls,
# jacket) and 15 was added, the runtime limit (look texture columns 16-31). Meshes and the
# variants table are rebuilt together, and the runtime reads the names from the table.
# crowd r38: the list lives in char_style.PIECES (slot 10 renamed hat_felt; hat_bowler, belt, apron_long_coat and
# spectacles appended, the runtime limit raised to 24 in world/src/crowd.ts LOOK_W)
from char_style import PIECES  # noqa: E402
# names the procedural Body still builds and the MakeHuman build drops (ids past the shipped list)
LEGACY_PIECES = ["face_detail", "cuff_roll", "overall_bib", "jacket_hem"]
PC = {n: i for i, n in enumerate(PIECES + LEGACY_PIECES)}
KNIT_R39 = os.environ.get("HP_CHAR_KNIT_R39") != "0"   # crowd r39: the lower knit cap (cap_knit)
KNIT_TOP_H = 0.058                                    # crowd r39: knit cap profile top, fraction of H (was 0.074; estimate)
HEAD_PIECES = ["cap_flat", "cap_knit", "hat_felt", "cap_flat_low", "cap_flat_back", "hat_bowler"]
# trouser waist (fraction of stature): period trousers sat at the natural waist, above the navel,
# held by braces (R001, R003, R053)
WAIST_Z_H = 0.612

# LOD resolution presets
RES = {
    0: dict(torso=28, limb=14, hand=10, interp=2, piece=20, foot=12, detail=True),
    1: dict(torso=14, limb=8, hand=6, interp=1, piece=10, foot=7, detail=True),
    2: dict(torso=8, limb=5, hand=4, interp=1, piece=5, foot=4, detail=False, sparse=True),
}


def vec(*a):
    return Vector(a)


def frame(head, ydir, zhint):
    """4x4 bone frame: Y along the bone, Z towards zhint (orthogonalised), X = Y x Z."""
    y = Vector(ydir).normalized()
    z = Vector(zhint)
    z = (z - y * z.dot(y))
    if z.length < 1e-6:
        z = Vector((0, 0, 1)) if abs(y.z) < 0.9 else Vector((0, -1, 0))
        z = (z - y * z.dot(y))
    z.normalize()
    x = y.cross(z).normalized()
    m = Matrix.Identity(4)
    for i in range(3):
        m[i][0], m[i][1], m[i][2], m[i][3] = x[i], y[i], z[i], head[i]
    return m


# ----------------------------------------------------------------------- skeleton
# Joint order: the first FAR_JOINTS joints are the ones the far crowd needs (its lod2 mesh is
# skinned to them only, and the far bone texture stores only them); fingers, thumbs and toes come
# last and are drawn by the near rig alone. 'prop' stays inside the far set (tools in far hands).
BONE_ORDER = ["root", "hips", "spine", "spine1", "chest", "neck", "head",
              "clavicle_L", "upperarm_L", "forearm_L", "hand_L",
              "clavicle_R", "upperarm_R", "forearm_R", "hand_R",
              "thigh_L", "shin_L", "foot_L",
              "thigh_R", "shin_R", "foot_R", "prop",
              "fingers_L", "fingers2_L", "thumb_L", "fingers_R", "fingers2_R", "thumb_R", "toe_L", "toe_R"]
FAR_JOINTS = BONE_ORDER.index("prop") + 1
FAR_PARENT = {}   # far lod: a near-only joint's weight goes to this joint
PARENT = {"root": None, "hips": "root", "spine": "hips", "spine1": "spine", "chest": "spine1",
          "neck": "chest", "head": "neck", "prop": "root"}
for s in "LR":
    PARENT.update({"clavicle_" + s: "chest", "upperarm_" + s: "clavicle_" + s,
                   "forearm_" + s: "upperarm_" + s, "hand_" + s: "forearm_" + s,
                   "fingers_" + s: "hand_" + s, "fingers2_" + s: "fingers_" + s, "thumb_" + s: "hand_" + s,
                   "thigh_" + s: "hips", "shin_" + s: "thigh_" + s, "foot_" + s: "shin_" + s,
                   "toe_" + s: "foot_" + s})
    FAR_PARENT.update({"fingers_" + s: "hand_" + s, "fingers2_" + s: "hand_" + s, "thumb_" + s: "hand_" + s,
                       "toe_" + s: "foot_" + s})


def far_skin(arr):
    """Joint indices and weights of a far (lod2) mesh moved off the near-only joints onto their
    far parents, duplicates merged, so the mesh uses only the first FAR_JOINTS joints."""
    J, W = arr["J"].copy(), arr["W"].copy()
    remap = np.arange(len(BONE_ORDER))
    for n, p in FAR_PARENT.items():
        remap[BONE_ORDER.index(n)] = BONE_ORDER.index(p)
    J = remap[J]
    for i in range(len(J)):
        acc = {}
        for j, w in zip(J[i], W[i]):
            acc[int(j)] = acc.get(int(j), 0.0) + float(w)
        items = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
        while len(items) < 4:
            items.append((0, 0.0))
        J[i] = [j for j, _ in items]
        W[i] = [w for _, w in items]
    W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-12)
    out = dict(arr)
    out["J"], out["W"] = J, W
    assert J.max() < FAR_JOINTS
    return out


def mh_available():
    if os.environ.get("CHAR_PROCEDURAL"):
        return False
    import char_mh
    return char_mh.available()


def body_arrays(sk, lod):
    """Rest mesh arrays of one body at one LOD: MakeHuman-based when available."""
    if sk.mh:
        import char_mh_build
        return char_mh_build.body_arrays(sk, lod)
    arr = Body(sk, lod).arrays()
    return far_skin(arr) if lod == 2 else arr


def side_sign(s):
    return 1.0 if s == "L" else -1.0


class Skeleton:
    def __init__(self, bt):
        self.bt = bt
        H = bt["H"]
        self.H = H
        sh, hp = bt["shoulder"], bt["hip"]
        b = {}  # name -> (head, tail, zhint)
        hipz = 0.515 * H
        b["root"] = (vec(0, 0, 0), vec(0, 0, 0.1), FRONT)
        b["hips"] = (vec(0, 0.0, hipz), vec(0, 0.004 * H, 0.58 * H), FRONT)
        b["spine"] = (b["hips"][1], vec(0, 0.002 * H, 0.66 * H), FRONT)
        b["spine1"] = (b["spine"][1], vec(0, 0.004 * H, 0.74 * H), FRONT)
        b["chest"] = (b["spine1"][1], vec(0, 0.012 * H, 0.825 * H * bt["neck"] ** 0.0), FRONT)
        neck_len = 0.045 * H * bt["neck"]
        b["neck"] = (b["chest"][1], b["chest"][1] + vec(0, -0.008 * H, neck_len), FRONT)
        b["head"] = (b["neck"][1], vec(0, 0.0, b["neck"][1].z + 0.13 * H * bt["head"]), FRONT)
        self.head_top = b["head"][1].z
        Lu, Lf = 0.186 * H, 0.146 * H
        Lp, Lfi = 0.058 * H, 0.050 * H
        self.Lu, self.Lf, self.Lp, self.Lfi = Lu, Lf, Lp, Lfi
        for s in "LR":
            sg = side_sign(s)
            ch = b["chest"][1]
            cl_h = vec(sg * 0.018 * H, ch.y - 0.004 * H, 0.812 * H)
            sho = vec(sg * 0.106 * H * sh, ch.y - 0.002 * H, 0.808 * H)
            b["clavicle_" + s] = (cl_h, sho, FRONT)
            a = math.radians(9)
            el = sho + Lu * vec(sg * math.sin(a), 0.01, -math.cos(a))
            fa = math.radians(5)
            wr = el + Lf * vec(sg * math.sin(fa), -0.06, -math.cos(fa)).normalized()
            d = (wr - el).normalized()
            kn = wr + Lp * d
            tip = kn + Lfi * d
            pip = kn + 0.45 * Lfi * d
            b["upperarm_" + s] = (sho, el, FRONT)
            b["forearm_" + s] = (el, wr, FRONT)
            b["hand_" + s] = (wr, kn, FRONT)
            b["fingers_" + s] = (kn, pip, FRONT)
            b["fingers2_" + s] = (pip, tip, FRONT)
            th_h = wr + d * (0.012 * H) + vec(0, -0.012 * H, 0)
            th_t = th_h + (0.045 * H) * vec(-sg * 0.15, -0.55, -0.8).normalized()
            b["thumb_" + s] = (th_h, th_t, FRONT)
            hipj = vec(sg * 0.050 * H * hp, 0.0, hipz)
            knee = vec(sg * 0.047 * H * hp, -0.004 * H, 0.285 * H)
            # ankle joints on y = 0: the root (feet origin) is the ankle midpoint, the reference
            # point of the stand-off (distance line centre -> ankle midpoint, see char_clips.py)
            ank = vec(sg * 0.046 * H * hp, 0.0, 0.046 * H)
            ball = vec(sg * 0.050 * H * hp, -0.092 * H, 0.013 * H)
            ttip = vec(sg * 0.050 * H * hp, -0.124 * H, 0.010 * H)
            b["thigh_" + s] = (hipj, knee, FRONT)
            b["shin_" + s] = (knee, ank, FRONT)
            b["foot_" + s] = (ank, ball, UP)
            b["toe_" + s] = (ball, ttip, UP)
        b["prop"] = (vec(0, 0, 0), vec(0, 0.1, 0), UP)
        self.mh = False
        if bt.get("id") and mh_available():
            # MakeHuman body (CC0): joints from its joint helpers, morphed and scaled to H
            import char_mh
            for n, (h, t) in char_mh.bone_points(bt["id"], H).items():
                b[n] = (h, t, b[n][2])
            self.mh = True
            hipz = b["hips"][0].z
            self.head_top = H
            self.Lu = (b["upperarm_L"][1] - b["upperarm_L"][0]).length
            self.Lf = (b["forearm_L"][1] - b["forearm_L"][0]).length
            self.Lp = (b["hand_L"][1] - b["hand_L"][0]).length
            self.Lfi = (b["fingers2_L"][1] - b["fingers_L"][0]).length
        self.bones = b
        self.rest = {}
        for n in BONE_ORDER:
            h, t, z = b[n]
            if n in ("root", "prop"):
                self.rest[n] = Matrix.Identity(4)
            else:
                self.rest[n] = frame(h, t - h, z)
        self.rest_inv = {n: m.inverted() for n, m in self.rest.items()}
        self.rest_rel = {}
        for n in BONE_ORDER:
            p = PARENT[n]
            self.rest_rel[n] = (self.rest_inv[p] @ self.rest[n]) if p else self.rest[n].copy()
        self.length = {n: (b[n][1] - b[n][0]).length for n in BONE_ORDER}
        self.hipz = hipz

    def index(self, n):
        return BONE_ORDER.index(n)


# ------------------------------------------------------------------- mesh builder

class Geo:
    def __init__(self):
        self.V = []
        self.F = []      # triangles
        self.W = []      # list of dict bone->weight
        self.REG = []
        self.PIECE = []

    def vert(self, p, w, region, piece):
        self.V.append(Vector(p))
        self.W.append(w)
        self.REG.append(region)
        self.PIECE.append(piece)
        return len(self.V) - 1

    def quad(self, a, b, c, d):
        self.F.append((a, b, c))
        self.F.append((a, c, d))

    def tri(self, a, b, c):
        self.F.append((a, b, c))


def superellipse(n, ru, rv, e=2.0, phase=0.0):
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n + phase
        c, s = math.cos(a), math.sin(a)
        x = ru * math.copysign(abs(c) ** (2.0 / e), c)
        y = rv * math.copysign(abs(s) ** (2.0 / e), s)
        pts.append((x, y, a))
    return pts


def catmull(table, sub):
    """Insert `sub-1` interpolated rows between table rows (each row a tuple of floats)."""
    if sub <= 1:
        return [tuple(r) for r in table]
    out = []
    n = len(table)
    for i in range(n - 1):
        p0 = table[max(i - 1, 0)]
        p1, p2 = table[i], table[i + 1]
        p3 = table[min(i + 2, n - 1)]
        for k in range(sub):
            t = k / sub
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2
                                    + (-a + 3 * b - 3 * c + d) * t3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    out.append(tuple(table[-1]))
    return out


def thin(rows, sparse):
    """Drop every other interior row (far LOD)."""
    if not sparse or len(rows) < 4:
        return rows
    out = [rows[0]] + [r for i, r in enumerate(rows[1:-1]) if i % 2 == 1] + [rows[-1]]
    return out


def loft(geo, rings, cap_start=False, cap_end=False, reverse=False):
    """rings: list of (list_of_points, list_of_weights, list_of_regions, piece).
    Points of each ring in the same angular order. Returns vertex index rings."""
    idx = []
    for pts, ws, regs, piece in rings:
        idx.append([geo.vert(p, w, r, piece) for p, w, r in zip(pts, ws, regs)])
    n = len(idx[0])
    for i in range(len(idx) - 1):
        a, b = idx[i], idx[i + 1]
        for k in range(n):
            k2 = (k + 1) % n
            if reverse:
                geo.quad(a[k], a[k2], b[k2], b[k])
            else:
                geo.quad(a[k], b[k], b[k2], a[k2])
    for flag, ring, end in ((cap_start, idx[0], False), (cap_end, idx[-1], True)):
        if not flag:
            continue
        c = sum((geo.V[i] for i in ring), Vector()) / n
        ci = geo.vert(c, geo.W[ring[0]], geo.REG[ring[0]], geo.PIECE[ring[0]])
        # crowd pass 9: the fan is wound like the wall it closes (each ring edge used once in each
        # direction), so it faces out whenever the wall does. The old rule wound it the other way:
        # every headwear crown's end fan faced in (5 of 5 pieces, b3), the 4-8 mm top disc was culled
        # and the scalp showed through (the skin spot on cap crowns). A centroid rule (away from the
        # next ring) failed on the soft felt hat, whose creased top ring sits below its neighbour.
        want_first = (end == reverse)          # (ci, ring[k], ring[k2])
        for k in range(n):
            k2 = (k + 1) % n
            if want_first:
                geo.tri(ci, ring[k], ring[k2])
            else:
                geo.tri(ci, ring[k2], ring[k])
    return idx


def wnorm(d):
    items = sorted(((v, k) for k, v in d.items() if v > 1e-4), reverse=True)[:4]
    s = sum(v for v, _ in items)
    return {k: v / s for v, k in items}


def blend(a, b, t):
    t = min(1.0, max(0.0, t))
    t = t * t * (3 - 2 * t)
    d = {}
    for k, v in a.items():
        d[k] = d.get(k, 0) + v * (1 - t)
    for k, v in b.items():
        d[k] = d.get(k, 0) + v * t
    return wnorm(d)


def bump(x, c, w):
    d = (x - c) / w
    return math.exp(-d * d)


# Torso + neck + head profile: rows (z/H, rx/H, ry/H, yc/H, exponent).
# rx lateral half width, ry front-back half depth, yc centre offset (+ = back).
TORSO = [
    (0.462, 0.040, 0.034, 0.004, 2.2),
    (0.475, 0.078, 0.060, 0.006, 2.4),
    (0.495, 0.092, 0.070, 0.008, 2.6),
    (0.520, 0.098, 0.074, 0.010, 2.6),
    (0.550, 0.095, 0.069, 0.007, 2.6),
    (0.585, 0.087, 0.061, 0.002, 2.5),
    (0.625, 0.084, 0.059, 0.000, 2.5),
    (0.665, 0.087, 0.062, -0.001, 2.5),
    (0.705, 0.092, 0.066, -0.001, 2.5),
    (0.745, 0.097, 0.067, 0.001, 2.6),
    (0.780, 0.101, 0.064, 0.004, 2.7),
    (0.802, 0.102, 0.058, 0.007, 2.7),
    (0.818, 0.080, 0.047, 0.010, 2.4),
    (0.830, 0.036, 0.037, 0.010, 2.0),
]
NECK_HEAD = [  # z relative to the neck bone head, in H; rx, ry, yc in H
    (0.010, 0.032, 0.035, 0.006, 2.0),
    (0.030, 0.031, 0.034, 0.004, 2.0),
    (0.048, 0.034, 0.040, -0.004, 2.0),   # under the jaw
    (0.058, 0.040, 0.050, -0.010, 2.1),   # jaw
    (0.072, 0.043, 0.055, -0.010, 2.1),   # mouth
    (0.088, 0.045, 0.057, -0.006, 2.1),   # nose / cheek
    (0.102, 0.046, 0.058, -0.003, 2.1),   # eyes
    (0.114, 0.047, 0.058, -0.001, 2.0),   # brow
    (0.128, 0.045, 0.056, 0.001, 2.0),
    (0.142, 0.039, 0.049, 0.002, 2.0),
    (0.152, 0.028, 0.036, 0.003, 2.0),
    (0.158, 0.012, 0.016, 0.003, 2.0),
]


class Body:
    """Rest geometry of one body type at one LOD, with weights, regions and pieces."""

    def __init__(self, sk, lod):
        self.sk = sk
        self.res = RES[lod]
        self.lod = lod
        self.geo = Geo()
        self.build()

    # -- profiles
    def torso_row(self, zH):
        bt = self.sk.bt
        rows = TORSO
        if zH <= rows[0][0]:
            r = rows[0]
        elif zH >= rows[-1][0]:
            r = rows[-1]
        else:
            for a, b in zip(rows, rows[1:]):
                if a[0] <= zH <= b[0]:
                    t = (zH - a[0]) / (b[0] - a[0])
                    r = tuple(x + (y - x) * t for x, y in zip(a, b))
                    break
        g = bt["girth"]
        rx, ry, yc, e = r[1] * g, r[2] * g, r[3], r[4]
        bel = bt["belly"] * bump(zH, 0.635, 0.06)
        ry += bel
        yc -= bel * 0.9
        rx += bel * 0.5
        sh = bt["shoulder"]
        if zH > 0.74:
            rx *= 1 + (sh - 1) * min(1, (zH - 0.74) / 0.05)
        return rx, ry, yc, e

    def torso_front_y(self, z):
        H = self.sk.H
        rx, ry, yc, e = self.torso_row(z / H)
        return (yc - ry) * H

    # -- weights
    def torso_weights(self, p):
        H = self.sk.H
        z = p.z / H
        joints = [(0.540, "hips", "spine", 0.030), (0.640, "spine", "spine1", 0.035),
                  (0.725, "spine1", "chest", 0.035), (0.827, "chest", "neck", 0.012)]
        w = {"hips": 1.0}
        if z >= joints[0][0] - joints[0][3]:
            for zc, lo, hi, hw in joints:
                if z < zc - hw:
                    break
                if z <= zc + hw:
                    w = blend({lo: 1}, {hi: 1}, (z - (zc - hw)) / (2 * hw))
                    break
                w = {hi: 1.0}
        ax = abs(p.x) / H
        s = "L" if p.x > 0 else "R"
        if z > 0.76 and ax > 0.05:
            t = min(1.0, (ax - 0.05) / 0.05) * min(1.0, (z - 0.76) / 0.03)
            w = blend(w, {"clavicle_" + s: 0.6, "upperarm_" + s: 0.4}, 0.55 * t)
        if z < 0.53 and ax > 0.035:
            t = min(1.0, (ax - 0.035) / 0.05) * min(1.0, (0.53 - z) / 0.05)
            w = blend(w, {"thigh_" + s: 1.0}, 0.55 * t)
        if z < 0.49:
            t = min(1.0, (0.49 - z) / 0.03)
            if ax < 0.02:
                w = blend(w, {"thigh_L": 0.5, "thigh_R": 0.5}, 0.4 * t)
        return wnorm(w)

    def head_weights(self, zrel):
        H = self.sk.H
        if zrel < 0.045 * H:
            t = zrel / (0.045 * H)
            return blend({"neck": 1.0}, {"head": 1.0}, (t - 0.55) / 0.45)
        return {"head": 1.0}

    def hz(self, zr):
        """Height of a neck/head profile row (zr in H above the neck base)."""
        bt, H = self.sk.bt, self.sk.H
        nh = self.sk.bones["neck"][0]
        return nh.z + H * (min(zr, 0.045) * bt["neck"] + max(0.0, zr - 0.045) * 1.18 * bt["head"])

    # -- build
    def build(self):
        self.build_torso_head()
        for s in "LR":
            self.build_arm(s)
            self.build_leg(s)
            self.build_foot(s)
        self.build_face_detail()
        self.build_pieces()

    def build_torso_head(self):
        sk, H, res = self.sk, self.sk.H, self.res
        geo = self.geo
        n = res["torso"]
        sp = res.get("sparse", False)
        rows = thin(catmull([(r[0],) + tuple(self.torso_row(r[0])) for r in TORSO], res["interp"]), sp)
        rings = []
        for zH, rx, ry, yc, e in rows:
            z = zH * H
            pts, ws, regs = [], [], []
            for x, y, a in superellipse(n, rx * H, ry * H, e, phase=-math.pi / 2):
                p = vec(x, yc * H - y, z)
                pts.append(p)
                ws.append(self.torso_weights(p))
                if zH < 0.585:
                    reg = R["trousers"]
                elif zH < 0.812:
                    reg = R["torso_upper"]
                else:
                    reg = R["neck"]
                regs.append(reg)
            rings.append((pts, ws, regs, PC["body"]))
        # neck and head, along the neck/head bones (rest is near vertical)
        nh = sk.bones["neck"][0]
        hb = self.sk.bt["head"]
        hrows = thin(catmull(NECK_HEAD, res["interp"]), sp)
        for zr, rx, ry, yc, e in hrows:
            z = self.hz(zr)
            zrel = z - nh.z
            sc = hb if zr > 0.04 else 1.0
            pts, ws, regs = [], [], []
            for x, y, a in superellipse(n, rx * H * sc, ry * H * sc, e, phase=-math.pi / 2):
                p = vec(x, nh.y + yc * H - y, z)
                front = math.sin(a)  # 1 at the face (angle pi/2 is -y)
                pts.append(p)
                ws.append(self.head_weights(zrel))
                if zr <= 0.045:
                    reg = R["neck"]
                elif zr >= 0.118 or (zr >= 0.07 and front < -0.25) or \
                        (zr >= 0.098 and abs(x) > 0.85 * rx * H * sc and front < 0.3):
                    reg = R["hair"]
                else:
                    reg = R["skin_head"]
                regs.append(reg)
            rings.append((pts, ws, regs, PC["body"]))
        self.face_rows = (nh, hb)
        idx = loft(geo, rings, cap_start=True, cap_end=True)
        self.head_ring_start = len(rows)
        self.torso_idx = idx

    def arm_frames(self, s):
        sk = self.sk
        segs = []
        for bn in ("upperarm_", "forearm_", "hand_", "fingers_"):
            m = sk.rest[bn + s]
            segs.append((bn + s, m.col[3].xyz, m.col[1].xyz, m.col[0].xyz, m.col[2].xyz,
                         sk.length[bn + s]))
        return segs

    def build_arm(self, s):
        sk, H, res, geo = self.sk, self.sk.H, self.res, self.geo
        g, lf = sk.bt["girth"], sk.bt["limb"]
        Lu, Lf, Lp, Lfi = sk.Lu, sk.Lf, sk.Lp, sk.Lfi
        # (s along chain, ru, rv) in H; ru across (bone X), rv front-back (bone Z)
        table = [(-0.030, 0.040, 0.044), (0.0, 0.047, 0.050), (0.035, 0.045, 0.048),
                 (0.33 * Lu / H, 0.037, 0.040), (0.70 * Lu / H, 0.032, 0.034),
                 (Lu / H - 0.010, 0.029, 0.031), (Lu / H + 0.030, 0.031, 0.034),
                 (Lu / H + 0.40 * Lf / H, 0.027, 0.030), (Lu / H + 0.80 * Lf / H, 0.021, 0.025),
                 ((Lu + Lf) / H, 0.014, 0.022)]
        hand = [((Lu + Lf) / H + 0.010, 0.015, 0.026), ((Lu + Lf + 0.5 * Lp) / H, 0.016, 0.030),
                ((Lu + Lf + Lp) / H, 0.013, 0.029), ((Lu + Lf + Lp + 0.45 * Lfi) / H, 0.011, 0.027),
                ((Lu + Lf + Lp + 0.85 * Lfi) / H, 0.009, 0.022),
                ((Lu + Lf + Lp + Lfi) / H - 0.002, 0.005, 0.012)]
        segs = self.arm_frames(s)
        cum = [0.0, Lu, Lu + Lf, Lu + Lf + Lp, Lu + Lf + Lp + Lfi]

        def at(dist):
            i = 0
            while i < 3 and dist > cum[i + 1]:
                i += 1
            name, h, y, x, z, L = segs[i]
            p = h + y * (dist - cum[i])
            if dist < 0:  # inside the shoulder, back towards the clavicle head
                cl = sk.rest["clavicle_" + s]
                p = h + cl.col[1].xyz * dist
            return p, x, z

        def weights(dist):
            sg = "_" + s
            if dist < 0.0:
                return blend({"clavicle" + sg: 1}, {"upperarm" + sg: 1}, 0.55 + dist / 0.06)
            if dist < 0.05:
                return blend({"clavicle" + sg: 0.25, "upperarm" + sg: 0.75}, {"upperarm" + sg: 1}, dist / 0.05)
            if dist < Lu - 0.035:
                return {"upperarm" + sg: 1.0}
            if dist < Lu + 0.035:
                return blend({"upperarm" + sg: 1}, {"forearm" + sg: 1}, (dist - (Lu - 0.035)) / 0.07)
            if dist < Lu + Lf - 0.02:
                return {"forearm" + sg: 1.0}
            if dist < Lu + Lf + 0.015:
                return blend({"forearm" + sg: 1}, {"hand" + sg: 1}, (dist - (Lu + Lf - 0.02)) / 0.035)
            if dist < Lu + Lf + Lp - 0.012:
                return {"hand" + sg: 1.0}
            if dist < Lu + Lf + Lp + 0.012:
                return blend({"hand" + sg: 1}, {"fingers" + sg: 1}, (dist - (Lu + Lf + Lp - 0.012)) / 0.024)
            return {"fingers" + sg: 1.0}

        def region(dist):
            if dist < Lu + 0.30 * Lf:
                return R["sleeve_upper"]
            if dist < Lu + Lf + 0.005:
                return R["forearm_lower"]
            return R["skin_hands"]

        sp = res.get("sparse", False)
        rows = thin(catmull(table, res["interp"]), sp) + \
            ([hand[0], hand[2], hand[-1]] if sp else catmull(hand, max(1, res["interp"] - 1)))
        rings = []
        for i, (dH, ru, rv) in enumerate(rows):
            dist = dH * H
            p0, x, z = at(dist)
            ishand = dist > Lu + Lf + 0.004
            n = res["hand"] if ishand else res["limb"]
            if i > 0 and len(rings[-1][0]) != n:
                # transition ring: repeat the previous profile at the new resolution
                pass
            k = 1.0 if ishand else lf * (0.5 + 0.5 * g)
            e = 3.2 if ishand else 2.0
            pts = []
            for xx, yy, a in superellipse(n, ru * H * k, rv * H * k, e):
                pts.append(p0 + x * xx + z * yy)
            w = weights(dist)
            rings.append((pts, [w] * n, [region(dist)] * n, PC["body"]))
        # split into arm part and hand part (different segment counts)
        arm_r = [r for r in rings if len(r[0]) == res["limb"]]
        hand_r = [r for r in rings if len(r[0]) == res["hand"] and r not in arm_r]
        if res["hand"] == res["limb"]:
            loft(geo, rings, cap_end=True)
        else:
            loft(geo, arm_r)
            # closing cone of the arm into the hand: bridge by a resampled ring
            last = arm_r[-1]
            first = hand_r[0]
            n = res["hand"]
            m = len(last[0])
            bridge = [last[0][int(round(k * m / n)) % m] for k in range(n)]
            loft(geo, [(bridge, [last[1][0]] * n, [last[2][0]] * n, PC["body"])] + hand_r, cap_end=True)
        self.cuff_dist = Lu + 0.30 * Lf
        # thumb
        if res.get("sparse"):
            return
        tm = sk.rest["thumb_" + s]
        h, y, x, z = tm.col[3].xyz, tm.col[1].xyz, tm.col[0].xyz, tm.col[2].xyz
        L = sk.length["thumb_" + s]
        n = max(4, res["hand"] - 2)
        trs = []
        for t, r in ((0.0, 0.012), (0.45, 0.011), (0.85, 0.009), (1.0, 0.005)):
            p0 = h + y * (L * t)
            pts = [p0 + x * xx + z * yy for xx, yy, a in superellipse(n, r * H * 0.55, r * H * 0.62)]
            w = {"thumb_" + s: 1.0} if t > 0.2 else {"thumb_" + s: 0.6, "hand_" + s: 0.4}
            trs.append((pts, [w] * n, [R["skin_hands"]] * n, PC["body"]))
        loft(geo, trs, cap_end=True)

    def build_leg(self, s):
        sk, H, res, geo = self.sk, self.sk.H, self.res, self.geo
        g, lf = sk.bt["girth"], sk.bt["limb"]
        th = sk.rest["thigh_" + s]
        sn = sk.rest["shin_" + s]
        Lt, Ls = sk.length["thigh_" + s], sk.length["shin_" + s]
        table = [(-0.035, 0.050, 0.056), (0.0, 0.060, 0.062), (0.06, 0.058, 0.060),
                 (Lt / H * 0.5, 0.052, 0.054), (Lt / H * 0.85, 0.048, 0.049),
                 (Lt / H, 0.044, 0.046), (Lt / H + 0.05, 0.044, 0.046),
                 ((Lt + 0.35 * Ls) / H, 0.045, 0.048), ((Lt + 0.7 * Ls) / H, 0.038, 0.040),
                 ((Lt + 0.86 * Ls) / H, 0.035, 0.037), ((Lt + Ls) / H - 0.004, 0.031, 0.034)]
        sg = "_" + s
        rings = []
        for dH, ru, rv in thin(catmull(table, res["interp"]), res.get("sparse", False)):
            d = dH * H
            if d < Lt:
                m, base = th, 0.0
            else:
                m, base = sn, Lt
            p0 = m.col[3].xyz + m.col[1].xyz * (d - base)
            x, z = m.col[0].xyz, m.col[2].xyz
            if d < 0.0:
                w = blend({"hips": 1}, {"thigh" + sg: 1}, 0.6 + d / 0.08)
            elif d < 0.06:
                w = blend({"hips": 0.35, "thigh" + sg: 0.65}, {"thigh" + sg: 1}, d / 0.06)
            elif d < Lt - 0.04:
                w = {"thigh" + sg: 1.0}
            elif d < Lt + 0.04:
                w = blend({"thigh" + sg: 1}, {"shin" + sg: 1}, (d - (Lt - 0.04)) / 0.08)
            elif d < Lt + Ls - 0.05:
                w = {"shin" + sg: 1.0}
            else:
                w = blend({"shin" + sg: 1}, {"shin" + sg: 0.6, "foot" + sg: 0.4}, (d - (Lt + Ls - 0.05)) / 0.05)
            reg = R["boots"] if d > Lt + Ls - 0.10 * H * 0.6 else R["trousers"]
            k = lf * (0.4 + 0.6 * g)
            # trousers are loose: a little wider below the knee
            if reg == R["trousers"] and d > Lt:
                k *= 1.06
            pts = [p0 + x * xx + z * yy for xx, yy, a in superellipse(res["limb"], ru * H * k, rv * H * k)]
            rings.append((pts, [w] * res["limb"], [reg] * res["limb"], PC["body"]))
        loft(geo, rings, cap_end=True)

    def build_foot(self, s):
        sk, H, res, geo = self.sk, self.sk.H, self.res, self.geo
        sg = side_sign(s)
        ank = sk.bones["foot_" + s][0]
        xc = ank.x
        # rows: (y/H, half width/H, height/H)  boot sole on the floor
        rows = [(0.040, 0.018, 0.040), (0.030, 0.027, 0.060), (0.005, 0.031, 0.068),
                (-0.035, 0.034, 0.052), (-0.070, 0.037, 0.034), (-0.095, 0.035, 0.026),
                (-0.112, 0.027, 0.021), (-0.121, 0.012, 0.014)]
        n = res["foot"]
        rings = []
        ys_ball = sk.bones["toe_" + s][0].y
        for yH, hw, hh in thin(catmull(rows, max(1, res["interp"] - 1)), res.get("sparse", False)):
            y = yH * H
            pts = []
            for xx, zz, a in superellipse(n, hw * H, hh * H * 0.5, 3.0):
                pts.append(vec(xc + xx + sg * 0.004 * H * (yH < -0.06), y, hh * H * 0.5 + zz))
            if y > ys_ball + 0.02:
                w = {"foot_" + s: 1.0}
            elif y > ys_ball - 0.015:
                w = blend({"foot_" + s: 1}, {"toe_" + s: 1}, (ys_ball + 0.02 - y) / 0.035)
            else:
                w = {"toe_" + s: 1.0}
            rings.append((pts, [w] * n, [R["boots"]] * n, PC["body"]))
        loft(geo, rings, cap_start=True, cap_end=True, reverse=True)

    def build_face_detail(self):
        """Nose, ears, brows: small closed shapes on the head (piece face_detail)."""
        if not self.res["detail"]:
            return
        sk, H, geo = self.sk, self.sk.H, self.geo
        nh, hb = self.face_rows
        P = PC["face_detail"]
        w = {"head": 1.0}
        front_y = nh.y + (-0.006 - 0.057) * H * hb
        # nose: a wedge from the brow down to the tip
        z_top = self.hz(0.104)
        z_tip = self.hz(0.082)
        nose = [vec(0, front_y + 0.004 * H, z_top), vec(0.008 * H, front_y + 0.002 * H, z_tip - 0.003 * H),
                vec(0, front_y - 0.014 * H * hb, z_tip), vec(-0.008 * H, front_y + 0.002 * H, z_tip - 0.003 * H),
                vec(0, front_y + 0.003 * H, z_tip - 0.008 * H)]
        ids = [geo.vert(p, w, R["skin_head"], P) for p in nose]
        a, b, c, d, e = ids
        for t in ((a, b, c), (a, c, d), (b, e, c), (c, e, d)):
            geo.tri(*t)
        # ears: flattened discs at the sides
        for sg in (1, -1):
            cz = self.hz(0.094)
            cx = sg * 0.045 * H * hb
            cy = nh.y + 0.004 * H
            n = 6
            ring = [geo.vert(vec(cx + sg * 0.006 * H, cy + 0.012 * H * math.cos(2 * math.pi * k / n),
                                 cz + 0.020 * H * math.sin(2 * math.pi * k / n)), w, R["skin_head"], P)
                    for k in range(n)]
            ci = geo.vert(vec(cx + sg * 0.010 * H, cy, cz), w, R["skin_head"], P)
            for k in range(n):
                k2 = (k + 1) % n
                if sg > 0:
                    geo.tri(ci, ring[k], ring[k2])
                else:
                    geo.tri(ci, ring[k2], ring[k])
        # brows/eyes: dark shallow patches (two quads each side)
        for sg in (1, -1):
            cz = self.hz(0.100)
            cx = sg * 0.019 * H
            y0 = front_y + 0.010 * H
            q = [vec(cx - 0.011 * H, y0 - 0.0035 * H, cz + 0.004 * H), vec(cx + 0.011 * H, y0 - 0.0035 * H, cz + 0.004 * H),
                 vec(cx + 0.010 * H, y0 - 0.0045 * H, cz + 0.011 * H), vec(cx - 0.010 * H, y0 - 0.0045 * H, cz + 0.011 * H)]
            ids = [geo.vert(p, w, R["eyes"], P) for p in q]
            if sg > 0:
                geo.quad(ids[0], ids[1], ids[2], ids[3])
            else:
                geo.quad(ids[1], ids[0], ids[3], ids[2])

    # ------------------------------------------------------------ clothing pieces
    def sheet(self, grid, wfun, region, piece, two_sided=True):
        """grid: rows of points (list of lists). Adds a two-sided sheet."""
        geo = self.geo
        rows = len(grid)
        cols = len(grid[0])
        for side in ((0, 1) if two_sided else (0,)):
            ids = [[geo.vert(p, wfun(p), region, piece) for p in row] for row in grid]
            for i in range(rows - 1):
                for j in range(cols - 1):
                    a, b, c, d = ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]
                    if side == 0:
                        geo.quad(a, d, c, b)
                    else:
                        geo.quad(a, b, c, d)

    def apron_weights(self, p):
        H = self.sk.H
        if p.z > 0.50 * H:
            return self.torso_weights(vec(0, 0, p.z))
        t = min(1.0, (0.50 * H - p.z) / (0.20 * H))
        return wnorm({"hips": 1 - 0.6 * t, "thigh_L": 0.3 * t, "thigh_R": 0.3 * t})

    def front_surface(self, x, z, off):
        """Point on the front of the torso/legs at lateral x and height z, pushed out by off."""
        H = self.sk.H
        if z >= 0.47 * H:
            rx, ry, yc, e = self.torso_row(z / H)
            u = min(0.72, abs(x) / (rx * H))
            yy = ry * H * (1 - u ** e) ** (1 / e)
            return vec(x, yc * H - yy - off, z)
        # below the crotch: in front of the thighs, a nearly flat panel
        rx, ry, yc, e = self.torso_row(0.495)
        return vec(x, (yc - ry) * H - off - 0.01 * H * (0.47 - z / H) * 4, z)

    def build_pieces(self):
        sk, H, res = self.sk, self.sk.H, self.res
        n = res["piece"]
        nv = max(4, n // 2)
        nc = 9 if self.lod == 0 else 5   # apron columns: the rounder MakeHuman chest needs more
        # --- long bib apron (R001 foreground, R003 row of men): chest to below the knee
        grid = []
        top, bot = 0.755, 0.300
        for i in range(nv + 1):
            zH = top + (bot - top) * i / nv
            half = 0.060 + (0.105 - 0.060) * min(1, max(0, (0.70 - zH) / 0.12))
            half += 0.020 * max(0, (0.47 - zH) / 0.17)
            row = []
            for j in range(nc):
                x = (-half + 2 * half * j / (nc - 1)) * H * sk.bt["girth"] ** 0.5
                # the thigh tops bulge forward around the hip crease (zH 0.43-0.57): stand clear of them
                bump = max(0.0, 1.0 - abs(zH - 0.49) / 0.09)
                row.append(self.front_surface(x, zH * H, 0.010 + 0.004 * (zH < 0.47) + 0.028 * bump))
            grid.append(row)
        self.sheet(grid, self.apron_weights, R["apron"], PC["apron_long"])
        # neck strap
        self.strap(PC["apron_long"], R["apron"], 0.050, 0.755, neck_loop=True)
        # --- half (waist) apron
        grid = []
        top, bot = 0.590, 0.330
        for i in range(nv):
            zH = top + (bot - top) * i / (nv - 1)
            half = 0.095 + 0.02 * max(0, (0.47 - zH) / 0.14)
            bump = max(0.0, 1.0 - abs(zH - 0.49) / 0.09)
            row = [self.front_surface((-half + 2 * half * j / (nc - 1)) * H * sk.bt["girth"] ** 0.5, zH * H,
                                      0.012 + 0.028 * bump) for j in range(nc)]
            grid.append(row)
        self.sheet(grid, self.apron_weights, R["apron"], PC["apron_half"])
        # --- waistcoat: a shell over the torso from the waist to the chest, open V at the front
        self.shell(0.575, 0.792, 0.011, R["waistcoat"], PC["waistcoat"], vneck=True)
        # --- overall bib: front panel and two straps
        grid = []
        for i in range(4):
            zH = 0.735 + (0.585 - 0.735) * i / 3
            row = [self.front_surface((-0.058 + 0.116 * j / 3) * H * sk.bt["girth"] ** 0.5, zH * H, 0.006)
                   for j in range(4)]
            grid.append(row)
        self.sheet(grid, lambda p: self.torso_weights(vec(0, 0, p.z)), R["overall_bib"], PC["overall_bib"],
                   two_sided=False)
        self.strap(PC["overall_bib"], R["overall_bib"], 0.050, 0.735, width=0.022)
        # --- jacket hem: short skirt from the waist over the hips
        self.shell(0.470, 0.600, 0.012, R["torso_upper"], PC["jacket_hem"], flare=0.012)
        # --- cuffs (rolled sleeves)
        for s in "LR":
            self.cuff(s)
        # --- braces (men without apron or waistcoat): two straps from the trouser waistband over
        # the shoulders, parallel down the back
        self.braces()
        # --- headwear and moustache: the flat cap worn three ways (R001: level, pulled down to the
        # brows, pushed back off the forehead)
        self.cap_flat()
        # crowd pass 10: the peak's fall is set against the head (slope), no longer by the crown tilt
        self.cap_flat(PC["cap_flat_low"], tilt=-17.0, dz=-0.010, dy=-0.004, slope=20.0)
        # crowd pass 9: dz 0.006 -> 0.026; the pushed-back cap's peak ended 0.8-1.5 cm below the eyes
        # at rest (b2, b3; diag_peak) and the side of its crown lay over the temples; at 0.016 it was
        # still only 0.2-1.1 cm above them (about 1.7 cm per 0.010)
        self.cap_flat(PC["cap_flat_back"], tilt=7.0, dz=0.026, dy=0.010, slope=4.0)
        self.cap_knit()
        self.hat_felt()
        self.hat_bowler()
        self.moustache()

    def braces(self, width=0.013):
        H, geo = self.sk.H, self.geo
        piece, region = PC["braces"], R["overall_bib"]
        for sg in (1, -1):
            pts = []
            for zH, kind, xH in ((WAIST_Z_H - 0.004, "F", 0.056), (0.68, "F", 0.058), (0.75, "F", 0.060),
                                 (0.796, "F", 0.063), (0.811, "T", 0.068), (0.796, "B", 0.058), (0.75, "B", 0.046),
                                 (0.69, "B", 0.030), (WAIST_Z_H - 0.004, "B", 0.026)):
                rx, ry, yc, e = self.torso_row(zH)
                x = sg * xH * H
                if kind == "F":
                    p = self.front_surface(x, zH * H, 0.009)
                elif kind == "T":
                    p = vec(x, yc * H, zH * H + 0.010)
                else:
                    u = min(0.72, abs(x) / (rx * H))
                    yy = ry * H * (1 - u ** e) ** (1 / e)
                    p = vec(x, yc * H + yy + 0.009, zH * H)
                pts.append(p)
            wd = width * H * 0.5
            for side in (0, 1):
                ids = []
                for p in pts:
                    a = geo.vert(p + vec(-wd, 0, 0), self.torso_weights(p), region, piece)
                    b = geo.vert(p + vec(wd, 0, 0), self.torso_weights(p), region, piece)
                    ids.append((a, b))
                for (a, b), (c, d) in zip(ids, ids[1:]):
                    if side == 0:
                        geo.quad(a, b, d, c)
                    else:
                        geo.quad(a, c, d, b)

    def shell(self, z0, z1, off, region, piece, vneck=False, flare=0.0):
        H, geo = self.sk.H, self.geo
        n = self.res["torso"]
        rows = []
        k = max(3, self.res["piece"] // 2)
        for i in range(k + 1):
            zH = z0 + (z1 - z0) * i / k
            rx, ry, yc, e = self.torso_row(zH)
            fl = flare * (1 - i / k)
            pts = []
            ws = []
            for x, y, a in superellipse(n, rx * H + off + fl * H, ry * H + off + fl * H, e, phase=-math.pi / 2):
                p = vec(x, yc * H - y, zH * H)
                pts.append(p)
                ws.append(self.torso_weights(p))
            rows.append((pts, ws))
        ids = [[geo.vert(p, w, region, piece) for p, w in zip(pts, ws)] for pts, ws in rows]
        for i in range(k):
            zmid = z0 + (z1 - z0) * (i + 0.5) / k
            for j in range(n):
                j2 = (j + 1) % n
                if vneck:
                    a = 2 * math.pi * (j + 0.5) / n - math.pi / 2
                    front = -math.sin(a)
                    open_w = max(0.0, (zmid - 0.66) / 0.14) * 0.35
                    if front > 1 - open_w:
                        continue
                geo.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j2], ids[i][j2])

    def strap(self, piece, region, x_half_H, z_top_H, width=0.016, neck_loop=False):
        """Two straps from the top corners of a front panel over the shoulders to the back."""
        H, geo = self.sk.H, self.geo
        for sg in (1, -1):
            pts = []
            x = sg * x_half_H * H
            # an apron's strap loops round the back of the neck (period bib aprons); the overall
            # straps run down the back. A strap ending flat on the shoulder blade read as a white
            # decal patch on the back (QA round 05)
            path = ((z_top_H, None), (0.796, None), (0.811, 0.0), (0.800, 1.0), (0.760, 1.0)) if not neck_loop else \
                ((z_top_H, None), (0.796, None), (0.818, 0.0), (0.818, 2.0), (0.812, 3.0))
            for zH, yoff in path:
                rx, ry, yc, e = self.torso_row(zH)
                if yoff is None:
                    p = self.front_surface(x, zH * H, 0.008)
                elif yoff == 0.0:
                    p = vec(sg * (x_half_H + 0.008) * H, yc * H, zH * H + 0.010)
                elif yoff == 2.0:
                    p = vec(sg * 0.036 * H, (yc + 0.55 * ry) * H + 0.008, zH * H + 0.006)
                elif yoff == 3.0:
                    p = vec(sg * 0.004 * H, (yc + 0.62 * ry) * H + 0.008, zH * H + 0.004)
                else:
                    p = vec(x * 1.1, (yc + ry) * H + 0.008, zH * H)
                pts.append(p)
            wd = width * H * 0.5
            # front and back faces get their own vertices, or the normals cancel (black strap)
            for side in (0, 1):
                ids = []
                for p in pts:
                    a = geo.vert(p + vec(-wd, 0, 0), self.torso_weights(p), region, piece)
                    b = geo.vert(p + vec(wd, 0, 0), self.torso_weights(p), region, piece)
                    ids.append((a, b))
                for (a, b), (c, d) in zip(ids, ids[1:]):
                    if side == 0:
                        geo.quad(a, b, d, c)
                    else:
                        geo.quad(a, c, d, b)

    def cuff(self, s):
        sk, H, geo = self.sk, self.sk.H, self.geo
        d = self.cuff_dist
        m = sk.rest["forearm_" + s]
        p0 = m.col[3].xyz + m.col[1].xyz * (d - sk.Lu)
        x, y, z = m.col[0].xyz, m.col[1].xyz, m.col[2].xyz
        n = self.res["limb"]
        k = sk.bt["limb"] * (0.5 + 0.5 * sk.bt["girth"])
        ru, rv = 0.031 * H * k + 0.006, 0.034 * H * k + 0.006
        w = blend({"upperarm_" + s: 1}, {"forearm_" + s: 1}, 0.85)
        rings = []
        for dy, sc in ((-0.024, 0.80), (-0.016, 1.0), (0.0, 1.06), (0.016, 1.0), (0.022, 0.82)):
            pts = [p0 + y * dy + x * xx * sc + z * yy * sc for xx, yy, a in superellipse(n, ru, rv)]
            rings.append((pts, [w] * n, [R["sleeve_upper"]] * n, PC["cuff_roll"]))
        loft(geo, rings)

    def head_frame(self):
        sk = self.sk
        nh, hb = self.face_rows
        return nh, hb, sk.H

    def lathe_piece(self, profile, centre, rx_scale, ry_scale, region_fn, piece, tilt=0.0, n=None):
        """Revolve (r, z) profile around a vertical axis at centre; elliptical by scales."""
        geo = self.geo
        n = n or self.res["piece"]
        rings = []
        rot = Matrix.Rotation(tilt, 3, "X")
        for i, (r, z) in enumerate(profile):
            pts = []
            for x, y, a in superellipse(n, r * rx_scale, r * ry_scale, 2.0, phase=-math.pi / 2):
                p = centre + rot @ vec(x, -y, z)
                pts.append(p)
            rings.append((pts, [{"head": 1.0}] * n, [region_fn(i)] * n, piece))
        loft(geo, rings, cap_start=False, cap_end=True)

    def soft_piece(self, profile, centre, ry_scale, region_fn, piece, tilt=0.0, mod=None, n=None):
        """Like lathe_piece, but each ring point may be moved by mod(i, ux, uf, x, y, z) -> (x, y, z):
        ux = lateral (-1..1, + = his left), uf = frontness (1 = straight ahead, -1 = straight back),
        (x, y, z) in the piece frame (y + = forward). Same ring order and winding as lathe_piece."""
        geo = self.geo
        n = n or self.res["piece"]
        rings = []
        rot = Matrix.Rotation(tilt, 3, "X")
        for i, (r, z) in enumerate(profile):
            pts = []
            for x, y, a in superellipse(n, r, r * ry_scale, 2.0, phase=-math.pi / 2):
                q = math.hypot(x, y / ry_scale) or 1.0
                ux, uf = x / q, (y / ry_scale) / q
                px, py, pz = (x, y, z) if mod is None else mod(i, ux, uf, x, y, z)
                pts.append(centre + rot @ vec(px, -py, pz))
            rings.append((pts, [{"head": 1.0}] * n, [region_fn(i)] * n, piece))
        loft(geo, rings, cap_start=False, cap_end=True)

    def cap_flat(self, piece=None, tilt=-9.0, dz=0.0, dy=0.0, slope=14.0):
        """Eight-piece flat cap (R001, R003, R108): a soft, full crown of eight panels pulled forward
        over a short curved peak, sagging at the front and to one side; never a stiff uniform cap.
        tilt (deg, - = peak down), dz / dy (fractions of H) give the ways it is worn; slope (deg,
        + = down) is the peak's fall below the head's horizontal.

        Crowd pass 10 (coordinator on build-7 R003: "the peak sits too low", a black band across the
        eyes of four men): the peak leaves the head at the band's lower edge, which sits on the upper
        forehead near the hairline (4.8-5.3 cm above the eyes, diag_eyes REST), runs out about 4.5 cm at
        a shallow fall and follows the band's tilt; the crown's front comes down onto the peak's top,
        so from the side crown and peak read as one wedge. Before, the peak was unrotated against a
        crown tilted 9 deg front-down, bent 1.9 cm at its edge, and its tip was 1.7-2.2 cm above the
        eyes; level eye rays met it in 13-94 % of all clip frames (diag_eyes)."""
        piece = PC["cap_flat"] if piece is None else piece
        nh, hb, H = self.head_frame()
        top = self.hz(0.159)
        c = vec(0, nh.y - 0.006 * H + dy * H, top - 0.040 * H * hb + dz * H)
        R0 = 0.050 * H * hb
        # crowd pass 8 (owner: "caps soft and varied, not stiff peaked uniform caps"; the pass-7 heads
        # sheet read as police caps: a vertical band under a flat disc and a stiff short peak).
        # Per body: crown fullness, front sag, slouch to one side, peak length (estimates after R001).
        full, sag, slouch, peak = CAP_VAR.get(self.sk.bt.get("id"), (1.0, 0.010, 0.0, 0.026))
        RY = 1.16
        prof = [(R0 * 0.99, -0.002 * H), (R0 * 1.12, 0.008 * H), (R0 * 1.27 * full, 0.017 * H),
                (R0 * 1.33 * full, 0.025 * H), (R0 * 1.20 * full, 0.033 * H), (R0 * 0.90 * full, 0.039 * H),
                (R0 * 0.50, 0.0425 * H), (R0 * 0.05, 0.0440 * H)]
        m = len(prof) - 1
        th = 0.0015 * H
        z_b = -0.002 * H                         # the band's lower edge, crown frame
        # the peak's fall in the crown frame (the crown is already tilted by `tilt`)
        tan_s = math.tan(math.radians(max(-10.0, slope + tilt)))
        A0, A1 = 0.17, 0.83                      # the peak's arc, fractions of pi (about 115 deg)

        def peak_top(d):
            """z of the peak's top surface d metres out from the band (crown frame)."""
            return z_b + th + 0.0010 * H - d * tan_s

        def mod(i, ux, uf, x, y, z):
            if i == 0:
                return x, y, z
            t = i / m
            front = max(0.0, uf)
            # the crown is pulled forward over the peak and sags there; the sides bulge a little;
            # eight soft panels (seams every 45 deg) and a slouch to one side
            ang = math.atan2(ux, uf)
            k = 1.0 + 0.05 * ux * ux + 0.020 * math.cos(8 * ang) * min(1.0, 2 * t)
            x, y = x * k, y * k + 0.16 * R0 * t * full
            z = z - sag * H * front ** 1.5 * min(1.0, 1.6 * t) + slouch * H * ux * t \
                + 0.0012 * H * math.cos(8 * ang) * t
            # the crown's lowest front rings come down onto the peak (one wedge from the side)
            if i <= 2 and front > math.cos(math.pi * (0.5 - A0)):
                rb = math.hypot(ux * R0 * 0.99, uf * R0 * 0.99 * RY)
                d = max(0.0, math.hypot(x, y) - rb)
                wt = (front ** 3) * (1.0 if i == 1 else 0.45)
                z = (1 - wt) * z + wt * max(peak_top(d) + 0.0012 * H, z - 0.030 * H)
            return x, y, z
        self.soft_piece(prof, c, RY, lambda i: R["cap"] if i else R["cap_band"], piece, tilt=math.radians(tilt),
                        mod=mod)
        # peak: a curved half-disc in front from the band's lower edge, its sides falling a little
        geo = self.geo
        w = {"head": 1.0}
        rot = Matrix.Rotation(math.radians(tilt), 3, "X")
        nseg = max(4, self.res["piece"] // 3)
        # top and underside are separate vertices with a rim (2026-12-10: the shared vertices of the
        # two windings cancelled their normals and drew a black line under the cap front)
        inner, outer, inner_b, outer_b = [], [], [], []
        for k in range(nseg + 1):
            a = math.pi * (A0 + (A1 - A0) * k / nseg)
            ci, si = math.cos(a), math.sin(a)
            # on the band ellipse, 4 mm inside it (under the band and the crown's front)
            bx, by = R0 * 0.95 * ci, R0 * 0.95 * RY * si
            dl = math.hypot(ci, RY * si)
            ox, oy = ci / dl, RY * si / dl
            d_out = peak * H * (0.30 + 0.70 * si * si) + 0.04 * R0
            pi_ = c + rot @ vec(bx, -by, z_b + th)
            po = c + rot @ vec(bx + ox * d_out, -(by + oy * d_out), z_b + th - d_out * tan_s - 0.0035 * H * ci * ci)
            dn = rot @ vec(0, 0, -th)
            inner.append(geo.vert(pi_, w, R["cap"], piece))
            outer.append(geo.vert(po, w, R["cap"], piece))
            # crowd pass 9: the underside is cap cloth, not band: char_mh_build._pieces sets every
            # cap_band vertex onto the head ("the band sits on the head all round"), which pulled
            # the peak's underside down onto the face, 2-4 cm below the eyes (b1/b3 cap_flat_low,
            # cap_flat_back), and its rim walled the face: the dark sheet over the lower face
            inner_b.append(geo.vert(pi_ + dn, w, R["cap"], piece))
            # crowd pass 11 (coordinator on the pass-10 close views: on a bowed head seen level the
            # peak reads as a thick black slab at brow level): the peak thins to its edge, as a
            # stitched cloth peak over a thin board does; the outer rim keeps PEAK_EDGE of the root
            # thickness and the underside rises to meet it
            outer_b.append(geo.vert(po + dn * PEAK_EDGE, w, R["cap"], piece))
        for k in range(nseg):
            geo.quad(inner[k], outer[k], outer[k + 1], inner[k + 1])
            geo.quad(inner_b[k], inner_b[k + 1], outer_b[k + 1], outer_b[k])
            geo.quad(outer[k], outer_b[k], outer_b[k + 1], outer[k + 1])

    def cap_knit(self):
        """Knitted cap (R001 foreground): a tall soft dome with a turned-up band."""
        nh, hb, H = self.head_frame()
        top = self.hz(0.159)
        c = vec(0, nh.y + 0.000 * H, top - 0.052 * H * hb)
        R0 = 0.049 * H * hb
        prof = [(R0 * 1.00, -0.004 * H), (R0 * 1.06, 0.010 * H), (R0 * 1.02, 0.018 * H),
                (R0 * 1.00, 0.040 * H), (R0 * 0.80, 0.060 * H), (R0 * 0.40, 0.072 * H), (R0 * 0.05, 0.074 * H)]
        if KNIT_R39:
            # crowd r39 (D235 ruling 5; r39 item 2: the knit crown stood 3.4-3.6 cm over the head, a tall forward dome,
            # world/tools/cap_dims.ts): the dome above the band (from 0.040 H) scaled so the top is KNIT_TOP_H, about
            # 0.058 H; band and rim unchanged. Estimate (a knitted cap lies close on the crown). HP_CHAR_KNIT_R39=0: r38.
            prof = [(r, z if z <= 0.040 * H else 0.040 * H + (z - 0.040 * H) * (KNIT_TOP_H - 0.040) / (0.074 - 0.040))
                    for r, z in prof]
        self.lathe_piece(prof, c, 1.0, 1.10, lambda i: R["cap_band"] if i < 3 else R["cap"], PC["cap_knit"],
                         tilt=math.radians(6))

    def hat_bowler(self):
        """True bowler (crowd r38, D217 ruling 4 item 1: about 1 % of heads, S379; a foreman at the body drop, S304): a
        hard, round crown, a narrow brim curled up at the sides and dipping a little front and back, a ribbon band. The
        piece of this name before r38 was the soft felt hat (now hat_felt)."""
        nh, hb, H = self.head_frame()
        top = self.hz(0.159)
        c = vec(0, nh.y, top - 0.030 * H * hb)
        R0 = 0.048 * H * hb
        prof = [(R0 * 1.36, 0.006 * H), (R0 * 1.30, 0.000 * H), (R0 * 1.02, 0.000 * H),
                (R0 * 1.00, 0.004 * H), (R0 * 1.00, 0.016 * H), (R0 * 1.01, 0.030 * H),
                (R0 * 0.94, 0.046 * H), (R0 * 0.74, 0.058 * H), (R0 * 0.40, 0.064 * H), (R0 * 0.05, 0.065 * H)]

        def mod(i, ux, uf, x, y, z):
            if i <= 1:      # brim: curled up at the sides, dipping a little front and back
                z = z + 0.007 * H * ux * ux - 0.002 * H * uf * uf
            return x, y, z
        self.soft_piece(prof, c, 1.12, lambda i: R["cap_band"] if i in (3, 4) else R["cap"], PC["hat_bowler"],
                        mod=mod)

    def hat_felt(self):
        """Soft felt hat (crowd pass 8; named hat_bowler until crowd r38): a worn felt with a creased crown
        pinched at the front and a soft brim turned down in front and up a little at the back (R001
        centre back, R110 foreground; S001 plates). Was a stiff bowler (R053, shift change, not the
        shop floor)."""
        nh, hb, H = self.head_frame()
        top = self.hz(0.159)
        c = vec(0, nh.y, top - 0.030 * H * hb)
        R0 = 0.048 * H * hb
        crease = {"b4": 0.014, "b3": 0.010}.get(self.sk.bt.get("id"), 0.012)
        prof = [(R0 * 1.62, 0.004 * H), (R0 * 1.55, -0.001 * H), (R0 * 1.02, 0.000 * H),
                (R0 * 1.00, 0.005 * H), (R0 * 1.00, 0.026 * H), (R0 * 0.95, 0.048 * H),
                (R0 * 0.72, 0.060 * H), (R0 * 0.35, 0.063 * H), (R0 * 0.05, 0.062 * H)]
        m = len(prof) - 1

        def mod(i, ux, uf, x, y, z):
            if i <= 1:      # brim: snapped down in front, up at the back, soft wave at the sides
                z = z - 0.011 * H * max(0.0, uf) ** 2 + 0.006 * H * max(0.0, -uf) ** 2
                return x, y, z
            t = (i - 2) / (m - 2)
            # pinch: the crown narrows at the front either side of the crease
            pinch = 1.0 - 0.13 * t * max(0.0, uf) * (1.0 - abs(uf))
            x, y = x * pinch, y * pinch
            # centre crease along the fore-aft line on the upper crown
            if t > 0.4:
                z = z - crease * H * math.exp(-(ux / 0.45) ** 2) * (t - 0.4) / 0.6
            return x, y, z
        self.soft_piece(prof, c, 1.12, lambda i: R["cap_band"] if i in (3, 4) else R["cap"], PC["hat_felt"],
                        mod=mod)

    def moustache(self):
        nh, hb, H = self.head_frame()
        geo = self.geo
        w = {"head": 1.0}
        front_y = nh.y + (-0.010 - 0.055) * H * hb
        z = self.hz(0.077)
        nseg = 4 if self.res["detail"] else 2
        # moustache shape per body (QA round 05: variety): half-width, half-depth, droop at the
        # ends, fractions of H (estimate after R001 and R053: clipped, full, walrus, drooping)
        hw, hd, dr = MOUSTACHE.get(self.sk.bt.get("id"), (0.024, 0.004, 0.006))
        top, bot = [], []
        for k in range(nseg + 1):
            t = -1 + 2 * k / nseg
            x = t * hw * H
            y = front_y + 0.010 * H * t * t - 0.004 * H
            droop = dr * H * t * t
            taper = 1.0 - 0.45 * t * t
            top.append(geo.vert(vec(x, y, z + hd * H * taper - droop), w, R["moustache"], PC["moustache"]))
            bot.append(geo.vert(vec(x, y - 0.003 * H, z - hd * H * taper - droop * 1.3), w, R["moustache"], PC["moustache"]))
        for k in range(nseg):
            geo.quad(top[k], bot[k], bot[k + 1], top[k + 1])
            geo.quad(top[k], top[k + 1], bot[k + 1], bot[k])

    # -------------------------------------------------------------------- arrays
    def arrays(self):
        geo = self.geo
        V = np.array([tuple(v) for v in geo.V], dtype=np.float64)
        F = np.array(geo.F, dtype=np.int64)
        nb = len(BONE_ORDER)
        J = np.zeros((len(V), 4), dtype=np.int64)
        Wt = np.zeros((len(V), 4), dtype=np.float64)
        for i, w in enumerate(geo.W):
            w = wnorm(w)
            for k, (b, v) in enumerate(sorted(w.items(), key=lambda kv: -kv[1])):
                J[i, k] = BONE_ORDER.index(b)
                Wt[i, k] = v
        Wt /= Wt.sum(axis=1, keepdims=True)
        assert J.max() < nb
        return dict(V=V, F=F, J=J, W=Wt, REG=np.array(geo.REG), PIECE=np.array(geo.PIECE))


MOUSTACHE = {"b1": (0.020, 0.0032, 0.004), "b2": (0.014, 0.0022, 0.002), "b3": (0.026, 0.0046, 0.009),
             "b4": (0.028, 0.0050, 0.011), "b5": (0.021, 0.0030, 0.006)}
# flat cap per body (crowd pass 8, estimates after R001/R108: no two caps alike): crown fullness,
# front sag (fraction of H), slouch to the side (fraction of H per unit lateral), peak length
# crowd pass 9: peak lengths 0.044-0.052 H -> 0.028-0.034 H (estimate: a short peak of about 2 in, as on
# the flat caps in R001/R003; the old peaks reached 8.4-9.3 cm past the brow with their edge 0.6-1.5 cm
# above the eyes, so any downward head pitch put the peak's dark underside over the eyes and lower face:
# the face "sheets" of the pass-9 close-ups, found by elimination renders, build/elim)
# crowd pass 10: 0.028-0.034 H -> 0.025-0.028 H, 4.4-4.9 cm at H 1.75 out from the band (estimate; the
# coordinator's reading of 1910s flat caps, "about 4 to 5 cm long")
# share of the peak's root thickness (0.0015 H, about 2.6 mm) kept at its outer edge (crowd pass 11, estimate)
PEAK_EDGE = 0.30
CAP_VAR = {"b1": (1.00, 0.010, 0.002, 0.026), "b2": (0.94, 0.006, -0.003, 0.025), "b3": (1.08, 0.013, 0.004, 0.028),
           "b4": (1.05, 0.012, -0.002, 0.027), "b5": (0.98, 0.009, 0.003, 0.025)}


def vertex_normals(V, F):
    N = np.zeros_like(V)
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    ln = np.linalg.norm(N, axis=1, keepdims=True)
    bad = ln[:, 0] < 1e-12
    N[bad] = (0.0, 0.0, 1.0)
    ln[bad] = 1.0
    return N / ln


def skin_matrices(sk, pose):
    """4x4 skinning matrices (pose @ rest^-1) as an (nbones, 4, 4) array."""
    out = np.zeros((len(BONE_ORDER), 4, 4))
    for i, n in enumerate(BONE_ORDER):
        out[i] = np.array(pose[n] @ sk.rest_inv[n])
    return out


def lbs(arr, S, normals=None):
    V, J, W = arr["V"], arr["J"], arr["W"]
    Vh = np.concatenate([V, np.ones((len(V), 1))], axis=1)
    M = np.einsum("vk,vkij->vij", W, S[J])
    P = np.einsum("vij,vj->vi", M, Vh)[:, :3]
    if normals is None:
        return P, None
    Nn = np.einsum("vij,vj->vi", M[:, :3, :3], normals)
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    return P, Nn


# ----------------------------------------------------------------- pose solving

def rot_axis(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, Vector(axis))


def local_rot(flex=0.0, twist=0.0, side=0.0):
    """Rotation in a bone's own frame: flex about X (forward for spine bones), twist about Y,
    side bend about Z."""
    return (Matrix.Rotation(math.radians(flex), 4, "X") @ Matrix.Rotation(math.radians(twist), 4, "Y")
            @ Matrix.Rotation(math.radians(side), 4, "Z"))


def two_bone(S, T, a, b, pole):
    d = T - S
    L = d.length
    L = min(max(L, abs(a - b) + 1e-4), (a + b) * 0.9995)
    dirn = d.normalized()
    cosA = (a * a + L * L - b * b) / (2 * a * L)
    cosA = max(-1.0, min(1.0, cosA))
    x = a * cosA
    h = a * math.sqrt(max(0.0, 1 - cosA * cosA))
    pv = pole - S
    perp = pv - dirn * pv.dot(dirn)
    if perp.length < 1e-6:
        perp = Vector((0, 0, -1)) - dirn * (-dirn.z)
    perp.normalize()
    E = S + dirn * x + perp * h
    W = S + dirn * L
    return E, W, L / (a + b)


def hand_frame_from(side, fingers, thumb=None, palm=None):
    """Hand rotation (3x3 columns X, Y, Z): Y = finger direction, Z = thumb side.
    Give either the thumb direction or the palm normal."""
    y = Vector(fingers).normalized()
    sg = side_sign(side)
    if thumb is not None:
        z = Vector(thumb)
        z = (z - y * z.dot(y)).normalized()
        x = y.cross(z)
    else:
        x = Vector(palm) * sg
        x = (x - y * x.dot(y)).normalized()
        z = x.cross(y)
    return Matrix((x, y, z)).transposed()


# ---------------------------------------------------------------- posture rules
# Spine and neck limits. The 1913/14 line photographs (R001, R108: rail 27 in; R003: 35 in) show
# men standing close to the rail, trunk 20-40 deg forward, elbows bent, hands at about waist
# height; none folds at the hips with straight legs. A reach that would need more is made with
# the legs (knees given, a step in) and a straighter arm first; the 'hard' lean is the last resort.
NECK_FLEX_MAX = 42.0     # head + neck flexion relative to the chest (deg)
FACE_DOWN_MAX = 64.0     # the face's forward axis below the horizontal (deg), chest tilt included

# Posture profiles per clip family. Lean values are the solver's trunk-flexion variable (pelvis
# pitch 0.5 + spine 0.5 + upper-back rounding 0.12 of it); the measured torso lean (pelvis joint ->
# neck joint from the vertical) is reported per clip by check_workers.py --measure.
#   nat: lean taken first; cap: lean with knees and step used; hard: last resort
#   crouch: knee give at full effort (m, pelvis drop); step: pelvis carried to the work (m)
#   r_soft: arm extension (shoulder-wrist / arm length) with the elbow bent (0.80 = about 105 deg
#   at the elbow); r_hard: the straightest arm allowed
PROFILES = {
    "h27": dict(nat=14.0, cap=32.0, hard=50.0, crouch=0.12, step=0.14, r_soft=0.80, r_hard=0.95),
    "h35": dict(nat=6.0, cap=24.0, hard=38.0, crouch=0.07, step=0.14, r_soft=0.80, r_hard=0.92),
    # lifting a flywheel from a low skid or into a rack: squat and lean, like a lift
    "lift": dict(nat=12.0, cap=30.0, hard=44.0, crouch=0.26, step=0.10, r_soft=0.84, r_hard=0.93),
    # crowd r35: the piston-bench inspector (char_clips inspect_piston_clip) leans over the bench end to the slide's low
    # end, 0.9 m ahead of him: the 35 in profile with a deeper last resort and no pelvis carry (his front stays at the end)
    "inspect35": dict(nat=6.0, cap=14.0, hard=40.0, crouch=0.0, step=0.0, r_soft=0.92, r_hard=1.0),
}
POSTURE_STAGES = 5.0


def posture_path(prof, e):
    """(lean, crouch, step, arm extension) at effort e in [0, POSTURE_STAGES]:
    0-1 natural lean; 1-2 knees and step in (and a little more lean); 2-3 lean up to the cap;
    3-4 the arm straightens to r_hard; 4-5 lean beyond the cap up to 'hard'.
    crowd r36: a profile with 'floor' never leans less than that (the deep variant v6)."""
    lean, crouch, step, r = _posture_path(prof, e)
    return max(prof.get("floor", 0.0), lean), crouch, step, r


def _posture_path(prof, e):
    nat, cap, hard = prof["nat"], prof["cap"], prof["hard"]
    e = max(0.0, min(POSTURE_STAGES, e))
    if e <= 1.0:
        return nat * e, 0.0, 0.0, prof["r_soft"]
    if e <= 2.0:
        u = e - 1.0
        return nat + (cap - nat) * 0.3 * u, prof["crouch"] * u, prof["step"] * u, prof["r_soft"]
    if e <= 3.0:
        u = e - 2.0
        return nat + (cap - nat) * (0.3 + 0.7 * u), prof["crouch"], prof["step"], prof["r_soft"]
    if e <= 4.0:
        u = e - 3.0
        return cap, prof["crouch"], prof["step"], prof["r_soft"] + (prof["r_hard"] - prof["r_soft"]) * u
    u = e - 4.0
    return cap + (hard - cap) * u, prof["crouch"], prof["step"], prof["r_hard"]


# Posture variants (so a row of men does not read as clones): one per body type, a fixed mapping
# because the runtime picks a clip by name and the body by the worker hash (variant share =
# body share: v0 b1+b4 46 %, v1 b2+b5 36 %, v2 b3 18 %). lead: the foot forward in the work
# stance; lean: added to the profile's lean values; crouch: added knee give (m); head_tilt /
# head_yaw: a habitual head set (deg); hip: weight shifted onto one leg (m, + = his left).
# back / turn: the stagger of D015 (the 1913 men stand staggered in depth and turned: one leaning
# far over the rail, the next standing back, turned, reaching past his neighbour): feet and pelvis
# set back from the line (m, + = away) and the body turned (deg, + = towards his left, upstream);
# the hands keep their targets, so the solver leans or reaches further (estimate after R001, R108;
# world/layout/crowd_stagger.json assigns them by station index).
VARIANTS = {
    "v0": dict(lead="L", stagger=0.08, lean=0.0, crouch=0.0, head_tilt=0.0, head_yaw=0.0, hip=0.0, width=0.0,
               back=0.0, turn=0.0),
    "v1": dict(lead="R", stagger=0.12, lean=-4.0, crouch=0.03, head_tilt=6.0, head_yaw=4.0, hip=-0.015, width=0.0,
               back=0.12, turn=0.0),
    "v2": dict(lead="L", stagger=0.16, lean=5.0, crouch=-0.02, head_tilt=-4.0, head_yaw=-7.0, hip=0.02, width=-0.02,
               back=-0.05, turn=0.0),
}
# Crowd r24 (D130 ruling 4, QA round 13: "every man in a row holds one posture"; the brace men at W02 and R108 all
# work bent at the rail in one stance, char_rig POSTURE_STANCE bent_on). Two more posture variants for the brace
# clips of the 27 in line only (BRACE_ONLY_VARIANTS): v3 crouches low on bent knees with his trunk nearer upright,
# weight on his right leg, a long step; v4 stoops from the hips on nearly straight legs, feet wide and level, head
# up. Both keep the bent men's brace turn and stand at the rail (no set-back). Baked as <clip>.v3 / .v4 for every
# body (build_workers.py); crowd.ts spreads v0..v4 along a row of brace men. Estimates, set with
# build/r24 scans of the hand-to-target check and the man-against-man measure (check_workers.py).
# Crowd r27 (QA round 15 N5/N12: with rows of v0 and v2 only, the near four men at W02 read as one straight-legged
# stoop; pass 25's scan: every step with the r24 v3 or v4 on the left put an arm or head into the neighbour). The two
# brace-only stances are re-made to keep the bent men's arm envelope and vary what a viewer sees of the legs and trunk:
# v3 stands on deeply bent knees (68-77 deg at the knee against v0's 55-59 and v2's 37-45), trunk nearer upright (lean
# 9-13 deg against 16-23), feet nearly level and wider, weight a little to his left; v4 takes a long step (left foot
# 0.59-0.65 m ahead against 0.38-0.44) on mildly bent knees, trunk as v2. Both keep v0's lead foot: a right-foot lead
# (the first try) put the man's chest and arms into the neighbour on his right in 41-43 of 64 posed pairs. Knee, lean
# and step figures from world/blender/diag_brace_pose.py; the pair scan (world/blender/diag_brace_cycle.py on the who
# records of R108, W02, W05 at t = 1800..1810, 64 neighbouring brace pairs, every ordered stance pair) and the row
# order chosen from it are in world/src/crowd.ts BRACE_ROW. Arm set-up of the clip: v3 as v0, v4 as v2 (char_clips
# _BRACE_BASE var). Estimates, chosen by that scan (renders/dev/crowd/r27/, build/r27 candidates A to I).
VARIANTS["v3"] = dict(lead="L", stagger=0.02, lean=-3.0, crouch=0.07, head_tilt=3.0, head_yaw=3.0, hip=0.03,
                      width=0.02, back=0.0, turn=0.0)
VARIANTS["v4"] = dict(lead="L", stagger=0.36, lean=0.0, crouch=0.03, head_tilt=-2.0, head_yaw=-4.0, hip=0.02,
                      width=0.02, back=0.0, turn=0.0)
# crowd r27: diagnostic only (scans of the brace-only stances without editing this file, whose hash keys the clearance
# cache): a JSON of variant -> entries that update VARIANTS. Unset in every build.
if os.environ.get("HP_RIG_VAR_EXPT"):
    import json as _json
    for _k, _v in _json.loads(os.environ["HP_RIG_VAR_EXPT"]).items():
        VARIANTS[_k] = dict(VARIANTS[_k], **_v)
BRACE_ONLY_VARIANTS = ("v3", "v4")
BRACE_ONLY_CLIPS = ("fasten.brace.",)
BRACE_ONLY_LINE = "h27"


# Crowd r35 (D196 ruling 2; D198 "upright gap"): an upright posture variant of the bench clips at the 35 in top. The
# non-scored count (docs/research/caps_posture_count.md 3.3) reads 59 % of men upright (trunk within about 10 deg of
# vertical), but only 3 of the 180 h35 variants leaned under 10 deg: v0-v2 reach the work by leaning from a stance
# 2 ft from the work line. v5 stands upright: he steps in towards the bench (back < 0: feet and pelvis nearer the
# work; his root, and so his place and turn, are unchanged), takes the trunk within the upright class (profile up35:
# lean capped well under 10 deg; the knees and a short pelvis carry do the rest of the reach), bends the elbows with
# the upper arms near the body, and bows the head over the work. The hands keep the clip's targets, so the work
# point and every contact are the clip's own. Values are estimates chosen with world/blender/diag_upright.py on the
# five bodies (trunk lean by the posture_lean.ts measure under 10 deg, hand-to-target within 2 cm, body front clear
# of a bench edge 1.25 ft from the ankles); no photograph was used to set them. Baked as <clip>.v5 for the clips of
# UPRIGHT_CLIPS only (the background bench clips, world/tools/make_background.ts BENCH_CLIPS); the runtime plays
# them for the upright share of the background men (world/src/crowdPosture.ts).
VARIANTS["v5"] = dict(lead="L", stagger=0.10, lean=0.0, crouch=0.0, head_tilt=6.0, head_yaw=0.0, hip=0.01,
                      width=0.02, back=-0.08, turn=0.0)
# per clip set-back of v5 (m), replacing the variant's: the small-part clip reaches down to the parts by his feet, and a
# step in put the heavy bodies' thighs past the bench edge (diag_upright.py front_low 0.45 m at -0.08 against the
# edge 0.381 m ahead), so he works it upright from his own stance
UPRIGHT_BACK = {"place.small_part.h35": 0.02}
# per body, added to the set-back: b2 (the heaviest build) brought his front 0.05-0.08 m past his own variant's (v1 stands
# 0.12 m back) and into the bench and machine boxes ahead (world/tools/check_upright_clear.ts), so he steps in less
UPRIGHT_BODY_BACK = {"b2": 0.08}
PROFILES["up35"] = dict(nat=2.0, cap=5.0, hard=8.0, crouch=0.04, step=0.05, r_soft=0.86, r_hard=0.95)
UPRIGHT_VARIANTS = ("v5",)
# fasten.brace.screw.h35 left out: no brace plays on the 35-in line (D046 item 2, clip_exclusions.json)
UPRIGHT_CLIPS = ("work.generic.h35", "fasten.wrench.h35", "place.small_part.h35")
NO_VARIANT_CLIPS = ("inspect.piston",)   # crowd r35: baked in the body's own variant only
UPRIGHT_HABIT_LEAN = 0.5      # share of the body's habitual lean (BODY_HABIT) kept in the upright variant
# crowd r35: diagnostic only (diag_upright.py sweeps); unset in every build
if os.environ.get("HP_UPRIGHT_EXPT"):
    import json as _json
    _e = _json.loads(os.environ["HP_UPRIGHT_EXPT"])
    VARIANTS["v5"] = dict(VARIANTS["v5"], **_e.get("var", {}))
    PROFILES["up35"] = dict(PROFILES["up35"], **_e.get("prof", {}))
    UPRIGHT_HABIT_LEAN = _e.get("habit", UPRIGHT_HABIT_LEAN)


# Crowd r36 (D196 ruling 2, D204: "deep lean stays missing"): a deep-lean posture variant of the same bench clips. The
# non-scored count reads deep lean on 8 % of bench men and 2 % of machine-shop men (caps_posture_count.md 3.3), but no
# baked variant leaned past 30 deg, so the class played the most-bent rank (about 20-24 deg at the 35 in top). v6
# stands back from the bench (back > 0: feet and pelvis further from the work; root, place and turn unchanged) on
# straighter knees and folds at the hips: the trunk never leans less than the profile's floor (deep35), the head is
# raised against the trunk so the face stays on the work, and the hands keep the clip's targets (IK), so the work
# point and every contact are the clip's own. Values are estimates chosen with world/blender/diag_upright.py --var v6
# on the five bodies (chest lean by the posture_lean.ts measure 35-45 deg, hand-to-target within 2 cm); no photograph
# was used to set them. Baked as <clip>.v6 for DEEP_CLIPS (the background bench clips); the runtime plays them for the
# deep share of the background men (world/src/crowdPosture.ts).
# Sweeps (renders/dev/crowd/r36/deep_measure_try*.json): floor 38 / back 0.16 gave chest lean 46-52 deg; floor 29 / back
# 0.16 gave 42-46 deg with b4's wrench grip 0.041 m off; floor 26 / back 0.10 (shipped) gives 35.0-43.9 deg, every hand
# on its contact (0.0000 m), body front below the top 0.18 m ahead of the root at most (bench edge 0.381 m).
VARIANTS["v6"] = dict(lead="L", stagger=0.18, lean=0.0, crouch=-0.02, head_tilt=-10.0, head_yaw=0.0, hip=0.01,
                      width=0.04, back=0.10, turn=0.0)
PROFILES["deep35"] = dict(floor=26.0, nat=26.0, cap=32.0, hard=40.0, crouch=0.0, step=0.0, r_soft=0.80, r_hard=0.92)
DEEP_VARIANTS = ("v6",)
DEEP_CLIPS = ("work.generic.h35", "fasten.wrench.h35", "place.small_part.h35")
DEEP_HABIT_LEAN = 0.5         # share of the body's habitual lean (BODY_HABIT) kept in the deep variant
# per clip set-back of v6 (m), replacing the variant's
DEEP_BACK = {}
# crowd r36: diagnostic only (diag_upright.py --var v6 sweeps); unset in every build
if os.environ.get("HP_DEEP_EXPT"):
    import json as _json
    _e = _json.loads(os.environ["HP_DEEP_EXPT"])
    VARIANTS["v6"] = dict(VARIANTS["v6"], **_e.get("var", {}))
    PROFILES["deep35"] = dict(PROFILES["deep35"], **_e.get("prof", {}))
    DEEP_BACK = dict(DEEP_BACK, **_e.get("back", {}))


def variant_applies(v, clip_name):
    """Whether posture variant v is baked for this clip (crowd r24: v3 and v4 for the 27 in brace clips only;
    crowd r35: v5 for the upright bench clips only; the inspector's clips, played by two men, none)."""
    if clip_name.startswith(NO_VARIANT_CLIPS):
        return False
    if v in UPRIGHT_VARIANTS:
        return clip_name in UPRIGHT_CLIPS
    if v in DEEP_VARIANTS:
        return clip_name in DEEP_CLIPS
    if v not in BRACE_ONLY_VARIANTS:
        return True
    return clip_name.startswith(BRACE_ONLY_CLIPS) and clip_line(clip_name) == BRACE_ONLY_LINE


BODY_VARIANT = {"b1": "v0", "b2": "v1", "b3": "v2", "b4": "v0", "b5": "v1"}

# Per-body habit (2026-12-10, after the garment block: "stiff, repeated poses"): small personal
# differences of stance width (m, added to the work stance), trunk lean (deg, added to the
# posture profile), head tilt (deg, + = chin down) and head yaw (deg, + = to his left), baked into
# every clip of that body on top of the clip's posture variant, so two men playing the same clip
# and variant still differ. Estimates by eye (R001, R003, R108: the tall man stands wide and
# upright with his head well down, the heavy man wide and upright, the youth narrow and leaning
# in); confidence low. Hands keep their targets (IK); the posture search absorbs the lean.
BODY_HABIT = {
    "b1": dict(width=0.00, lean=0.0, head_tilt=0.0, head_yaw=0.0),
    "b2": dict(width=0.035, lean=-2.5, head_tilt=5.0, head_yaw=3.0),
    "b3": dict(width=0.025, lean=2.5, head_tilt=-3.0, head_yaw=-4.0),
    "b4": dict(width=0.05, lean=-1.5, head_tilt=2.5, head_yaw=-2.0),
    "b5": dict(width=-0.02, lean=3.5, head_tilt=-5.0, head_yaw=5.0),
}


def habit_of(sk):
    return BODY_HABIT.get(sk.bt.get("id"), BODY_HABIT["b1"])


def variant_name(sk):
    """The posture variant in force: sk.variant when a builder sets it (named clip variants
    <clip>.v0-.v2, build_workers.py), else the body's own (BODY_VARIANT)."""
    return getattr(sk, "variant", None) or BODY_VARIANT.get(sk.bt.get("id"), "v0")


def variant_of(sk):
    return VARIANTS[variant_name(sk)]


def posture_profile(name, sk, clip=None):
    if name is None:
        return None
    v = variant_of(sk)
    if variant_name(sk) in UPRIGHT_VARIANTS:
        # crowd r35: the upright variant has its own profile (no line rule; half the body's habitual lean)
        p = dict(PROFILES["up35"])
        for k in ("nat", "cap", "hard"):
            p[k] = max(0.0, p[k] + v["lean"] + UPRIGHT_HABIT_LEAN * habit_of(sk)["lean"])
        p["crouch"] = max(0.0, p["crouch"] + v["crouch"])
        return p
    if variant_name(sk) in DEEP_VARIANTS:
        # crowd r36: the deep variant has its own profile (a lean floor; half the body's habitual lean)
        p = dict(PROFILES["deep35"])
        for k in ("floor", "nat", "cap", "hard"):
            p[k] = max(0.0, p[k] + v["lean"] + DEEP_HABIT_LEAN * habit_of(sk)["lean"])
        p["crouch"] = max(0.0, p["crouch"] + v["crouch"])
        return p
    p = dict(PROFILES[name])
    # crowd r19: the posture rule's lean of an at-line clip (POSTURE_STANCE; 0 for every other clip)
    rl = stance_rule(sk, clip)["lean"] if clip is not None else 0.0
    for k in ("nat", "cap", "hard"):
        p[k] = max(0.0, p[k] + v["lean"] + habit_of(sk)["lean"] + rl)
    p["crouch"] = max(0.0, p["crouch"] + v["crouch"])
    return p


# clips where the man stands at his place on the line; carrying, loading and walking keep the plain
# stance (the held part's path is authored in the line frame)
STAGGER_CLIPS = ("wait.", "fasten.", "place.small_part", "inspect.", "work.", "push.")


# Whole-line turn of the at-line clips by line height (degrees about the vertical, + = towards his
# left): every man of the 22 in State A line stands turned the same way, in echelon, so his
# shoulders take less of the line than square on (an ellipse of half-axes a, b turned by t takes
# 2/sqrt(cos^2 t/a^2 + sin^2 t/b^2) along the line: 0.46 m square, 0.37 m at 30 deg for a 0.23,
# b 0.13). The hands keep their targets (IK). Chosen by measurement (check_workers --neighbours).
# Measured 2026-12-10 (b3 beside b4, lod2, State A 22 in, with the D015 depth stagger; pairs of 144
# interpenetrating): 0 deg 91, +28 deg 90, -28 deg 79, -35 deg 87; shipped (-28 with the two
# square clips below) 73, hands within 3.4 mm of every contact. - = towards his right, i.e.
# downstream, as the men in R001 stand. The place.small_part clips stay square: turned, the right
# hand missed the parts trough by 0.10 m and the magnet board behind him by 0.06 m.
# Crowd r19 (D096 ruling C3, docs/research/hist_r18.md section 1.1): the single turn for every man is replaced by a
# rule by posture. R001 and R108 show the men bent close over the low rail in profile, turned about 25 deg
# downstream, and the men who stand upright and further back seen from the front, square to about 65 deg upstream;
# the two alternate. Here the posture variant carries the role: v0 (square at the stand-off) and v2 (close in,
# leaning over) are the bent men and take LINE_TURN (-25, downstream); v1 (the set-back variant) is the upright man:
# POSTURE_STANCE turns him upstream, sets him further back and takes lean off his posture profile, so that he
# reaches with straighter arms rather than folding at the hips. The place.small_part clips stay square for every
# man (LINE_TURN_SQUARE: turned, the hand missed the trough; 0 is inside the upright range). Estimates, confidence
# low-medium (plates R001 and R108 read by eye, torso angles +- 15 deg); the values inside the D096 ranges were
# chosen with check_workers.py --crowding / --arms / --measure (renders/dev/char/*_r19_*.json). The runtime turns
# nothing: the rule is baked into the clips. Station pitch, layout and simulation parameters unchanged.
# Exception (fallback of the lead's ruling, build/r19/scan_*.json): on the brace clips (bent_on) the upright man is a
# bent man at the rail: the bent men's brace turn, no extra set-back, no lean change (char_clips BRACE_R08 cancel_back keeps
# him at the rail). Set back and turned upstream (35 deg with 0.25 m, 45 deg with 0.19 m, 20 deg with 0.25 m, 0 deg
# with 0.19-0.25 m) his hand missed the brace bolt by 2.9-8.9 cm (tolerance 2 cm); at the rail turned +20 the hands
# reached but he overlapped a neighbour in 85-100 % of pair frames; at the rail turned -25 with the upright lean (-6)
# the right hand missed the brace grip by up to 4.4 cm on b3 and b4 (diag_brace_r08.py).
LINE_TURN = {"h27": float(os.environ.get("LINE_TURN_H27", "-25"))}
# The brace clips keep the r08-r18 turn (-28, inside "about 25 deg"): at -25 for every man the brace pairs overlapped
# in 32-41 % of pair frames against 15-25 % at -28 (check_workers --measure crowding, renders/dev/char/
# measure_r19_after*.json). With bent_on below, the brace stance is then the r18 stance for every man.
LINE_TURN_BY = {"h27": {"fasten.brace": -28.0}}
LINE_TURN_SQUARE = ("place.small_part",)
POSTURE_STANCE = {"h27": {"v1": dict(role="upright", turn=20.0, back=0.13, lean=-6.0, bent_on=("fasten.brace",))}}


def clip_line(name):
    """The line token of a clip name (h27, h35), wherever it stands (a named variant ends in .v0-.v2 after it)."""
    return next((p for p in reversed(name.split(".")) if p in ("h27", "h35")), None)


def stance_rule(sk, clip):
    """The posture rule in force for this man and clip (a Clip or a clip name): role, turn (deg, + = upstream, his
    left), extra set-back (m) and lean (deg, added to the profile). At-line clips (STAGGER_CLIPS) of a line with a
    rule only; else neutral."""
    out = dict(role=None, turn=0.0, back=0.0, lean=0.0)
    name = clip if isinstance(clip, str) else getattr(clip, "name", None)
    if not name or not name.startswith(STAGGER_CLIPS):
        return out
    line = clip_line(name)
    if line not in LINE_TURN:
        return out
    r = POSTURE_STANCE.get(line, {}).get(variant_name(sk))
    if r is not None and name.startswith(tuple(r.get("bent_on") or ())):
        r = None                       # this clip family is worked bent at the rail whatever the variant
    if r is not None:
        out.update({k: v for k, v in r.items() if k not in ("turn_by", "bent_on")})
        # a clip family may take its own turn inside the rule's range (turn_by: name prefix -> deg)
        for pre, tv in (r.get("turn_by") or {}).items():
            if name.startswith(pre):
                out["turn"] = tv
    else:
        out.update(role="bent", turn=LINE_TURN[line])
        for pre, tv in LINE_TURN_BY.get(line, {}).items():
            if name.startswith(pre):
                out["turn"] = tv
    if name.startswith(LINE_TURN_SQUARE):
        out["turn"] = 0.0
    return out


def stagger_back(sk, clip):
    """Total set-back (m) of this man on this clip: the posture variant's D015 back plus the posture rule's."""
    return variant_of(sk)["back"] + stance_rule(sk, clip)["back"]


# Small living motion over the work clips (2026-12-10, crowd pass 7; QA round 06: "a rigid row"): a
# slow weight shift between the feet and a head that drifts a few degrees, a whole number of cycles
# per clip so the loop stays seamless, with a period and phase of the body so neighbours of other
# bodies do not move together. The hands keep their targets (IK); amplitudes are estimates kept
# small enough that every contact stays within the 2 cm check.
LIVE_SHIFT_M = 0.010
LIVE_HEAD_DEG = 3.0
LIVE_PERIOD_S = {"b1": 5.5, "b2": 6.5, "b3": 4.8, "b4": 7.2, "b5": 6.0}
LIVE_PHASE = {"b1": 0.0, "b2": 2.1, "b3": 4.0, "b4": 1.1, "b5": 5.2}
LIVE = {"on": True}   # off while the garments are draped over the working poses (char_garments)


def apply_variant(spec, sk, clip, t=None):
    """Habitual head set and hip of the body's posture variant (work and wait clips only; the
    stance foot is set by the clips themselves through char_clips work_feet), plus the small
    living motion above when the frame time t is given."""
    if clip.posture is None:
        return spec
    v = dict(variant_of(sk))
    if variant_name(sk) in UPRIGHT_VARIANTS and clip is not None:
        for pre, b in UPRIGHT_BACK.items():
            if clip.name.startswith(pre):
                v["back"] = b
        extra = UPRIGHT_BODY_BACK.get(sk.bt.get("id"), 0.0)
        if clip.name.startswith(tuple(UPRIGHT_BACK)):
            extra = min(extra, 0.02)                  # b2 lost the clamp seat (3 cm) from 0.10 m back
        v["back"] = v["back"] + extra
    if variant_name(sk) in DEEP_VARIANTS and clip is not None:
        for pre, b in DEEP_BACK.items():
            if clip.name.startswith(pre):
                v["back"] = b
    s = dict(spec)
    if clip is not None and clip.name.startswith(NO_VARIANT_CLIPS):
        # crowd r35: the inspector clip places his feet itself (steps to the slide, the block and the shelf), so the
        # body's set-back and turn would carry the reach off the slide's end
        v["back"], v["turn"] = 0.0, 0.0
    elif clip is not None and clip.name.startswith(STAGGER_CLIPS):
        # the line token, wherever it stands: a named posture variant ends in .v0-.v2 after it
        # (crowd r08: 'fasten.brace.bolt.h27.v0' took no turn until then, so the named variants
        # played square on the 27-in line beside turned neighbours); crowd r19: turn and set-back by posture
        rule = stance_rule(sk, clip)
        v["turn"] = v["turn"] + rule["turn"]
        v["back"] = v["back"] + rule["back"]
    if (v["back"] or v["turn"]) and clip is not None and clip.name.startswith(STAGGER_CLIPS):
        Rt = Matrix.Rotation(math.radians(v["turn"]), 3, "Z")
        ft = {}
        for side, f in (s.get("feet") or {}).items():
            f = dict(f)
            for key in ("p", "ball"):
                if key in f:
                    q = Rt @ Vector((f[key][0], f[key][1], 0.0))
                    f[key] = (q.x, q.y + v["back"], f[key][2])
            if "yaw" in f:
                f["yaw"] = f["yaw"] + v["turn"]
            ft[side] = f
        if ft:
            s["feet"] = ft
        po = s.get("pelvis", (0.0, 0.0, 0.0))
        pq = Rt @ Vector((po[0], po[1], 0.0))
        s["pelvis"] = (pq.x, pq.y + v["back"], po[2])
        pr = s.get("pelvis_rot", (0.0, 0.0, 0.0))
        s["pelvis_rot"] = (pr[0] + v["turn"], pr[1], pr[2])
    hb = habit_of(sk)
    s["head_tilt"] = s.get("head_tilt", 0.0) + v["head_tilt"] + hb["head_tilt"]
    s["head_yaw_add"] = s.get("head_yaw_add", 0.0) + v["head_yaw"] + hb["head_yaw"]
    s["shift"] = s.get("shift", 0.0) + v["hip"]
    if LIVE["on"] and t is not None and clip.name.startswith(STAGGER_CLIPS) and clip.duration > 0:
        bid = sk.bt["id"]
        n = max(1, round(clip.duration / LIVE_PERIOD_S.get(bid, 6.0)))
        ph = 2 * math.pi * n * t / clip.duration + LIVE_PHASE.get(bid, 0.0)
        s["shift"] += LIVE_SHIFT_M * math.sin(ph)
        s["head_yaw_add"] += LIVE_HEAD_DEG * math.sin(0.5 * ph + 1.3) if n % 2 == 0 else LIVE_HEAD_DEG * math.sin(ph + 1.3)
    return s


# Grip poses: (knuckle flexion, middle-joint flexion, thumb towards the palm, thumb along the
# fingers), degrees. Authored per clip segment and blended (char_clips blend_hand / keys).
GRIPS = {
    "relaxed": (16.0, 26.0, 10.0, 14.0),   # hanging or idle hand: a soft natural curl
    "pinch": (32.0, 52.0, 34.0, 26.0),     # spool, clamp, magnet between thumb and fingers
    "power": (66.0, 82.0, 40.0, 36.0),     # brace head and crank, driver, wrench, gauge, pliers
    "hook": (48.0, 74.0, 12.0, 18.0),      # fingers under a flywheel rim (lifting)
    "flat": (5.0, 6.0, 4.0, 10.0),         # palm on the rim or flywheel face, pushing, steadying
    "rail": (30.0, 46.0, 14.0, 20.0),      # hands resting over a rail pipe
}


def grip_angles(hs):
    if "g" in hs:
        return tuple(hs["g"])
    if "grip" in hs:
        return GRIPS[hs["grip"]]
    c = hs.get("curl", 0.3)
    return (10.0 + 58.0 * c, 18.0 + 66.0 * c, 6.0 + 34.0 * c, 10.0 + 28.0 * c)


class Solver:
    """Builds armature-space bone matrices for a pose specification."""

    def __init__(self, sk):
        self.sk = sk
        H = sk.H
        self.grip_off = {s: Vector((side_sign(s) * 0.024 * H / 1.7, 0.62 * sk.Lp, 0.0)) for s in "LR"}

    def trunk(self, spec, lean):
        sk = self.sk
        P = {}
        P["root"] = Matrix.Identity(4)
        yaw, pitch, roll = spec.get("pelvis_rot", (0, 0, 0))
        pel_pitch = pitch + 0.50 * lean
        trunk_len = 0.30 * sk.H
        po = Vector(spec.get("pelvis", (0, 0, 0)))
        # stooping: the hips go back and down and the knees give (a stiff-legged hinge at one
        # hip angle reads as a mannequin); 'crouch' adds a deliberate knee bend (metres)
        sl = math.sin(math.radians(0.5 * lean))
        drop = spec.get("crouch", 0.0) + 0.045 * sk.H / 1.7 * sl
        # hips go back relative to the way the pelvis faces (yawed when he turns round)
        back = rot_axis((0, 0, 1), yaw) @ Vector((0, 0.24 * trunk_len * sl, 0, 0))
        po = po + Vector((back.x, back.y, -drop))
        # weight shift: pelvis over one leg (+ = towards his left) with a matching roll
        shift = spec.get("shift", 0.0)
        if shift:
            po = po + Vector((shift, 0, -abs(shift) * 0.15))
            roll = roll - shift * 120.0
        Ryaw = rot_axis((0, 0, 1), yaw)
        po_r = po.copy()
        rest_h = sk.rest["hips"]
        R = Ryaw @ rot_axis((1, 0, 0), pel_pitch) @ rot_axis((0, -1, 0), roll)
        hp = rest_h.col[3].xyz + po_r
        M = R @ Matrix.Translation(-rest_h.col[3].xyz) @ rest_h
        M.translation = hp
        P["hips"] = M
        flex = spec.get("flex", 0.0) + 0.50 * lean
        twist = spec.get("twist", 0.0)
        side = spec.get("side", 0.0) + shift * 60.0   # the trunk leans back over the standing leg
        hunch = spec.get("hunch", 0.0) + 0.12 * lean   # rounded upper back when stooping
        for bn, f, hf in (("spine", 0.24, 0.0), ("spine1", 0.34, 0.35), ("chest", 0.42, 0.65)):
            P[bn] = P[PARENT[bn]] @ sk.rest_rel[bn] @ local_rot(flex * f + hunch * hf, twist * f, side * f)
        breath = spec.get("breath", 0.0)
        if breath:
            P["chest"] = P["chest"] @ local_rot(-breath, 0, 0)
        return P

    def clavicles(self, P, spec):
        sk = self.sk
        for s in "LR":
            hs = spec.get("hands", {}).get(s)
            pro, ele = 0.0, 0.0
            if hs is not None:
                base = (P["chest"] @ sk.rest_rel["clavicle_" + s]).col[3].xyz
                d = (Vector(hs["p"]) - base)
                ch = P["chest"]
                fwd = -ch.col[2].xyz * -1  # chest Z axis points to the front
                fwd = ch.col[2].xyz
                up = ch.col[1].xyz
                dn = d.normalized()
                pro = max(0.0, dn.dot(fwd)) * 12.0
                ele = max(-0.2, dn.dot(up)) * 14.0
            sg = side_sign(s)
            # clavicle frame: Y lateral; protraction = rotate about chest up, elevation about chest front
            P["clavicle_" + s] = P["chest"] @ sk.rest_rel["clavicle_" + s] @ \
                Matrix.Rotation(math.radians(sg * ele), 4, "Z") @ Matrix.Rotation(math.radians(pro), 4, "X")
        return P

    def shoulder(self, P, s):
        return (P["clavicle_" + s] @ self.sk.rest_rel["upperarm_" + s]).col[3].xyz

    def grip_point(self, P, s):
        """Grip point of a solved hand (where a held handle or a picked part sits)."""
        return (P["hand_" + s] @ self.grip_off[s].to_4d()).xyz

    def wrist_target(self, s, hs):
        Rh = hand_frame_from(s, hs["y"], thumb=hs.get("z"), palm=hs.get("palm"))
        return Vector(hs["p"]) - Rh @ self.grip_off[s], Rh

    def arms(self, P, spec):
        sk = self.sk
        hands = spec.get("hands", {})
        for s in "LR":
            sg = side_sign(s)
            S = self.shoulder(P, s)
            hs = hands.get(s)
            if hs is None:
                # relaxed: hang beside the thigh
                hp = P["hips"]
                sw = spec.get("swing", {}).get(s, 0.0)
                tgt = hp @ Vector((sg * (0.125 * sk.H * sk.bt["shoulder"] + 0.012 * sk.bt["girth"]),
                                   -0.03 - sw, -0.092 * sk.H + 0.25 * abs(sw) ** 2))
                hs = {"p": tgt, "y": (0, -0.15 - sw * 0.8, -1), "palm": (-sg, 0.1, 0), "grip": "relaxed",
                      "pole": (sg * 0.15, 1.0, -0.2)}
            Wt, Rh = self.wrist_target(s, hs)
            pole_rel = Vector(hs.get("pole", (sg * 0.45, 0.55, -0.5)))
            ch = P["chest"]
            pole = S + (ch.to_3x3() @ sk.rest["chest"].to_3x3().inverted() @ pole_rel)
            a, b = sk.length["upperarm_" + s], sk.length["forearm_" + s]
            E, Wp, reach = two_bone(S, Wt, a, b, pole)
            fdir = (Wp - E).normalized()
            udir = (E - S).normalized()
            zb = fdir - udir * fdir.dot(udir)
            if zb.length < 0.05:
                zb = zb.normalized() * zb.length / 0.05 + (pole - S).normalized() * (1 - zb.length / 0.05) \
                    if zb.length > 1e-6 else (pole - S)
            P["upperarm_" + s] = frame(S, udir, zb)
            hz = Rh.col[2]
            P["forearm_" + s] = frame(E, fdir, hz)
            Mh = Rh.to_4x4()
            Mh.translation = Wp
            P["hand_" + s] = Mh
            self.fingers(P, s, grip_angles(hs))
            self.reach[s] = reach
        return P

    def fingers(self, P, s, g):
        """Finger pose from grip angles (knuckle, middle joint, thumb towards the palm, thumb
        towards the fingers). The finger bones flex about their own Z axis (along the knuckle line),
        towards the palm side (sg * hand X, the convention of hand_frame_from); the thumb is turned in
        armature space about its own base, towards the palm and then along the fingers."""
        sk = self.sk
        sg = side_sign(s)
        mcp, pip, opp, add = g
        P["fingers_" + s] = P["hand_" + s] @ sk.rest_rel["fingers_" + s] @ \
            Matrix.Rotation(math.radians(-sg * mcp), 4, "Z")
        P["fingers2_" + s] = P["fingers_" + s] @ sk.rest_rel["fingers2_" + s] @ \
            Matrix.Rotation(math.radians(-sg * pip), 4, "Z")
        Mt = P["hand_" + s] @ sk.rest_rel["thumb_" + s]
        base = Mt.translation.copy()
        d = Mt.col[1].xyz.normalized()
        palm = (P["hand_" + s].col[0].xyz * sg).normalized()
        along = P["hand_" + s].col[1].xyz.normalized()
        R = Matrix.Identity(3)
        for tgt, ang in ((palm, opp), (along, add)):
            dd = (R @ d)
            ax = dd.cross(tgt)
            if ax.length > 1e-6 and abs(ang) > 1e-3:
                R = Matrix.Rotation(math.radians(ang), 3, ax.normalized()) @ R
        M = R.to_4x4() @ Matrix.Translation(-base) @ Mt
        M.translation = base
        P["thumb_" + s] = M

    def legs(self, P, spec):
        sk = self.sk
        feet = spec.get("feet", {})
        for s in "LR":
            sg = side_sign(s)
            Hj = (P["hips"] @ sk.rest_rel["thigh_" + s]).col[3].xyz
            fs = feet.get(s, {})
            ank_rest = sk.bones["foot_" + s][0]
            ball_rest = sk.bones["toe_" + s][0]
            tip_rest = sk.bones["toe_" + s][1]
            yaw = fs.get("yaw", sg * 6.0)
            Ry = rot_axis((0, 0, 1), yaw)
            heel = fs.get("heel", 0.0)  # heel lift (deg), rotates the foot about the ball
            toe = fs.get("toe", 0.0)
            fwd_dir = Ry @ Vector((0, -1, 0))
            lat = Ry @ Vector((1, 0, 0))
            off_ball = Ry @ (ball_rest - ank_rest)
            Rheel = Matrix.Rotation(math.radians(-heel), 4, lat)
            if "ball" in fs:  # foot placed by the ball of the foot (toe-off): the ankle rises
                A = Vector(fs["ball"]) - (Rheel @ off_ball)
            else:
                A = Vector(fs.get("p", (ank_rest.x, ank_rest.y, ank_rest.z)))
            ball = A + (Rheel @ off_ball)
            pole = Hj + Ry @ Vector((sg * 0.12, -1.0, 0.0))
            a, b = sk.length["thigh_" + s], sk.length["shin_" + s]
            K, Ap, _ = two_bone(Hj, A, a, b, pole)
            P["thigh_" + s] = frame(Hj, K - Hj, fwd_dir)
            P["shin_" + s] = frame(K, Ap - K, fwd_dir)
            ball = Ap + (Rheel @ off_ball)
            P["foot_" + s] = frame(Ap, ball - Ap, Rheel @ Vector((0, 0, 1)))
            tdir = Ry @ (tip_rest - ball_rest)
            Rt = Matrix.Rotation(math.radians(toe), 4, lat)
            P["toe_" + s] = frame(ball, Rt @ tdir, Rt @ Vector((0, 0, 1)))
        return P

    def head(self, P, spec):
        sk = self.sk
        look = spec.get("look")
        P["neck"] = P["chest"] @ sk.rest_rel["neck"]
        nb = P["neck"]
        if look is not None:
            eye = (nb @ sk.rest_rel["head"]).col[3].xyz + nb.col[1].xyz * 0.09 * sk.H
            d = Vector(look) - eye
            Rc = nb.to_3x3()
            dl = Rc.inverted() @ d  # local: X left, Y up, Z front
            yaw = math.degrees(math.atan2(dl.x, dl.z))
            pitch = math.degrees(math.atan2(-dl.y, math.hypot(dl.x, dl.z)))
            yaw = max(-70, min(70, yaw))
            # crowd r26: a clip may hold the head higher than the rig's limit (spec "neck_max", deg; the brace)
            pitch = max(-35, min(spec.get("neck_max") or NECK_FLEX_MAX, pitch))
        else:
            yaw, pitch = spec.get("head_yaw", 0.0), spec.get("head_pitch", 0.0)
        # the face turns down at most FACE_DOWN_MAX below the horizontal, the chest's own tilt
        # included; the eyes do the rest (a man leaning over the work does not drop his head too)
        chest_down = math.degrees(math.asin(max(-1.0, min(1.0, -P["chest"].col[2].xyz.normalized().z))))
        pitch = min(pitch, max(0.0, (spec.get("face_down_max") or FACE_DOWN_MAX) - chest_down)) + spec.get("head_pitch_add", 0.0)
        yaw += spec.get("head_yaw_add", 0.0)
        P["neck"] = P["chest"] @ sk.rest_rel["neck"] @ local_rot(0.4 * pitch, 0.4 * yaw, 0)
        P["head"] = P["neck"] @ sk.rest_rel["head"] @ local_rot(0.6 * pitch, 0.6 * yaw, spec.get("head_tilt", 0.0))
        return P

    def solve(self, spec, lean=None):
        self.reach = {}
        lean = spec.get("lean", 0.0) if lean is None else lean
        P = self.trunk(spec, lean)
        P = self.clavicles(P, spec)
        P = self.head(P, spec)
        P = self.arms(P, spec)
        P = self.legs(P, spec)
        if spec.get("prop") is not None:
            P["prop"] = spec["prop"].copy()
        elif spec.get("prop_attach"):
            s = spec["prop_attach"]
            P["prop"] = P["hand_" + s] @ Matrix.Translation(self.grip_off[s]) @ \
                spec.get("prop_local", Matrix.Identity(4))
        else:
            P["prop"] = Matrix.Identity(4)
        return P

    # ------------------------------------------------------------- stance search
    def work_hands(self, spec):
        """Wrist targets of the hands that are at work (not hanging, on the hips or wiping)."""
        return {s: self.wrist_target(s, hs)[0] for s, hs in spec.get("hands", {}).items()
                if hs is not None and not hs.get("free")}

    def work_dir(self, spec):
        """Horizontal unit direction from the feet origin (or the pelvis offset) to the working hands."""
        wts = self.work_hands(spec)
        if not wts:
            return None
        c = sum(wts.values(), Vector((0, 0, 0))) / len(wts)
        po = Vector(spec.get("pelvis", (0, 0, 0)))
        v = Vector((c.x - po.x, c.y - po.y, 0.0))
        return v.normalized() if v.length > 0.05 else None

    def high_hands(self, spec):
        """Working hands whose target is near or above shoulder height (a brace head on the 35-in
        line for a short man): for those the knees do not give and the arm may straighten."""
        zs = self.sk.bones["upperarm_L"][0].z - 0.12
        return {s for s, W in self.work_hands(spec).items() if W.z > zs}

    def stance(self, spec, prof, e, d):
        """Spec and lean at effort e on the posture path of a profile (see posture_path):
        knees given ('crouch'), the pelvis carried towards the work and the lead foot stepped in."""
        lean, crouch, step, r = posture_path(prof, e)
        if self.high_hands(spec):
            crouch = 0.0
        s2 = dict(spec)
        s2["crouch"] = spec.get("crouch", 0.0) + crouch
        if d is not None and step > 1e-5:
            po = Vector(spec.get("pelvis", (0, 0, 0)))
            s2["pelvis"] = tuple(po + d * step)
            feet = {k: dict(v) for k, v in spec.get("feet", {}).items()}
            if feet:
                # the foot further along the work direction is the lead: it steps in, the other
                # follows a little; feet that are lifted (stepping already) keep their own motion
                lead = max(feet, key=lambda k: Vector(feet[k].get("p", feet[k].get("ball", (0, 0, 0)))).dot(d))
                for k, f in feet.items():
                    amt = step * (1.35 if k == lead else 0.25)
                    for key in ("p", "ball"):
                        if key in f:
                            q = Vector(f[key])
                            f[key] = (q.x + d.x * amt, q.y + d.y * amt, q.z)
                s2["feet"] = feet
        return s2, lean, r

    def excess(self, spec, prof, e, d, wts, high=()):
        s2, lean, r = self.stance(spec, prof, e, d)
        P = self.clavicles(self.trunk(s2, lean), s2)
        out = -1.0
        for s, W in wts.items():
            S = self.shoulder(P, s)
            rr = max(r, 0.985) if s in high else r
            out = max(out, (W - S).length - rr * (self.sk.length["upperarm_" + s] + self.sk.length["forearm_" + s]))
        return out

    def effort(self, spec, prof):
        """Least effort on the profile's posture path at which every working hand is within the
        bent-elbow reach of that stage; past the end of the path, the effort that comes closest."""
        wts = self.work_hands(spec)
        if not wts:
            return 0.0
        d = self.work_dir(spec)
        hi_ = self.high_hands(spec)
        top = POSTURE_STAGES
        # coarse scan, then refine inside the first reaching interval
        prev = 0.0
        x0 = self.excess(spec, prof, 0.0, d, wts, hi_)
        if x0 <= 0:
            return 0.0
        best, best_e = 0.0, x0
        e = 0.25
        while e <= top + 1e-9:
            x = self.excess(spec, prof, e, d, wts, hi_)
            if x <= 0:
                lo, hi = prev, e
                for _ in range(5):
                    mid = 0.5 * (lo + hi)
                    if self.excess(spec, prof, mid, d, wts, hi_) <= 0:
                        hi = mid
                    else:
                        lo = mid
                return hi
            if best_e is None or x < best_e - 1e-4:
                best, best_e = e, x
            prev = e
            e += 0.25
        return best
