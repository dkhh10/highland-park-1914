"""
Headless Blender build of the slice-1 environment (machine shop, south-east sawtooth block and
surroundings) and of the line shafting (mach.shafting.*). Reproducible: geometry is generated
from numbers read from world/layout/plant.json (structure.bldg.shop etc.) and placed from
assets/env/src/env_instances.json (written by world/tools/expand_instances.ts).

Run from the repository root:
    npx tsx world/tools/expand_instances.ts
    blender -b --factory-startup -P world/blender/build_env.py -- [--no-render] [--engine eevee|cycles] [--samples N] [--only R001,R004]
    npx tsx world/tools/pack_env.ts

Outputs:
    assets/env/src/<assetId>.glb, assets/mach/src/<assetId>.glb   raw exports (git-ignored; packed by pack_env.ts)
    renders/dev/env/*.png          verification renders and side-by-sides with the photos; the
                                   matched-camera views load the magneto line from
                                   world/layout/magneto_<state>.json and the shipped
                                   assets/mach, assets/part, assets/prop files (render_line.py)

Units: geometry is written in plant feet (local asset frame: +X east, +Y north, +Z up) and
converted to metres here; the glTF exporter turns Blender Z-up into glTF Y-up, which gives
exactly world_scene.md §2 (x = X, y = Z, z = -Y).
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

FT = 0.3048
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = os.getcwd()
RAW_DIR = os.path.join(ROOT, "assets/env/src")
RAW_DIR_MACH = os.path.join(ROOT, "assets/mach/src")
RENDER_DIR = os.path.join(ROOT, "renders/dev/env")
DO_RENDER = "--no-render" not in ARGS
ENGINE = ARGS[ARGS.index("--engine") + 1] if "--engine" in ARGS else "cycles"
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 24
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None

PLANT = json.load(open(os.path.join(ROOT, "world/layout/plant.json")))
SHOP = PLANT["structure"]["bldg.shop"]


def ft(v):
    if isinstance(v, (int, float)):
        return float(v)
    return float(v.get("ft", 0)) + float(v.get("in", 0)) / 12.0


# ---- structural numbers (from plant.json; see provenance there) -------------------------
ROOF = SHOP["roof"]
PITCH = ft(ROOF["toothPitch"])                       # 20 ft
VALLEY = ft(ROOF["valleyHeight"])                    # 13 ft (gutter line)
RIDGE_Z = ft(ROOF["ridgeHeight"])                    # 20 ft
RISE = RIDGE_Z - VALLEY                              # 7 ft
GLAZE_DEG = ROOF["glazingSlope"]["deg"]              # 70 deg
PANE_W = ft(ROOF["glazing"]["paneWidth"])            # 20 in
PANE_H = ft(ROOF["glazing"]["paneHeight"])           # 24 in
COL_D = ft(SHOP["column"]["diameter"])               # 8 in
BRACE_LEG = ft(SHOP["column"]["kneeBrace"]["leg"])   # 3 ft
BRACE_SEC = ft(SHOP["column"]["kneeBrace"]["section"])  # 3 in
G_UNDER = ft(SHOP["girder"]["underside"])            # 10 ft
G_DEPTH = ft(SHOP["girder"]["depth"])                # 18 in
G_FLANGE = ft(SHOP["girder"]["flangeWidth"])         # 7 in
G_TOP = G_UNDER + G_DEPTH                            # 11.5 ft
VB_DEPTH = ft(SHOP["valleyBeam"]["depth"])           # 10 in
SH = SHOP["lineShafting"]["layout"]
SHAFT_Z = ft(SH["shaftHeight"])                      # 9 ft
SHAFT_R = ft(SH["shaftDiameter"]) / 2                # 2 7/16 in shaft
HANGER_STEP = ft(SH["hangerSpacing"])                # 10 ft
BELT_W = ft(SH["beltWidth"])                         # 3 in
LAMP_D = ft(SHOP["lighting"]["diameter"])            # 18 in
LAMP_BOTTOM = ft(SHOP["lighting"]["bottomHeight"])   # 8 ft
TARP_BOTTOM = ft(SHOP["tarpaulins"]["bottomHeight"])  # 6.5 ft
TARP_W = ft(SHOP["tarpaulins"]["width"])             # 20 ft
MARK = SHOP["markings"]["band"]
MARK_Z0 = ft(MARK["bottom"])                         # 6 ft
MARK_H = ft(MARK["height"])                          # 1.5 ft
CW = PLANT["structure"]["bldg.craneway1"]
CW_RAIL = ft(CW["craneRailHeight"])                  # 30 ft
CW_EAVES = ft(CW["eavesHeight"])                     # 42 ft
CW_RIDGE = ft(CW["ridgeHeight"])                     # 52 ft
CW_WIDTH = 56.0                                      # = CRANEWAY_WIDTH_FT in instances.ts
RIDGE_Y = PITCH - RISE / math.tan(math.radians(GLAZE_DEG))
BLOCKS = {b["id"]: b for b in SHOP["blocks"]}


def bld(i):
    return next(b for b in PLANT["buildings"] if b["id"] == i)["footprint"]


# ---- materials (first pass; the lighting and materials agent refines) -------------------
# name: (base colour linear RGB, roughness, metallic, alpha, double-sided)
# Double-sided only for open sheet surfaces (glass, cloth): world_scene.md §12.
MATS = {
    "mat.env.wood_plank": ((0.20, 0.135, 0.08), 0.75, 0.0, 1.0, False),
    "mat.env.wood_block": ((0.16, 0.11, 0.07), 0.85, 0.0, 1.0, False),
    "mat.env.steel_dark": ((0.075, 0.075, 0.07), 0.55, 0.0, 1.0, False),
    "mat.env.deck_paint": ((0.58, 0.57, 0.53), 0.85, 0.0, 1.0, False),
    "mat.env.roofing": ((0.04, 0.04, 0.04), 0.95, 0.0, 1.0, False),
    "mat.env.glass_wired": ((0.80, 0.83, 0.80), 0.35, 0.0, 0.45, True),
    "mat.env.glass_window": ((0.70, 0.75, 0.75), 0.10, 0.0, 0.25, True),
    "mat.env.brick": ((0.30, 0.13, 0.085), 0.85, 0.0, 1.0, False),
    "mat.env.concrete": ((0.48, 0.46, 0.42), 0.90, 0.0, 1.0, False),
    "mat.env.interior_dark": ((0.02, 0.02, 0.02), 1.0, 0.0, 1.0, False),
    "mat.env.steel_rail": ((0.18, 0.17, 0.16), 0.45, 0.6, 1.0, False),
    "mat.env.paint_white": ((0.70, 0.69, 0.64), 0.8, 0.0, 1.0, False),
    "mat.env.enamel_dome": ((0.62, 0.62, 0.58), 0.3, 0.0, 1.0, False),
    "mat.env.lamp_glass": ((0.85, 0.82, 0.70), 0.2, 0.0, 1.0, False),
    "mat.env.cord": ((0.03, 0.03, 0.03), 0.8, 0.0, 1.0, False),
    "mat.env.canvas": ((0.42, 0.40, 0.34), 0.95, 0.0, 1.0, True),
    "mat.mach.steel_shaft": ((0.25, 0.24, 0.22), 0.4, 0.8, 1.0, False),
    "mat.mach.iron_cast": ((0.09, 0.09, 0.085), 0.6, 0.2, 1.0, False),
    "mat.mach.belt_leather": ((0.12, 0.07, 0.04), 0.7, 0.0, 1.0, False),
}


def make_materials():
    out = {}
    for name, (col, rough, metal, alpha, double) in MATS.items():
        m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        try:
            m.use_nodes = True
        except Exception:
            pass
        bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*col, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        bsdf.inputs["Alpha"].default_value = alpha
        m.diffuse_color = (*col, alpha)
        # glTF doubleSided follows use_backface_culling
        m.use_backface_culling = not double
        if alpha < 1.0:
            try:
                m.surface_render_method = "BLENDED"
            except Exception:
                m.blend_method = "BLEND"
        out[name] = m
    return out


# ---- mesh builder (feet) ----------------------------------------------------------------
class MB:
    def __init__(self):
        self.v = []
        self.f = []  # (indices, material name)

    def face(self, pts, mat):
        i0 = len(self.v)
        self.v.extend(Vector(p) for p in pts)
        self.f.append((list(range(i0, i0 + len(pts))), mat))

    def box(self, x0, x1, y0, y1, z0, z1, mat, top=None, skip=()):
        x0, x1 = min(x0, x1), max(x0, x1)
        y0, y1 = min(y0, y1), max(y0, y1)
        z0, z1 = min(z0, z1), max(z0, z1)
        P = lambda a, b, c: (a, b, c)
        faces = {
            "-z": [P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0)],
            "+z": [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)],
            "-y": [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)],
            "+y": [P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1)],
            "-x": [P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1)],
            "+x": [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)],
        }
        for k, pts in faces.items():
            if k in skip:
                continue
            self.face(pts, top if (k == "+z" and top) else mat)

    def beam(self, p0, p1, w, h, mat, up=(0, 0, 1)):
        """Box of cross-section w (side) x h (up) from p0 to p1."""
        a = Vector(p1) - Vector(p0)
        L = a.length
        a.normalize()
        upv = Vector(up)
        if abs(a.dot(upv)) > 0.99:
            upv = Vector((0, 1, 0)) if abs(a.y) < 0.9 else Vector((1, 0, 0))
        s = a.cross(upv).normalized()
        u = s.cross(a).normalized()
        c = []
        for t in (0, L):
            base = Vector(p0) + a * t
            c.append([base + s * sx * w / 2 + u * sy * h / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        b, e = c
        self.face([b[3], b[2], b[1], b[0]], mat)
        self.face([e[0], e[1], e[2], e[3]], mat)
        for i in range(4):
            j = (i + 1) % 4
            self.face([b[i], b[j], e[j], e[i]], mat)

    def cyl(self, cx, cy, z0, z1, r, n, mat):
        ring = lambda z: [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n), z) for k in range(n)]
        lo, hi = ring(z0), ring(z1)
        for k in range(n):
            j = (k + 1) % n
            self.face([lo[k], lo[j], hi[j], hi[k]], mat)
        self.face(list(reversed(lo)), mat)
        self.face(hi, mat)

    def prism_x(self, prof, x0, x1, mats):
        """Extrude a closed YZ profile (counter-clockwise seen from +X) from x0 to x1.
        mats: one material per profile edge, plus caps use mats[0]."""
        n = len(prof)
        for i in range(n):
            j = (i + 1) % n
            (y0, z0), (y1, z1) = prof[i], prof[j]
            # (pass one wound these inward; reversed so the closed prism faces outward)
            self.face([(x0, y1, z1), (x1, y1, z1), (x1, y0, z0), (x0, y0, z0)], mats[i])
        self.face([(x0, y, z) for (y, z) in reversed(prof)], mats[-1])
        self.face([(x1, y, z) for (y, z) in prof], mats[-1])

    def prism_y(self, prof, y0, y1, mats):
        """Extrude a closed XZ profile (counter-clockwise seen from -Y) from y0 to y1."""
        n = len(prof)
        for i in range(n):
            j = (i + 1) % n
            (xa, za), (xb, zb) = prof[i], prof[j]
            self.face([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)][::-1], mats[i])
        self.face([(x, y0, z) for (x, z) in prof], mats[-1])
        self.face([(x, y1, z) for (x, z) in reversed(prof)], mats[-1])

    def tris(self):
        return sum(len(ix) - 2 for ix, _ in self.f)


def to_object(mb, name, mats, lightmap=True):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new(v * FT) for v in mb.v]
    names = list(dict.fromkeys(m for _, m in mb.f))
    for nm in names:
        me.materials.append(mats[nm])
    for ix, m in mb.f:
        try:
            f = bm.faces.new([verts[i] for i in ix])
        except ValueError:
            continue
        f.material_index = names.index(m)
    bm.normal_update()
    # UV0: box projection in metres (tiling materials, 1 UV unit = 1 m)
    uv0 = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for lp in f.loops:
            co = lp.vert.co
            if ax == 0:
                lp[uv0].uv = (co.y * (1 if n.x > 0 else -1), co.z)
            elif ax == 1:
                lp[uv0].uv = (co.x * (-1 if n.y > 0 else 1), co.z)
            else:
                lp[uv0].uv = (co.x, co.y * (1 if n.z > 0 else -1))
    bm.loops.layers.uv.new("Lightmap")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if lightmap:
        lightmap_unwrap(ob)
    return ob


def lightmap_unwrap(ob):
    """TEXCOORD_1: non-overlapping islands with margin, for baked lightmaps."""
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    ob.data.uv_layers.active = ob.data.uv_layers["Lightmap"]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    ob.data.uv_layers.active = ob.data.uv_layers["UVMap"]
    ob.data.uv_layers["UVMap"].active_render = True
    ob.select_set(False)


# ---- extra primitives -------------------------------------------------------------------
def _frame(p0, p1):
    a = Vector(p1) - Vector(p0)
    L = a.length
    a.normalize()
    ref = Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))
    s = a.cross(ref).normalized()
    u = s.cross(a).normalized()
    return a, s, u, L


def cyl_axis(mb, p0, p1, r, n, mat, caps=True):
    """Closed cylinder of radius r from p0 to p1 (outward normals)."""
    a, s, u, L = _frame(p0, p1)
    P0, P1 = Vector(p0), Vector(p1)
    ring = lambda c: [c + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
    lo, hi = ring(P0), ring(P1)
    for k in range(n):
        j = (k + 1) % n
        mb.face([lo[k], lo[j], hi[j], hi[k]][::-1] if _cw(a, s, u) else [lo[k], lo[j], hi[j], hi[k]], mat)
    if caps:
        mb.face(lo if _cw(a, s, u) else list(reversed(lo)), mat)
        mb.face(list(reversed(hi)) if _cw(a, s, u) else hi, mat)


def _cw(a, s, u):
    # ring runs s -> u; outward normal of side faces is (t x a) with t the ring tangent; for
    # a right-handed (s, u, a) frame the face order lo k, lo j, hi j is outward.
    return s.cross(u).dot(a) < 0


def tube(mb, p0, p1, ro, ri, n, mat):
    """Closed annular tube (pulley rim, band): outer and inner walls and two annulus ends."""
    a, s, u, L = _frame(p0, p1)
    P0, P1 = Vector(p0), Vector(p1)
    flip = _cw(a, s, u)
    ring = lambda c, r: [c + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
    o0, o1, i0, i1 = ring(P0, ro), ring(P1, ro), ring(P0, ri), ring(P1, ri)
    for k in range(n):
        j = (k + 1) % n
        q = [o0[k], o0[j], o1[j], o1[k]]
        mb.face(q[::-1] if flip else q, mat)                       # outer wall
        q = [i0[k], i0[j], i1[j], i1[k]]
        mb.face(q if flip else q[::-1], mat)                       # inner wall (faces the axis)
        q = [o0[k], i0[k], i0[j], o0[j]]
        mb.face(q[::-1] if flip else q, mat)                       # end at p0
        q = [o1[k], o1[j], i1[j], i1[k]]
        mb.face(q[::-1] if flip else q, mat)                       # end at p1


# ---- asset geometry (local frames documented per asset) ---------------------------------
def column(lod):
    """env.shop.column: origin at the base centre on the floor. Slender round pipe column to
    the girder top, base and cap plates, knee braces to the girder underside on both sides
    along local X (the instance turns X onto the girder direction)."""
    mb = MB()
    r = COL_D / 2
    n = {0: 12, 1: 8, 2: 4}[lod]
    S = "mat.env.steel_dark"
    if lod < 2:
        mb.box(-0.6, 0.6, -0.6, 0.6, 0, 0.06, S, skip=("-z",))
        mb.box(-0.45, 0.45, -0.45, 0.45, G_UNDER - 0.06, G_UNDER, S)
        mb.cyl(0, 0, 0.06, G_UNDER - 0.06, r, n, S)
    else:
        mb.box(-r, r, -r, r, 0, G_UNDER, S, skip=("-z",))
    # knee braces: from the column face at G_UNDER - leg to the girder underside at leg
    if lod < 2:
        w = BRACE_SEC
        for sg in (-1, 1):
            p0 = (sg * r, 0, G_UNDER - BRACE_LEG)
            p1 = (sg * BRACE_LEG, 0, G_UNDER - 0.02)
            mb.beam(p0, p1, w, w * (1.0 if lod == 0 else 0.8), S, up=(0, 1, 0))
    return mb


def column_mark(lod):
    """env.shop.column_mark: white painted band on a column at eye level; closed thin ring
    just outside the column. The sectional label is per instance (Instance.label); glyphs are
    for the materials agent (UV0 wraps U around the column, V up the band)."""
    mb = MB()
    n = {0: 12, 1: 8, 2: 4}[lod]
    tube(mb, (0, 0, MARK_Z0), (0, 0, MARK_Z0 + MARK_H), COL_D / 2 + 0.03, COL_D / 2 + 0.005, n, "mat.env.paint_white")
    return mb


def girder(lod):
    """env.shop.girder.20ft: 20-ft girder segment between two columns, I-section, centred on
    local Y = 0, local X along the girder, underside at G_UNDER. Sockets for line-shaft drop
    hangers at 5 and 15 ft."""
    mb = MB()
    L = PITCH
    S = "mat.env.steel_dark"
    tf = 0.06
    hf = G_FLANGE / 2
    if lod == 2:
        mb.box(0, L, -hf, hf, G_UNDER, G_TOP, S)
        return mb
    mb.box(0, L, -hf, hf, G_UNDER, G_UNDER + tf, S)                 # bottom flange
    mb.box(0, L, -hf, hf, G_TOP - tf, G_TOP, S)                     # top flange
    mb.box(0, L, -0.03, 0.03, G_UNDER + tf, G_TOP - tf, S)          # web
    if lod == 0:
        for x in (0.4, L / 2, L - 0.4):                             # stiffeners
            for sg in (-1, 1):
                mb.box(x - 0.03, x + 0.03, sg * 0.03, sg * (hf - 0.01), G_UNDER + tf, G_TOP - tf, S)
    return mb


def girder_sockets():
    return [("hanger_a", (5.0, 0, G_UNDER)), ("hanger_b", (15.0, 0, G_UNDER))]


def glazing_line(z):
    """Y of the glazed face at height z (tile frame)."""
    return RIDGE_Y + (RIDGE_Z - z) / math.tan(math.radians(GLAZE_DEG))


def sawtooth_tile(lod):
    """env.shop.sawtooth_tile: one tooth, 20 ft along the ridge (local X) by 20 ft across
    (local Y). Origin at the corner on the floor (Z = 0); valley beam and gutter on Y = 0,
    ridge at Y = RIDGE_Y, glazed face falling to the next valley at Y = 20. Glazing faces
    local +Y: plant north with rotZ 0, plant east with rotZ -90 (south-east block)."""
    mb = MB()
    W = PITCH
    deck_t = 0.3
    D = "mat.env.deck_paint"
    S = "mat.env.steel_dark"
    # valley beam (bears on the girders at the columns) and gutter
    vb0 = G_TOP
    vb1 = VALLEY - 0.45
    mb.box(0, W, -0.25, 0.25, vb0, vb1, S)
    mb.box(0, W, -0.7, 0.7, vb1, VALLEY + 0.05, S, top="mat.env.roofing")
    # opaque back slope: plank deck + roofing
    y0, z0 = 0.7, VALLEY
    y1, z1 = RIDGE_Y, RIDGE_Z
    prof = [(y0, z0), (y1, z1), (y1, z1 + deck_t), (y0, z0 + deck_t)]
    mb.prism_x(prof, 0, W, [D, D, "mat.env.roofing", D])
    # ridge member, glazing curb and glass
    mb.box(0, W, RIDGE_Y - 0.2, RIDGE_Y + 0.2, RIDGE_Z - 0.4, RIDGE_Z + deck_t, S, top="mat.env.roofing")
    zt, zb = RIDGE_Z - 0.4, VALLEY + 0.6
    gt, gb = glazing_line(zt), glazing_line(zb)
    mb.box(0, W, gb - 0.12, PITCH - 0.7, VALLEY + 0.05, zb, S, top="mat.env.roofing")  # curb
    mb.face([(0, gb, zb), (W, gb, zb), (W, gt, zt), (0, gt, zt)], "mat.env.glass_wired")
    nrm = Vector((0, math.sin(math.radians(GLAZE_DEG)), math.cos(math.radians(GLAZE_DEG))))
    off = -nrm * 0.1
    top = Vector((0, gt, zt)) + off
    bot = Vector((0, gb, zb)) + off
    if lod < 2:
        step = PANE_W if lod == 0 else PANE_W * 4
        nm = int(round(W / step))
        for k in range(nm):
            x = k * W / nm
            mb.beam(bot + Vector((x, 0, 0)), top + Vector((x, 0, 0)), 0.1 if lod == 0 else 0.18, 0.15, S, up=tuple(nrm))
        slope = (top - bot).length
        nt = max(1, int(round(slope / PANE_H))) if lod == 0 else 2
        for k in range(1, nt):
            p = bot + (top - bot) * (k / nt)
            mb.beam(p, p + Vector((W, 0, 0)), 0.08, 0.12, S, up=tuple(nrm))
        # tooth frames: rafter under the deck + glazing post, every 10 ft (lod0) / 20 ft
        for x in ((0.0, 10.0) if lod == 0 else (0.0,)):
            mb.beam((x, 0.3, VALLEY - 0.1), (x, RIDGE_Y, RIDGE_Z - 0.2), 0.25, 0.45, S)
            mb.beam((x, gb, zb), (x, gt, zt), 0.25, 0.3, S, up=tuple(nrm))
            if lod == 0:  # tie from the rafter foot to the glazing post foot (light lattice look)
                mb.beam((x, 1.0, VALLEY - 0.05), (x, gb - 0.3, VALLEY + 0.3), 0.15, 0.15, S)
                mb.beam((x, RIDGE_Y * 0.5, VALLEY + RISE * 0.5 - 0.2), (x, gb - 0.3, VALLEY + 0.3), 0.12, 0.12, S)
        if lod == 0:
            for t in (0.25, 0.5, 0.75):  # purlins under the deck
                y = y0 + (y1 - y0) * t
                z = z0 + (z1 - z0) * t
                mb.box(0, W, y - 0.12, y + 0.12, z - 0.35, z - 0.01, S)
    return mb


def lamp_pendant(lod):
    """env.shop.lamp_pendant: enamelled dome reflector on a drop cord. Origin on the floor
    below the lamp; dome bottom (rim) at LAMP_BOTTOM; cord up to a short hanger bar at
    VALLEY - 0.5 (clipped to the roof steel)."""
    mb = MB()
    n = {0: 16, 1: 8, 2: 6}[lod]
    R = LAMP_D / 2
    zr = LAMP_BOTTOM
    h = 0.45
    # dome: closed shell (outer cone-ish cap + inner surface + rim)
    prof = [(R, 0.0), (R * 0.75, h * 0.55), (R * 0.3, h * 0.9), (0.08, h)] if lod < 2 else [(R, 0.0), (0.08, h)]
    th = 0.03
    rings_o = [[(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), zr + z) for k in range(n)] for r, z in prof]
    rings_i = [[(max(r - th, 0.04) * math.cos(2 * math.pi * k / n), max(r - th, 0.04) * math.sin(2 * math.pi * k / n), zr + z - th) for k in range(n)] for r, z in prof]
    E = "mat.env.enamel_dome"
    for a in range(len(prof) - 1):
        for k in range(n):
            j = (k + 1) % n
            mb.face([rings_o[a][k], rings_o[a][j], rings_o[a + 1][j], rings_o[a + 1][k]], E)
            mb.face([rings_i[a][k], rings_i[a + 1][k], rings_i[a + 1][j], rings_i[a][j]], E)
    for k in range(n):  # rim and top closure
        j = (k + 1) % n
        mb.face([rings_o[0][k], rings_i[0][k], rings_i[0][j], rings_o[0][j]], E)
    mb.face(list(reversed(rings_i[-1])), E)
    mb.face(rings_o[-1], E)
    if lod < 2:
        mb.cyl(0, 0, zr + 0.05, zr + 0.3, 0.12, 6 if lod == 0 else 4, "mat.env.lamp_glass")  # lamp
    ztop = VALLEY - 0.5
    mb.box(-0.02, 0.02, -0.02, 0.02, zr + h, ztop, "mat.env.cord")
    if lod < 2:
        mb.box(-1.0, 1.0, -0.05, 0.05, ztop, ztop + 0.1, "mat.env.steel_dark")
    return mb


def tarpaulin(lod):
    """env.shop.tarpaulin: canvas sheet hung from a girder, 20 ft along local X, top at the
    girder underside, lower edge at TARP_BOTTOM, loose vertical folds. Open sheet:
    double-sided material (world_scene.md §12)."""
    mb = MB()
    nx, nz = {0: (20, 4), 1: (8, 2), 2: (1, 1)}[lod]
    z0, z1 = TARP_BOTTOM, G_UNDER - 0.05
    def pt(i, j):
        x = TARP_W * i / nx
        z = z1 - (z1 - z0) * j / nz
        fold = 0.0 if lod == 2 else 0.25 * math.sin(i * math.pi * 0.9) * (j / nz) ** 0.7
        sag = 0.35 * math.sin(math.pi * i / nx) * (j / nz) if lod < 2 else 0.0
        return (x, fold, z + sag * 0.3)
    for i in range(nx):
        for j in range(nz):
            mb.face([pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j)], "mat.env.canvas")
    if lod < 2:
        mb.box(0, TARP_W, -0.04, 0.04, z1 - 0.05, z1 + 0.05, "mat.env.steel_dark")  # batten
    return mb


# ---- line shafting (class mach) -----------------------------------------------------------
def line_shaft(lod):
    """mach.shafting.line_shaft.20ft: 20-ft line-shaft segment along local X at SHAFT_Z,
    centred on local Y = 0, with two drop hangers (at 5 and 15 ft) from the girder underside
    and a flange coupling at its west end. Origin on the floor below the west end."""
    mb = MB()
    L = PITCH
    n = {0: 8, 1: 6, 2: 4}[lod]
    cyl_axis(mb, (0, 0, SHAFT_Z), (L, 0, SHAFT_Z), SHAFT_R, n, "mat.mach.steel_shaft", caps=lod < 2)
    if lod < 2:
        I = "mat.mach.iron_cast"
        for x in (L * 0.25, L * 0.75):
            mb.box(x - 0.35, x + 0.35, -0.25, 0.25, G_UNDER - 0.08, G_UNDER, I)      # base plate
            for sg in (-1, 1):                                                    # yoke legs
                mb.beam((x, sg * 0.18, G_UNDER - 0.08), (x, sg * 0.12, SHAFT_Z + 0.25), 0.12, 0.08, I, up=(1, 0, 0))
            mb.box(x - 0.25, x + 0.25, -0.17, 0.17, SHAFT_Z - 0.22, SHAFT_Z + 0.25, I)  # bearing box
        if lod == 0:
            cyl_axis(mb, (-0.12, 0, SHAFT_Z), (0.12, 0, SHAFT_Z), 0.35, 10, I)          # coupling
    return mb


def pulley(lod, d_in):
    """mach.shafting.pulley.d<NN>: split cast-iron spoked pulley, axis along local X at
    SHAFT_Z; origin on the floor below the pulley centre."""
    mb = MB()
    R = d_in / 24.0
    face = 0.35 if d_in <= 24 else 0.45
    n = {0: 20, 1: 12, 2: 8}[lod]
    I = "mat.mach.iron_cast"
    c = Vector((0, 0, SHAFT_Z))
    if lod == 2:
        cyl_axis(mb, c - Vector((face / 2, 0, 0)), c + Vector((face / 2, 0, 0)), R, n, I)
        return mb
    tube(mb, c - Vector((face / 2, 0, 0)), c + Vector((face / 2, 0, 0)), R, R - 0.06, n, I)  # rim
    cyl_axis(mb, c - Vector((0.2, 0, 0)), c + Vector((0.2, 0, 0)), 0.2, 8 if lod == 0 else 6, I)  # hub
    ns = 6 if lod == 0 else 4
    for k in range(ns):
        a = 2 * math.pi * k / ns + 0.3
        dvec = Vector((0, math.cos(a), math.sin(a)))
        mb.beam(c + dvec * 0.18, c + dvec * (R - 0.05), 0.12, 0.07, I, up=(1, 0, 0))
    return mb


def belt_drop(lod):
    """mach.shafting.belt_drop: open flat leather belt from a 24-in line-shaft pulley (at the
    origin's axis, SHAFT_Z) down to a 12-in machine pulley 3.5 ft above the floor, offset
    1.5 ft towards local +Y. Placeholder for the machine drive (machinery builder)."""
    mb = MB()
    R1, R2 = 1.0, 0.5
    zb = 3.5
    yb = 1.5
    t = 0.02
    B = "mat.mach.belt_leather"
    top_c = Vector((0, 0, SHAFT_Z))
    bot_c = Vector((0, yb, zb))
    for sg in (-1, 1):  # the two strands, tangent left and right
        p0 = top_c + Vector((0, sg * R1, 0))
        p1 = bot_c + Vector((0, sg * R2, 0))
        mb.beam(p0, p1, BELT_W, t, B, up=(0, 1, 0))
    if lod < 2:
        # wrap over the top pulley (half ring of flat segments)
        n = 6 if lod == 0 else 3
        for k in range(n):
            a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
            q0 = top_c + Vector((0, math.cos(a0) * (R1 + t), math.sin(a0) * (R1 + t)))
            q1 = top_c + Vector((0, math.cos(a1) * (R1 + t), math.sin(a1) * (R1 + t)))
            mb.beam(q0, q1, BELT_W, t, B, up=(0, 0, 1))
        cyl_axis(mb, bot_c - Vector((0.15, 0, 0)), bot_c + Vector((0.15, 0, 0)), R2, 10 if lod == 0 else 6, "mat.mach.iron_cast")
    return mb


def craneway_bay(lod):
    """env.craneway.bay: 20-ft bay of Craneway No. 1. Origin on the floor on the craneway
    axis at the bay's south end; local X across (columns at X = ±28), local Y along [0, 20].
    Roof truss on Y = 0; gable roof with a glazed ridge zone; clerestory sash both sides."""
    mb = MB()
    hw = CW_WIDTH / 2
    L = PITCH
    S = "mat.env.steel_dark"
    for sgn in (-1, 1):
        xc = sgn * hw
        mb.box(xc - 0.6, xc + 0.6, -0.8, 0.8, 0, CW_EAVES, S, skip=("-z",))  # built-up column
        gi = sgn * (hw - 1.4)
        mb.box(min(xc, gi), max(xc, gi), 0, L, CW_RAIL - 2.3, CW_RAIL - 0.3, S)  # runway girder
        if lod < 2:
            mb.box(gi - 0.12 + sgn * 0.6, gi + 0.12 + sgn * 0.6, 0, L, CW_RAIL - 0.3, CW_RAIL, "mat.env.steel_rail")
        # side wall: solid band above the shop roofs, clerestory sash, eave beam
        band_top = CW_RAIL + 1.0
        mb.box(xc - 0.25, xc + 0.25, 0, L, RIDGE_Z, band_top, "mat.env.deck_paint")
        mb.box(xc - 0.4, xc + 0.4, 0, L, CW_EAVES - 1.0, CW_EAVES, S)
        gx = xc + sgn * 0.1
        mb.face([(gx, 0.8, band_top), (gx, L - 0.8, band_top), (gx, L - 0.8, CW_EAVES - 1.0), (gx, 0.8, CW_EAVES - 1.0)], "mat.env.glass_window")
        if lod == 0:
            for k in range(1, 9):
                y = 0.8 + k * (L - 1.6) / 9
                mb.box(gx - 0.08, gx + 0.08, y - 0.06, y + 0.06, band_top, CW_EAVES - 1.0, S)
            for k in range(1, 4):
                z = band_top + k * (CW_EAVES - 1.0 - band_top) / 4
                mb.box(gx - 0.08, gx + 0.08, 0.8, L - 0.8, z - 0.06, z + 0.06, S)
    # roof
    rz = lambda x: CW_EAVES + (CW_RIDGE - CW_EAVES) * (1 - abs(x) / hw)
    xg = hw / 3.0  # glazed zone half-width (R039: about the middle third)
    for sgn in (-1, 1):
        a, b = sgn * hw, sgn * xg
        mb.prism_y([(a, rz(a)), (b, rz(b)), (b, rz(b) + 0.35), (a, rz(a) + 0.35)][:: (1 if sgn < 0 else -1)], 0, L,
                   ["mat.env.deck_paint", "mat.env.deck_paint", "mat.env.roofing", "mat.env.deck_paint"])
        mb.face([(b, 0, rz(b) + 0.2), (b, L, rz(b) + 0.2), (0, L, CW_RIDGE + 0.2), (0, 0, CW_RIDGE + 0.2)][:: (1 if sgn > 0 else -1)], "mat.env.glass_wired")
        if lod == 0:
            for t in (0.33, 0.66):
                x = b * (1 - t)
                mb.box(x - 0.1, x + 0.1, 0, L, rz(x), rz(x) + 0.18, S)
    mb.box(-0.3, 0.3, 0, L, CW_RIDGE - 0.2, CW_RIDGE + 0.5, S)
    # roof truss on Y = 0
    tw = 0.25
    mb.box(-hw, hw, -tw, tw, CW_EAVES - 0.5, CW_EAVES, S)
    for sgn in (-1, 1):
        mb.beam((sgn * hw, 0, CW_EAVES), (0, 0, CW_RIDGE), 0.5, 0.5, S, up=(0, 1, 0))
        if lod < 2:
            for k in (1, 2):
                x = sgn * hw * k / 3
                mb.box(x - 0.12, x + 0.12, -0.15, 0.15, CW_EAVES, rz(x), S)
        if lod == 0:
            for k in (0, 1, 2):
                xa, xb = sgn * hw * k / 3, sgn * hw * (k + 1) / 3
                mb.beam((xa, 0, rz(xa) - 0.3 if k else CW_RIDGE - 0.3), (xb, 0, CW_EAVES), 0.25, 0.25, S, up=(0, 1, 0))
    return mb


def wall_bay(lod, storeys, parapet, pier, sill, sash, depth, pier_mat):
    """Wall bay, 20 ft wide. Local X [0, 20] along the wall, facade plane at Y = 0 facing +Y,
    wall body Y [-1, 0]; building mass behind (interior card and roof slab) for closure.
    Openings centred, one per storey; sash are separate instanced assets."""
    mb = MB()
    W = PITCH
    H = sum(storeys) + parapet
    B = "mat.env.brick"
    ws = [sash] * len(storeys) if isinstance(sash, tuple) else sash
    xo0 = (W - ws[0][0]) / 2
    xo1 = W - xo0
    mb.box(0, xo0, -1.0, 0, 0, H, pier_mat, skip=("-z",))
    mb.box(xo1, W, -1.0, 0, 0, H, pier_mat, skip=("-z",))
    z = 0.0
    prev_top = 0.0
    for h, (sw, sh) in zip(storeys, ws):
        zo0, zo1 = z + sill, z + sill + sh
        mb.box(xo0, xo1, -1.0, 0, prev_top, zo0, B, skip=("-z",) if prev_top == 0 else ())
        if lod == 0:
            mb.box(xo0 - 0.2, xo1 + 0.2, 0, 0.25, zo0 - 0.35, zo0, "mat.env.concrete")  # sill
        prev_top = zo1
        z += h
    mb.box(xo0, xo1, -1.0, 0, prev_top, H, B)
    if lod == 0:
        z = 0.0
        for h in storeys[:-1]:
            z += h
            mb.box(0, W, 0, 0.15, z - 0.6, z + 0.6, "mat.env.concrete")  # floor band
    # mass behind: interior card and roof slab
    mb.face([(0, -depth * 0.4, 0), (W, -depth * 0.4, 0), (W, -depth * 0.4, H), (0, -depth * 0.4, H)], "mat.env.interior_dark")
    mb.box(0, W, -depth, 0, H, H + 0.6, "mat.env.concrete", top="mat.env.roofing")
    return mb


WALL2 = dict(storeys=[16, 14], parapet=3, pier=3, sill=3.5, sash=(14, 10), depth=25, pier_mat="mat.env.brick")
WALL4 = dict(storeys=[16, 13, 13, 13], parapet=4, pier=2, sill=3, sash=[(16, 11.5), (16, 8.5), (16, 8.5), (16, 8.5)], depth=40, pier_mat="mat.env.concrete")


def sash(lod, w, h, cols, rows):
    """Steel sash unit w x h ft. Origin at the bottom-left corner of the opening on the facade
    plane; the unit sits 0.4 ft inside (Y = -0.4), glass facing +Y."""
    mb = MB()
    S = "mat.env.steel_dark"
    y = -0.4
    fr = 0.2
    mb.face([(0, y, 0), (w, y, 0), (w, y, h), (0, y, h)], "mat.env.glass_window")
    mb.box(0, w, y - 0.08, y + 0.08, 0, fr, S)
    mb.box(0, w, y - 0.08, y + 0.08, h - fr, h, S)
    mb.box(0, fr, y - 0.08, y + 0.08, fr, h - fr, S)
    mb.box(w - fr, w, y - 0.08, y + 0.08, fr, h - fr, S)
    if lod < 2:
        stepc = 1 if lod == 0 else 3
        for k in range(stepc, cols, stepc):
            x = k * w / cols
            mb.box(x - 0.04, x + 0.04, y - 0.06, y + 0.06, fr, h - fr, S)
        stepr = 1 if lod == 0 else 2
        for k in range(stepr, rows, stepr):
            z = k * h / rows
            mb.box(fr, w - fr, y - 0.06, y + 0.06, z - 0.04, z + 0.04, S)
    return mb


ASSETS = {
    "env.shop.column": column,
    "env.shop.column_mark": column_mark,
    "env.shop.sawtooth_tile": sawtooth_tile,
    "env.shop.girder.20ft": girder,
    "env.shop.lamp_pendant": lamp_pendant,
    "env.shop.tarpaulin": tarpaulin,
    "env.craneway.bay": craneway_bay,
    "env.wall.bay_2storey": lambda lod: wall_bay(lod, **WALL2),
    "env.wall.bay_4storey": lambda lod: wall_bay(lod, **WALL4),
    # pane grids: 14x10 estimate (1.4 x 1.25 ft panes); 16x8.5 = 15 x 5 = 75 panes per S004; 16x11.5 estimate
    "env.wall.sash.14x10": lambda lod: sash(lod, 14, 10, 10, 8),
    "env.wall.sash.16x11_5": lambda lod: sash(lod, 16, 11.5, 15, 7),
    "env.wall.sash.16x8_5": lambda lod: sash(lod, 16, 8.5, 15, 5),
    "mach.shafting.line_shaft.20ft": line_shaft,
    "mach.shafting.pulley.d24": lambda lod: pulley(lod, 24),
    "mach.shafting.pulley.d36": lambda lod: pulley(lod, 36),
    "mach.shafting.belt_drop": belt_drop,
}
SOCKETS = {"env.shop.girder.20ft": girder_sockets}


def shell():
    """env.bldg.shop_se.shell: unique (non-repeating) geometry, plant-frame coordinates in feet
    with the origin at the plant origin: floors (wood block, planks in the transmission bay,
    concrete in the craneways), craneway end walls, the strip east of Craneway No. 2, wing
    end walls."""
    mb = MB()
    west, se, ne = BLOCKS["west"], BLOCKS["se"], BLOCKS["ne"]
    cw1, cw2 = bld("bldg.craneway1"), bld("bldg.craneway2")
    lf = SHOP["floor"]["lineFinish"]["area"]

    def floor(xa, xb, ya, yb, mat_of, step=20.0):
        xs = sorted({xa, xb, *[v for v in lf["X"] if xa < v < xb]})
        ys = sorted({ya, yb, *[v for v in lf["Y"] if ya < v < yb]})
        def sub(a, b):
            n = max(1, int(round((b - a) / step)))
            return [a + (b - a) * i / n for i in range(n + 1)]
        gx = sorted({v for i in range(len(xs) - 1) for v in sub(xs[i], xs[i + 1])})
        gy = sorted({v for i in range(len(ys) - 1) for v in sub(ys[i], ys[i + 1])})
        for i in range(len(gx) - 1):
            for j in range(len(gy) - 1):
                a, b, c, d = gx[i], gx[i + 1], gy[j], gy[j + 1]
                mb.face([(a, c, 0), (b, c, 0), (b, d, 0), (a, d, 0)], mat_of((a + b) / 2, (c + d) / 2))

    def wood(x, y):
        inside = lf["X"][0] <= x <= lf["X"][1] and lf["Y"][0] <= y <= lf["Y"][1]
        return "mat.env.wood_plank" if inside else "mat.env.wood_block"

    conc = lambda x, y: "mat.env.concrete"
    for b in (west, se, ne):
        floor(b["X"][0], b["X"][1], b["Y"][0], b["Y"][1], wood)
    xw1, xe0 = cw1["X"][0], cw1["X"][1]
    cwy0 = se["Y"][0] - PITCH
    y1 = max(b["Y"][1] for b in (west, se, ne))
    floor(xw1, xe0, cwy0, y1, conc)
    floor(xe0, se["X"][1], se["Y"][1], ne["Y"][0], conc)          # Craneway No. 2 and the strip east of it
    # railway siding on the craneway axis, flush rails (gauge 4 ft 8.5 in)
    xs = PLANT["structure"]["bldg.craneway1"]["siding"]["X"]
    g = 56.5 / 12 / 2
    for sx in (-1, 1):
        x = xs + sx * g
        mb.box(x - 0.1, x + 0.1, cwy0, y1, 0, 0.12, "mat.env.steel_rail", skip=("-z",))
    # Craneway No. 1 end walls (south at cwy0, north at y1): brick to the rail, sash band, gable
    for yw, sgn in ((cwy0, -1), (y1, 1)):
        ya, yb = (yw - 1.0, yw) if sgn < 0 else (yw, yw + 1.0)
        mb.box(xw1, xe0, ya, yb, 0, CW_RAIL + 1.0, "mat.env.brick", skip=("-z",))
        mb.box(xw1, xe0, ya, yb, CW_EAVES - 1.0, CW_EAVES, "mat.env.brick")
        gy = yw + sgn * 0.5
        q = [(xw1 + 1, gy, CW_RAIL + 1.0), (xe0 - 1, gy, CW_RAIL + 1.0), (xe0 - 1, gy, CW_EAVES - 1.0), (xw1 + 1, gy, CW_EAVES - 1.0)]
        mb.face(q if sgn > 0 else q[::-1], "mat.env.glass_window")
        xc = (xw1 + xe0) / 2
        tri = [(xw1, yw, CW_EAVES), (xe0, yw, CW_EAVES), (xc, yw, CW_RIDGE)]
        mb.face(tri if sgn > 0 else tri[::-1], "mat.env.brick")
        mb.face([(p[0], yw + sgn * 1.0, p[2]) for p in (tri[::-1] if sgn > 0 else tri)], "mat.env.brick")
    # Craneway No. 2 east end wall at its plan end (X = cw2 X max), gable to the craneway roof
    xe = cw2["X"][1]
    c2y0, c2y1 = cw2["Y"]
    mb.box(xe, xe + 1.0, c2y0, c2y1, 0, CW_EAVES, "mat.env.brick", skip=("-z",))
    yc = (c2y0 + c2y1) / 2
    tri = [(xe, c2y0, CW_EAVES), (xe, yc, CW_RIDGE), (xe, c2y1, CW_EAVES)]
    mb.face(tri, "mat.env.brick")
    mb.face([(xe + 1.0, p[1], p[2]) for p in tri[::-1]], "mat.env.brick")
    # strip between Craneway No. 2 and the John R building: flat roof at the shop ridge height
    mb.box(xe + 1.0, se["X"][1], c2y0, c2y1, RIDGE_Z - 0.6, RIDGE_Z, "mat.env.steel_dark", top="mat.env.roofing")
    # Manchester wing end walls where Craneway No. 1 crosses it (X 427 and 483, Y cwy0..y0)
    for x in (xw1, xe0):
        mb.box(x - 0.5, x + 0.5, cwy0, se["Y"][0], 0, 33.0, "mat.env.brick", skip=("-z",))
    return mb


# ---- build, export ----------------------------------------------------------------------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_selection(root, path):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    root.select_set(True)
    for c in root.children_recursive:
        c.select_set(True)
    bpy.context.view_layer.objects.active = root
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_cameras=False,
        export_lights=False,
    )


def raw_path(aid):
    return os.path.join(RAW_DIR_MACH if aid.startswith("mach.") else RAW_DIR, f"{aid}.glb")


def signed_volume(mb):
    """Sum of signed tetra volumes (ft^3) of the closed parts: > 0 when faces point outward."""
    v = 0.0
    for ix, m in mb.f:
        if MATS[m][4]:  # open double-sided sheets (glass, cloth) are not closed parts
            continue
        p0 = mb.v[ix[0]]
        for k in range(1, len(ix) - 1):
            v += p0.dot(mb.v[ix[k]].cross(mb.v[ix[k + 1]])) / 6.0
    return v


def build_assets(mats):
    report = {}
    lod_meshes = {}
    for aid, fn in ASSETS.items():
        root = bpy.data.objects.new(aid, None)
        bpy.context.scene.collection.objects.link(root)
        root["state"] = "AB"
        tris = []
        for lod in (0, 1, 2):
            mb = fn(lod)
            ob = to_object(mb, f"{aid}_lod{lod}", mats)
            ob.parent = root
            ob["lod"] = lod
            tris.append(mb.tris())
            lod_meshes[(aid, lod)] = ob
            if lod == 0:
                print(f"[env] {aid}: signed volume lod0 = {signed_volume(mb):.3f} ft3")
        for nm, p in SOCKETS.get(aid, lambda: [])():
            e = bpy.data.objects.new(f"{aid}_socket_{nm}", None)
            e.location = Vector(p) * FT
            bpy.context.scene.collection.objects.link(e)
            e.parent = root
        export_selection(root, raw_path(aid))
        report[aid] = tris
        print(f"[env] {aid}: tris lod0/1/2 = {tris}")
    # shell (unique, plant coordinates)
    aid = "env.bldg.shop_se.shell"
    root = bpy.data.objects.new(aid, None)
    bpy.context.scene.collection.objects.link(root)
    root["state"] = "AB"
    mb = shell()
    ob = to_object(mb, f"{aid}_lod0", mats)
    ob.parent = root
    ob["lod"] = 0
    lod_meshes[(aid, 0)] = ob
    export_selection(root, raw_path(aid))
    report[aid] = [mb.tris()]
    print(f"[env] {aid}: tris lod0 = {mb.tris()}")
    json.dump(report, open(os.path.join(RAW_DIR, "tris.json"), "w"), indent=1)
    return lod_meshes


# ---- preview scene and verification renders ---------------------------------------------
def place_instances(lod_meshes):
    inst = json.load(open(os.path.join(ROOT, "assets/env/src/env_instances.json")))
    coll = bpy.data.collections.new("preview")
    bpy.context.scene.collection.children.link(coll)
    n = 0
    for aid, lst in inst["assets"].items():
        src = lod_meshes[(aid, 0)]
        for i, t in enumerate(lst):
            o = bpy.data.objects.new(f"{aid}#{i}", src.data)
            o.location = (t["X"] * FT, t["Y"] * FT, t["Z"] * FT)
            o.rotation_euler = (0, 0, math.radians(t["rotZ"]))
            o.scale = (t["sx"], t["sy"], t["sz"])
            coll.objects.link(o)
            n += 1
    sh = lod_meshes[("env.bldg.shop_se.shell", 0)]
    o = bpy.data.objects.new("shell", sh.data)
    coll.objects.link(o)
    for (aid, lod), ob in lod_meshes.items():
        ob.hide_render = True
    print(f"[env] preview: {n} instances")


def setup_render():
    sc = bpy.context.scene
    if ENGINE == "eevee":
        for e in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
            try:
                sc.render.engine = e
                break
            except TypeError:
                continue
    else:
        sc.render.engine = "CYCLES"
        sc.cycles.samples = SAMPLES
        sc.cycles.use_denoising = True
        try:
            prefs = bpy.context.preferences.addons["cycles"].preferences
            prefs.compute_device_type = "METAL"
            prefs.get_devices()
            for d in prefs.devices:
                d.use = True
            sc.cycles.device = "GPU"
        except Exception as ex:
            print("[env] cycles GPU not available:", ex)
        sc.cycles.max_bounces = 6
    sc.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    sc.view_settings.exposure = 2.5  # interior check renders, exposed so the structure reads; the lighting agent owns exposure
    w = bpy.data.worlds.new("sky")
    sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.55, 0.62, 0.75, 1)
    bg.inputs["Strength"].default_value = 1.5
    # sun: 9 April 1914 about 10:00 local solar time, 42.4 N: altitude ~44 deg, true azimuth ~131 deg
    # (rough, for the check render only; the lighting agent owns the sun model)
    alt, az_true = 44.0, 131.0
    az = math.radians(az_true + 15.0)  # plant-frame azimuth (plant north is 15 deg west of true north)
    d = Vector((math.sin(az) * math.cos(math.radians(alt)), math.cos(az) * math.cos(math.radians(alt)), math.sin(math.radians(alt))))
    sun = bpy.data.lights.new("sun", "SUN")
    # Default: overcast (no direct sun). The reference photographs show diffuse roof light and
    # no sun patches; with east glazing a 10:00 sun would throw hard patches on the floor.
    sun.energy = 4.0 if "--sun" in ARGS else 0.0
    sun.angle = math.radians(0.53)
    so = bpy.data.objects.new("sun", sun)
    so.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(so)


def camera_from(cfg, name):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new(name)
    cam.sensor_fit = "HORIZONTAL"
    cam.sensor_width = 36
    cam.lens = cfg["focalLength_mm_35eq"]
    cam.clip_start = 0.05
    cam.clip_end = 600
    co = bpy.data.objects.new(name, cam)
    sc.collection.objects.link(co)
    p, t = cfg["position"], cfg["target"]
    pos = Vector((p["X"], p["Y"], p["Z"])) * FT
    tgt = Vector((t["X"], t["Y"], t["Z"])) * FT
    co.location = pos
    co.rotation_euler = (tgt - pos).to_track_quat("-Z", "Y").to_euler()
    sc.camera = co
    W = cfg.get("renderWidth", 1200)
    sc.render.resolution_x = W
    sc.render.resolution_y = int(round(W / cfg["sensorAspect"]))
    sc.render.resolution_percentage = 100
    return co


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.context.scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def side_by_side(render_path, photo_path, out_path, crop=None):
    """Photo (left, cropped to crop = [x, y, w, h] in top-left pixel coordinates) and the render
    converted to luminance (right), same height."""
    import numpy as np
    r = bpy.data.images.load(render_path)
    p = bpy.data.images.load(photo_path)
    rw, rh = r.size
    pw, ph = p.size
    rp = np.array(r.pixels[:]).reshape(rh, rw, 4)
    pp = np.array(p.pixels[:]).reshape(ph, pw, 4)   # rows bottom-up
    if crop:
        x, y, w, h = crop
        pp = pp[ph - (y + h): ph - y, x: x + w]
        ph, pw = pp.shape[0], pp.shape[1]
    sy = np.clip((np.arange(rh) * ph / rh).astype(int), 0, ph - 1)
    nw = int(round(pw * rh / ph))
    sx = np.clip((np.arange(nw) * pw / nw).astype(int), 0, pw - 1)
    pr = pp[sy][:, sx]
    lum = (0.2126 * rp[..., 0] + 0.7152 * rp[..., 1] + 0.0722 * rp[..., 2])[..., None]
    rg = np.concatenate([lum, lum, lum, np.ones_like(lum)], axis=2)
    gap = np.ones((rh, 8, 4))
    out = np.concatenate([pr, gap, rg], axis=1)
    img = bpy.data.images.new("sbs", out.shape[1], out.shape[0])
    img.pixels = out.ravel().tolist()
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()


def place_line(state):
    """Load the magneto line of a state (layout + shipped mach/part/prop assets) into its own
    collection, via render_line.py; returns the collection."""
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import render_line as RL
    before = set(bpy.data.objects)
    layout = json.load(open(os.path.join(ROOT, f"world/layout/magneto_{state}.json")))
    RL.build(layout)
    coll = bpy.data.collections.new(f"line_{state}")
    bpy.context.scene.collection.children.link(coll)
    for o in bpy.data.objects:
        if o in before or o.hide_render:
            continue
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
    print(f"[env] line {state}: {len(coll.objects)} objects")
    return coll


CAMERAS = ["R001", "R003", "R004", "R006", "R108"]


def main():
    reset()
    mats = make_materials()
    lod_meshes = build_assets(mats)
    if not DO_RENDER:
        return
    place_instances(lod_meshes)
    lines = {"A": place_line("A"), "B": place_line("B")}
    setup_render()
    os.makedirs(RENDER_DIR, exist_ok=True)
    for cid in CAMERAS:
        if ONLY and cid not in ONLY:
            continue
        cfg = json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json")))
        for st, coll in lines.items():
            coll.hide_render = st != cfg["state"][0]
        camera_from(cfg, f"cam.{cid}")
        out = os.path.join(RENDER_DIR, f"{cid}_shell.png")
        render_to(out)
        ph = cfg.get("photoFile")
        if ph:
            side_by_side(out, os.path.join(ROOT, ph), os.path.join(RENDER_DIR, f"{cid}_side_by_side.png"), cfg.get("photoCrop"))
    if ONLY and "overview" not in ONLY:
        return
    lines["A"].hide_render = True
    lines["B"].hide_render = False
    # overview from the south-west, above the Manchester wing, for proportions
    ov = {"position": {"X": 400, "Y": -60, "Z": 140}, "target": {"X": 560, "Y": 220, "Z": 10},
          "focalLength_mm_35eq": 28, "sensorAspect": 1.6}
    camera_from(ov, "cam.overview")
    render_to(os.path.join(RENDER_DIR, "overview_sw.png"))
    # interior general view across the transmission bay looking north-east (roof proportions)
    iv = {"position": {"X": 510, "Y": 120, "Z": 5.5}, "target": {"X": 640, "Y": 200, "Z": 14},
          "focalLength_mm_35eq": 20, "sensorAspect": 1.6}
    camera_from(iv, "cam.interior")
    render_to(os.path.join(RENDER_DIR, "interior_ne.png"))


main()
