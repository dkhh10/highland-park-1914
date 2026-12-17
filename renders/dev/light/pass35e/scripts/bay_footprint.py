"""Light pass 35e: the UV2 footprint of env.wall.bay_4storey (lod0, shipped .glb) in instance 1's atlas rect (126 px
at 3512, 2638 top-down), labels and distances (light_pass.py island_footprints) around the pier island at the sash_walk
seam, and the islands' UV extents across the pier rows.  blender -b --factory-startup -P bay_footprint.py"""
import os, sys
import bpy
import numpy as np
ROOT = os.getcwd()
src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
src = src[: src.rindex("main()")]
G = {"__name__": "lp", "__file__": "light_pass.py"}
sys.argv = ["x"]
exec(compile(src, "light_pass.py", "exec"), G)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets/env/env.wall.bay_4storey.glb"))
obs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("objects", [(o.name, [u.name for u in o.data.uv_layers]) for o in obs])
o = [x for x in obs if "lod0" in x.name or len(obs) == 1][0] if any("lod0" in x.name for x in obs) else obs[0]
me = o.data
W = H = 4096
uvname = [u.name for u in me.uv_layers][1]
la = me.uv_layers[uvname]
n = len(me.loops); uv = np.empty(n * 2); la.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
s, ox, oy_top = 126, 3512, 2638
# glTF importer gives Blender UV (v up). Atlas: u' = u*s/W + ox/W ; bottom-origin v' = v*s/H + (H - oy_top - s)/H
uv2 = uv * (s / W, s / H) + (ox / W, (H - oy_top - s) / H)
na = me.uv_layers.new(name="LMAtlas"); na.data.foreach_set("uv", uv2.ravel()); me.uv_layers.active = na
lab, dist = G["island_footprints"]([o], W, H)
for y in range(2736, 2748):
    by = H - 1 - y
    print(y, " ".join(f"{lab[by, x]:3d}:{dist[by, x]:.2f}" for x in range(3584, 3593)))
# island extents (top-down texel rows) of the islands whose UV boxes touch column 3588
t, l = G["uv_islands"](o)
T = t * (W, H)
for k in np.unique(l):
    P = T[l == k].reshape(-1, 2)
    if P[:, 0].min() <= 3588.5 <= P[:, 0].max():
        ytop = H - P[:, 1]
        if ytop.min() < 2750 and ytop.max() > 2733:
            print("island", k, "rows (top-down, continuous) %.3f - %.3f" % (ytop.min(), ytop.max()), "cols %.2f - %.2f" % (P[:, 0].min(), P[:, 0].max()))
# real-data check: the raw diagnostic bake (diag_inst.sh, 16 spp) of this rect through denoise_and_dilate without and
# with the island-aware gutter; the runtime's bilinear read at the pier island's seam-side edge (top-down row 2743.69)
RAW = os.path.join(ROOT, "build/p35e/raw_diag16")
if os.path.isdir(RAW):
    by0, by1, bx0, bx1 = H - (oy_top + s) - 6, H - oy_top + 6, ox - 6, ox + s + 6
    ld = lambda k: np.array(np.load(os.path.join(RAW, f"inst_AB_{k}.npy"), mmap_mode="r")[by0:by1, bx0:bx1])
    D, Pp, Nn = ld("DIFFUSE"), ld("POSITION"), ld("NORMAL")
    cov = D[..., 3] > 0.5
    REC = np.array([0.2126, 0.7152, 0.0722])
    isl = (lab[by0:by1, bx0:bx1], dist[by0:by1, bx0:bx1])
    a = G["denoise_and_dilate"](D[..., :3].copy(), cov, surf=(Pp, Nn)) @ REC
    b = G["denoise_and_dilate"](D[..., :3].copy(), cov, surf=(Pp, Nn), isl=isl) @ REC
    row = lambda y: (H - 1 - y) - by0
    for y in range(2739, 2747):
        print("row", y, "cov", int(cov[row(y), 3588 - bx0]), "old %.2e new %.2e" % (a[row(y), 3588 - bx0], b[row(y), 3588 - bx0]))
    # bilinear across rows at the seam edge (continuous top-down y = 2743.69 -> between centres 2743.5 and 2744.5)
    f = 2743.69 - 2743.5
    for c in (3582, 3586, 3590):
        print("col", c, "edge read old %.2e new %.2e, interior row 2742 %.2e" % ((1 - f) * a[row(2743), c - bx0] + f * a[row(2744), c - bx0], (1 - f) * b[row(2743), c - bx0] + f * b[row(2744), c - bx0], b[row(2742), c - bx0]))
