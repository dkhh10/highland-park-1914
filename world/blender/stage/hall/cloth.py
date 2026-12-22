"""Clothes and rags of the hall, hung and dropped by cloth simulation (no downloads).
Cuts are estimates of ordinary working clothes of about 1913: sack jacket, long coat, waistcoat, apron.
Writes build/hall/cloth.npz: <name>_v<lod> (x y z nx ny nz u v cavity wear), <name>_f<lod>; read by kit_objects.py
  blender -b --factory-startup -t 4 -P world/blender/stage/hall/cloth.py [-- names to make again]
Local frame: nail at the origin, wall behind (x = 0), +x into the room, z up; rags lie on z = 0.
"""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
out = {}
FILE = f"{ROOT}/build/hall/cloth.npz"; ONLY = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []  # names to make again
if ONLY: out.update(np.load(FILE))


def grid(nu, nv, fn, closed=False):
    """fn(u, v) -> xyz over 0..1; returns verts, quads, uv (0..1)."""
    us = np.linspace(0, 1, nu + (0 if closed else 1), endpoint=not closed); vs = np.linspace(0, 1, nv + 1); m = len(us)
    V = [fn(u, v) for v in vs for u in us]; F = []
    for j in range(nv):
        for i in range(nu): a, b = j * m + i, j * m + (i + 1) % m; F.append((a, b, b + m, a + m))
    return V, F, [(u, v) for v in vs for u in us], m


def interp(t, xs, ys): return float(np.interp(t, xs, ys))


def jacket(L, chest, sleeve=.60, twist=0., seed=0):
    """Open-fronted jacket: collar fold, shoulders, body; sleeves sewn on with springs. Worn shape, then dropped."""
    rng = np.random.default_rng(seed); nu, nv = 76, 52
    # profile from collar tip over the fold down to the hem: (half width y, half depth x, height)
    S = [0, .05, .09, .13, .21, .30, .42, .70, 1.]
    W = [.092, .080, .074, .078, .150, .205, chest * .50, chest * .50, chest * .54]; Dp = [.088, .076, .070, .074, .085, .105, .125, .125, .140]
    Z = [-.040, .012, .012, -.035, -.055, -.095, -.20, -.20 - (L - .20) * .5, -L]
    def body(u, v):
        a = math.pi / 2 + (u * .985 + .0075) * 2 * math.pi  # opening at the front (+x)
        a = (u * .985 + .0075) * 2 * math.pi
        w, d, z = (interp(v, S, k) for k in (W, Dp, Z)); s = abs(math.sin(a)) ** .85 * np.sign(math.sin(a))
        lap = .012 * math.exp(-((u if u < .5 else u - 1) / .05) ** 2) * (1 if u < .5 else -1)
        return (d * math.cos(a) + lap, w * s, z - .05 * abs(math.sin(a)) * math.exp(-((v - .28) / .08) ** 2))
    V, F, UV, m = grid(nu, nv, body); E = []; part = [0] * len(V); uvm = [(u * (chest * 2 + .15), v * (L + .15)) for u, v in UV]; body_n = len(V)
    if sleeve:
        for sg in (-1, 1):
            ns, nt = 26, 40; o = len(V)
            def tube(u, v, sg=sg):
                a = u * 2 * math.pi; r = interp(v, [0, .2, 1], [.088, .080, .062]); ang = math.radians(16); t = v * sleeve
                c = np.array([.0, sg * (.196 + math.sin(ang) * t), -.165 - math.cos(ang) * t]); return tuple(c + np.array([r * math.cos(a), sg * .75 * r * math.sin(a) * math.cos(ang), r * math.sin(a) * .5 * (1 - min(v * 6, 1)) + .0]))
            v2, f2, uv2, mm = grid(ns, nt, tube, closed=True); V += v2; F += [tuple(q + o for q in f) for f in f2]; uvm += [(u * .5 + 2 + sg, v * sleeve) for u, v in uv2]; part += [1] * len(v2)
            B = np.array(V[:body_n])
            for i in range(mm):  # sewing springs from the sleeve head to the nearest place of the body
                p = np.array(v2[i]); d = np.linalg.norm(B - p, axis=1) + 1e3 * (np.sign(B[:, 1]) != sg); E.append((o + i, int(d.argmin())))
    pin = [int(np.linalg.norm(np.array(V[:body_n]) - np.array([-.070 + 0, dy, .012]), axis=1).argmin()) for dy in np.linspace(-.022, .022, 5) + twist]
    return V, F, E, uvm, pin


def apron():
    nu, nv = 44, 56
    def fn(u, v): w = interp(v, [0, .28, .34, 1], [.13, .15, .38, .40]); return (.05 + .02 * math.sin(u * 9), (u - .5) * 2 * w, -.18 - v * .95)
    V, F, UV, m = grid(nu, nv, fn); uvm = [(u * .8, v) for u, v in UV]; o = len(V); E = []
    # neck band as a narrow ribbon from corner to corner over the nail
    n = 24; rib = [(.045, .13 * math.cos(math.pi * i / n) * 1., -.18 + .18 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for p in rib: V += [p, (p[0] + .001, p[1] * .86, p[2] - .018)]; uvm += [(0, 0), (.02, 0)]
    F += [(o + 2 * i, o + 2 * i + 2, o + 2 * i + 3, o + 2 * i + 1) for i in range(n)]
    E = [(o, nu), (o + 1, nu - 2), (o + 2 * n, 0), (o + 2 * n + 1, 2)]
    return V, F, E, uvm, [o + n, o + n + 1, o + n - 1, o + n + 2, o + n - 2]


def rag(w, h, seed):
    rng = np.random.default_rng(seed); nu, nv = 46, int(46 * h / w); ph = rng.random(6) * 6.28; k = rng.uniform(9, 16, 3)
    def fn(u, v):
        x = (u - .5) * w; z = v * h * .8 + .03
        return (.06 * math.sin(x * k[0] * 2 + ph[0] + v * 3) + .04 * math.sin(v * k[1] + ph[1]) + .02 * math.sin(x * 60 + ph[2]), x * .55 + .03 * math.sin(v * k[2] + ph[3]), z)
    V, F, UV, m = grid(nu, nv, fn); return V, F, [], [(u * w, v * h) for u, v in UV], []


def run(name, data, frames, lods, wall=True, floor=False, bend=1.2, thick=.0022, mass=.32, stiff=18):
    if ONLY and name not in ONLY: return
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; V, F, E, uvm, pin = data
    me = bpy.data.meshes.new(name); me.from_pydata(V, E, F); uv = me.uv_layers.new(name="uv")
    for l in me.loops: uv.data[l.index].uv = uvm[l.vertex_index]
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if pin: g = o.vertex_groups.new(name="pin"); g.add(pin, 1., "REPLACE")
    def solid(size, loc):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc); c = bpy.context.object; c.scale = size; bpy.ops.object.transform_apply(location=False, scale=True)
        c.modifiers.new("c", "COLLISION"); c.collision.thickness_outer = .003; c.collision.cloth_friction = 18; return c
    if wall: solid((.2, 3, 3), (-.102 - .09, 0, 0)); 
    if floor: solid((3, 3, .2), (0, 0, -.1))
    md = o.modifiers.new("cloth", "CLOTH"); s, c = md.settings, md.collision_settings
    s.quality = 6; s.mass = mass / 60; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = 6; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 8; s.shear_damping = 6; s.bending_damping = 1; s.air_damping = 7
    if E: s.use_sewing_springs = True; s.sewing_force_max = 6
    if pin: s.vertex_group_mass = "pin"; s.pin_stiffness = 30
    c.use_self_collision = True; c.self_distance_min = .004; c.distance_min = .003; c.collision_quality = 3; c.self_friction = 12
    md.point_cache.frame_start = 1; md.point_cache.frame_end = frames; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bm = bmesh.new(); bm.from_mesh(m2)
    bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context="EDGES"); bm.to_mesh(m2); bm.free()
    o2 = bpy.data.objects.new(name + "2", m2); sc.collection.objects.link(o2); bpy.context.view_layer.objects.active = o2
    P0 = np.array([v.co for v in m2.vertices]); print(name, "sim", P0.min(0).round(3), P0.max(0).round(3), flush=True)
    a = o2.modifiers.new("s", "SUBSURF"); a.levels = 1
    b = o2.modifiers.new("t", "SOLIDIFY"); b.thickness = thick; b.offset = 0; b.use_rim = True
    dec = o2.modifiers.new("d", "DECIMATE"); dg = bpy.context.evaluated_depsgraph_get(); full = None
    for q, want in enumerate(lods):
        dec.ratio = 1.; bpy.context.view_layer.update(); n = len(o2.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().loop_triangles) or 1
        ev = o2.evaluated_get(bpy.context.evaluated_depsgraph_get()); t = ev.to_mesh(); t.calc_loop_triangles(); n = len(t.loop_triangles); ev.to_mesh_clear()
        dec.ratio = min(1, want / n); dec.use_collapse_triangulate = True; bpy.context.view_layer.update()
        ev = o2.evaluated_get(bpy.context.evaluated_depsgraph_get()); t = ev.to_mesh(); t.calc_loop_triangles(); T = len(t.loop_triangles)
        lp = np.empty(T * 3, "i4"); t.loop_triangles.foreach_get("loops", lp); vi = np.empty(len(t.loops), "i4"); t.loops.foreach_get("vertex_index", vi)
        co = np.empty(len(t.vertices) * 3, "f4"); t.vertices.foreach_get("co", co); co = co.reshape(-1, 3); vn = np.empty(len(t.vertices) * 3, "f4"); t.vertices.foreach_get("normal", vn); vn = vn.reshape(-1, 3)
        u = np.empty(len(t.loops) * 2, "f4"); t.uv_layers.active.data.foreach_get("uv", u); u = u.reshape(-1, 2)
        # cavity: share of 40 short rays that leave the folds
        bvh = BVHTree.FromPolygons([Vector(p) for p in co], [tuple(p.vertices) for p in t.polygons]); rng = np.random.default_rng(3); R = rng.normal(size=(40, 3)); R /= np.linalg.norm(R, axis=1, keepdims=True); cav = np.empty(len(co))
        for i, (p, n_) in enumerate(zip(co, vn)):
            d = R * np.sign(R @ n_)[:, None]; w = d @ n_; hit = 0.
            for r, k in zip(d, w): hit += k * (bvh.ray_cast(Vector(p + n_ * .004), Vector(r), .10)[0] is not None)
            cav[i] = 1 - hit / w.sum()
        co = co + ([.088, 0, 0] if wall else [-(co[:, 0].min() + co[:, 0].max()) / 2, -(co[:, 1].min() + co[:, 1].max()) / 2, -co[:, 2].min()])
        A = np.c_[co[vi[lp]], vn[vi[lp]], u[lp], cav[vi[lp]], np.zeros(len(lp))].round(4); uq, inv = np.unique(A, axis=0, return_inverse=True)
        out[f"{name}_v{q}"] = uq.astype("f4"); out[f"{name}_f{q}"] = inv.reshape(-1, 3).astype("i4"); print("  lod", q, T, "tris, cavity", cav.min().round(2), cav.mean().round(2), flush=True); ev.to_mesh_clear()
    np.savez_compressed(FILE, **out)  # after every piece: the run can be stopped and taken up again by name


G = (7000, 1300, 260)
run("jacket0", jacket(.72, .50, seed=1), 170, G)
run("jacket1", jacket(.76, .54, twist=.018, seed=2), 170, G, bend=2.4)
run("longcoat", jacket(1.02, .56, sleeve=.62, twist=-.01, seed=3), 120, G, bend=3.0, mass=.45, thick=.003)
run("waistcoat", jacket(.58, .47, sleeve=0, seed=4), 90, (4500, 900, 200))
run("apron", apron(), 90, (3600, 800, 160), bend=.5, thick=.0012, mass=.2)
for i, (w, h) in enumerate(((.46, .40), (.38, .52), (.60, .34))): run(f"rag{i}", rag(w, h, i + 5), 120, (2600, 420), wall=False, floor=True, bend=.12, thick=.0012, mass=.18, stiff=12)
print("DONE")
