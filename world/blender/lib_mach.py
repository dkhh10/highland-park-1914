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

# First-pass metallic-roughness factors only (no textures yet). The lighting
# and materials agent replaces these with textured materials of the same name.
MATERIALS = {
    # name: (base RGB linear, metallic, roughness)
    "mat.cast_iron_machined": ((0.40, 0.40, 0.39), 1.0, 0.42),
    "mat.cast_iron_raw": ((0.16, 0.16, 0.155), 0.85, 0.75),
    "mat.cast_iron_painted": ((0.035, 0.035, 0.033), 0.0, 0.55),
    "mat.steel_machined": ((0.55, 0.55, 0.54), 1.0, 0.30),
    "mat.steel_dark": ((0.09, 0.09, 0.09), 0.9, 0.55),
    "mat.magnet_steel": ((0.30, 0.30, 0.31), 1.0, 0.38),
    "mat.brass": ((0.72, 0.53, 0.25), 1.0, 0.35),
    "mat.copper": ((0.75, 0.40, 0.25), 1.0, 0.40),
    "mat.wood_oiled": ((0.30, 0.18, 0.09), 0.0, 0.60),
    "mat.wood_raw": ((0.45, 0.33, 0.20), 0.0, 0.80),
    "mat.pipe_painted": ((0.05, 0.05, 0.048), 0.0, 0.50),
    "mat.sheet_steel": ((0.13, 0.13, 0.125), 0.7, 0.60),
    "mat.leather": ((0.22, 0.12, 0.06), 0.0, 0.55),
    "mat.hole_dark": ((0.01, 0.01, 0.01), 0.0, 0.90),
    "mat.parts_bulk": ((0.20, 0.20, 0.19), 0.8, 0.55),
    "mat.pick": ((1.0, 0.0, 1.0), 0.0, 1.0),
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

class MeshBuilder:
    """Accumulates polygons per material; positions in inches, Blender axes."""

    def __init__(self):
        self.verts = []
        self.faces = []  # (indices, material name)

    # -- core
    def add(self, verts, faces, mat, mtx=None):
        base = len(self.verts)
        for v in verts:
            v = Vector(v)
            if mtx is not None:
                v = mtx @ v
            self.verts.append(v)
        for f in faces:
            self.faces.append(([base + i for i in f], mat))

    def extend(self, other, mtx=None):
        base = len(self.verts)
        for v in other.verts:
            self.verts.append(mtx @ v if mtx is not None else v.copy())
        for f, m in other.faces:
            self.faces.append(([base + i for i in f], m))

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
        self.add(v, f, mat, mtx)

    def box_between(self, a, b, mat, mtx=None):
        """Axis-aligned box from corner a to corner b."""
        c = [(a[i] + b[i]) / 2 for i in range(3)]
        s = [abs(b[i] - a[i]) for i in range(3)]
        self.box(c, s, mat, mtx)

    def lathe(self, profile, seg, mat, mtx=None, cap_top=True, cap_bottom=True,
              a0=0.0, a1=2 * math.pi):
        """Revolve a (r, z) profile around Z. Profile from bottom to top."""
        full = abs(a1 - a0 - 2 * math.pi) < 1e-6
        n = seg if full else seg + 1
        verts = []
        for i in range(n):
            a = a0 + (a1 - a0) * i / seg
            ca, sa = math.cos(a), math.sin(a)
            for r, z in profile:
                verts.append((r * ca, r * sa, z))
        p = len(profile)
        faces = []
        for i in range(seg):
            i2 = (i + 1) % n if full else i + 1
            for j in range(p - 1):
                a, b = i * p + j, i2 * p + j
                faces.append((a, b, b + 1, a + 1))
        if full:
            if cap_bottom and profile[0][0] > 1e-6:
                faces.append(tuple(i * p for i in reversed(range(seg))))
            if cap_top and profile[-1][0] > 1e-6:
                faces.append(tuple(i * p + p - 1 for i in range(seg)))
        # drop degenerate quads on the axis
        clean = []
        for f in faces:
            pts = [verts[i] for i in f]
            if len(f) == 4 and (pts[0] == pts[1] or pts[2] == pts[3]
                                or pts[1] == pts[2] or pts[0] == pts[3]):
                f = tuple(dict.fromkeys(f))  # remove duplicate index
                uniq = []
                for i in f:
                    if all(verts[i] != verts[k] for k in uniq):
                        uniq.append(i)
                if len(uniq) < 3:
                    continue
                f = tuple(uniq)
            clean.append(f)
        self.add(verts, clean, mat, mtx)

    def cyl(self, r, h, seg, mat, mtx=None, z0=0.0, caps=True):
        self.lathe([(r, z0), (r, z0 + h)], seg, mat, mtx, caps, caps)

    def tube(self, r_out, r_in, h, seg, mat, mtx=None, z0=0.0):
        self.lathe([(r_in, z0), (r_out, z0), (r_out, z0 + h), (r_in, z0 + h),
                    (r_in, z0)], seg, mat, mtx, False, False)

    def prism(self, poly, h, mat, mtx=None, z0=0.0):
        """Extrude a convex-or-simple CCW polygon (x, y) along +Z."""
        n = len(poly)
        verts = [(x, y, z0) for x, y in poly] + [(x, y, z0 + h) for x, y in poly]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, n + j, n + i))
        self.add(verts, faces, mat, mtx)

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
        self.add(verts, [tuple(range(n))], mat, mtx)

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
        faces = []
        for i in range(n):
            j = (i + 1) % n
            faces.append((0, 2 + j, 2 + i))
            faces.append((1, 2 + n + i, 2 + n + j))
            faces.append((2 + i, 2 + j, 2 + n + j, 2 + n + i))
        self.add(verts, faces, mat, mtx)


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
    one material slot per material, and cube-projected UV0 (1 UV unit = 1 m)."""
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
    # cube-projected UVs
    uv = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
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
