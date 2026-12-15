"""Shared helpers for headless asset generation (machinery, props, parts).

Used by build_magneto.py. Runs inside Blender (bpy); geometry is authored in
inches (the unit of the sources) and converted to metres on output.

Conventions (docs/interfaces/world_scene.md sec.5-6):
- glTF +Y up, front of a machine towards glTF +Z. Blender is Z-up; the glTF
  exporter maps Blender (x, y, z) to glTF (x, z, -y), so "front" is Blender -Y.
- Origin at the floor-contact centre.
- Nodes: root `<id>`, LOD meshes `<id>_lod0..2`, sockets `<id>_socket_<what>`,
  picking proxy `<id>_pick`, named children `<id>/<part>`.
"""

import math
import json
import os

import bpy
import bmesh  # noqa: F401  (kept for callers)
from mathutils import Matrix, Vector

IN = 0.0254  # metres per inch


# ---------------------------------------------------------------- materials

# Material slots shared by every machinery, prop and part asset. Factor-only
# placeholders: the lighting and materials agent replaces them with textured
# materials OF THE SAME NAME (the slot name is the contract).
# UV0 on every asset is in metres (1 UV unit = 1 m), so texel density is a property of
# the texture (world_scene.md sec.6: 512 px per unit near paths, 256 elsewhere).
MATERIALS = {
    # name: (base RGB linear, metallic, roughness)
    "mat.cast_iron": ((0.16, 0.16, 0.155), 0.85, 0.75),          # raw castings: sprockets, wheels, chain
    "mat.cast_iron_painted": ((0.035, 0.035, 0.033), 0.0, 0.55),  # painted gray-iron standards, housings
    "mat.cast_iron_machined": ((0.40, 0.40, 0.39), 1.0, 0.42),    # machined flywheel faces
    "mat.steel_machined": ((0.55, 0.55, 0.54), 1.0, 0.30),        # bolts, shafts, washers, tools
    "mat.steel_rolled": ((0.09, 0.09, 0.09), 0.9, 0.55),          # angle and flat bars, straps, rails
    "mat.magnet_steel_bright": ((0.62, 0.62, 0.63), 1.0, 0.22),   # ground, bright magnet bars
    "mat.brass": ((0.72, 0.53, 0.25), 1.0, 0.35),                 # clamp screws, support spools
    "mat.copper": ((0.75, 0.40, 0.25), 1.0, 0.40),
    "mat.pipe_painted": ((0.05, 0.05, 0.048), 0.0, 0.50),         # pipe frames, legs, flanges
    "mat.wood_oiled": ((0.30, 0.18, 0.09), 0.0, 0.60),            # handles, bench tops, truck frames
    "mat.wood_raw": ((0.45, 0.33, 0.20), 0.0, 0.80),              # skids, racks, boxes, boards
    "mat.sheet_steel": ((0.13, 0.13, 0.125), 0.7, 0.60),          # parts troughs, bench covers
    "mat.belt_canvas": ((0.42, 0.38, 0.30), 0.0, 0.85),           # stitched canvas drive belt
    "mat.parts_bulk": ((0.20, 0.20, 0.19), 0.8, 0.55),            # base mound under heaped parts
    "mat.parts_heap_steel": ((0.75, 0.75, 0.73), 1.0, 0.25),      # loose steel pieces on the trough heaps (pass 6)
    "mat.hole_dark": ((0.01, 0.01, 0.01), 0.0, 0.90),             # drilled/tapped hole markers
    # slice 2 (build_chassis.py); library.json carries the runtime definitions and sources
    "mat.japan_black": ((0.02, 0.02, 0.02), 0.0, 0.35),           # black japan enamel: chassis parts
    "mat.rubber_tyre": ((0.34, 0.32, 0.28), 0.0, 0.85),           # light grey tyres
    "mat.terne_plate": ((0.45, 0.45, 0.43), 0.8, 0.45),           # gasoline tanks
    "mat.terne_plate_stock": ((0.45, 0.45, 0.43), 0.8, 0.45),     # staged tanks (pass 25: tone varies tank to tank)
    "mat.paint_light": ((0.55, 0.53, 0.48), 0.0, 0.80),           # light paint of the drive casings
    "mat.pick": ((1.0, 0.0, 1.0), 0.0, 1.0),                      # picking proxies (not rendered)
    # slice 2c: the shop lamp's env slots, reused for the John R pendant lamp (library.json binds them)
    "mat.env.enamel_dome": ((0.70, 0.70, 0.66), 0.0, 0.25),       # white porcelain enamel dome
    "mat.env.cord": ((0.03, 0.03, 0.03), 0.0, 0.80),              # black braided lamp cord
}


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    rgb, metal, rough = MATERIALS[name]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except AttributeError:
        pass
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    m.diffuse_color = (*rgb, 1.0)  # workbench preview colour
    m.metallic = metal
    m.roughness = rough
    return m


# ------------------------------------------------------------- mesh builder

# ---------------------------------------------------------------- end grain (machinery pass 25)
# D123 ruling 3: the box projection gives the end face of a board the texture of its sides, read along the
# board's width (W04 rack top: 21.5 in of long fibre streaks across the end). The wood slot's boards run along
# the texture's U, its board seams and per-board tones lie along V (mat.mach.oiled_wood, cut 'sawn'). On the end
# faces of a wood box at least END_GRAIN_RATIO times longer than it is wide or thick, U now follows the thickness
# and V the width, in the same asset-frame coordinate as the V of the board's wide face: the seams and board tones
# of the top run on down the end, and the latewood stripes cross the end at their ring pitch. The other faces keep
# the box projection. Builders switch it off per asset with END_GRAIN["on"] = False (assets whose shipped file a
# bake record hashes: their change waits for that bake).
WOOD_END_GRAIN_MATS = {"mat.wood_raw", "mat.wood_oiled"}
END_GRAIN_RATIO = 2.0
END_GRAIN = {"on": True}
# Held at pass 25: the shop_se background bake (assets/light/shop_se.lightmap.json background.assets) records
# the SHA-256 of these shipped files and the runtime drops that atlas on any mismatch. Take an id out of this set
# when the background atlas is next re-baked.
END_GRAIN_HELD = frozenset({
    "prop.barrel.parts", "prop.bench.work", "prop.box.tote", "prop.crate.parts", "prop.line.pipe_bench_20ft",
    "mach.shafting.pulley.d24", "mach.shafting.pulley.d36"})


def end_grain_for(aid):
    """Sets END_GRAIN for the asset about to be built (see END_GRAIN_HELD)."""
    END_GRAIN["on"] = aid not in END_GRAIN_HELD


def _end_grain_uvs(verts, faces, face_axis, size, mtx):
    """Per-face UVs (inches) for a box: explicit on the two end faces, None (box projection) on the others;
    None when the box is not a board (no axis END_GRAIN_RATIO times its others) or turned near 45 deg."""
    L = max(range(3), key=lambda i: size[i])
    others = [i for i in range(3) if i != L]
    if size[L] < END_GRAIN_RATIO * max(size[i] for i in others):
        return None
    T = min(others, key=lambda i: size[i])
    Wd = others[1] if others[0] == T else others[0]
    R = mtx.to_3x3() if mtx is not None else Matrix.Identity(3)

    def asset_axis(i):
        e = Vector((0, 0, 0))
        e[i] = 1.0
        d = R @ e
        a = max(range(3), key=lambda k: abs(d[k]))
        return a if abs(d[a]) > 0.9 else None
    aT, aW = asset_axis(T), asset_axis(Wd)
    if aT is None or aW is None or aT == aW:
        return None
    pts = [(mtx @ Vector(v)) if mtx is not None else Vector(v) for v in verts]
    return [[(pts[i][aT], pts[i][aW]) for i in f] if face_axis[k] == L else None for k, f in enumerate(faces)]


class MeshBuilder:
    """Accumulates polygons per material; positions in inches, Blender axes."""

    def __init__(self):
        self.verts = []
        self.faces = []  # (indices, material name)
        self.uvs = []    # per face: list of (u, v) in inches, or None = box projection

    # -- core
    def add(self, verts, faces, mat, mtx=None, uvs=None):
        """uvs: optional per-face list of per-corner (u, v) in inches (local frame)."""
        base = len(self.verts)
        for v in verts:
            v = Vector(v)
            if mtx is not None:
                v = mtx @ v
            self.verts.append(v)
        for k, f in enumerate(faces):
            self.faces.append(([base + i for i in f], mat))
            self.uvs.append(uvs[k] if uvs is not None else None)

    def extend(self, other, mtx=None):
        base = len(self.verts)
        for v in other.verts:
            self.verts.append(mtx @ v if mtx is not None else v.copy())
        for (f, m), uv in zip(other.faces, other.uvs):
            self.faces.append(([base + i for i in f], m))
            self.uvs.append(uv)

    def tris(self):
        return sum(len(f) - 2 for f, _ in self.faces)

    # -- primitives (all in inches)
    def box(self, center, size, mat, mtx=None):
        cx, cy, cz = center
        sx, sy, sz = (s / 2 for s in size)
        v = [(cx + x * sx, cy + y * sy, cz + z * sz)
             for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
        f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3),
             (0, 4, 6, 2), (1, 3, 7, 5)]
        uvs = None
        if mat in WOOD_END_GRAIN_MATS and END_GRAIN["on"]:
            uvs = _end_grain_uvs(v, f, (2, 2, 1, 1, 0, 0), size, mtx)
        self.add(v, f, mat, mtx, uvs)

    def box_between(self, a, b, mat, mtx=None):
        """Axis-aligned box from corner a to corner b."""
        c = [(a[i] + b[i]) / 2 for i in range(3)]
        s = [abs(b[i] - a[i]) for i in range(3)]
        self.box(c, s, mat, mtx)

    def lathe(self, profile, seg, mat, mtx=None, cap_top=True, cap_bottom=True,
              a0=0.0, a1=2 * math.pi):
        """Revolve a (r, z) profile around Z. Profile from bottom to top.
        UV0: walls (steeper than 45 deg) are unrolled (u = arc length at the segment's mean
        radius, v = profile length); flat rings and caps are projected on the XY plane."""
        full = abs(a1 - a0 - 2 * math.pi) < 1e-6
        n = seg if full else seg + 1
        verts = []
        for i in range(n):
            a = a0 + (a1 - a0) * i / seg
            ca, sa = math.cos(a), math.sin(a)
            for r, z in profile:
                verts.append((r * ca, r * sa, z))
        p = len(profile)
        plen = [0.0]
        for j in range(1, p):
            plen.append(plen[-1] + math.hypot(profile[j][0] - profile[j - 1][0],
                                              profile[j][1] - profile[j - 1][1]))
        faces, uvs = [], []

        def planar(i, j):
            a = a0 + (a1 - a0) * i / seg
            r = profile[j][0]
            return (r * math.cos(a), r * math.sin(a))

        for i in range(seg):
            i2 = (i + 1) % n if full else i + 1
            for j in range(p - 1):
                a, b = i * p + j, i2 * p + j
                (r0, z0), (r1, z1) = profile[j], profile[j + 1]
                if abs(z1 - z0) >= abs(r1 - r0):
                    rm = max(0.5 * (r0 + r1), 1e-3)
                    ua = (a0 + (a1 - a0) * i / seg) * rm
                    ub = (a0 + (a1 - a0) * (i + 1) / seg) * rm
                    uv = [(ua, plen[j]), (ub, plen[j]), (ub, plen[j + 1]), (ua, plen[j + 1])]
                else:
                    uv = [planar(i, j), planar(i + 1, j), planar(i + 1, j + 1), planar(i, j + 1)]
                faces.append((a, b, b + 1, a + 1))
                uvs.append(uv)
        if full:
            if cap_bottom and profile[0][0] > 1e-6:
                faces.append(tuple(i * p for i in reversed(range(seg))))
                uvs.append([planar(i, 0) for i in reversed(range(seg))])
            if cap_top and profile[-1][0] > 1e-6:
                faces.append(tuple(i * p + p - 1 for i in range(seg)))
                uvs.append([planar(i, p - 1) for i in range(seg)])
        # drop degenerate corners on the axis (keep the matching UVs)
        clean, cuv = [], []
        for f, uv in zip(faces, uvs):
            keep_i, keep_uv = [], []
            for idx, t in zip(f, uv):
                if all(verts[idx] != verts[k] for k in keep_i):
                    keep_i.append(idx)
                    keep_uv.append(t)
            if len(keep_i) < 3:
                continue
            clean.append(tuple(keep_i))
            cuv.append(keep_uv)
        self.add(verts, clean, mat, mtx, cuv)

    def cyl(self, r, h, seg, mat, mtx=None, z0=0.0, caps=True):
        self.lathe([(r, z0), (r, z0 + h)], seg, mat, mtx, caps, caps)

    def tube(self, r_out, r_in, h, seg, mat, mtx=None, z0=0.0):
        self.lathe([(r_in, z0), (r_out, z0), (r_out, z0 + h), (r_in, z0 + h),
                    (r_in, z0)], seg, mat, mtx, False, False)

    def prism(self, poly, h, mat, mtx=None, z0=0.0):
        """Extrude a simple CCW polygon (x, y) along +Z. UV0: caps planar, sides unrolled."""
        n = len(poly)
        verts = [(x, y, z0) for x, y in poly] + [(x, y, z0 + h) for x, y in poly]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
        uvs = [[poly[i] for i in reversed(range(n))], [poly[i] for i in range(n)]]
        per = 0.0
        for i in range(n):
            j = (i + 1) % n
            L = math.hypot(poly[j][0] - poly[i][0], poly[j][1] - poly[i][1])
            faces.append((i, j, n + j, n + i))
            uvs.append([(per, z0), (per + L, z0), (per + L, z0 + h), (per, z0 + h)])
            per += L
        self.add(verts, faces, mat, mtx, uvs)

    def rod(self, a, b, r, seg, mat, caps=True):
        """Cylinder between points a and b (inches)."""
        a, b = Vector(a), Vector(b)
        d = b - a
        L = d.length
        if L < 1e-9:
            return
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        mtx = Matrix.Translation(a) @ q.to_matrix().to_4x4()
        self.cyl(r, L, seg, mat, mtx, 0.0, caps)

    def disc(self, r, n, mat, mtx=None, z=0.0):
        """Single upward-facing n-gon (used for hole markers)."""
        verts = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)
                 for i in range(n)]
        self.add(verts, [tuple(range(n))], mat, mtx, [[(v[0], v[1]) for v in verts]])

    def hexagon(self, af, h, mat, mtx=None, z0=0.0, seg=6):
        """Hex prism with width across flats `af`."""
        R = af / 2 / math.cos(math.pi / seg)
        poly = [(R * math.cos(math.pi / seg + 2 * math.pi * i / seg),
                 R * math.sin(math.pi / seg + 2 * math.pi * i / seg))
                for i in range(seg)]
        self.prism(poly, h, mat, mtx, z0)

    def angle_bar(self, length, leg_a, leg_b, t, mat, mtx=None):
        """L-section running along +X from 0..length; legs along +Y (a) and +Z (b),
        corner at the origin."""
        poly = [(0, 0), (leg_a, 0), (leg_a, t), (t, t), (t, leg_b), (0, leg_b)]
        # profile in the YZ plane, extruded along X
        m = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        full = (mtx @ m) if mtx is not None else m
        self.prism(poly, length, mat, full)

    def torus(self, R, r, seg, rseg, mat, mtx=None):
        prof = [(R + r * math.cos(2 * math.pi * i / rseg),
                 r * math.sin(2 * math.pi * i / rseg)) for i in range(rseg + 1)]
        self.lathe(prof, seg, mat, mtx, False, False)

    def gear(self, r_root, r_tip, teeth, h, mat, mtx=None, z0=0.0):
        """Simple spur/sprocket outline: trapezoid teeth."""
        poly = []
        for i in range(teeth):
            a = 2 * math.pi * i / teeth
            da = 2 * math.pi / teeth
            for frac, r in ((0.0, r_root), (0.25, r_tip), (0.5, r_tip), (0.75, r_root)):
                aa = a + frac * da
                poly.append((r * math.cos(aa), r * math.sin(aa)))
        # star-shaped polygon: fan around a centre vertex
        n = len(poly)
        verts = [(0, 0, z0), (0, 0, z0 + h)]
        verts += [(x, y, z0) for x, y in poly] + [(x, y, z0 + h) for x, y in poly]
        faces, uvs = [], []
        per = 0.0
        for i in range(n):
            j = (i + 1) % n
            L = math.hypot(poly[j][0] - poly[i][0], poly[j][1] - poly[i][1])
            faces.append((0, 2 + j, 2 + i))
            uvs.append([(0, 0), poly[j], poly[i]])
            faces.append((1, 2 + n + i, 2 + n + j))
            uvs.append([(0, 0), poly[i], poly[j]])
            faces.append((2 + i, 2 + j, 2 + n + j, 2 + n + i))
            uvs.append([(per, z0), (per + L, z0), (per + L, z0 + h), (per, z0 + h)])
            per += L
        self.add(verts, faces, mat, mtx, uvs)


def rotz(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Z")


def rotx(deg):
    return Matrix.Rotation(math.radians(deg), 4, "X")


def roty(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Y")


def tr(x, y, z):
    return Matrix.Translation((x, y, z))


# ------------------------------------------------------------ scene objects

def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)


def to_object(name, mb, parent=None):
    """Convert a MeshBuilder (inches) to a Blender mesh object (metres) with
    one material slot per material and UV0 in metres (1 UV unit = 1 m)."""
    mesh = bpy.data.meshes.new(name)
    verts = [(v.x * IN, v.y * IN, v.z * IN) for v in mb.verts]
    faces = [f for f, _ in mb.faces]
    mesh.from_pydata(verts, [], faces)
    mats = []
    for _, m in mb.faces:
        if m not in mats:
            mats.append(m)
    for m in mats:
        mesh.materials.append(material(m))
    idx = {m: i for i, m in enumerate(mats)}
    for poly, (_, m) in zip(mesh.polygons, mb.faces):
        poly.material_index = idx[m]
        poly.use_smooth = False
    # UV0 in metres: primitives that carry their own unwrap (lathe, prism, gear, disc)
    # use it; boxes and anything else get a box projection in the asset frame. Both give
    # the same texel density everywhere (1 UV unit = 1 m).
    uv = mesh.uv_layers.new(name="UVMap")
    for poly, fuv in zip(mesh.polygons, mb.uvs):
        if fuv is not None and len(fuv) == poly.loop_total:
            for li, t in zip(poly.loop_indices, fuv):
                uv.data[li].uv = (t[0] * IN, t[1] * IN)
            continue
        n = poly.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            if ax == 0:
                uv.data[li].uv = (co.y, co.z)
            elif ax == 1:
                uv.data[li].uv = (co.x, co.z)
            else:
                uv.data[li].uv = (co.x, co.y)
    mesh.validate()
    mesh.update()
    # smooth shading split at edges sharper than 35 deg: round parts read
    # round, boxes stay crisp, and the exporter shares vertices on smooth
    # surfaces (smaller files than flat shading)
    for poly in mesh.polygons:
        poly.use_smooth = True
    try:
        mesh.set_sharp_from_angle(angle=math.radians(35))
    except AttributeError:  # Blender < 4.1
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(35)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def empty(name, loc_in=(0, 0, 0), parent=None, rot=None, size=0.05):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = size
    e.location = Vector(loc_in) * IN
    if rot is not None:
        e.rotation_euler = rot
    bpy.context.scene.collection.objects.link(e)
    if parent is not None:
        e.parent = parent
    return e


def export_glb(root, path):
    objs = [root] + list(root.children_recursive)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = root
    os.makedirs(os.path.dirname(path), exist_ok=True)
    kw = dict(filepath=path, export_format="GLB", use_selection=True,
              export_extras=True, export_yup=True, export_apply=True,
              export_cameras=False, export_lights=False,
              export_animations=False)
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError:
        kw.pop("export_lights", None)
        bpy.ops.export_scene.gltf(**kw)


def bbox_gltf(mb):
    """Bounding box of a builder in glTF metres (x, y up, z = -blender y)."""
    xs = [v.x * IN for v in mb.verts]
    ys = [v.z * IN for v in mb.verts]
    zs = [-v.y * IN for v in mb.verts]
    return {"min": [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4)],
            "max": [round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)]}


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, indent=2)
        f.write("\n")
