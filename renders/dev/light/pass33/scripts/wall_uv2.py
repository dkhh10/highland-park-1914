"""Light pass 33 step F: UV2 layout of env.wall.bay_4storey (lod0) and the baked texels under it.
  blender -b --factory-startup -P build/p33/wall_uv2.py -- <instance index>
Prints every polygon: normal, local bbox (ft), UV2 bbox (instance 0-1), and the mean decoded bake under
its UV2 bbox for the chosen instance (assets/light/shop_se.inst.lm.webp, lightmapST from the record).
Also lists polygon pairs whose UV2 rectangles overlap (shared texels).
"""
import json
import sys

import bpy
import numpy as np

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
IDX = int(ARGS[0]) if ARGS else 5
FT = 0.3048
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="assets/env/env.wall.bay_4storey.glb")
objs = [o for o in bpy.data.objects if o.type == "MESH"]
print("objects", [(o.name, len(o.data.polygons), [u.name for u in o.data.uv_layers]) for o in objs])
rec = json.load(open("assets/light/shop_se.lightmap.json"))
st = rec["instances"]["env.wall.bay_4storey"]["lightmapST"][IDX]
rng = rec["atlases"]["inst"]["range"]
img = bpy.data.images.load("//" + "assets/light/shop_se.inst.lm.webp") if False else bpy.data.images.load(bpy.path.abspath("assets/light/shop_se.inst.lm.webp"))
W, H = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)   # row 0 = bottom (Blender)
print("atlas", W, H, "range", rng, "ST", st)


def sample(u0, u1, v0, v1):
    # instance uv -> atlas uv: uv * scale + offset (record convention), v as stored in glTF (top-down)
    au0, au1 = u0 * st[0] + st[2], u1 * st[0] + st[2]
    av0, av1 = v0 * st[1] + st[3], v1 * st[1] + st[3]
    out = {}
    for name, flip in (("glTF-v", True), ("blender-v", False)):
        a, b = (1 - av1, 1 - av0) if flip else (av0, av1)
        x0, x1 = int(au0 * W), max(int(au0 * W) + 1, int(np.ceil(au1 * W)))
        y0, y1 = int(a * H), max(int(a * H) + 1, int(np.ceil(b * H)))
        blk = px[y0:y1, x0:x1, :3]
        out[name] = float(blk.mean()) if blk.size else float("nan")
    return out


rows = []
for o in objs:
    me = o.data
    uv = me.uv_layers[1] if len(me.uv_layers) > 1 else None
    if uv is None:
        print(o.name, "no UV2")
        continue
    mw = o.matrix_world
    for p in me.polygons:
        co = np.array([mw @ me.vertices[i].co for i in p.vertices]) / FT
        uvs = np.array([uv.data[li].uv[:] for li in p.loop_indices])
        n = (mw.to_3x3() @ p.normal).normalized()
        rows.append((o.name, p.index, tuple(round(x, 2) for x in n), co.min(0), co.max(0), uvs.min(0), uvs.max(0), p.area / FT / FT, me.materials[p.material_index].name if me.materials else ""))
print("polygons", len(rows))
for r in rows:
    # Blender stores UV with v flipped from glTF (v_b = 1 - v_g)
    s = sample(r[5][0], r[6][0], 1 - r[6][1], 1 - r[5][1])
    print(f"{r[0]}#{r[1]} n {r[2]} local ft min {np.round(r[3],2)} max {np.round(r[4],2)} area {r[7]:.1f} ft2 mat {r[8]} | UV2 u {r[5][0]:.4f}-{r[6][0]:.4f} v {r[5][1]:.4f}-{r[6][1]:.4f} | bake mean {s}")
ov = []
for i in range(len(rows)):
    for j in range(i + 1, len(rows)):
        a, b = rows[i], rows[j]
        du = min(a[6][0], b[6][0]) - max(a[5][0], b[5][0])
        dv = min(a[6][1], b[6][1]) - max(a[5][1], b[5][1])
        if du > 1e-4 and dv > 1e-4:
            ov.append((a[1], a[2], b[1], b[2], round(du * dv, 6)))
print("UV2 bbox overlaps", len(ov))
for x in ov[:60]:
    print("  overlap", x)
