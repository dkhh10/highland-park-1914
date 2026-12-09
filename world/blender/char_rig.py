"""Procedural 1913/14 factory worker: body types, skeleton, mesh, skin weights, pose solver.

Pure Python + mathutils + numpy (runs inside Blender's Python; no bpy needed here), so the
same code produces the near-camera skinned glb, the far-crowd vertex animation textures and
the preview renders. Everything is generated from the tables below; nothing is scanned,
downloaded or captured (rights are clean by construction). When the MakeHuman CC0 data is
present (assets/char/src/makehuman, see char_mh.py) the skeleton joints come from the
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
PIECES = ["body", "face_detail", "cuff_roll", "apron_long", "apron_half", "waistcoat",
          "overall_bib", "jacket_hem", "cap_flat", "cap_knit", "hat_bowler", "moustache"]
PC = {n: i for i, n in enumerate(PIECES)}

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
BONE_ORDER = ["root", "hips", "spine", "spine1", "chest", "neck", "head",
              "clavicle_L", "upperarm_L", "forearm_L", "hand_L", "fingers_L", "thumb_L",
              "clavicle_R", "upperarm_R", "forearm_R", "hand_R", "fingers_R", "thumb_R",
              "thigh_L", "shin_L", "foot_L", "toe_L",
              "thigh_R", "shin_R", "foot_R", "toe_R", "prop"]
PARENT = {"root": None, "hips": "root", "spine": "hips", "spine1": "spine", "chest": "spine1",
          "neck": "chest", "head": "neck", "prop": "root"}
for s in "LR":
    PARENT.update({"clavicle_" + s: "chest", "upperarm_" + s: "clavicle_" + s,
                   "forearm_" + s: "upperarm_" + s, "hand_" + s: "forearm_" + s,
                   "fingers_" + s: "hand_" + s, "thumb_" + s: "hand_" + s,
                   "thigh_" + s: "hips", "shin_" + s: "thigh_" + s, "foot_" + s: "shin_" + s,
                   "toe_" + s: "foot_" + s})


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
    return Body(sk, lod).arrays()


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
            b["upperarm_" + s] = (sho, el, FRONT)
            b["forearm_" + s] = (el, wr, FRONT)
            b["hand_" + s] = (wr, kn, FRONT)
            b["fingers_" + s] = (kn, tip, FRONT)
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
            self.Lfi = (b["fingers_L"][1] - b["fingers_L"][0]).length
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
        for k in range(n):
            k2 = (k + 1) % n
            if end != reverse:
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
        self.strap(PC["apron_long"], R["apron"], 0.050, 0.755)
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
        # --- headwear and moustache
        self.cap_flat()
        self.cap_knit()
        self.hat_bowler()
        self.moustache()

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

    def strap(self, piece, region, x_half_H, z_top_H, width=0.016):
        """Two straps from the top corners of a front panel over the shoulders to the back."""
        H, geo = self.sk.H, self.geo
        for sg in (1, -1):
            pts = []
            x = sg * x_half_H * H
            for zH, yoff in ((z_top_H, None), (0.796, None), (0.811, 0.0), (0.800, 1.0), (0.760, 1.0)):
                rx, ry, yc, e = self.torso_row(zH)
                if yoff is None:
                    p = self.front_surface(x, zH * H, 0.008)
                elif yoff == 0.0:
                    p = vec(sg * (x_half_H + 0.008) * H, yc * H, zH * H + 0.010)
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

    def cap_flat(self):
        """Eight-piece flat cap (R001): a full, soft crown pulled forward with a short peak."""
        nh, hb, H = self.head_frame()
        top = self.hz(0.159)
        c = vec(0, nh.y - 0.006 * H, top - 0.040 * H * hb)
        R0 = 0.050 * H * hb
        prof = [(R0 * 0.98, -0.002 * H), (R0 * 1.10, 0.012 * H), (R0 * 1.14, 0.024 * H),
                (R0 * 1.02, 0.034 * H), (R0 * 0.65, 0.041 * H), (R0 * 0.05, 0.044 * H)]
        self.lathe_piece(prof, c, 1.0, 1.12, lambda i: R["cap"] if i else R["cap_band"], PC["cap_flat"],
                         tilt=math.radians(-9))
        # peak: a curved half-disc in front
        geo = self.geo
        w = {"head": 1.0}
        nseg = max(4, self.res["piece"] // 3)
        inner, outer = [], []
        for k in range(nseg + 1):
            a = math.pi * (0.12 + 0.76 * k / nseg)
            ci, si = math.cos(a), math.sin(a)
            pi_ = c + vec(R0 * 0.95 * ci, -R0 * 1.06 * si, 0.002 * H)
            po = c + vec(R0 * 1.05 * ci, -R0 * 1.06 * si - 0.040 * H * si, -0.004 * H - 0.004 * H * si)
            inner.append(geo.vert(pi_, w, R["cap"], PC["cap_flat"]))
            outer.append(geo.vert(po, w, R["cap"], PC["cap_flat"]))
        for k in range(nseg):
            geo.quad(inner[k], outer[k], outer[k + 1], inner[k + 1])
            geo.quad(inner[k], inner[k + 1], outer[k + 1], outer[k])

    def cap_knit(self):
        """Knitted cap (R001 foreground): a tall soft dome with a turned-up band."""
        nh, hb, H = self.head_frame()
        top = self.hz(0.159)
        c = vec(0, nh.y + 0.000 * H, top - 0.052 * H * hb)
        R0 = 0.049 * H * hb
        prof = [(R0 * 1.00, -0.004 * H), (R0 * 1.06, 0.010 * H), (R0 * 1.02, 0.018 * H),
                (R0 * 1.00, 0.040 * H), (R0 * 0.80, 0.060 * H), (R0 * 0.40, 0.072 * H), (R0 * 0.05, 0.074 * H)]
        self.lathe_piece(prof, c, 1.0, 1.10, lambda i: R["cap_band"] if i < 3 else R["cap"], PC["cap_knit"],
                         tilt=math.radians(6))

    def hat_bowler(self):
        """Bowler (derby): rounded crown and a narrow brim curled at the sides (R053)."""
        nh, hb, H = self.head_frame()
        top = self.hz(0.159)
        c = vec(0, nh.y, top - 0.030 * H * hb)
        R0 = 0.048 * H * hb
        prof = [(R0 * 1.55, 0.004 * H), (R0 * 1.45, -0.002 * H), (R0 * 1.02, 0.000 * H),
                (R0 * 1.00, 0.004 * H), (R0 * 1.02, 0.030 * H), (R0 * 0.92, 0.052 * H),
                (R0 * 0.55, 0.066 * H), (R0 * 0.05, 0.069 * H)]
        self.lathe_piece(prof, c, 1.0, 1.13, lambda i: R["cap_band"] if i in (2, 3) else R["cap"], PC["hat_bowler"])

    def moustache(self):
        nh, hb, H = self.head_frame()
        geo = self.geo
        w = {"head": 1.0}
        front_y = nh.y + (-0.010 - 0.055) * H * hb
        z = self.hz(0.077)
        nseg = 4 if self.res["detail"] else 2
        top, bot = [], []
        for k in range(nseg + 1):
            t = -1 + 2 * k / nseg
            x = t * 0.024 * H
            y = front_y + 0.010 * H * t * t - 0.004 * H
            droop = 0.006 * H * t * t
            top.append(geo.vert(vec(x, y, z + 0.004 * H - droop), w, R["moustache"], PC["moustache"]))
            bot.append(geo.vert(vec(x, y - 0.003 * H, z - 0.004 * H - droop * 1.3), w, R["moustache"], PC["moustache"]))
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
                hs = {"p": tgt, "y": (0, -0.15 - sw * 0.8, -1), "palm": (-sg, 0.1, 0), "curl": 0.35,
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
            curl = hs.get("curl", 0.3)
            P["fingers_" + s] = Mh @ sk.rest_inv["hand_" + s] @ sk.rest["fingers_" + s] @ \
                Matrix.Rotation(math.radians(-sg * 85 * curl), 4, "Z")
            # rest_rel of fingers relative to the hand frame, then the curl
            P["fingers_" + s] = P["hand_" + s] @ sk.rest_rel["fingers_" + s] @ \
                Matrix.Rotation(math.radians(-sg * 85 * curl), 4, "Z")
            P["thumb_" + s] = P["hand_" + s] @ sk.rest_rel["thumb_" + s] @ \
                Matrix.Rotation(math.radians(30 * curl), 4, "X")
            self.reach[s] = reach
        return P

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
            pitch = max(-35, min(55, pitch))
        else:
            yaw, pitch = spec.get("head_yaw", 0.0), spec.get("head_pitch", 0.0)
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

    def reach_shift(self, spec, lean, limit=0.965, max_shift=0.16):
        """Horizontal hip shift (feet planted) that brings a hand target still out of reach at
        this stoop within reach: men lean their hips into the bench rather than overreach."""
        hands = spec.get("hands", {})
        wts = {s: self.wrist_target(s, hs)[0] for s, hs in hands.items() if hs is not None}
        if not wts:
            return Vector((0, 0, 0))
        P = self.clavicles(self.trunk(spec, lean), spec)
        best = Vector((0, 0, 0))
        for s, W in wts.items():
            S = self.shoulder(P, s)
            v = W - S
            e = v.length - limit * (self.sk.length["upperarm_" + s] + self.sk.length["forearm_" + s])
            hv = Vector((v.x, v.y, 0.0))
            if e <= 0 or hv.length < 1e-6:
                continue
            frac = max(0.5, hv.length / v.length)
            sh = hv.normalized() * min(max_shift, 1.15 * e / frac)
            if sh.length > best.length:
                best = sh
        return best

    def needed_lean(self, spec, limit=0.965, max_lean=80.0):
        """Smallest extra trunk flexion (deg) that puts every hand target within reach.
        Stops early when bending further does not bring the hands closer."""
        hands = spec.get("hands", {})
        wts = {s: self.wrist_target(s, hs)[0] for s, hs in hands.items() if hs is not None}
        if not wts:
            return 0.0
        sk = self.sk

        def excess(lean):
            P = self.trunk(spec, lean)
            P = self.clavicles(P, spec)
            e = -1.0
            for s, W in wts.items():
                S = self.shoulder(P, s)
                e = max(e, (W - S).length - limit * (sk.length["upperarm_" + s] + sk.length["forearm_" + s]))
            return e
        # scan the whole range (an early stop on a local plateau left hands short on turned bodies);
        # first lean that reaches, else the lean that comes closest
        best, best_e = 0.0, None
        lean = 0.0
        while lean <= max_lean + 1e-6:
            e = excess(lean)
            if e <= 0:
                return lean
            if best_e is None or e < best_e - 1e-4:
                best, best_e = lean, e
            lean += 2.0
        return best
