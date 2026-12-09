"""Preview rendering helpers for the worker assets (Workbench or Eevee only; no Cycles).

Posed workers are skinned in numpy with the same linear-blend skinning as the far-crowd
vertex animation textures, so the previews show exactly what the baked data contains.
"""

import math
import os
import re

import bpy
import numpy as np
from mathutils import Matrix, Vector

import char_rig as cr
import char_style as cs

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mesh_object(name, V, F, colours, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], F.tolist())
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    flat = np.concatenate([colours, np.ones((len(colours), 1))], axis=1).ravel()
    ca.data.foreach_set("color", flat.astype(np.float32))
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def style_colours(arr, style):
    lin = {k: cs.hex_to_linear(v) for k, v in style["colours"].items()}
    c = np.array([lin[cr.REGIONS[r]] for r in arr["REG"]])
    return c * arr["WEAR"][:, None] if "WEAR" in arr else c


def visible_faces(arr, style):
    keep = np.isin(arr["PIECE"], [cr.PC[p] for p in style["pieces"]])
    F = arr["F"]
    return F[keep[F].all(axis=1)]


def add_worker(name, arr, sk, pose, style, place=Matrix.Identity(4)):
    S = cr.skin_matrices(sk, pose)
    P, _ = cr.lbs(arr, S)
    Ph = np.concatenate([P, np.ones((len(P), 1))], axis=1) @ np.array(place).T
    return mesh_object(name, Ph[:, :3], visible_faces(arr, style), style_colours(arr, style))


_cache = {}


def import_asset(asset_id, M, name=None, hide_children=()):
    """Import an asset glb and place its root with matrix M (Blender frame)."""
    cls = asset_id.split(".")[0]
    path = os.path.join(REPO, "assets", cls, asset_id + ".glb")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    for o in new:
        n = re.sub(r"\.\d{3}$", "", o.name)  # repeated imports get .001 suffixes
        if o.type == "EMPTY" and "_socket_" in n:
            o.hide_render = True
        if n.endswith("_pick") or "_lod1" in n or "_lod2" in n:
            o.hide_render = True
            o.hide_viewport = True
        for hc in hide_children:
            if "/" + hc in n:
                o.hide_render = True
    holder = bpy.data.objects.new(name or asset_id, None)
    bpy.context.scene.collection.objects.link(holder)
    for r in roots:
        r.parent = holder
    holder.matrix_world = M
    return holder


def workbench(scene, res=(900, 1200)):
    scene.render.engine = "BLENDER_WORKBENCH"
    sh = scene.display.shading
    sh.light = "STUDIO"
    sh.color_type = "VERTEX"
    sh.show_shadows = True
    sh.show_cavity = True
    sh.cavity_type = "WORLD"
    scene.display.shadow_shift = 0.1
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"


def material_colours_workbench():
    """Imported glb meshes have no vertex colours: give Workbench a per-object colour from
    their material base colour (MATERIAL mode would ignore our vertex colours)."""
    for o in bpy.data.objects:
        if o.type == "MESH" and not o.data.color_attributes:
            if o.active_material:
                bsdf = o.active_material.node_tree.nodes.get("Principled BSDF") if o.active_material.node_tree else None
                c = bsdf.inputs["Base Color"].default_value if bsdf else o.active_material.diffuse_color
                ca = o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
                n = len(o.data.vertices)
                ca.data.foreach_set("color", np.tile(np.array(c[:4], dtype=np.float32), n))


def camera(scene, loc, target, lens=50.0, sensor=36.0, name="cam"):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    scene.collection.objects.link(cam)
    cam.location = loc
    d = Vector(target) - Vector(loc)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    cam.data.sensor_width = sensor
    scene.camera = cam
    return cam


def render(scene, path):
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def load_rgb(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, img.channels)[::-1]
    bpy.data.images.remove(img)
    return a[:, :, :3]


def save_rgb(arr, path):
    h, w, _ = arr.shape
    img = bpy.data.images.new("out", w, h, alpha=False)
    flat = np.concatenate([arr[::-1], np.ones((h, w, 1), dtype=np.float32)], axis=2).ravel()
    img.pixels.foreach_set(flat.astype(np.float32))
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def sheet(tiles, cols, pad=6, bg=0.15):
    h = max(t.shape[0] for t in tiles)
    w = max(t.shape[1] for t in tiles)
    rows = (len(tiles) + cols - 1) // cols
    out = np.full((rows * (h + pad) + pad, cols * (w + pad) + pad, 3), bg, dtype=np.float32)
    for i, t in enumerate(tiles):
        r, c = divmod(i, cols)
        y, x = pad + r * (h + pad), pad + c * (w + pad)
        out[y:y + t.shape[0], x:x + t.shape[1]] = t
    return out


def label(arr, text, scale=2):
    """Stamp a tiny bitmap label (uppercase, digits, '.', '_') into the top-left corner."""
    font = _FONT
    x0, y0 = 6, 6
    for ch in text.upper():
        g = font.get(ch, font[" "])
        for r, row in enumerate(g):
            for c, bit in enumerate(row):
                if bit == "1":
                    arr[y0 + r * scale:y0 + (r + 1) * scale, x0 + c * scale:x0 + (c + 1) * scale] = (1.0, 0.85, 0.2)
        x0 += 4 * scale
        if x0 > arr.shape[1] - 4 * scale:
            break
    return arr


# 3x5 bitmap font
_G = {
    "A": "010101111101101", "B": "110101110101110", "C": "011100100100011", "D": "110101101101110",
    "E": "111100110100111", "F": "111100110100100", "G": "011100101101011", "H": "101101111101101",
    "I": "111010010010111", "J": "001001001101010", "K": "101101110101101", "L": "100100100100111",
    "M": "101111111101101", "N": "110101101101101", "O": "010101101101010", "P": "110101110100100",
    "Q": "010101101110011", "R": "110101110101101", "S": "011100010001110", "T": "111010010010010",
    "U": "101101101101111", "V": "101101101101010", "W": "101101111111101", "X": "101101010101101",
    "Y": "101101010010010", "Z": "111001010100111", "0": "111101101101111", "1": "010110010010111",
    "2": "110001010100111", "3": "110001010001110", "4": "101101111001001", "5": "111100110001110",
    "6": "011100111101111", "7": "111001010010010", "8": "111101111101111", "9": "111101111001110",
    ".": "000000000000010", "_": "000000000000111", "-": "000000111000000", " ": "000000000000000",
    "/": "001001010100100", ":": "000010000010000",
}
_FONT = {k: [v[i:i + 3] for i in range(0, 15, 3)] for k, v in _G.items()}
