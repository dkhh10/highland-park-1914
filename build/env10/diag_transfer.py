# Environment pass 10: which lod0 face does lightmap_transfer pick for each lod1 face of an asset?
#   blender -b --factory-startup -P build/env10/diag_transfer.py -- env.wall.bay_4storey
import os, sys
sys.path.insert(0, os.path.join(os.getcwd(), "world/blender"))
import build_env as BE
from mathutils.bvhtree import BVHTree
aid = BE.ARGS[0]
BE.reset()
mats = BE.make_materials()
px = BE.LM_TEXELS.get(aid, BE.LM_NOMINAL_PX)
o0 = BE.to_object(BE.ASSETS[aid](0), aid + "_lod0", mats)
info, minor = BE.lightmap_pack(o0, px)
print("pack", info, "px", px)
o1 = BE.to_object(BE.ASSETS[aid](1), aid + "_lod1", mats)
s = o0.data
suv = s.uv_layers["Lightmap"].data


def uvarea(p, lay):
    l = list(p.loop_indices)
    a = 0
    for j in range(1, len(l) - 1):
        p0, p1, p2 = lay[l[0]].uv, lay[l[j]].uv, lay[l[j + 1]].uv
        a += abs((p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y)) / 2
    return a * px * px


bvh = BVHTree.FromPolygons([v.co for v in s.vertices], [list(p.vertices) for p in s.polygons], epsilon=0.0)
for p in o1.data.polygons:
    if p.area < 0.5:
        continue
    loc, nrm, fi, dist = bvh.find_nearest(p.center)
    sp = s.polygons[fi]
    print(f"lod1 f{p.index} mat {o1.data.materials[p.material_index].name} n {tuple(round(c, 2) for c in p.normal)} c {tuple(round(c, 2) for c in p.center)} area {p.area:.2f}"
          f" -> lod0 f{fi} mat {s.materials[sp.material_index].name} n {tuple(round(c, 2) for c in sp.normal)} c {tuple(round(c, 2) for c in sp.center)} area {sp.area:.3f} uvTexels {uvarea(sp, suv):.2f} minor {fi in minor} dist {dist:.4f}")
