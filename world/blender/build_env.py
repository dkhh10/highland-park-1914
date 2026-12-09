"""
Headless Blender build of the slice-1 environment (machine shop, south-east sawtooth block and
surroundings). Reproducible: geometry is generated from numbers in this file that mirror
world/layout/plant.json (structure.bldg.shop etc.) and placed from
world/layout/generated/env_instances.json (written by world/tools/expand_instances.ts).

Run from the repository root:
    npx tsx world/tools/expand_instances.ts
    blender -b --factory-startup -P world/blender/build_env.py -- [--no-render] [--engine eevee|cycles]
    npx tsx world/tools/pack_env.ts

Outputs:
    assets/env/src/<assetId>.glb   raw exports (git-ignored; packed by pack_env.ts)
    renders/dev/env/*.png          verification renders and side-by-sides with the photos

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
RENDER_DIR = os.path.join(ROOT, "renders/dev/env")
DO_RENDER = "--no-render" not in ARGS
ENGINE = ARGS[ARGS.index("--engine") + 1] if "--engine" in ARGS else "cycles"

PLANT = json.load(open(os.path.join(ROOT, "world/layout/plant.json")))
SHOP = PLANT["structure"]["bldg.shop"]


def ft(v):
    if isinstance(v, (int, float)):
        return float(v)
    return float(v.get("ft", 0)) + float(v.get("in", 0)) / 12.0


# ---- structural numbers (from plant.json; see provenance there) -------------------------
ROOF = SHOP["roof"]
PITCH = ft(ROOF["toothPitch"])                       # 20 ft
VALLEY = ft(ROOF["valleyHeight"])                    # 18 ft (top of valley truss)
RISE = ft(ROOF["ridgeRise"])                         # 9 ft
GLAZE_DEG = ROOF["glazingSlope"]["deg"]              # 70 deg
PANE_W = ft(ROOF["glazing"]["paneWidth"])            # 20 in
PANE_H = ft(ROOF["glazing"]["paneHeight"])           # 24 in
COL_D = ft(SHOP["column"]["diameter"])               # 10 in
TRUSS_DEPTH = ft(SHOP["valleyTruss"]["depth"])       # 4 ft
TRUSS_PANEL = ft(SHOP["valleyTruss"]["panel"])       # 10 ft
CW = PLANT["structure"]["bldg.craneway1"]
CW_RAIL = ft(CW["craneRailHeight"])                  # 30 ft
CW_EAVES = ft(CW["eavesHeight"])                     # 42 ft
CW_RIDGE = ft(CW["ridgeHeight"])                     # 52 ft
CW_WIDTH = 56.0                                      # = CRANEWAY_WIDTH_FT in instances.ts
RIDGE_Z = VALLEY + RISE
RIDGE_Y = PITCH - RISE / math.tan(math.radians(GLAZE_DEG))

# ---- materials (first pass; the lighting and materials agent refines) -------------------
MATS = {
    # name: (base colour linear RGB, roughness, metallic, alpha)
    "mat.env.wood_floor": ((0.20, 0.135, 0.08), 0.75, 0.0, 1.0),
    "mat.env.steel_dark": ((0.075, 0.075, 0.07), 0.55, 0.0, 1.0),
    "mat.env.deck_paint": ((0.50, 0.49, 0.45), 0.85, 0.0, 1.0),
    "mat.env.roofing": ((0.04, 0.04, 0.04), 0.95, 0.0, 1.0),
    "mat.env.glass_wired": ((0.80, 0.83, 0.80), 0.35, 0.0, 0.45),
    "mat.env.glass_window": ((0.70, 0.75, 0.75), 0.10, 0.0, 0.25),
    "mat.env.brick": ((0.30, 0.13, 0.085), 0.85, 0.0, 1.0),
    "mat.env.concrete": ((0.48, 0.46, 0.42), 0.90, 0.0, 1.0),
    "mat.env.interior_dark": ((0.02, 0.02, 0.02), 1.0, 0.0, 1.0),
    "mat.env.steel_rail": ((0.18, 0.17, 0.16), 0.45, 0.6, 1.0),
}


def make_materials():
    out = {}
    for name, (col, rough, metal, alpha) in MATS.items():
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
        # double-sided everywhere for now (glTF doubleSided): procedural quads (glass, floor,
        # cards) are open surfaces; the materials agent may switch solids to single-sided.
        m.use_backface_culling = False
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
            self.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], mats[i])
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


# ---- asset geometry (local frames documented per asset) ---------------------------------
def column(lod):
    """env.shop.column: origin at the base centre on the floor; round column, base and cap plates."""
    mb = MB()
    r = COL_D / 2
    n = {0: 16, 1: 8, 2: 4}[lod]
    if lod < 2:
        mb.box(-0.83, 0.83, -0.83, 0.83, 0, 0.083, "mat.env.steel_dark", skip=("-z",))
        mb.box(-0.6, 0.6, -0.6, 0.6, VALLEY - 0.083, VALLEY, "mat.env.steel_dark")
        mb.cyl(0, 0, 0.083, VALLEY - 0.083, r, n, "mat.env.steel_dark")
    else:
        mb.box(-r, r, -r, r, 0, VALLEY, "mat.env.steel_dark", skip=("-z",))
    return mb


def glazing_line(z):
    """Y of the glazed face at height z (tile frame)."""
    return RIDGE_Y + (RIDGE_Z - z) / math.tan(math.radians(GLAZE_DEG))


def sawtooth_tile(lod):
    """env.shop.sawtooth_tile: one tooth, 20 ft (X) by 20 ft (Y). Origin at the south-west
    corner on the floor (Z = 0); south valley on Y = 0, ridge at Y = RIDGE_Y, glazed face
    falling to the north valley at Y = 20. Glazing faces +Y (plant north)."""
    mb = MB()
    W = PITCH
    deck_t = 0.35
    # valley gutter on the south valley line
    mb.box(0, W, -0.7, 0.7, VALLEY, VALLEY + 0.5, "mat.env.steel_dark", top="mat.env.roofing")
    # opaque back slope: plank deck + roofing
    y0, z0 = 0.7, VALLEY + 0.3
    y1, z1 = RIDGE_Y, RIDGE_Z
    prof = [(y0, z0), (y1, z1), (y1, z1 + deck_t), (y0, z0 + deck_t)]
    mb.prism_x(prof, 0, W, ["mat.env.deck_paint", "mat.env.deck_paint", "mat.env.roofing", "mat.env.deck_paint"])
    # ridge member and glazing head / sill
    mb.box(0, W, RIDGE_Y - 0.25, RIDGE_Y + 0.25, RIDGE_Z - 0.45, RIDGE_Z + deck_t, "mat.env.steel_dark", top="mat.env.roofing")
    zt, zb = RIDGE_Z - 0.45, VALLEY + 0.95
    gt, gb = glazing_line(zt), glazing_line(zb)
    mb.box(0, W, gb - 0.15, PITCH - 0.6, VALLEY + 0.5, zb, "mat.env.steel_dark", top="mat.env.roofing")  # curb
    # glass
    mb.face([(0, gb, zb), (W, gb, zb), (W, gt, zt), (0, gt, zt)], "mat.env.glass_wired")
    nrm = Vector((0, math.sin(math.radians(GLAZE_DEG)), math.cos(math.radians(GLAZE_DEG))))
    off = -nrm * 0.12
    top = Vector((0, gt, zt)) + off
    bot = Vector((0, gb, zb)) + off
    if lod < 2:
        step = PANE_W if lod == 0 else PANE_W * 4
        nm = int(round(W / step))
        for k in range(nm):
            x = k * W / nm
            mb.beam(bot + Vector((x, 0, 0)), top + Vector((x, 0, 0)), 0.12 if lod == 0 else 0.2, 0.2, "mat.env.steel_dark", up=tuple(nrm))
        slope = (top - bot).length
        nt = max(1, int(round(slope / PANE_H))) if lod == 0 else 2
        for k in range(1, nt):
            p = bot + (top - bot) * (k / nt)
            mb.beam(p, p + Vector((W, 0, 0)), 0.1, 0.15, "mat.env.steel_dark", up=tuple(nrm))
        # tooth frames (rafter under the deck + glazing post) every 10 ft
        for x in ((0.0, 10.0) if lod == 0 else (0.0,)):
            mb.beam((x, 0.7, VALLEY + 0.05), (x, RIDGE_Y, RIDGE_Z - 0.25), 0.3, 0.5, "mat.env.steel_dark")
            mb.beam((x, gb, zb), (x, gt, zt), 0.3, 0.4, "mat.env.steel_dark", up=tuple(nrm))
        if lod == 0:
            # purlins under the deck
            for t in (0.25, 0.5, 0.75):
                y = y0 + (y1 - y0) * t
                z = z0 + (z1 - z0) * t
                mb.box(0, W, y - 0.15, y + 0.15, z - 0.45, z - 0.02, "mat.env.steel_dark")
    return mb


def valley_truss(lod):
    """env.shop.valley_truss.20ft: 20-ft segment of the E-W lattice truss under a valley.
    Origin on the floor below its west end, truss centred on Y = 0; panel points every 10 ft.
    Sockets for line-shaft drop hangers at mid-panel on the bottom chord."""
    mb = MB()
    L = PITCH
    zt1 = VALLEY
    zt0 = VALLEY - 0.45
    zb0 = VALLEY - TRUSS_DEPTH
    zb1 = zb0 + 0.4
    mb.box(0, L, -0.3, 0.3, zt0, zt1, "mat.env.steel_dark")
    mb.box(0, L, -0.3, 0.3, zb0, zb1, "mat.env.steel_dark")
    if lod < 2:
        for x in (0.0, TRUSS_PANEL):
            mb.box(x - 0.15, x + 0.15, -0.2, 0.2, zb1, zt0, "mat.env.steel_dark")
    if lod == 0:
        for x in (0.0, TRUSS_PANEL):
            mb.beam((x + 0.15, 0, zt0), (x + TRUSS_PANEL - 0.15, 0, zb1), 0.3, 0.25, "mat.env.steel_dark", up=(0, 1, 0))
    return mb


def truss_sockets():
    zb0 = VALLEY - TRUSS_DEPTH
    return [("hanger_a", (TRUSS_PANEL / 2, 0, zb0)), ("hanger_b", (TRUSS_PANEL * 1.5, 0, zb0))]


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
    "env.shop.sawtooth_tile": sawtooth_tile,
    "env.shop.valley_truss.20ft": valley_truss,
    "env.craneway.bay": craneway_bay,
    "env.wall.bay_2storey": lambda lod: wall_bay(lod, **WALL2),
    "env.wall.bay_4storey": lambda lod: wall_bay(lod, **WALL4),
    # pane grids: 14x10 estimate (1.4 x 1.25 ft panes); 16x8.5 = 15 x 5 = 75 panes per S004; 16x11.5 estimate
    "env.wall.sash.14x10": lambda lod: sash(lod, 14, 10, 10, 8),
    "env.wall.sash.16x11_5": lambda lod: sash(lod, 16, 11.5, 15, 7),
    "env.wall.sash.16x8_5": lambda lod: sash(lod, 16, 8.5, 15, 5),
}


def shell():
    """env.bldg.shop_se.shell: unique (non-repeating) geometry, plant-frame coordinates in feet
    with the origin at the plant origin: floors, craneway rails, craneway end walls, wing ends."""
    inst = json.load(open(os.path.join(ROOT, "world/layout/generated/env_instances.json")))
    mb = MB()
    grid = SHOP["columnGrid"]
    y0, y1 = grid["yStart"], grid["yStart"] + grid["yPitch"] * int((grid["yEnd"] - grid["yStart"]) // grid["yPitch"])
    xw0, xw1 = grid["xEnd_west"], 427.0
    xe0, xe1 = 483.0, grid["xEnd_east"]

    def floor(xa, xb, ya, yb, mat, step=20.0):
        nx = max(1, int(round((xb - xa) / step)))
        ny = max(1, int(round((yb - ya) / step)))
        for i in range(nx):
            for j in range(ny):
                a, b = xa + (xb - xa) * i / nx, xa + (xb - xa) * (i + 1) / nx
                c, d = ya + (yb - ya) * j / ny, ya + (yb - ya) * (j + 1) / ny
                mb.face([(a, c, 0), (b, c, 0), (b, d, 0), (a, d, 0)], mat)

    floor(xw0, xw1, y0, y1, "mat.env.wood_floor")
    floor(xe0, xe1, y0, y1, "mat.env.wood_floor")
    cwy0 = min(i["Y"] for i in inst["assets"]["env.craneway.bay"] if i["rotZ"] == 0)
    floor(xw1, xe0, cwy0, y1, "mat.env.concrete")
    # railway siding on the craneway axis, flush rails (gauge 4 ft 8.5 in)
    xs = PLANT["structure"]["bldg.craneway1"]["siding"]["X"]
    g = 56.5 / 12 / 2
    for sx in (-1, 1):
        x = xs + sx * g
        mb.box(x - 0.1, x + 0.1, cwy0, y1, 0, 0.12, "mat.env.steel_rail", skip=("-z",))
    # craneway end walls (south at cwy0, north at y1): brick to the rail, sash band, gable
    hw = CW_WIDTH / 2
    for yw, sgn in ((cwy0, -1), (y1, 1)):
        ya, yb = (yw - 1.0, yw) if sgn < 0 else (yw, yw + 1.0)
        mb.box(xw1, xe0, ya, yb, 0, CW_RAIL + 1.0, "mat.env.brick", skip=("-z",))
        mb.box(xw1, xe0, ya, yb, CW_EAVES - 1.0, CW_EAVES, "mat.env.brick")
        gy = yw + sgn * 0.5
        mb.face([(xw1 + 1, gy, CW_RAIL + 1.0), (xe0 - 1, gy, CW_RAIL + 1.0), (xe0 - 1, gy, CW_EAVES - 1.0), (xw1 + 1, gy, CW_EAVES - 1.0)], "mat.env.glass_window")
        xc = (xw1 + xe0) / 2
        tri = [(xw1, yw, CW_EAVES), (xe0, yw, CW_EAVES), (xc, yw, CW_RIDGE)]
        mb.face(tri if sgn > 0 else tri[::-1], "mat.env.brick")
        mb.face([(p[0], yw + sgn * 1.0, p[2]) for p in (tri[::-1] if sgn > 0 else tri)], "mat.env.brick")
    # Manchester wing end walls where Craneway No. 1 crosses it (X 427 and 483, Y cwy0..y0)
    for x in (xw1, xe0):
        mb.box(x - 0.5, x + 0.5, cwy0, y0, 0, 33.0, "mat.env.brick", skip=("-z",))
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
        if aid == "env.shop.valley_truss.20ft":
            for nm, p in truss_sockets():
                e = bpy.data.objects.new(f"{aid}_socket_{nm}", None)
                e.location = Vector(p) * FT
                bpy.context.scene.collection.objects.link(e)
                e.parent = root
        export_selection(root, os.path.join(RAW_DIR, f"{aid}.glb"))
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
    export_selection(root, os.path.join(RAW_DIR, f"{aid}.glb"))
    report[aid] = [mb.tris()]
    print(f"[env] {aid}: tris lod0 = {mb.tris()}")
    json.dump(report, open(os.path.join(RAW_DIR, "tris.json"), "w"), indent=1)
    return lod_meshes


# ---- preview scene and verification renders ---------------------------------------------
def place_instances(lod_meshes):
    inst = json.load(open(os.path.join(ROOT, "world/layout/generated/env_instances.json")))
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
    # hide the asset templates themselves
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
        sc.cycles.samples = 64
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
    sc.view_settings.exposure = 1.5  # interior check renders; the lighting agent owns exposure
    w = bpy.data.worlds.new("sky")
    sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.55, 0.62, 0.75, 1)
    bg.inputs["Strength"].default_value = 1.2
    # sun: 9 April 1914 about 10:00 local solar time, 42.4 N: altitude ~44 deg, true azimuth ~131 deg
    # (rough, for the check render only; the lighting agent owns the sun model)
    alt, az_true = 44.0, 131.0
    az = math.radians(az_true + 15.0)  # plant-frame azimuth (plant north is 15 deg west of true north)
    d = Vector((math.sin(az) * math.cos(math.radians(alt)), math.cos(az) * math.cos(math.radians(alt)), math.sin(math.radians(alt))))
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 4.0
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
    cam.clip_start = 0.1
    cam.clip_end = 600
    co = bpy.data.objects.new(name, cam)
    sc.collection.objects.link(co)
    p, t = cfg["position"], cfg["target"]
    pos = Vector((p["X"], p["Y"], p["Z"])) * FT
    tgt = Vector((t["X"], t["Y"], t["Z"])) * FT
    co.location = pos
    co.rotation_euler = (tgt - pos).to_track_quat("-Z", "Y").to_euler()
    sc.camera = co
    W = 1200
    sc.render.resolution_x = W
    sc.render.resolution_y = int(round(W / cfg["sensorAspect"]))
    sc.render.resolution_percentage = 100
    return co


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.context.scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def side_by_side(render_path, photo_path, out_path):
    """Photo (left) and render converted to luminance (right), same height."""
    import numpy as np
    r = bpy.data.images.load(render_path)
    p = bpy.data.images.load(photo_path)
    rw, rh = r.size
    pw, ph = p.size
    rp = np.array(r.pixels[:]).reshape(rh, rw, 4)
    pp = np.array(p.pixels[:]).reshape(ph, pw, 4)
    # nearest-neighbour resize of the photo to the render height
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


def main():
    reset()
    mats = make_materials()
    lod_meshes = build_assets(mats)
    if not DO_RENDER:
        return
    place_instances(lod_meshes)
    setup_render()
    os.makedirs(RENDER_DIR, exist_ok=True)
    photos = {
        "R001": "docs/reference/photos/NARA_1633486_magneto-line-1913.jpg",
        "R004": "docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg",
    }
    for cid in ("R001", "R004"):
        cfg = json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json")))
        camera_from(cfg, f"cam.{cid}")
        out = os.path.join(RENDER_DIR, f"{cid}_shell.png")
        render_to(out)
        if cid == "R001":
            side_by_side(out, os.path.join(ROOT, photos[cid]), os.path.join(RENDER_DIR, f"{cid}_side_by_side.png"))
    # overview from the south-west, above the Manchester wing, for proportions
    ov = {"position": {"X": 400, "Y": -60, "Z": 140}, "target": {"X": 560, "Y": 220, "Z": 10},
          "focalLength_mm_35eq": 28, "sensorAspect": 1.6}
    camera_from(ov, "cam.overview")
    render_to(os.path.join(RENDER_DIR, "overview_sw.png"))
    # interior general view along the transmission bay looking north-east (roof proportions)
    iv = {"position": {"X": 500, "Y": 120, "Z": 5.5}, "target": {"X": 640, "Y": 260, "Z": 16},
          "focalLength_mm_35eq": 20, "sensorAspect": 1.6}
    camera_from(iv, "cam.interior")
    render_to(os.path.join(RENDER_DIR, "interior_ne.png"))


main()
