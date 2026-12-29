# The work jacket on the chair of the kitchen (D518): a sack coat cut out of a closed body and let fall over the back of the chair (a small cloth simulation of our own; Blender's crumpled it). Imagined, `estimate`.
#   blender -b -t 4 --factory-startup -P jacket.py -- OUT.npz        (build.py reads the result)
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector
OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def link(me, name):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def box(c, h, rx=0.0, name="box", bev=0.012):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts: v.co = Vector((v.co.x * h[0], v.co.y * h[1], v.co.z * h[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=3, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(me, name); o.location = c; o.rotation_euler.x = rx; return o
def tube(a, b, ra, rb, flat=1.0, n=24):
    a, b = Vector(a), Vector(b); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=ra, radius2=rb, depth=(b - a).length)
    q = (b - a).to_track_quat('Z', 'Y')
    for v in bm.verts:
        p = q @ v.co; p.y *= flat; v.co = p + (a + b) / 2
    me = bpy.data.meshes.new("tube"); bm.to_mesh(me); return link(me, "tube")

Y = 0.185                                   # middle of the back of the chair at shoulder height (m, chair standing at 0, facing -y)
parts = []
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1)
for v in bm.verts:                          # a body: broad at the shoulders, falling straight
    x, y, z = v.co
    k = lambda t, p: math.copysign(abs(t) ** p, t)
    v.co = Vector((k(x, .62) * .272, k(y, .7) * .115 + Y, k(z, .5) * .37 + .745))
    if v.co.z > .98: v.co.z -= abs(v.co.x) * .16 * min(1, (v.co.z - .98) / .1)
me = bpy.data.meshes.new("body"); bm.to_mesh(me); parts.append(link(me, "body"))
for s in (-1, 1): parts.append(tube((s * .215, Y, 1.005), (s * .385, Y - .035, .47), .078, .062, 1.0))
bpy.context.view_layer.objects.active = parts[0]
for p in parts: p.select_set(True)
bpy.ops.object.join(); g = parts[0]
m = g.modifiers.new("r", "REMESH"); m.mode = 'VOXEL'; m.voxel_size = .0125
m = g.modifiers.new("s", "SMOOTH"); m.iterations = 6; m.factor = .5
bpy.ops.object.modifier_apply(modifier="r"); bpy.ops.object.modifier_apply(modifier="s")
bm = bmesh.new(); bm.from_mesh(g.data)
def off(p):
    x, y, z = p
    if z < .455 and abs(x) < .285: return True                                      # hem
    if abs(x) > .285 and z < .505: return True                                        # cuffs
    if (x / .07) ** 2 + ((y - Y - .01) / .062) ** 2 < 1 and z > .98: return True      # neck
    lap = max(0, (z - .74)) * .23
    return y < Y and abs(x) < .012 + lap and z > .42                                 # open in front, the lapels fall apart
bmesh.ops.delete(bm, geom=[v for v in bm.verts if off(v.co)], context='VERTS')
big = max((len(v.link_faces) for v in bm.verts), default=0)
bm.to_mesh(g.data); print("garment", len(bm.verts))
bm.verts.ensure_lookup_table(); rim = [v for v in bm.verts if v.is_boundary]
for _ in range(14):                         # the cuts are made straight
    new = [(v, sum(((e.other_vert(v)).co for e in v.link_edges if e.is_boundary), Vector()) / max(1, sum(e.is_boundary for e in v.link_edges))) for v in rim]
    for v, c in new: v.co = v.co.lerp(c, .6)
for _ in range(3): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.verts.index_update()
F = [[v.index for v in f.verts] for f in bm.faces]; X = np.array([v.co for v in bm.verts]); rest = X.copy()
E = np.array([[v.index for v in e.verts] for e in bm.edges]); D = []
for e in bm.edges:                          # against folding: the vertices beyond an edge on both sides
    if len(e.link_faces) == 2:
        a, b = [[v.index for v in f.verts if v not in e.verts] for f in e.link_faces]; D.append((a[0], b[-1])); D.append((a[-1], b[0]))
D = np.array(D); C = np.concatenate([E, D]); rl = np.linalg.norm(X[C[:, 0]] - X[C[:, 1]], axis=1); K = np.concatenate([np.full(len(E), 1.), np.full(len(D), .10)])
sleeve = (np.abs(X[C[:, 0], 0]) > .285); rl[sleeve] *= 1.035; rl[~sleeve] *= 1.012     # cloth has a little more than it needs, and falls in folds
cnt = np.zeros(len(X)); np.add.at(cnt, C[:, 0], K); np.add.at(cnt, C[:, 1], K); cnt = cnt[:, None]
def boxes(P, X):
    """Out of the chair: its back, a little inclined, and its seat."""
    for c, h, rx in (((0, .222, .685), (.226, .012, .272), -.11), ((0, 0, .425), (.226, .2, .015), 0)):
        cr, sr = math.cos(rx), math.sin(rx); q = P - np.array(c); y, z = q[:, 1] * cr + q[:, 2] * sr, -q[:, 1] * sr + q[:, 2] * cr; L = np.stack([q[:, 0], y, z], 1); H = np.array(h); r = .016
        d = np.abs(L) - H; o = np.maximum(d, 0); n = np.linalg.norm(o, axis=1); inside = d.max(1); hit = np.where(n > 0, n, inside) < r
        if not hit.any(): continue
        near = np.clip(L, -H, H); out = L - near; ln = np.linalg.norm(out, axis=1, keepdims=True); M = near + out / np.maximum(ln, 1e-9) * r
        ins = (n == 0); w = X - np.array(c); W = np.stack([w[:, 0], w[:, 1] * cr + w[:, 2] * sr, -w[:, 1] * sr + w[:, 2] * cr], 1); dw = np.abs(W) - H; ax = np.where(dw.max(1) > 0, dw.argmax(1), d.argmax(1));  M2 = L.copy(); ii = np.arange(len(L)); M2[ii, ax] = np.where(W[ii, ax] < 0, -1, 1) * (H[ax] + r); M = np.where(ins[:, None], M2, M)
        L = np.where(hit[:, None], M, L); q = np.stack([L[:, 0], L[:, 1] * cr - L[:, 2] * sr, L[:, 1] * sr + L[:, 2] * cr], 1); P = np.where(hit[:, None], q + np.array(c), P)
        fr[hit] = True
    return P
fr = np.zeros(len(X), bool); V = np.zeros_like(X); dt = 1 / 90
rng = np.random.default_rng(3); X += rng.normal(0, .0006, X.shape)
for step in range(240):                     # little weight: the few steps of this simple solver could not carry all of it
    V[:, 2] -= (1.3 if step < 110 else .45) * dt; V *= .94;  P = X + V * dt; fr[:] = False
    for it in range(36):
        d = P[C[:, 0]] - P[C[:, 1]]; l = np.linalg.norm(d, axis=1); s_ = (K * (l - rl) / np.maximum(l, 1e-9) * .5)[:, None] * d; G = np.stack([np.bincount(C[:, 1], s_[:, k], len(P)) - np.bincount(C[:, 0], s_[:, k], len(P)) for k in range(3)], 1); P += G / cnt * 1.7
        if it % 3 == 2: P = boxes(P, X)
    P = boxes(P, X); P[fr] = X[fr] * .85 + P[fr] * .15 if step > 40 else P[fr]; V = (P - X) / dt; X = P
print("settled", X.min(0), X.max(0), "speed", np.abs(V).mean())
# collar and lapels: a strip turned back over the edge of the neck and of the opening
from mathutils.bvhtree import BVHTree
tree = BVHTree.FromPolygons([tuple(p) for p in X], F); extra, faces = [], []
nxt = {}
for e in bm.edges:
    if e.is_boundary: a, b = e.verts[0].index, e.verts[1].index; nxt.setdefault(a, []).append(b); nxt.setdefault(b, []).append(a)
zr = rest[:, 2]; wide = lambda i: (.055 if zr[i] > .97 else .055 + .012 * (zr[i] - .80) / .17 if zr[i] > .80 else .067 * max(0, (zr[i] - .70) / .10)) if (abs(rest[i, 0]) < .13 and (zr[i] > .97 or rest[i, 1] < Y)) else 0
R = 7; row = {}
for i in nxt:
    w = wide(i)
    if w <= .002: continue
    b = Vector(X[i]); out = Vector((math.copysign(1, rest[i, 0]) if zr[i] < 1.0 else rest[i, 0] * 14, 0 if zr[i] < 1.0 else (rest[i, 1] - Y - .01) * 16, -.12 if zr[i] < 1.0 else -.35)).normalized(); ids = [i]
    for k in range(1, R + 1):
        t = k / R; c, nn, _, _ = tree.find_nearest(b + out * w * t)
        ids.append(len(X) + len(extra)); extra.append(c + nn * (.0075 + .004 * math.sin(math.pi * t)))
    row[i] = ids
off_ = len(X)
for _ in range(12):                         # an even edge
    new = {}
    for i, ids in row.items():
        nb = [row[j] for j in nxt[i] if j in row]
        for k in range(1, R + 1):
            if nb: new[ids[k] - off_] = extra[ids[k] - off_].lerp(sum((extra[q[k] - off_] for q in nb), Vector()) / len(nb), .5)
    for k, v in new.items(): extra[k] = v
for i in row:
    for j in nxt[i]:
        if j in row and i < j:
            for k in range(R): faces.append([row[i][k], row[j][k], row[j][k + 1], row[i][k + 1]])
P = np.concatenate([X, np.array(extra)]) if extra else X; T = [list(f) + [-1] * (4 - len(f)) for f in F + faces]
np.savez_compressed(OUT, P=P, F=np.array(T), R=np.concatenate([rest, np.array(extra)]) if extra else rest)
