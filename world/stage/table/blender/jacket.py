# The work jacket of the kitchen (D561), hung by its collar from the corner post of the empty chair, as on a peg: a sack coat cut out of a closed body, let fall by Blender's cloth; collar, lapels, pocket and buttons are laid on the cloth
# in its uncut shape and go with it. Imagined, `estimate`.
#   blender -b -t 4 --factory-startup -P jacket.py -- OUT.npz [frames]        (build.py reads the result; metres, in the frame of the chair, which faces -y)
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index("--") + 1:]; OUT = A[0]; FRAMES = int(A[1]) if len(A) > 1 else 60
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
PEG = Vector((.196, .205, .982))             # where the loop of the collar hangs: the top of the post on the side away from the lamp
def link(me, name): o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def tube(a, b, ra, rb, flat=1.0, n=32):
    a, b = Vector(a), Vector(b); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=ra, radius2=rb, depth=(b - a).length); q = (b - a).to_track_quat('Z', 'Y')
    for v in bm.verts: p = q @ v.co; p.y *= flat; v.co = p + (a + b) / 2
    me = bpy.data.meshes.new("tube"); bm.to_mesh(me); return link(me, "tube")
def box(c, h, rx=0.):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts: v.co = Vector((v.co.x * h[0], v.co.y * h[1], v.co.z * h[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.005, segments=2, affect='EDGES'); me = bpy.data.meshes.new("box"); bm.to_mesh(me); o = link(me, "box"); o.location = c; o.rotation_euler.x = rx; return o

# ---- the coat as it is cut, about the middle of its neck; z = 0 at the seam of the collar
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=40, radius=1); k = lambda t, p: math.copysign(abs(t) ** p, t)
for v in bm.verts:
    x, y, z = v.co; v.co = Vector((k(x, .6) * .235, k(y, .7) * .078, k(z, .5) * .36 - .355))
    if v.co.z > -.06: v.co.z -= abs(v.co.x) * .20 * min(1, (v.co.z + .06) / .06)
me = bpy.data.meshes.new("body"); bm.to_mesh(me); parts = [link(me, "body")]
for s in (-1, 1): parts.append(tube((s * .195, 0, -.085), (s * .285, -.02, -.66), .072, .058, .72))
parts.append(tube((0, .0, -.06), (0, .012, .075), .074, .070, .86))
bpy.context.view_layer.objects.active = parts[0]
for p in parts: p.select_set(True)
bpy.ops.object.join(); g = parts[0]; g.name = "coat"
m = g.modifiers.new("r", "REMESH"); m.mode = 'VOXEL'; m.voxel_size = .0145
m = g.modifiers.new("s", "SMOOTH"); m.iterations = 5; m.factor = .5
bpy.ops.object.modifier_apply(modifier="r"); bpy.ops.object.modifier_apply(modifier="s")
bm = bmesh.new(); bm.from_mesh(g.data)
LAP = -.31                                   # the opening falls apart from here up
def off(p):
    x, y, z = p
    if z < -.655 and abs(x) < .222: return True
    if abs(x) >= .222 and z < -.625: return True
    if z > .030: return True
    if y < 0 and abs(x) < .010 + max(0, z - LAP) * .20: return True
    return False
bmesh.ops.delete(bm, geom=[v for v in bm.verts if off(v.co)], context='VERTS')
rim = [v for v in bm.verts if v.is_boundary]
for _ in range(14):
    new = [(v, sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), Vector()) / max(1, sum(e.is_boundary for e in v.link_edges))) for v in rim]
    for v, c in new: v.co = v.co.lerp(c, .6)
bm.verts.index_update(); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
rest = np.array([v.co for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]; tree = BVHTree.FromPolygons([tuple(p) for p in rest], F); bm.to_mesh(g.data); print("coat", len(rest), len(F))

# ---- what is laid on it: grids of points, each bound to the cloth below
laid = []                                    # (rows of (point, height over the cloth), kind)
def front(x, z):                             # the outside of the front at this place
    c, n, i, _ = tree.ray_cast(Vector((x, -.5, z)), Vector((0, 1, 0))); 
    if c is None or c.y > .03: c, n, i, _ = tree.find_nearest(Vector((x, -.09, z)))
    return c, i
def near(p): c, n, i, _ = tree.find_nearest(p); return c, i
def bind(c, i, h):
    a, b, d = (Vector(rest[q]) for q in F[i]); n = (b - a).cross(d - a); w = n.length_squared; l0 = (d - b).cross(c - b).dot(n) / w; l1 = (a - d).cross(c - d).dot(n) / w; return (i, l0, l1, 1 - l0 - l1, h)
def edge(z): return .010 + max(0, z - LAP) * .20
def grid(rows, kind): laid.append((rows, kind))
for s in (-1, 1):
    rows = []; n = 34                        # the lapel: from the button up to the notch, its outer edge a long soft line
    for j in range(n + 1):
        z = LAP + .02 + (-.052 - LAP - .02) * j / n; t = j / n; inner = edge(z) - .004; outer = inner + .004 + .080 * min(1, t * 1.18) ** .8; row = []
        for i in range(11): u = i / 10; x = inner + (outer - inner) * u; zz = z + (.026 * u * t ** 3); c, f = front(s * x, zz); row.append(bind(c, f, .0045 + .006 * math.sin(math.pi * min(1, u * 1.1)) * (1 - .5 * t)))
        rows.append(row)
    grid(rows, 1)
rows = []; n = 72                            # the leaf of the collar, from the fold round the neck out over the shoulders
for j in range(n + 1):
    a = (j / n * 2 - 1) * 2.62; row = []; ends = abs(j / n * 2 - 1)
    for i in range(12):
        u = i / 11; r = .070 + .062 * u + .012 * u * ends ** 6; z = .032 + .010 * math.sin(math.pi * u) - (.075 + .02 * ends ** 3) * u ** 1.1; p = Vector((math.sin(a) * r, math.cos(a) * r * .92 + .008, z)); c, f = near(p); row.append(bind(c, f, .0055 + .005 * math.sin(math.pi * u)))
    rows.append(row)
grid(rows, 1)
def patch(x0, x1, z0, z1, h, kind, nx=14, nz=6, skew=0.):
    rows = []
    for j in range(nz + 1):
        row = []
        for i in range(nx + 1): x = x0 + (x1 - x0) * i / nx; c, f = front(x, z0 + (z1 - z0) * j / nz + skew * (i / nx - .5)); row.append(bind(c, f, h))
        rows.append(row)
    grid(rows, kind)
patch(.085, .175, -.215, -.192, .0045, 1, skew=.012)                       # breast pocket, his left
for s in (-1, 1): patch(s * .075, s * .190, -.46, -.405, .0045, 1)
buttons = [bind(*front(.026, z), .006) for z in (-.33, -.43, -.53)]
back = bind(*near(Vector((0, .08, .015))), 0)

# ---- hung up: the loop at the back of the collar on the post
tilt = Matrix.Rotation(-.10, 4, 'X'); put = Matrix.Translation(PEG) @ Matrix.Rotation(-.12, 4, 'Z') @ tilt @ Matrix.Translation(Vector((0, -.078, -.025)))
for v in g.data.vertices: v.co = put @ v.co
vg = g.vertex_groups.new(name="pin")
for i, p in enumerate(rest):
    d = math.hypot(p[0], (p[2] - .025) * 1.2)
    if p[1] > .03 and d < .038: vg.add([i], 1., 'REPLACE')
for x in (-.2115, .2015): box((x, .222, .74), (.021, .013, .222), -.17)
for z, y, h in ((.539, .200, .026), (.682, .216, .026), (.899, .246, .054)): box((-.005, y, z), (.21, .011, h), -.13)
box((-.01, -.015, .432), (.215, .205, .013))
for o in S.objects:
    if o.name.startswith("box"): c = o.modifiers.new("c", "COLLISION"); o.collision.thickness_outer = .006; o.collision.cloth_friction = 12
c = g.modifiers.new("cloth", "CLOTH"); q = c.settings; q.quality = 6; q.mass = .42; q.tension_stiffness = q.compression_stiffness = 40; q.shear_stiffness = 18; q.bending_model = 'ANGULAR'; q.bending_stiffness = 1.6; q.tension_damping = q.compression_damping = 12; q.shear_damping = 10; q.bending_damping = 2.; q.air_damping = 2.2; q.vertex_group_mass = "pin"; q.pin_stiffness = 1
k_ = c.collision_settings; k_.use_collision = True; k_.collision_quality = 2; k_.distance_min = .006; k_.use_self_collision = True; k_.self_distance_min = .005; k_.self_friction = 8
c.point_cache.frame_start = 1; c.point_cache.frame_end = FRAMES; S.frame_end = FRAMES
import time; t0 = time.time()
for f in range(1, FRAMES + 1):
    S.frame_set(f)
    if f % 5 == 0: e = g.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices; print(f, round(time.time() - t0), [round(v, 3) for q_ in (min(v.co.z for v in e), min(v.co.x for v in e), max(v.co.x for v in e)) for v in (q_,)], flush=True)
dep = bpy.context.evaluated_depsgraph_get(); e = g.evaluated_get(dep).to_mesh(); X = np.array([v.co for v in e.vertices]); N = np.array([v.normal for v in e.vertices]); print("hung", X.min(0), X.max(0))
assert len(X) == len(rest)
for _ in range(2):                           # the small crinkles of the net are taken out
    s_, k2 = np.zeros_like(X), np.zeros(len(X))
    for a, b in ((0, 1), (1, 2), (2, 0)):
        T = np.array(F); np.add.at(s_, T[:, a], X[T[:, b]]); np.add.at(k2, T[:, a], 1); np.add.at(s_, T[:, b], X[T[:, a]]); np.add.at(k2, T[:, b], 1)
    X = X * .5 + s_ / np.maximum(k2, 1)[:, None] * .5
fn = np.zeros_like(X); T = np.array(F); n_ = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]])
for a in range(3): np.add.at(fn, T[:, a], n_)
fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
def at(b): i, l0, l1, l2, h = b; t = F[i]; l = np.array([l0, l1, l2])[:, None]; n = (fn[t] * l).sum(0); return (X[t] * l).sum(0) + n / (np.linalg.norm(n) + 1e-9) * h
P, Q, K = [list(p) for p in X], [f + [-1] for f in F], [0] * len(F)
for rows, kind in laid:
    G = np.array([[at(b) for b in r] for r in rows])
    for _ in range(4): H = G.copy(); H[1:-1, 1:-1] = (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:]) / 4; H[1:-1, -1] = (G[:-2, -1] + G[2:, -1]) / 2 * .6 + G[1:-1, -1] * .4; G = G * .4 + H * .6
    o = len(P); w = G.shape[1]; P += G.reshape(-1, 3).tolist()
    for j in range(len(G) - 1):
        for i in range(w - 1): Q.append([o + j * w + i, o + j * w + i + 1, o + (j + 1) * w + i + 1, o + (j + 1) * w + i]); K.append(kind)
B = [at(b) for b in buttons]
np.savez_compressed(OUT, P=np.array(P), F=np.array(Q), K=np.array(K), B=np.array(B))
