"""Light pass 33 step F: rasterise env.wall.bay_4storey lod0 UV2 at the instance's texel size (lightmapST
scale x 4096 px) and report texels claimed by polygons that face different ways (shared texels), and
the texel size in feet per face. Also the texel footprint of the shop-side dado (local +y, Z 0-3 ft).
  blender -b --factory-startup -P build/p33/wall_uv2_raster.py
"""
import json
from collections import defaultdict

import bpy
import numpy as np

FT = 0.3048
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="assets/env/env.wall.bay_4storey.glb")
o = [o for o in bpy.data.objects if o.name.endswith("_lod0")][0]
me = o.data
uv = me.uv_layers[1]
rec = json.load(open("assets/light/shop_se.lightmap.json"))
st = rec["instances"]["env.wall.bay_4storey"]["lightmapST"][0]
N = int(round(st[0] * 4096))
print("texels per instance side", N, "uv layers", [u.name for u in me.uv_layers])
owner = defaultdict(set)
mw = o.matrix_world
info = {}
for p in me.polygons:
    n = (mw.to_3x3() @ p.normal).normalized()
    key = tuple(int(round(x)) for x in n)
    co = np.array([mw @ me.vertices[i].co for i in p.vertices]) / FT
    uvs = np.array([uv.data[li].uv[:] for li in p.loop_indices])
    info[p.index] = (key, co.min(0).round(2), co.max(0).round(2), me.materials[p.material_index].name)
    # triangle fan raster at texel centres
    for k in range(1, len(uvs) - 1):
        tri = uvs[[0, k, k + 1]] * N
        x0, y0 = np.floor(tri.min(0)).astype(int)
        x1, y1 = np.ceil(tri.max(0)).astype(int)
        for ty in range(max(0, y0), min(N, y1 + 1)):
            for tx in range(max(0, x0), min(N, x1 + 1)):
                c = np.array([tx + 0.5, ty + 0.5])
                a, b, d = tri
                def s(p1, p2, p3):
                    return (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1])
                d1, d2, d3 = s(c, a, b), s(c, b, d), s(c, d, a)
                if not ((d1 < 0 or d2 < 0 or d3 < 0) and (d1 > 0 or d2 > 0 or d3 > 0)):
                    owner[(tx, ty)].add(p.index)
shared = {t: s for t, s in owner.items() if len({info[i][0] for i in s}) > 1}
print("texels covered", len(owner), "texels shared by polygons facing different ways", len(shared))
pairs = defaultdict(int)
for t, s in shared.items():
    pairs[tuple(sorted({(info[i][0], info[i][3]) for i in s}))] += 1
for k, v in sorted(pairs.items(), key=lambda kv: -kv[1])[:25]:
    print("  ", v, k)
# texel size: for each face, area in ft2 vs texels covered
cnt = defaultdict(int)
for t, s in owner.items():
    for i in s:
        cnt[i] += 1
print("faces (local frame: x along bay, y depth with +y = shop side, z up):")
for i, (n, lo, hi, m) in sorted(info.items()):
    area = me.polygons[i].area / FT / FT
    if area > 0.5:
        print(f"  #{i} n {n} {lo}..{hi} {m} area {area:.1f} ft2 texels {cnt[i]} -> {np.sqrt(area / max(cnt[i], 1)):.2f} ft/texel")
dado = [i for i, (n, lo, hi, m) in info.items() if n == (0, 1, 0) and hi[2] <= 3.01 and lo[1] >= -0.01]
print("shop-side faces below 3 ft:", [(i, info[i][3], cnt[i]) for i in dado])
for i in dado:
    ts = [t for t, s in owner.items() if i in s]
    others = defaultdict(int)
    for t in ts:
        for j in owner[t]:
            if j != i:
                others[(j, info[j][0], info[j][3], tuple(info[j][1]), tuple(info[j][2]))] += 1
    print(" dado face", i, "texels", len(ts), "also claimed by", dict(others))
