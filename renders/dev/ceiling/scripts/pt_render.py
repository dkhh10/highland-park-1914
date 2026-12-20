"""Ceiling diagnosis: Cycles path trace of our own scene at the eight matched views, everything the browser draws.

Static scene: world/blender/light_pass.py, unchanged (the bake scene: build_env shell and env instances, dressing,
background layer, the magneto line of the view's state, library materials, overcast sky through the glazing, haze
volumes of shop_se.json, lamps off by day, the photographer's flash as camera_setup defines it), built as the D165
path trace (renders/dev/light/pass41/scripts/pt37.py) builds it, but with the line's flow parts left out
(render_line.FLOW_PARTS = False) because the runtime's own flow root is imported instead.

Dynamic scene, per view, from dump.ts (the viewer at t = 1800 s, seed 1, paused): the men as drawn (near rigs and far
instances, posed on the CPU from the runtime's skeleton / bone texture, worn pieces, cap deform), the flow root
(units at their stage, stock, rack fill, chain dogs) and the tools and carried units in the hands. Men shaded by a
node copy of the runtime's colour path (crowd.ts NearCrowdMaterial / FarCrowdMaterial; see men_material); flow and
tools bound to the library by material name exactly as light_pass.bind_materials does.

Renders: Cycles GPU, samples --samples, OpenImageDenoise (albedo + normal guides), linear EXR -> build/ceiling/pt/.
The 1914 print step is pt_post.py (no Cycles).

  blender -b --factory-startup --python-exit-code 1 -P renders/dev/ceiling/scripts/pt_render.py -- \
      --views R001 --samples 512 --width 1600 [--dump build/ceiling/dump] [--out build/ceiling/pt] [--no-men]
"""
import base64
import json
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix

ROOT = os.getcwd()
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(k, d=None):
    return ARGS[ARGS.index(k) + 1] if k in ARGS else d


VIEWS = arg("--views", "R001").split(",")
WIDTH = int(arg("--width", "1600"))
DUMP = os.path.join(ROOT, arg("--dump", "build/ceiling/dump"))
OUT = os.path.join(ROOT, arg("--out", "build/ceiling/pt"))
NO_MEN = "--no-men" in ARGS
NO_DENOISE = "--no-denoise" in ARGS
os.makedirs(OUT, exist_ok=True)

src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
assert src.rstrip().endswith("main()")
src = src.rstrip()[: -len("main()")]
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src, "light_pass.py", "exec"), G)
sys.path.insert(0, os.path.join(ROOT, "world/blender"))
import render_line as _RL  # noqa: E402  (same module object build_env imports)
_RL.FLOW_PARTS = False
log = G["log"]
_setup = G["setup_cycles"]


def _setup_gpu_only(samples):
    """light_pass.setup_cycles enables every Cycles device, the CPU included (hybrid render at ~600 % CPU).
    Here the Metal GPU alone renders; the CPU only feeds it (and Blender's own threads are capped by -t)."""
    _setup(samples)
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for d in prefs.devices:
        d.use = d.type != "CPU"
    log("ceil: devices " + ", ".join(f"{d.name} ({d.type}) {'on' if d.use else 'off'}" for d in prefs.devices) +
        f"; scene device {bpy.context.scene.cycles.device}; threads {bpy.context.scene.render.threads_mode} {bpy.context.scene.render.threads}")


G["setup_cycles"] = _setup_gpu_only
log("ceil: line built without its flow parts (the runtime's flow root is imported per view)")

CHAR_TEX = os.path.join(ROOT, "assets/char/tex")
LIB = G["LIB"]
DETAIL = {e["id"]: e for e in LIB.get("detailTextures", [])}


def b64f(s, n=None):
    a = np.frombuffer(base64.b64decode(s), dtype=np.float32)
    return a if n is None else a.reshape(-1, n)


def b64u(s):
    return np.frombuffer(base64.b64decode(s), dtype=np.uint32)


def char_image(name, cs="Non-Color", ext="EXTEND"):
    key = "ceil." + name + cs
    im = bpy.data.images.get(key)
    if im is None:
        im = bpy.data.images.load(os.path.join(CHAR_TEX, name), check_existing=False)
        im.name = key
        im.colorspace_settings.name = cs
        im.alpha_mode = "CHANNEL_PACKED"
    return im


def tile_image(tid, kind):
    key = f"ceil.{tid}.{kind}"
    im = bpy.data.images.get(key)
    if im is None:
        im = bpy.data.images.load(os.path.join(ROOT, f"assets/tex/{tid}.{kind}.webp"), check_existing=False)
        im.name = key
        im.colorspace_settings.name = "Non-Color"
    return im


def image_mean(im, ch):
    px = np.array(im.pixels[:], dtype=np.float32).reshape(-1, 4)
    return float(px[:, ch].mean())


# ---- men material (crowd.ts colour path, per vertex inputs from page_dump.ts) -----------------------------------
class T:
    """Tiny node DSL over one material's tree."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.nt = mat.node_tree
        self.nt.nodes.clear()

    def n(self, kind, **kw):
        nd = self.nt.nodes.new(kind)
        for k, v in kw.items():
            setattr(nd, k, v)
        return nd

    def L(self, a, b):
        self.nt.links.new(a, b)

    def attr(self, name, out="Fac"):
        a = self.n("ShaderNodeAttribute", attribute_type="GEOMETRY", attribute_name=name)
        return a.outputs[out]

    def col(self, name):
        return self.attr(name, "Color")

    def vec(self, name):
        return self.attr(name, "Vector")

    def m(self, op, a, b=None, c=None, clamp=False):
        nd = self.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                self.L(v, nd.inputs[i])
        return nd.outputs[0]

    def v(self, op, a, b=None, scale=None):
        nd = self.n("ShaderNodeVectorMath", operation=op)
        for i, x in enumerate((a, b)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                nd.inputs[i].default_value = (x, x, x)
            elif isinstance(x, tuple):
                nd.inputs[i].default_value = x
            else:
                self.L(x, nd.inputs[i])
        if scale is not None:
            if isinstance(scale, (int, float)):
                nd.inputs["Scale"].default_value = scale
            else:
                self.L(scale, nd.inputs["Scale"])
        return nd.outputs["Vector"] if op not in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else nd.outputs["Value"]

    def mixv(self, fac, a, b):
        nd = self.n("ShaderNodeMix", data_type="VECTOR")
        for sock, x in ((nd.inputs[0], fac), (nd.inputs[4], a), (nd.inputs[5], b)):
            if isinstance(x, (int, float)):
                sock.default_value = x if sock is nd.inputs[0] else (x, x, x)
            else:
                self.L(x, sock)
        return nd.outputs[1]

    def mixf(self, fac, a, b):
        nd = self.n("ShaderNodeMix", data_type="FLOAT")
        for sock, x in ((nd.inputs[0], fac), (nd.inputs[2], a), (nd.inputs[3], b)):
            if isinstance(x, (int, float)):
                sock.default_value = x
            else:
                self.L(x, sock)
        return nd.outputs[0]

    def img(self, im, uvname=None, vector=None, interp="Linear", proj=None):
        t = self.n("ShaderNodeTexImage", image=im, interpolation=interp)
        t.extension = "EXTEND" if im.name.startswith("ceil.tex.char") else "REPEAT"
        if proj:
            t.projection = proj
            t.projection_blend = 0.3
        if vector is not None:
            self.L(vector, t.inputs["Vector"])
        elif uvname:
            u = self.n("ShaderNodeUVMap", uv_map=uvname)
            self.L(u.outputs[0], t.inputs["Vector"])
        return t

    def sep(self, v):
        s = self.n("ShaderNodeSeparateXYZ")
        self.L(v, s.inputs[0])
        return s.outputs

    def comb(self, x, y, z):
        c = self.n("ShaderNodeCombineXYZ")
        for i, a in enumerate((x, y, z)):
            if isinstance(a, (int, float)):
                c.inputs[i].default_value = a
            else:
                self.L(a, c.inputs[i])
        return c.outputs[0]


def tangent_normal_colour(t, x, y):
    """(x, y) tangent normal (glTF uv frame) -> colour for Blender's Normal Map (v flipped: y -> -y; z rebuilt)."""
    z = t.m("SQRT", t.m("MAXIMUM", t.m("SUBTRACT", 1.0, t.m("ADD", t.m("MULTIPLY", x, x), t.m("MULTIPLY", y, y))), 0.0))
    enc = lambda a: t.m("MULTIPLY_ADD", a, 0.5, 0.5)  # noqa: E731
    return t.comb(enc(x), enc(t.m("MULTIPLY", y, -1.0)), enc(z))


def men_material(near):
    mat = bpy.data.materials.new("ceil.men.near" if near else "ceil.men.far")
    t = T(mat)
    out = t.n("ShaderNodeOutputMaterial")
    bsdf = t.n("ShaderNodeBsdfPrincipled")
    t.L(bsdf.outputs[0], out.inputs["Surface"])
    base = t.col("base")
    if not near:
        # FarCrowdMaterial: region colour x wear, roughness 0.88, plain normal
        t.L(base, bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.88
        bsdf.inputs["Metallic"].default_value = 0.0
        return mat
    hair = t.col("hair")
    headOn, flag, eye = t.attr("headOn"), t.attr("flag"), t.attr("eye")
    atlasW, woven, canvas = t.attr("atlasW"), t.attr("woven"), t.attr("canvas")
    relief, weather = t.attr("relief"), t.attr("weather")
    # weave (garmentDetail.ts garmentDetailNodes): triplanar on the rest-pose position, cavity / its mean, roughness
    rest = t.vec("rest")
    cav, rough = [], []
    for tid in ("tex.cloth.woven", "tex.cloth.canvas"):
        e = DETAIL[tid]
        im = tile_image(tid, "orm")
        meanR = image_mean(im, 0)
        vec = t.v("SCALE", rest, scale=1.0 / e["tile_m"])
        o = t.img(im, vector=vec, proj="BOX")
        s = t.sep(o.outputs["Color"])
        cav.append(t.m("DIVIDE", s[0], max(meanR, 0.05)))
        r0, r1 = e["params"]["roughness"]
        rough.append(t.m("MULTIPLY_ADD", s[1], r1 - r0, r0))
    wsum = t.m("ADD", woven, canvas)
    rest_w = t.m("SUBTRACT", 1.0, wsum)
    colmul = t.m("ADD", t.m("ADD", t.m("MULTIPLY", cav[0], woven), t.m("MULTIPLY", cav[1], canvas)), rest_w)
    cloth_rough = t.m("ADD", t.m("ADD", t.m("MULTIPLY", rough[0], woven), t.m("MULTIPLY", rough[1], canvas)), t.m("MULTIPLY", rest_w, 0.85))
    cloth = t.v("SCALE", base, scale=colmul)
    # cloth atlas (garmentAtlasNodes): tone in B (x 1.25), normal in RG, at uv2, weight atlasW
    at = t.img(char_image("tex.char.atlas.normal.webp"), uvname="uv2")
    a_s = t.sep(at.outputs["Color"])
    tone = t.mixf(atlasW, 1.0, t.m("MULTIPLY", a_s[2], 1.25))
    toned = t.v("SCALE", cloth, scale=tone)
    # face texture on the head regions (faceNodes): mix(c x 2 T.rgb, hair, T.a)
    ft = t.img(char_image("tex.char.face.webp"), uvname="faceuv")
    faced = t.mixv(ft.outputs["Alpha"], t.v("MULTIPLY", toned, t.v("SCALE", ft.outputs["Color"], scale=2.0)), hair)
    colour1 = t.mixv(headOn, toned, faced)
    # skin textures on the flagged head vertices (skinNodes)
    sa = t.img(char_image("tex.char.skin.albedo.webp", "sRGB"), uvname="skinuv")
    sk = t.img(char_image("tex.char.skin.packed.webp"), uvname="uv2")
    sk_s = t.sep(sk.outputs["Color"])
    contrast = t.m("MULTIPLY_ADD", weather, 0.5, 1.0)  # 1 + weather x SKIN_VARY.weather.contrast
    modc = t.v("MAXIMUM", t.v("ADD", t.v("SCALE", t.v("SUBTRACT", t.v("SCALE", sa.outputs["Color"], scale=2.0), 1.0), scale=contrast), 1.0), 0.0)
    hairmix = t.m("MULTIPLY", sa.outputs["Alpha"], t.m("MULTIPLY_ADD", weather, 1.3 - 0.85, 0.85), clamp=True)
    skinc = t.mixv(eye, t.mixv(hairmix, t.v("MULTIPLY", toned, modc), hair), sa.outputs["Color"])
    colour = t.mixv(flag, colour1, skinc)
    t.L(colour, bsdf.inputs["Base Color"])
    skin_rough = t.mixf(hairmix, t.m("MAXIMUM", t.m("MINIMUM", t.m("ADD", sk_s[3] if len(sk_s) > 3 else sk.outputs["Alpha"], t.m("MULTIPLY_ADD", weather, 0.16, -0.06)), 0.95), 0.3), 0.78)
    t.L(t.mixf(flag, cloth_rough, skin_rough), bsdf.inputs["Roughness"])
    bsdf.inputs["Metallic"].default_value = 0.0
    # normals: atlas (strength atlasW) and the skin's packed normal (relief per man, eyes as built), mixed by flag
    ax = t.m("MULTIPLY_ADD", a_s[0], 2.0, -1.0)
    ay = t.m("MULTIPLY_ADD", a_s[1], 2.0, -1.0)
    nm_a = t.n("ShaderNodeNormalMap", space="TANGENT", uv_map="uv2")
    t.L(tangent_normal_colour(t, ax, ay), nm_a.inputs["Color"])
    t.L(atlasW, nm_a.inputs["Strength"])
    sx0 = t.m("MULTIPLY_ADD", sk_s[0], 2.0, -1.0)
    sy0 = t.m("MULTIPLY_ADD", sk_s[1], 2.0, -1.0)
    rel = t.mixf(eye, relief, 1.0)
    sx1, sy1 = t.m("MULTIPLY", sx0, rel), t.m("MULTIPLY", sy0, rel)
    ln = t.m("SQRT", t.m("ADD", t.m("MULTIPLY", sx1, sx1), t.m("MULTIPLY", sy1, sy1)))
    k = t.m("DIVIDE", 0.95, t.m("MAXIMUM", ln, 0.95))
    nm_s = t.n("ShaderNodeNormalMap", space="TANGENT", uv_map="uv2")
    t.L(tangent_normal_colour(t, t.m("MULTIPLY", sx1, k), t.m("MULTIPLY", sy1, k)), nm_s.inputs["Color"])
    t.L(t.v("NORMALIZE", t.mixv(flag, nm_a.outputs[0], nm_s.outputs[0])), bsdf.inputs["Normal"])
    return mat


def men_object(d, name, mat, coll):
    nv, nt = d["nv"], d["nt"]
    if nt == 0:
        return None
    P = b64f(d["P"], 3)
    N = b64f(d["N"], 3)
    I = b64u(d["IDX"]).reshape(-1, 3)
    me = bpy.data.meshes.new(name)
    me.vertices.add(nv)
    me.vertices.foreach_set("co", P.ravel())
    me.loops.add(nt * 3)
    me.loops.foreach_set("vertex_index", I.ravel().astype(np.int32))
    me.polygons.add(nt)
    me.polygons.foreach_set("loop_start", np.arange(0, nt * 3, 3, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(nt, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
    me.normals_split_custom_set_from_vertices([tuple(n) for n in N])

    def col(nm, arr):
        a = me.color_attributes.new(nm, "FLOAT_COLOR", "POINT")
        rgba = np.concatenate([arr, np.ones((len(arr), 1), np.float32)], axis=1)
        a.data.foreach_set("color", rgba.ravel())

    col("base", b64f(d["COL"], 3))
    col("hair", b64f(d["HAIR"], 3))
    S = b64f(d["S"], 10)
    for i, nm in enumerate(("headOn", "flag", "eye", "atlasW", "woven", "canvas", "relief", "weather")):
        a = me.attributes.new(nm, "FLOAT", "POINT")
        a.data.foreach_set("value", S[:, i].copy())
    for nm, key in (("rest", "REST"), ("restn", "RESTN")):
        a = me.attributes.new(nm, "FLOAT_VECTOR", "POINT")
        a.data.foreach_set("vector", b64f(d[key], 3).ravel())
    li = I.ravel()
    for nm, key in (("uv2", "UV2"), ("faceuv", "FACEUV"), ("skinuv", "SKINUV")):
        uv = b64f(d[key], 2).copy()
        uv[:, 1] = 1.0 - uv[:, 1]       # glTF uv (v down) -> Blender (v up)
        lay = me.uv_layers.new(name=nm)
        lay.data.foreach_set("uv", uv[li].ravel())
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


# ---- generic meshes (flow root, tools) ------------------------------------------------------------------------
def bind_imported(mats, fallback):
    """light_pass.bind_materials for these materials only (box projection: none of them is an env.* object)."""
    SLOTS, ALIAS, FACTOR, base_name = G["SLOTS"], G["ALIAS"], G["FACTOR"], G["base_name"]
    bound, unbound = [], []
    for m in mats:
        nm = base_name(m.name)
        if nm in SLOTS:
            if SLOTS[nm].get("recipe") == "glassWired":
                G["build_glass"](m, nm)
            else:
                G["build_slot_material"](m, nm, box=True)
        elif nm in ALIAS:
            a = ALIAS[nm]
            G["build_slot_material"](m, a["slot"], tint=a.get("tint"), rough_add=a.get("roughnessAdd", 0.0), box=True, tile_m=a.get("tile_m"), variation=a.get("variation"))
        elif nm in FACTOR:
            G["build_factor"](m, FACTOR[nm])
        else:
            c, r, me_ = fallback[m.name]
            m.use_nodes = True
            b = m.node_tree.nodes.get("Principled BSDF")
            b.inputs["Base Color"].default_value = (*c, 1.0)
            b.inputs["Roughness"].default_value = 0.8 if r is None else r
            b.inputs["Metallic"].default_value = 0.0 if me_ is None else me_
            unbound.append(nm)
            continue
        bound.append(nm)
    return sorted(set(bound)), sorted(set(unbound))


def import_dump(cid, coll):
    d = json.load(open(os.path.join(DUMP, f"{cid}.json")))
    rec = {"simNowMs": d["simNowMs"], "stateHash": d["stateHash"], "men": len(d["men"]["log"]),
           "menNear": sum(1 for m in d["men"]["log"] if m["near"]), "menFar": sum(1 for m in d["men"]["log"] if not m["near"]),
           "trisNear": d["men"]["near"]["nt"], "trisFar": d["men"]["far"]["nt"], "skipped": d.get("skipped", {})}
    if not NO_MEN:
        for near in (True, False):
            dd = d["men"]["near" if near else "far"]
            mat = bpy.data.materials.get("ceil.men.near" if near else "ceil.men.far") or men_material(near)
            men_object(dd, f"ceil.men.{'near' if near else 'far'}", mat, coll)
    meshes, mats, fallback = {}, {}, {}
    for key, g in d["geos"].items():
        P = b64f(g["pos"], 3)
        I = b64u(g["idx"]).reshape(-1, 3)
        me = bpy.data.meshes.new("ceil.g." + (g["name"] or "mesh"))
        me.from_pydata(P.tolist(), [], I.tolist())
        me.update()
        if g["nrm"]:
            N = b64f(g["nrm"], 3)
            me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
            me.normals_split_custom_set_from_vertices([tuple(n) for n in N])
        if g["uv"]:
            uv = b64f(g["uv"], 2).copy()
            uv[:, 1] = 1.0 - uv[:, 1]
            lay = me.uv_layers.new(name="UVMap")
            lay.data.foreach_set("uv", uv[I.ravel()].ravel())
        mname = g["material"] or "ceil.unnamed"
        if mname not in mats:
            mats[mname] = bpy.data.materials.new(mname)   # Blender may suffix .001: base_name strips it
            fallback[mats[mname].name] = (g["color"], g["roughness"], g["metalness"])
        me.materials.append(mats[mname])
        meshes[key] = me
    for k, it in enumerate(d["insts"]):
        o = bpy.data.objects.new(f"ceil.i.{it['root']}.{k}", meshes[it["geo"]])
        o.matrix_world = Matrix([it["m"][0:4], it["m"][4:8], it["m"][8:12], it["m"][12:16]]).transposed()
        coll.objects.link(o)
    bound, unbound = bind_imported(list(mats.values()), fallback)
    rec.update({"geos": len(d["geos"]), "instances": len(d["insts"]), "materialsBound": bound, "materialsUnbound": unbound,
                "instByRoot": {r: sum(1 for i in d["insts"] if i["root"] == r) for r in {i["root"] for i in d["insts"]}},
                "cameraPose": d.get("cameraPose")})
    return rec


def clear_coll(coll):
    for o in list(coll.objects):
        me = o.data if o.type == "MESH" else None
        bpy.data.objects.remove(o, do_unlink=True)
        if me is not None and me.users == 0:
            bpy.data.meshes.remove(me)
    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)


def ceil_render(GG, lines, flash, tag="", cams=None, dress=None, tagged=None):
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.cycles.use_denoising = not NO_DENOISE
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    try:
        sc.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
        sc.cycles.denoising_prefilter = "ACCURATE"
        sc.cycles.denoising_quality = "HIGH"
    except Exception as ex:
        log("ceil: denoiser option", ex)
    coll = bpy.data.collections.new("ceil_dump")
    sc.collection.children.link(coll)
    runs = {}
    for cid in VIEWS:
        cfg = dict(json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json"))), renderWidth=WIDTH)
        st = cfg["state"][0]
        # the runtime's line (dump root "mach") replaces Blender's render_line copy when the dump carries it
        has_mach = any(i.get("root") == "mach" for i in json.load(open(os.path.join(DUMP, f"{cid}.json")))["insts"])
        for s, c in lines.items():
            c.hide_render = s != st or has_mach
        for tg, c in (tagged or {}).items():
            c.hide_render = tg != st
        for tg, c in (dress or {}).items():
            c.hide_render = tg not in ("AB", st)
        t0 = time.time()
        rec = import_dump(cid, coll)
        rec["importS"] = round(time.time() - t0, 1)
        rec["lineFrom"] = "runtime dump (mach root)" if has_mach else "Blender render_line"
        co = G["camera_setup"](GG, cfg, cid, flash)
        bpy.context.view_layer.update()
        mw = co.matrix_world
        fwd = -(mw.to_3x3().col[2])
        import math
        rec["blenderCamera"] = {"location": [round(v, 5) for v in co.location], "yaw": round(math.atan2(-fwd.x, fwd.y), 6),
                                "pitch": round(math.asin(max(-1, min(1, fwd.z))), 6), "hfovDeg": round(math.degrees(co.data.angle), 4),
                                "res": [sc.render.resolution_x, sc.render.resolution_y]}
        exr = os.path.join(OUT, f"{cid}.exr")
        sc.render.image_settings.file_format = "OPEN_EXR"
        sc.render.image_settings.color_depth = "32"
        sc.render.image_settings.color_management = "FOLLOW_SCENE"
        sc.view_settings.view_transform = "Standard"
        sc.render.filepath = exr
        sc.cycles.seed = 1
        t = time.time()
        bpy.ops.render.render(write_still=True)
        dt = time.time() - t
        np.save(os.path.join(OUT, f"{cid}.npy"), G["load_np"](exr)[..., :3].astype(np.float32))   # linear, row 0 = top
        now, peak = G["mem_gb"]()
        rec.update({"renderS": round(dt, 1), "samples": sc.cycles.samples, "denoise": sc.cycles.use_denoising, "flashSubjectE": G["FLASH_SUBJECT_E"].get(cid, 0.0),
                    "flashEnergy": float(flash.data.energy), "memFootprintGB": now, "memPeakGB": peak})
        log(f"ceil render {cid}: {dt:.0f} s, footprint {now} GB, peak {peak} GB; men {rec['men']} ({rec['menNear']} near, {rec['menFar']} far), instances {rec['instances']}, unbound {rec['materialsUnbound']}")
        runs[cid] = rec
        json.dump(rec, open(os.path.join(OUT, f"{cid}.run.json"), "w"), indent=1)
        clear_coll(coll)
    return runs


G["render_cameras"] = ceil_render
G["DO_RENDER"] = True
G["DO_PREVIEW"] = False
G["SRC_LIGHT"] = OUT
G["RENDER_DIR"] = OUT
G["main"]()
log("ceil done")
