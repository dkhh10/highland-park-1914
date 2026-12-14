"""Sampling clips into poses, glTF/GLB writing, vertex animation texture baking.

No bpy: mathutils + numpy only. Called by build_workers.py and the preview renders.
"""

import json
import math
import os
import struct

import numpy as np
from mathutils import Matrix, Quaternion, Vector

import char_rig as cr

# Blender (x, y, z) -> glTF (x, z, -y)
C3 = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], dtype=np.float64)
C4 = np.eye(4)
C4[:3, :3] = C3


def to_gltf_m(M):
    return C4 @ np.array(M) @ C4.T


def to_gltf_v(P):
    return P @ C3.T


# ----------------------------------------------------------------------- sampling

def frame_times(clip, fps):
    n = max(1, int(round(clip.duration * fps)))
    return [clip.duration * i / n for i in range(n + 1)]


def _filter_lean(vals, fps, loop):
    a = np.array(vals, dtype=np.float64)
    n = len(a)
    if n < 3:
        return a
    r = max(1, int(round(0.30 * fps)))
    b = int(round(0.15 * fps))
    core = a[:-1] if loop else a

    def get(arr, i):
        if loop:
            return arr[i % len(arr)]
        return arr[min(max(i, 0), len(arr) - 1)]
    m = np.array([max(get(core, i + k) for k in range(-r, r + 1)) for i in range(len(core))])
    for _ in range(2):
        m = np.array([np.mean([get(m, i + k) for k in range(-b, b + 1)]) for i in range(len(m))])
    m = np.maximum(m, core)
    if loop:
        m = np.append(m, m[0])
    return m


def sample(sk, solver, clip, fps):
    """Pose dicts (bone -> armature-space Matrix) for every frame, plus prop visibility.

    Posture comes from the stance search of char_rig.Solver.effort(): per frame the least effort
    on the clip's posture path (natural lean, then knees and a step in, then more lean, then a
    straighter arm, then a deeper lean only as a last resort) that brings every working hand within
    a bent-elbow reach; the effort is filtered over time like a body that settles, not a puppet."""
    ts = frame_times(clip, fps)
    prof = cr.posture_profile(clip.posture, sk, clip)
    specs = [cr.apply_variant(clip.fn(t), sk, clip, t) for t in ts]
    if prof is None:
        lean = np.array([float(s.get("lean", 0.0)) for s in specs])
        work = specs
    else:
        need = [solver.effort(s, prof) for s in specs]
        eff = _filter_lean(need, fps, clip.loop)
        # direction of the step: from the nearest frame (either side) whose hands are at work, so a
        # man turning round does not carry a forward step into a reach behind him
        dirs = [solver.work_dir(s) for s in specs]
        nz = [i for i, d in enumerate(dirs) if d is not None]
        work, lean = [], []
        for i, (s, e) in enumerate(zip(specs, eff)):
            d = dirs[i] if dirs[i] is not None else (dirs[min(nz, key=lambda j: abs(j - i))] if nz else None)
            s2, ln, _ = solver.stance(s, prof, float(e), d)
            work.append(s2)
            lean.append(ln)
        lean = np.array(lean)
    poses, vis = [], []
    for s, l in zip(work, lean):
        poses.append(solver.solve(s, lean=float(l)))
        vis.append(bool(s.get("prop_visible", clip.prop is not None)))
    return ts, poses, vis, lean


def prop_ranges(ts, vis):
    out, start = [], None
    for t, v in zip(ts, vis):
        if v and start is None:
            start = t
        if not v and start is not None:
            out.append([round(start, 4), round(t, 4)])
            start = None
    if start is not None:
        out.append([round(start, 4), round(ts[-1], 4)])
    return out


# ------------------------------------------------------------------------ GLB writer

class GLB:
    def __init__(self):
        self.json = {"asset": {"version": "2.0", "generator": "world/blender/build_workers.py"},
                     "scenes": [{"nodes": []}], "scene": 0, "nodes": [], "meshes": [], "accessors": [],
                     "bufferViews": [], "buffers": [{"byteLength": 0}], "materials": []}
        self.bin = bytearray()

    def view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin += b"\0"
        off = len(self.bin)
        self.bin += data
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target:
            bv["target"] = target
        self.json["bufferViews"].append(bv)
        return len(self.json["bufferViews"]) - 1

    def accessor(self, arr, ctype, typ, target=None, normalized=False, minmax=False):
        arr = np.ascontiguousarray(arr)
        bv = self.view(arr.tobytes(), target)
        count = arr.shape[0]
        acc = {"bufferView": bv, "componentType": ctype, "count": int(count), "type": typ}
        if normalized:
            acc["normalized"] = True
        if minmax:
            a2 = arr.reshape(count, -1)
            acc["min"] = [float(x) for x in a2.min(axis=0)]
            acc["max"] = [float(x) for x in a2.max(axis=0)]
        self.json["accessors"].append(acc)
        return len(self.json["accessors"]) - 1

    def node(self, n):
        self.json["nodes"].append(n)
        return len(self.json["nodes"]) - 1

    def write(self, path):
        while len(self.bin) % 4:
            self.bin += b"\0"
        self.json["buffers"][0]["byteLength"] = len(self.bin)
        js = json.dumps(self.json, separators=(",", ":")).encode()
        while len(js) % 4:
            js += b" "
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total))
            f.write(struct.pack("<II", len(js), 0x4E4F534A))
            f.write(js)
            f.write(struct.pack("<II", len(self.bin), 0x004E4942))
            f.write(self.bin)
        return total


FLOAT, UBYTE, USHORT, UINT = 5126, 5121, 5123, 5125


def colours_u8(arr, style):
    import char_style as cs
    lin = {k: cs.hex_to_linear(v) for k, v in style["colours"].items()}
    c = np.array([lin[cr.REGIONS[r]] for r in arr["REG"]])
    # alpha = wear and grime factor (1 clean .. 0.55 soiled; char_mh_build._wear): the runtime
    # multiplies the region colour by it; RGB holds the default outfit already multiplied
    wear = arr["WEAR"] if "WEAR" in arr else np.ones(len(c))
    c = np.concatenate([c * wear[:, None], wear[:, None]], axis=1)
    return np.clip(np.round(c * 255), 0, 255).astype(np.uint8)


def primitive(g, arr, style, skinned, material=0):
    V = to_gltf_v(arr["V"]).astype(np.float32)
    N = to_gltf_v(arr["N"] if "N" in arr else cr.vertex_normals(arr["V"], arr["F"])).astype(np.float32)
    n = len(V)
    # uv0.y: baked ambient occlusion (1 = open) where the body provides it, else 0.5 (unused)
    ao = arr["AO"] if "AO" in arr else np.full(n, 0.5)
    if "AO" in arr and skinned:
        # crowd r11: short-range occlusion of the face hollows on the near LODs (char_cavity.py)
        import char_cavity
        # crowd r21: with the spliced head (char_mh_build._r21_head) the cavity is main's, frozen before the splice
        # (CAV; 1 on the new head, whose cavity is in its baked texture)
        ao = ao * (arr["CAV"] if "CAV" in arr else char_cavity.head_cavity(arr))
    # crowd r20/r21: TEXCOORD_0.x = (region + 0.75) / 16 marks the vertices of the shared skin texture (char_head.py);
    # the runtime tests fract(16 x) > 0.625 (12-bit quantisation puts the others at 0.5 +- 0.002)
    flag = arr["HFL"].astype(np.float64) * 0.25 if "HFL" in arr else 0.0
    uv0 = np.stack([(arr["REG"] + 0.5 + flag) / 16.0, ao], axis=1).astype(np.float32)
    uv1 = np.stack([np.arange(n, dtype=np.float64), arr["PIECE"].astype(np.float64)], axis=1).astype(np.float32)
    attrs = {"POSITION": g.accessor(V, FLOAT, "VEC3", 34962, minmax=True),
             "NORMAL": g.accessor(N, FLOAT, "VEC3", 34962),
             "TEXCOORD_0": g.accessor(uv0, FLOAT, "VEC2", 34962),
             "TEXCOORD_1": g.accessor(uv1, FLOAT, "VEC2", 34962),
             "COLOR_0": g.accessor(colours_u8(arr, style), UBYTE, "VEC4", 34962, normalized=True)}
    if "UV2" in arr and os.environ.get("HP_CHAR_NO_UV2") != "1":
        # real texture coordinates of the shared character atlas (char_uv.py): TEXCOORD_0 keeps
        # region and AO and TEXCOORD_1 vertex index and piece, which the runtime reads today
        uv2 = arr["UV2"]
        if "HFL" in arr:
            # crowd r21: the flagged vertices carry the shared skin texture's coordinates instead of the atlas's
            uv2 = np.where(arr["HFL"][:, None], arr["HUV"], uv2)
        attrs["TEXCOORD_2"] = g.accessor(uv2.astype(np.float32), FLOAT, "VEC2", 34962)
    if "COVER" in arr:
        # crowd r15 (Part B): per-vertex cover mask (char_cover.py), read by world/src/coverMask.ts when a man's
        # index is built; float so the stride stays a multiple of 4 for EXT_meshopt_compression (exact to 2^24)
        attrs["_COVER"] = g.accessor(arr["COVER"].astype(np.float32), FLOAT, "SCALAR", 34962)
    if skinned:
        attrs["JOINTS_0"] = g.accessor(arr["J"].astype(np.uint8), UBYTE, "VEC4", 34962)
        attrs["WEIGHTS_0"] = g.accessor(arr["W"].astype(np.float32), FLOAT, "VEC4", 34962)
    idx = arr["F"].astype(np.uint16 if n < 65536 else np.uint32).ravel()
    ia = g.accessor(idx, USHORT if n < 65536 else UINT, "SCALAR", 34963)
    return {"attributes": attrs, "indices": ia, "material": material}


def char_material(g):
    g.json["materials"].append({"name": "mat.char.worker",
                                "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.0,
                                                         "roughnessFactor": 0.85},
                                "extras": {"regionUV": "TEXCOORD_0.x = (region + 0.5) / 16",
                                           "pieceUV": "TEXCOORD_1 = (vertex index, piece id)",
                                           "atlasUV": "TEXCOORD_2 = shared character atlas (char.worker.anim.json uvAtlas)",
                                           "COLOR_0": "RGB: default outfit colours x wear, for stand-alone viewing; "
                                                      "A: wear and grime factor (0.55-1), multiply the region colour by it"}})


def local_trs(M):
    """glTF translation, rotation (x, y, z, w) of a rigid 4x4 numpy matrix."""
    m = Matrix(M.tolist())
    t = m.to_translation()
    q = m.to_quaternion()
    return [t.x, t.y, t.z], q


def write_near_glb(path, asset_id, sk, lods, style, clips_baked, extras):
    """Skinned glb: joints, 3 LOD meshes sharing one skin, one animation per clip."""
    g = GLB()
    char_material(g)
    rest_g = {n: to_gltf_m(sk.rest[n]) for n in cr.BONE_ORDER}
    root_node = g.node({"name": asset_id, "children": [], "extras": extras})
    g.json["scenes"][0]["nodes"].append(root_node)
    jidx = {}
    for n in cr.BONE_ORDER:
        p = cr.PARENT[n]
        local = rest_g[n] if p is None else np.linalg.inv(rest_g[p]) @ rest_g[n]
        t, q = local_trs(local)
        node = {"name": "%s/%s" % (asset_id, n), "translation": t, "rotation": [q.x, q.y, q.z, q.w]}
        jidx[n] = g.node(node)
    for n in cr.BONE_ORDER:
        p = cr.PARENT[n]
        if p is None:
            g.json["nodes"][root_node]["children"].append(jidx[n])
        else:
            g.json["nodes"][jidx[p]].setdefault("children", []).append(jidx[n])
    ibm = np.stack([np.linalg.inv(rest_g[n]).T for n in cr.BONE_ORDER]).astype(np.float32)  # column-major
    g.json["skins"] = [{"name": asset_id + "/skin", "joints": [jidx[n] for n in cr.BONE_ORDER],
                        "inverseBindMatrices": g.accessor(ibm.reshape(len(cr.BONE_ORDER), 16), FLOAT, "MAT4"),
                        "skeleton": jidx["root"]}]
    for lod, arr in enumerate(lods):
        g.json["meshes"].append({"name": "%s_lod%d" % (asset_id, lod), "primitives": [primitive(g, arr, style, True)]})
        mn = g.node({"name": "%s_lod%d" % (asset_id, lod), "mesh": lod, "skin": 0})
        g.json["nodes"][root_node]["children"].append(mn)
    # animations
    anims = []
    translated = ("hips", "prop")
    for clip, ts, poses in clips_baked:
        tacc = g.accessor(np.array(ts, dtype=np.float32), FLOAT, "SCALAR", minmax=True)
        chans, samps = [], []
        Pg = [{n: to_gltf_m(P[n]) for n in cr.BONE_ORDER} for P in poses]
        for n in cr.BONE_ORDER:
            p = cr.PARENT[n]
            rots, trs = [], []
            prev = None
            for P in Pg:
                local = P[n] if p is None else np.linalg.inv(P[p]) @ P[n]
                t, q = local_trs(local)
                if prev is not None and prev.dot(q) < 0:
                    q = -q
                prev = q
                rots.append([q.x, q.y, q.z, q.w])
                trs.append(t)
            trs = np.array(trs)
            if n not in translated:
                rl = (np.linalg.inv(rest_g[p]) @ rest_g[n]) if p else rest_g[n]
                dev = np.abs(trs - rl[:3, 3]).max()
                assert dev < 1e-4, (clip.name, n, dev)
            if n == "root":
                continue
            ra = g.accessor(np.array(rots, dtype=np.float32), FLOAT, "VEC4")
            samps.append({"input": tacc, "output": ra, "interpolation": "LINEAR"})
            chans.append({"sampler": len(samps) - 1, "target": {"node": jidx[n], "path": "rotation"}})
            if n in translated:
                ta = g.accessor(trs.astype(np.float32), FLOAT, "VEC3")
                samps.append({"input": tacc, "output": ta, "interpolation": "LINEAR"})
                chans.append({"sampler": len(samps) - 1, "target": {"node": jidx[n], "path": "translation"}})
        anims.append({"name": clip.name, "channels": chans, "samplers": samps})
    g.json["animations"] = anims
    return g.write(path)


def write_far_glb(path, asset_id, arr, style, extras):
    g = GLB()
    char_material(g)
    g.json["meshes"].append({"name": asset_id, "primitives": [primitive(g, arr, style, False)]})
    root = g.node({"name": asset_id, "children": [], "extras": extras})
    m = g.node({"name": asset_id + "_lod0", "mesh": 0})
    g.json["nodes"][root]["children"].append(m)
    g.json["scenes"][0]["nodes"].append(root)
    return g.write(path)


# --------------------------------------------------------------- VAT and bone texture

def oct_encode(N):
    n = N / np.sum(np.abs(N), axis=1, keepdims=True)
    x, y, z = n[:, 0], n[:, 1], n[:, 2]
    ox = np.where(z >= 0, x, (1 - np.abs(y)) * np.sign(x + 1e-12))
    oy = np.where(z >= 0, y, (1 - np.abs(x)) * np.sign(y + 1e-12))
    qx = np.clip(np.round((ox * 0.5 + 0.5) * 255), 0, 255).astype(np.uint16)
    qy = np.clip(np.round((oy * 0.5 + 0.5) * 255), 0, 255).astype(np.uint16)
    return qx | (qy << 8)


def vat_frames(sk, arr, poses):
    """Skinned positions and normals (glTF frame) for each pose."""
    N0 = arr["N"] if "N" in arr else cr.vertex_normals(arr["V"], arr["F"])
    out = []
    for P in poses:
        S = cr.skin_matrices(sk, P)
        p, n = cr.lbs(arr, S, N0)
        out.append((to_gltf_v(p), to_gltf_v(n)))
    return out


def vat_encode(frames, bmin, bmax):
    rows = []
    span = np.maximum(bmax - bmin, 1e-6)
    for p, n in frames:
        q = np.clip(np.round((p - bmin) / span * 65535), 0, 65535).astype(np.uint16)
        a = oct_encode(n)
        rows.append(np.concatenate([q, a[:, None]], axis=1))
    return np.stack(rows)  # frames x verts x 4 (uint16)


def bone_rows(sk, poses):
    """Per frame: skinning matrices (glTF frame) as 3 RGBA texels per bone (rows of 3x4)."""
    rows = []
    for P in poses:
        S = cr.skin_matrices(sk, P)
        Sg = np.einsum("ij,bjk,kl->bil", C4, S, C4.T)
        # only the joints the far mesh is skinned to (char_rig.FAR_JOINTS, prop included)
        rows.append(Sg[:cr.FAR_JOINTS, :3, :].reshape(cr.FAR_JOINTS, 3, 4).reshape(-1, 4))
    return np.stack(rows).astype(np.float16)
