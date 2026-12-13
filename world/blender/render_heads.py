"""Close head renders of the near workers in neutral light (crowd r15, Part A diagnosis and proof).

    blender -b --factory-startup --python-exit-code 1 -P world/blender/render_heads.py -- \
        --out renders/dev/crowd/r15/heads_before [--bodies b1,b2] [--lods 0,1] [--diag] [--lineup]

Every body's lod0 and lod1 arrays (char_rig.body_arrays, the build's own mesh, posed with the shipped
solver and skinning at the middle of idle.stand), seen at 0.6 m, 1.5 m and 3 m from the front, the
three-quarter, the profile and from above-front (35 deg down: the plates' cameras see bowed heads),
with the pixel scale of a 1600 px frame of 55 deg horizontal field (R001's scale), cropped to the head.

Shading copies the runtime's terms (world/src/crowd.ts): albedo = region colour x wear (COLOR_0.a) x
the face texture where it is bound; direct light = one sun with a soft shadow; indirect light = a
uniform ambient multiplied by the baked per-vertex AO (TEXCOORD_0.y, with char_cavity's term, as
char_bake.primitive writes it). Neutral grey studio, Eevee, no Cycles. A judgement of the head itself,
not of the plant's light.

--diag adds per body an eye strip (0.6 m, front and above-front) in four modes: runtime-like, AO only
(white albedo, ambient only), unlit albedo, and wireframe; this is how the causes in the r15 report were
read. --lineup writes lineup.png: eight men (body, face variant, moustache, skin, hair) at 1.5 m.
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import build_paths  # noqa: E402
import char_bake as cb  # noqa: E402
import char_cavity  # noqa: E402
import char_clips as cc  # noqa: E402
import char_render as rr  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default=None):
    return ARGV[ARGV.index(name) + 1] if name in ARGV else default


OUT = os.path.join(REPO, opt("--out", "renders/dev/crowd/r15/heads"))
BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
LODS = [int(x) for x in opt("--lods", "0,1").split(",")]
TMP = os.path.join(REPO, build_paths.CHAR_BUILD, "heads_tmp")
TILE = 320
DISTS = (0.6, 1.5, 3.0)
VIEWS = (("front", 0.0, 0.0), ("3q", 35.0, 0.0), ("profile", 90.0, 0.0), ("above", 15.0, 35.0))
HFOV_FRAME, FRAME_PX = 55.0, 1600
AMBIENT = 0.42
SUN = 2.6
# what the man wears in the sheets: a long shirt with braces under a jacket would hide the collar;
# shirt_braces shows the open collar and the neck, the flat cap the brim shadow and the hair under it
SHEET_PIECES = ["body", "shirt_rolled", "trousers", "braces", "cap_flat", "moustache"]
BARE_PIECES = ["body", "shirt_rolled", "trousers", "braces"]


def face_texture():
    """The shipped face texture and its layout (tex.char.atlas.json files.face), or None before r15."""
    import json
    meta = json.load(open(os.path.join(REPO, "assets/char/tex/tex.char.atlas.json")))
    f = meta.get("files", {}).get("face")
    if not f or os.environ.get("HP_HEAD_NO_FACE") == "1":
        return None
    png = os.path.join(REPO, build_paths.CHAR_TEX_BUILD, "tex.char.face.png")
    if not os.path.exists(png):
        return None
    return dict(f, png=png)


FACE = face_texture()


def look(skin=1, hair=1, variant=0):
    c = dict(cs.default_style()["colours"])
    c["skin_head"] = c["skin_hands"] = c["neck"] = c["forearm_lower"] = cs.SKIN[skin][0]
    c["hair"] = c["moustache"] = cs.HAIR[hair][0]
    c["torso_upper"] = c["sleeve_upper"] = "#b9b6ae"
    c["cap"] = c["cap_band"] = cs.CAP[0][0]
    lin = {k: cs.hex_to_linear(v) for k, v in c.items()}
    return lin, (variant, tuple(lin["hair"]))


def posed(bid, lod):
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    arr = cr.body_arrays(sk, lod)
    clip = next(c for c in cc.make_clips(sk, CTX) if c.name == "idle.stand")
    ts, poses, _, _ = cb.sample(sk, sol, clip, 15)
    P = poses[len(poses) // 2]
    S = cr.skin_matrices(sk, P)
    X, Nx = cr.lbs(arr, S, arr["N"])
    ao = arr["AO"] * (char_cavity.head_cavity(arr) if len(arr["V"]) >= char_cavity.CAVITY_MIN_VERTS else 1.0)
    head = X[np.isin(arr["REG"], [cr.R["skin_head"]]) & (arr["PIECE"] == cr.PC["body"])]
    # the face's own forward direction (the head bone's -Y) and the eyes' centre, for a straight-on view
    Hm = np.asarray(S[cr.BONE_ORDER.index("head")])
    fwd = Hm[:3, :3] @ np.array([0.0, -1.0, 0.0])
    eyes = X[arr["REG"] == cr.R["eyes"]]
    return dict(arr=arr, X=X, N=Nx, ao=ao, head_c=head.mean(axis=0), head_top=head[:, 2].max(),
                face_az=math.degrees(math.atan2(fwd[0], -fwd[1])),
                eye_c=eyes.mean(axis=0) if len(eyes) else head.mean(axis=0))


def build_mesh(name, b, pieces, lk, mode):
    arr = b["arr"]
    cols, variant = lk
    if FACE is not None and FACE.get("moustacheTiles") and "moustache" in pieces:
        # as the runtime: the moustache tile of his face, the moustache card not drawn
        pieces = [p for p in pieces if p != "moustache"]
        variant = (variant[0] + FACE["faces"], variant[1])
    keep = np.isin(arr["PIECE"], [cr.PC[p] for p in pieces])
    F = arr["F"][keep[arr["F"]].all(axis=1)]
    used = np.unique(F)
    remap = -np.ones(len(arr["V"]), dtype=np.int64)
    remap[used] = np.arange(len(used))
    V, N = b["X"][used], b["N"][used]
    reg = arr["REG"][used]
    alb = np.array([cols.get(cr.REGIONS[r], (0.3, 0.3, 0.3)) for r in reg]) * arr["WEAR"][used][:, None]
    ao = b["ao"][used]
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], remap[F].tolist())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    try:
        me.normals_split_custom_set_from_vertices([tuple(n) for n in N])
    except Exception:
        pass
    for nm, data in (("alb", np.concatenate([alb, np.ones((len(alb), 1))], axis=1)),
                     ("ao", np.stack([ao, ao, ao, np.ones_like(ao)], axis=1)),
                     ("reg", np.stack([(reg + 0.5) / 16.0] * 3 + [np.ones(len(reg))], axis=1))):
        ca = me.color_attributes.new(nm, "FLOAT_COLOR", "POINT")
        ca.data.foreach_set("color", data.astype(np.float32).ravel())
    if "UV2" in arr:
        uvl = me.uv_layers.new(name="uv2")
        uv = arr["UV2"][used]
        lp = np.zeros(len(me.loops), dtype=np.int64)
        me.loops.foreach_get("vertex_index", lp)
        flat = np.stack([uv[lp, 0], 1.0 - uv[lp, 1]], axis=1).astype(np.float32).ravel()
        uvl.data.foreach_set("uv", flat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(material(mode, variant))
    return ob


_MATS = {}


def material(mode, variant):
    key = (mode, variant)
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new("m_%s_%d" % (mode, variant[0]))
    m.use_nodes = True
    nt = m.node_tree
    Nd, Ln = nt.nodes, nt.links
    for n in list(Nd):
        Nd.remove(n)
    out = Nd.new("ShaderNodeOutputMaterial")
    alb = Nd.new("ShaderNodeVertexColor")
    alb.layer_name = "alb"
    ao = Nd.new("ShaderNodeVertexColor")
    ao.layer_name = "ao"
    col = alb.outputs["Color"]
    if FACE is not None and mode in ("runtime", "albedo"):
        col = face_nodes(nt, col, variant[0], variant[1])
    if mode == "albedo":
        em = Nd.new("ShaderNodeEmission")
        Ln.new(col, em.inputs["Color"])
        Ln.new(em.outputs["Emission"], out.inputs["Surface"])
    elif mode == "ao":
        em = Nd.new("ShaderNodeEmission")
        Ln.new(ao.outputs["Color"], em.inputs["Color"])
        Ln.new(em.outputs["Emission"], out.inputs["Surface"])
    else:
        dif = Nd.new("ShaderNodeBsdfDiffuse")
        Ln.new(col, dif.inputs["Color"])
        s2r = Nd.new("ShaderNodeShaderToRGB")
        Ln.new(dif.outputs["BSDF"], s2r.inputs["Shader"])
        ind = Nd.new("ShaderNodeMix")
        ind.data_type = "RGBA"
        ind.blend_type = "MULTIPLY"
        ind.inputs["Factor"].default_value = 1.0
        Ln.new(col, ind.inputs["A"])
        Ln.new(ao.outputs["Color"], ind.inputs["B"])
        amb = Nd.new("ShaderNodeMix")
        amb.data_type = "RGBA"
        amb.blend_type = "MULTIPLY"
        amb.inputs["Factor"].default_value = 1.0
        Ln.new(ind.outputs["Result"], amb.inputs["A"])
        amb.inputs["B"].default_value = (AMBIENT, AMBIENT, AMBIENT, 1)
        add = Nd.new("ShaderNodeMix")
        add.data_type = "RGBA"
        add.blend_type = "ADD"
        add.inputs["Factor"].default_value = 1.0
        Ln.new(s2r.outputs["Color"], add.inputs["A"])
        Ln.new(amb.outputs["Result"], add.inputs["B"])
        res = add.outputs["Result"]
        if mode == "wire":
            wf = Nd.new("ShaderNodeWireframe")
            wf.use_pixel_size = True
            wf.inputs["Size"].default_value = 1.0
            mx = Nd.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            Ln.new(wf.outputs["Fac"], mx.inputs["Factor"])
            Ln.new(res, mx.inputs["A"])
            mx.inputs["B"].default_value = (0.9, 0.05, 0.05, 1)
            res = mx.outputs["Result"]
        em = Nd.new("ShaderNodeEmission")
        Ln.new(res, em.inputs["Color"])
        Ln.new(em.outputs["Emission"], out.inputs["Surface"])
    _MATS[key] = m
    return m


_FACE_IMG = None


def face_nodes(nt, col, variant, hair):
    """Albedo x face texture on the head regions, as world/src/crowd.ts faceNodes binds it: the texture
    covers the head chart rect; variant v of K stacked vertically; RGB = multiplier / 2, A = mix toward
    the hair colour (brows, stubble, hairline). Here the hair colour is the default style's."""
    global _FACE_IMG
    Nd, Ln = nt.nodes, nt.links
    if _FACE_IMG is None:
        _FACE_IMG = bpy.data.images.load(FACE["png"])
        _FACE_IMG.colorspace_settings.name = "Non-Color"
    x0, y0, w, h = FACE["rect"]
    K = FACE["variants"]
    uv = Nd.new("ShaderNodeUVMap")
    uv.uv_map = "uv2"
    sep = Nd.new("ShaderNodeSeparateXYZ")
    Ln.new(uv.outputs["UV"], sep.inputs["Vector"])
    # Blender uv: (u, 1 - v_gltf); texture row from the top: t = (v_gltf - y0) / h; Blender image y = 1 - t
    tu = Nd.new("ShaderNodeMath")
    tu.operation = "MULTIPLY_ADD"
    tu.inputs[1].default_value = 1.0 / w
    tu.inputs[2].default_value = -x0 / w
    Ln.new(sep.outputs["X"], tu.inputs[0])
    # as gen_char_faces._raster and crowd.ts faceNodes: t = (v_gltf - (1 - y0 - h)) / h with v_gltf = 1 - Y,
    # so t = (y0 + h - Y) / h; image y over the stack (0 = bottom) = 1 - (variant + t) / K
    tv = Nd.new("ShaderNodeMath")
    tv.operation = "MULTIPLY_ADD"
    tv.inputs[1].default_value = 1.0 / (h * K)
    tv.inputs[2].default_value = 1.0 - variant / K - (y0 + h) / (h * K)
    Ln.new(sep.outputs["Y"], tv.inputs[0])
    comb = Nd.new("ShaderNodeCombineXYZ")
    Ln.new(tu.outputs["Value"], comb.inputs["X"])
    Ln.new(tv.outputs["Value"], comb.inputs["Y"])
    tex = Nd.new("ShaderNodeTexImage")
    tex.image = _FACE_IMG
    tex.extension = "EXTEND"
    Ln.new(comb.outputs["Vector"], tex.inputs["Vector"])
    # on head regions only (skin_head, neck, hair: region attribute)
    reg = Nd.new("ShaderNodeVertexColor")
    reg.layer_name = "reg"
    sr = Nd.new("ShaderNodeSeparateColor")
    Ln.new(reg.outputs["Color"], sr.inputs["Color"])
    mask = None
    for rname in FACE["regions"]:
        lo = Nd.new("ShaderNodeMath")
        lo.operation = "COMPARE"
        lo.inputs[1].default_value = (cr.R[rname] + 0.5) / 16.0
        lo.inputs[2].default_value = 0.2 / 16.0
        Ln.new(sr.outputs["Red"], lo.inputs[0])
        if mask is None:
            mask = lo.outputs["Value"]
        else:
            mx = Nd.new("ShaderNodeMath")
            mx.operation = "MAXIMUM"
            Ln.new(mask, mx.inputs[0])
            Ln.new(lo.outputs["Value"], mx.inputs[1])
            mask = mx.outputs["Value"]
    mul = Nd.new("ShaderNodeVectorMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = (2.0, 2.0, 2.0)
    Ln.new(tex.outputs["Color"], mul.inputs[0])
    m1 = Nd.new("ShaderNodeMix")
    m1.data_type = "RGBA"
    m1.blend_type = "MULTIPLY"
    m1.inputs["Factor"].default_value = 1.0
    Ln.new(col, m1.inputs["A"])
    Ln.new(mul.outputs["Vector"], m1.inputs["B"])
    m2 = Nd.new("ShaderNodeMix")
    m2.data_type = "RGBA"
    Ln.new(tex.outputs["Alpha"], m2.inputs["Factor"])
    Ln.new(m1.outputs["Result"], m2.inputs["A"])
    m2.inputs["B"].default_value = (*[c * 1.0 for c in hair], 1)
    m3 = Nd.new("ShaderNodeMix")
    m3.data_type = "RGBA"
    Ln.new(mask, m3.inputs["Factor"])
    Ln.new(col, m3.inputs["A"])
    Ln.new(m2.outputs["Result"], m3.inputs["B"])
    return m3.outputs["Result"]


def studio():
    sc = bpy.context.scene
    names = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in names else "BLENDER_EEVEE"
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.2, 0.2, 0.2, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "SUN"))
    key.data.energy = SUN
    key.data.angle = math.radians(6)
    # from above, front-left of the man (he faces -Y): a roof-light key
    key.rotation_euler = (math.radians(38), 0, math.radians(-30))
    sc.collection.objects.link(key)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.sensor_width = 36
    sc.collection.objects.link(cam)
    sc.camera = cam
    try:
        sc.eevee.use_shadows = True
    except Exception:
        pass
    return cam


def shoot(cam, target, dist, az, el, out, px):
    """Camera dist m from target at azimuth az (0 = in front of the man, + to his left) and elevation el."""
    sc = bpy.context.scene
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector(target) + d * dist
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    # pixel scale of a 1600 px, 55 deg frame at this distance, cropped to a head-sized window
    m_per_px = 2 * dist * math.tan(math.radians(HFOV_FRAME / 2)) / FRAME_PX
    width_m = max(0.30, m_per_px * px) if dist < 1.0 else m_per_px * px
    rpx = px if dist >= 1.0 else int(round(px * max(1.0, width_m / (m_per_px * px))))
    rpx = min(rpx, 3 * px)
    cam.data.lens = 36 / (2 * math.tan(math.atan(width_m / 2 / dist)))
    sc.render.resolution_x = sc.render.resolution_y = rpx
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    img = rr.load_rgb(out)
    if img.shape[0] != px:
        # box-filter down to the tile (0.6 m: the head fills more than the tile at R001's scale)
        k = img.shape[0] / px
        idx = (np.arange(px + 1) * k).astype(int)
        img = np.add.reduceat(np.add.reduceat(img, idx[:-1], axis=0), idx[:-1], axis=1)
        cnt = np.outer(np.diff(idx), np.diff(idx))[:, :, None]
        img = img / cnt
    return img


def clear_meshes():
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            bpy.data.objects.remove(o, do_unlink=True)


def body_sheet(cam, bid, lk, pieces):
    tiles = []
    for lod in LODS:
        b = posed(bid, lod)
        clear_meshes()
        build_mesh("m", b, pieces, lk, "runtime")
        tgt = b["head_c"] + np.array([0.0, 0.0, 0.01])
        for dist in DISTS:
            for vn, az, el in VIEWS:
                p = os.path.join(TMP, "%s_l%d_%s_%s.png" % (bid, lod, dist, vn))
                t = shoot(cam, tgt, dist, az, el, p, TILE)
                tiles.append(rr.label(t, "%s L%d %.1fM %s" % (bid, lod, dist, vn)))
    return tiles


def diag_strip(cam, bid, lk):
    b = posed(bid, 0)
    tgt = b["head_c"] + np.array([0.0, -0.02, 0.025])
    tiles = []
    for mode in ("runtime", "ao", "albedo", "wire"):
        clear_meshes()
        build_mesh("m", b, BARE_PIECES, lk, mode)
        for vn, az, el in (("front", 0, 0), ("above", 10, 35)):
            p = os.path.join(TMP, "diag_%s_%s_%s.png" % (bid, mode, vn))
            t = shoot(cam, tgt, 0.35, az, el, p, TILE)
            tiles.append(rr.label(t, "%s %s %s" % (bid, mode, vn)))
    return tiles


# eight men for the line-up: (body, face variant, moustache, skin index, hair index); ages by body
# (b1 young, b5 young and slight, b2 tall, b3 thick-set, b4 older and heavy) and variant
LINEUP = [("b1", 0, False, 1, 1), ("b5", 1, False, 0, 3), ("b2", 2, True, 2, 0), ("b3", 3, True, 1, 2),
          ("b4", 2, True, 2, 4), ("b1", 1, True, 3, 0), ("b5", 3, False, 1, 2), ("b2", 0, True, 0, 1)]


def lineup(cam):
    tiles = []
    for i, (bid, var, must, sk_, hr) in enumerate(LINEUP):
        b = posed(bid, 0)
        clear_meshes()
        pcs = ["body", "shirt_rolled", "trousers", "braces", "cap_flat"] + (["moustache"] if must else [])
        lk = look(sk_, hr, var)
        build_mesh("m", b, pcs, lk, "runtime")
        tgt = b["head_c"] + np.array([0.0, 0.0, 0.01])
        row = []
        # r15 follow-up: first a straight-on view of the face at 0.6 m, eyes level (camera on the head's forward
        # axis at eye height), then front, three-quarter and above-front at 1.5 m
        p = os.path.join(TMP, "lineup_%d_face.png" % i)
        row.append(rr.label(shoot(cam, b["eye_c"] + np.array([0.0, 0.0, -0.025]), 0.6, b["face_az"], 0, p, TILE),
                            "%d %s V%d 0.6M" % (i + 1, bid, var)))
        for vn, az, el in (("front", 0, 0), ("3q", 35, 0), ("above", 15, 35)):
            p = os.path.join(TMP, "lineup_%d_%s.png" % (i, vn))
            row.append(rr.label(shoot(cam, tgt, 1.5, az, el, p, TILE), "%d %s V%d" % (i + 1, bid, var)))
        tiles += row
    rr.save_rgb(np.clip(rr.sheet(tiles, 8), 0, 1), os.path.join(OUT, "lineup.png"))


def caps_sheet(cam):
    """crowd r17 (QA round 11: caps set into foreheads, heads sunk under caps, a pale star on every jacket): every
    body under every headwear, in the jacket outfit with the runtime's region colours (jacket, waistcoat and apron
    from the default style's palettes), front and profile at 0.6 m and above-front (35 deg down) at 1.5 m.
    Rows = bodies, columns = headwear x view. Writes caps.png."""
    tiles = []
    cols = 0
    for bid in BODIES:
        b = posed(bid, 0)
        lin, var = look(1, 1, 0)
        lin = dict(lin, torso_upper=cs.hex_to_linear(cs.JACKET[0][0]), sleeve_upper=cs.hex_to_linear(cs.JACKET[0][0]),
                   waistcoat=cs.hex_to_linear(cs.WAISTCOAT[0][0]), apron=cs.hex_to_linear(cs.APRON[0][0]))
        row = []
        for hw in cr.HEAD_PIECES:
            clear_meshes()
            build_mesh("m", b, ["body", "jacket", "trousers", hw], (lin, var), "runtime")
            tgt = b["head_c"] + np.array([0.0, 0.0, 0.01])
            for vn, az, el, dist in (("front", 0, 0, 0.6), ("profile", 90, 0, 0.6), ("above", 15, 35, 1.5)):
                p = os.path.join(TMP, "caps_%s_%s_%s.png" % (bid, hw, vn))
                row.append(rr.label(shoot(cam, tgt, dist, az, el, p, TILE), "%s %s %s" % (bid, hw.replace("cap_", ""), vn)))
        cols = len(row)
        tiles += row
    rr.save_rgb(np.clip(rr.sheet(tiles, cols), 0, 1), os.path.join(OUT, "caps.png"))
    # the chest: the jacket front at 1.5 m from the front and from above-front (the star of QA round 11)
    chest = []
    for bid in BODIES:
        b = posed(bid, 0)
        lin, var = look(1, 1, 0)
        lin = dict(lin, torso_upper=cs.hex_to_linear(cs.JACKET[0][0]), sleeve_upper=cs.hex_to_linear(cs.JACKET[0][0]),
                   waistcoat=cs.hex_to_linear(cs.WAISTCOAT[0][0]), apron=cs.hex_to_linear(cs.APRON[0][0]))
        clear_meshes()
        build_mesh("m", b, ["body", "jacket", "trousers", "cap_flat"], (lin, var), "runtime")
        tgt = b["head_c"] + np.array([0.0, -0.02, -0.25])
        for vn, az, el in (("front", 0, 0), ("above", 10, 30)):
            p = os.path.join(TMP, "chest_%s_%s.png" % (bid, vn))
            chest.append(rr.label(shoot(cam, tgt, 1.5, az, el, p, TILE), "%s jacket %s" % (bid, vn)))
    rr.save_rgb(np.clip(rr.sheet(chest, 2 * len(BODIES)), 0, 1), os.path.join(OUT, "jackets.png"))


CTX = None


def main():
    global CTX
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(TMP, exist_ok=True)
    rr.reset()
    CTX = cc.build_context()
    cam = studio()
    if "--lineup" in ARGV:
        lineup(cam)
        return
    if "--caps" in ARGV:
        caps_sheet(cam)
        return
    for bid in BODIES:
        lk = look(1, 1, 0)
        tiles = body_sheet(cam, bid, lk, SHEET_PIECES)
        sheet = rr.sheet(tiles, len(VIEWS))
        rr.save_rgb(np.clip(sheet, 0, 1), os.path.join(OUT, "%s.png" % bid))
        if "--diag" in ARGV:
            d = diag_strip(cam, bid, lk)
            rr.save_rgb(np.clip(rr.sheet(d, 8), 0, 1), os.path.join(OUT, "%s_eyes.png" % bid))
        print("heads: %s done" % bid)


if __name__ == "__main__":
    main()
