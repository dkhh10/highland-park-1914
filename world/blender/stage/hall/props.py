"""Scanned CC0 props (Poly Haven, docs/showpiece/credits.md) thinned for the kit.
Reads the downloaded glTF, writes build/hall/props.npz (read by kit_objects.py).
  blender -b --factory-startup -t 4 -P world/blender/stage/hall/props.py -- <downloads folder>
"""
import json, os, sys
import bpy, bmesh
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
DL = sys.argv[sys.argv.index("--") + 1]
# name: (scan, triangles near, triangles far, material to skip)
PROPS = dict(barrel=("wine_barrel_01", 1500, 220), bucket=("wooden_bucket_01", 900, 160), stool=("wooden_stool_01", 900, 150), ladder=("wooden_ladder", 900, 200),
             vice=("bench_vice_01", 1500, 200), broom=("wooden_broom", 1200, 120), spade=("rusted_spade_01", 700, 100), wrench=("pipe_wrench", 700, 80),
             table=("WoodenTable_01", 952, 200), jug=("metal_jug", 900, 120), hammer=("cross_pein_hammer", 500, 60), lantern=("Lantern_01", 2600, 200))
out = {}
for name, (scan, near, far) in PROPS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{DL}/{scan}/{scan}.gltf")
    obs = [o for o in bpy.context.scene.objects if o.type == "MESH" and "glass" not in o.name.lower() and "Icosphere" not in o.name]
    # vertices to world, one mesh; bristles keep a flag
    P, N, UV, FL, F, k = [], [], [], [], [], 0
    bm_all = bpy.data.meshes.new("all"); parts = []
    for o in obs:
        o.data.transform(o.matrix_world); o.matrix_world.identity()
        bpy.context.view_layer.objects.active = o
        for ob in bpy.context.scene.objects: ob.select_set(ob is o)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode="OBJECT")
    tot = sum(len(o.data.polygons) for o in obs)
    for q, want in enumerate((near, far)):
        P, N, UV, FL, F, k = [], [], [], [], [], 0
        for o in obs:
            m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, max(want * len(o.data.polygons) / tot, 24) / len(o.data.polygons)); m.use_collapse_triangulate = True
            ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); me.calc_loop_triangles(); n = len(me.loop_triangles)
            lp = np.empty(n * 3, "i4"); me.loop_triangles.foreach_get("loops", lp); vi = np.empty(len(me.loops), "i4"); me.loops.foreach_get("vertex_index", vi)
            co = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); nn = np.empty(len(me.loops) * 3, "f4"); me.corner_normals.foreach_get("vector", nn); nn = nn.reshape(-1, 3)
            uv = np.empty(len(me.loops) * 2, "f4"); me.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
            A = np.c_[co[vi[lp]], nn[lp], uv[lp], np.full(len(lp), 1. if "bristle" in o.name.lower() else 0.)].round(4)
            u, inv = np.unique(A, axis=0, return_inverse=True); P.append(u); F.append(inv.reshape(-1, 3) + k); k += len(u); ev.to_mesh_clear(); o.modifiers.remove(m)
        V = np.concatenate(P); F = np.concatenate(F); lo, hi = V[:, :3].min(0), V[:, :3].max(0)
        V[:, :3] -= [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]
        out[f"{name}_v{q}"] = V; out[f"{name}_f{q}"] = F
        print("PROP", name, q, len(F), "tris", len(V), "verts, size", (hi - lo).round(3).tolist(), flush=True)
np.savez(f"{ROOT}/build/hall/props.npz", **out)
