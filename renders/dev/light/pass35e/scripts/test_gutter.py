"""Light pass 35e: unit check of island_footprints + gutter_fill (light_pass.py) on two synthetic UV islands of one
mesh, 1.97 texels apart (as the wall bays: a 2-texel layout gap in a 126-texel rect of a 128-texel layout).
  blender -b --factory-startup -P renders/dev/light/pass35e/scripts/test_gutter.py"""
import os, sys
import bpy, bmesh
import numpy as np
ROOT = os.getcwd()
src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
src = src[: src.rindex("main()")]
G = {"__name__": "lp", "__file__": "light_pass.py"}
sys.argv = ["x"]
exec(compile(src, "light_pass.py", "exec"), G)
W = H = 32
me = bpy.data.meshes.new("t"); bm = bmesh.new(); uvl = bm.loops.layers.uv.new("LMAtlas")
def quad(x0, y0, x1, y1, z):
    vs = [bm.verts.new((x0, y0, z)), bm.verts.new((x1, y0, z)), bm.verts.new((x1, y1, z)), bm.verts.new((x0, y1, z))]
    f = bm.faces.new(vs)
    for lp in f.loops:
        lp[uvl].uv = (lp.vert.co.x / W, lp.vert.co.y / H)
# island A: texel rows y 4.3 .. 7.2 ; island B: y 9.17 .. 14 (gap 1.97)
quad(3.0, 4.3, 20.0, 7.2, 0); quad(3.0, 9.17, 20.0, 14.0, 1)
bm.to_mesh(me); bm.free()
o = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(o)
me.uv_layers.active = me.uv_layers["LMAtlas"]
lab, dist = G["island_footprints"]([o], W, H)
cov = np.zeros((H, W), bool); val = np.zeros((H, W, 3), np.float32)
for y in range(H):
    for x in range(W):
        cx, cy = x + 0.5, y + 0.5
        if 3 <= cx <= 20 and 4.3 <= cy <= 7.2:
            cov[y, x] = True; val[y, x] = 1e-4
        if 3 <= cx <= 20 and 9.17 <= cy <= 14:
            cov[y, x] = True; val[y, x] = 0.3
print("rows covered A", sorted(set(np.nonzero(cov & (val[..., 0] < 1e-3))[0])), "B", sorted(set(np.nonzero(val[..., 0] > 0.1)[0])))
print("labels col 10:", [int(v) for v in lab[:, 10]])
print("dist   col 10:", [round(float(v), 2) for v in dist[:, 10]])
# world positions and normals per texel as the POSITION / NORMAL bakes give them (B is another surface, 10 m away)
pos = np.zeros((H, W, 3), np.float32); nrm = np.zeros((H, W, 3), np.float32); nrm[..., 2] = 1.0
yy, xx = np.mgrid[0:H, 0:W]
pos[..., 0] = xx + 0.5; pos[..., 1] = yy + 0.5; pos[..., 2] = np.where(val[..., 0] > 0.1, 10.0, 0.0)
surf = (pos, nrm)
old = G["denoise_and_dilate"](val.copy(), cov, surf=surf)
new = G["denoise_and_dilate"](val.copy(), cov, surf=surf, isl=(lab, dist))
for nm, a in (("old", old), ("new", new)):
    print(nm, "col 10 rows 3-10:", [f"{v:.2e}" for v in a[3:11, 10, 0]])
# bilinear read at A's last half texel (y = 7.1): mix of rows 6 and 7 centres (6.5, 7.5)
def bil(a, y):
    r0 = int(np.floor(y - 0.5)); f = y - 0.5 - r0
    return (1 - f) * a[r0, 10, 0] + f * a[r0 + 1, 10, 0]
print("bilinear at A's edge y 7.15: old %.2e new %.2e (own 1e-4)" % (bil(old, 7.15), bil(new, 7.15)))
assert abs(bil(new, 7.15) - 1e-4) < 1e-6
assert abs(bil(new, 9.2) - 0.3) < 1e-6
print("PASS")
