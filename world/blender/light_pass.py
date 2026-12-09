"""
Lighting and materials pass for slice 1 (lighting and materials agent).

Builds the south-east machine shop from the environment builder's own generator
(world/blender/build_env.py, run unchanged with --no-render), binds the shared material library
(world/materials/library.json) BY MATERIAL NAME to every object, including the machinery,
part and prop assets loaded from assets/ (their files and generators are not touched), lights
the scene from world/lighting/shop_se.json, and then:

  --bake     floor mask, lightmaps (floor planar atlas, per-instance atlas with lightmapST,
             shell atlas), AO, irradiance probes  -> assets/light/
  --render   the five matched cameras, path traced with haze and the per-photo flash,
             in colour and in the 1914-photo mode (world/src/photo1914.params.json, applied
             here in numpy) -> renders/dev/light/
  --preview  runtime-equivalent views: baked surfaces drawn as albedo x decoded lightmap only
             (no path tracing), to check the bake and its encoding -> renders/dev/light/*_baked.png

Run from the repository root, ONE Blender process at a time (machine limit: two Cycles bakes
project-wide):
    npx tsx world/tools/expand_instances.ts
    blender -b --factory-startup -P world/materials/gen_textures.py
    blender -b --factory-startup -P world/blender/light_pass.py -- --bake --render --preview [--only R001,R004] [--samples 192]

Coordinates: Blender scene in metres with +X plant east, +Y plant north, +Z up (build_env.py);
plant feet = metres / 0.3048.
"""
import json
import math
import os
import runpy
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.getcwd()
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DO_BAKE = "--bake" in ARGS
DO_RENDER = "--render" in ARGS
DO_PREVIEW = "--preview" in ARGS
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 192
BAKE_SCALE = float(ARGS[ARGS.index("--bake-scale") + 1]) if "--bake-scale" in ARGS else 1.0
FT = 0.3048

LIB = json.load(open(os.path.join(ROOT, "world/materials/library.json")))
LIGHT = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))
PHOTO = json.load(open(os.path.join(ROOT, "world/src/photo1914.params.json")))
PLANT = json.load(open(os.path.join(ROOT, "world/layout/plant.json")))
OUT_LIGHT = os.path.join(ROOT, "assets/light")
SRC_LIGHT = os.path.join(ROOT, "assets/light/src")
RENDER_DIR = os.path.join(ROOT, "renders/dev/light")
CAMERAS = ["R001", "R003", "R004", "R006", "R108"]
BS = LIGHT["bakeSettings"]
SLOTS = {s["id"]: s for s in LIB["slots"]}
FACTOR = {s["id"]: s for s in LIB["factorOnly"]}
ALIAS = LIB["aliases"]
GRIME = LIB["grimeModel"]
FLOOR_MATS = {"mat.env.wood_block", "mat.env.wood_plank", "mat.env.concrete"}
BAKED_ASSETS = list(BS["atlases"]["inst"]["texelsPerInstance"].keys())
LINKED_ASSETS = ["env.shop.lamp_pendant", "env.wall.sash.14x10", "env.wall.sash.16x11_5", "env.wall.sash.16x8_5",
                 "mach.shafting.line_shaft.20ft", "mach.shafting.pulley.d24", "mach.shafting.pulley.d36", "mach.shafting.belt_drop"]
T0 = time.time()


def log(*a):
    print(f"[light {time.time() - T0:7.1f}s]", *a, flush=True)


# ---- 1. scene from the environment builder's generator ---------------------------------------
def run_build_env():
    saved = sys.argv
    sys.argv = [saved[0], "--", "--no-render"]
    try:
        G = runpy.run_path(os.path.join(ROOT, "world/blender/build_env.py"), run_name="build_env")
    finally:
        sys.argv = saved
    for o in bpy.data.objects:
        o.hide_render = True
    return G


def lod0(aid):
    return bpy.data.objects[f"{aid}_lod0"]


def apply_xform(o, t):
    o.location = (t["X"] * FT, t["Y"] * FT, t["Z"] * FT)
    o.rotation_euler = (0, 0, math.radians(t["rotZ"]))
    o.scale = (t["sx"], t["sy"], t["sz"])


def pack_atlas(counts, sizes, W, H, pad):
    """Shelf packing of square rects; returns {aid: [(x, y, s) per instance]} in pixels,
    origin bottom-left (Blender image space)."""
    order = sorted(counts, key=lambda a: -sizes[a])
    out = {a: [] for a in counts}
    x = y = 0
    shelf = 0
    for a in order:
        s = sizes[a]
        for _ in range(counts[a]):
            if x + s + pad > W:
                x, y = 0, y + shelf
                shelf = 0
            if y + s + pad > H:
                raise RuntimeError(f"atlas overflow at {a}")
            out[a].append((x + pad, y + pad, s - pad))
            x += s + pad
            shelf = max(shelf, s + pad)
    return out


def join(objs, name):
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
        bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def realize_baked(inst, coll):
    """One joined mesh per baked asset; each instance's TEXCOORD_1 ('Lightmap') is transformed
    into its atlas rect and written to the 'LMAtlas' layer used by the bake."""
    W, H = BS["atlases"]["inst"]["px"]
    W, H = int(W * BAKE_SCALE), int(H * BAKE_SCALE)
    sizes = {a: max(4, int(s * BAKE_SCALE)) for a, s in BS["atlases"]["inst"]["texelsPerInstance"].items()}
    counts = {a: len(inst["assets"][a]) for a in BAKED_ASSETS}
    rects = pack_atlas(counts, sizes, W, H, BS["atlases"]["inst"]["padding_px"])
    st_gltf = {}
    objs_by_asset = {}
    for a in BAKED_ASSETS:
        src = lod0(a)
        objs = []
        st_gltf[a] = []
        for i, t in enumerate(inst["assets"][a]):
            me = src.data.copy()
            lm = me.uv_layers["Lightmap"]
            n = len(me.loops)
            uv = np.empty(n * 2, np.float32)
            lm.data.foreach_get("uv", uv)
            x, y, s = rects[a][i]
            su, sv, ou, ov = s / W, s / H, x / W, y / H
            uv = uv.reshape(-1, 2) * (su, sv) + (ou, ov)
            la = me.uv_layers.new(name="LMAtlas")
            la.data.foreach_set("uv", uv.ravel())
            o = bpy.data.objects.new(f"{a}#{i}", me)
            apply_xform(o, t)
            coll.objects.link(o)
            objs.append(o)
            # glTF/three convention (v down, texture flipY = false): v' = 1 - v
            st_gltf[a].append([round(su, 7), round(sv, 7), round(ou, 7), round(1 - sv - ov, 7)])
        objs_by_asset[a] = join(objs, f"bake.{a}")
        objs_by_asset[a].data.uv_layers.active = objs_by_asset[a].data.uv_layers["LMAtlas"]
        log(f"realized {a}: {len(objs)} instances")
    return objs_by_asset, st_gltf, (W, H)


def link_instances(inst, coll):
    n = 0
    for a in LINKED_ASSETS:
        src = lod0(a)
        for i, t in enumerate(inst["assets"].get(a, [])):
            o = bpy.data.objects.new(f"{a}#{i}", src.data)
            apply_xform(o, t)
            coll.objects.link(o)
            n += 1
    log(f"linked {n} non-baked instances")


def split_shell(coll):
    """Shell -> floor (planar lightmap) + rest (asset Lightmap UV)."""
    src = lod0("env.bldg.shop_se.shell")
    fl = BS["atlases"]["floor"]
    X0, Y0 = fl["X_ft"][0], fl["Y_ft"][0]
    Wf, Hf = fl["X_ft"][1] - X0, fl["Y_ft"][1] - Y0
    parts = {}
    for part in ("floor", "rest"):
        me = src.data.copy()
        bm = bmesh.new()
        bm.from_mesh(me)
        names = [m.name for m in me.materials]
        kill = []
        for f in bm.faces:
            is_floor = names[f.material_index] in FLOOR_MATS and f.normal.z > 0.99 and abs(f.calc_center_median().z) < 0.01
            if is_floor != (part == "floor"):
                kill.append(f)
        bmesh.ops.delete(bm, geom=kill, context="FACES")
        lmA = bm.loops.layers.uv.new("LMAtlas")
        lm = bm.loops.layers.uv["Lightmap"]
        for f in bm.faces:
            for lp in f.loops:
                if part == "floor":
                    co = lp.vert.co
                    lp[lmA].uv = ((co.x / FT - X0) / Wf, (co.y / FT - Y0) / Hf)
                else:
                    lp[lmA].uv = lp[lm].uv
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f"bake.shell.{part}", me)
        coll.objects.link(o)
        me.uv_layers.active = me.uv_layers["LMAtlas"]
        parts[part] = o
    return parts


# ---- 2. materials -----------------------------------------------------------------------------
def tex_path(slot, kind):
    return os.path.join(ROOT, f"assets/tex/src/{slot}.{kind}.png")


_imgs = {}


def image(path, colorspace="Non-Color", ext="REPEAT"):
    key = (path, colorspace)
    if key not in _imgs:
        im = bpy.data.images.load(path, check_existing=False)
        im.colorspace_settings.name = colorspace
        _imgs[key] = im
    return _imgs[key]


class NB:
    """Small node-building helper."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.nt = mat.node_tree
        self.nt.nodes.clear()
        self.y = 0

    def n(self, kind, **kw):
        node = self.nt.nodes.new(kind)
        for k, v in kw.items():
            if k.startswith("i_"):
                node.inputs[k[2:].replace("_", " ")].default_value = v
            else:
                setattr(node, k, v)
        return node

    def link(self, a, b):
        self.nt.links.new(a, b)

    def math(self, op, a, b=None, c=None, clamp=False):
        m = self.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                self.link(v, m.inputs[i])
        return m.outputs[0]

    def mixrgb(self, blend, fac, a, b):
        m = self.n("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        for sock, v in ((m.inputs[0], fac), (m.inputs[6], a), (m.inputs[7], b)):
            if isinstance(v, (int, float)):
                sock.default_value = v
            elif isinstance(v, (tuple, list)):
                sock.default_value = (*v, 1.0) if len(v) == 3 else v
            else:
                self.link(v, sock)
        return m.outputs[2]

    def smooth(self, e0, e1, x):
        m = self.n("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        m.inputs["From Min"].default_value = e0
        m.inputs["From Max"].default_value = e1
        self.link(x, m.inputs["Value"])
        return m.outputs[0]


def srgb_to_lin(c):
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def world_pos(nb):
    geo = nb.n("ShaderNodeNewGeometry")
    sep = nb.n("ShaderNodeSeparateXYZ")
    nb.link(geo.outputs["Position"], sep.inputs[0])
    return sep


USE_AO_NODE = [True]   # False while baking: the AO node costs 8 extra rays per shading point


def build_slot_material(mat, slot_id, tint=None, rough_add=0.0, box=False, lightmap=None):
    """Full PBR + geometry-driven grime. box: object-space box projection (machinery assets,
    whose UV0 is not guaranteed to be in metres). lightmap: (image, kind) -> emission preview
    (albedo x decoded lightmap) instead of a BSDF."""
    s = SLOTS[slot_id]
    nb = NB(mat)
    out = nb.n("ShaderNodeOutputMaterial")
    bsdf = nb.n("ShaderNodeBsdfPrincipled")
    tile = s["tile_m"]
    if box:
        tc = nb.n("ShaderNodeTexCoord")
        vec = tc.outputs["Object"]
    else:
        uvn = nb.n("ShaderNodeUVMap", uv_map="UVMap")
        vec = uvn.outputs[0]
    mp = nb.n("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / tile, 1 / tile, 1 / tile)
    nb.link(vec, mp.inputs["Vector"])

    def tex(kind, cs):
        t = nb.n("ShaderNodeTexImage", image=image(tex_path(slot_id, kind), cs), interpolation="Linear")
        if box:
            t.projection = "BOX"
            t.projection_blend = 0.25
        nb.link(mp.outputs[0], t.inputs["Vector"])
        return t
    alb = tex("albedo", "sRGB")
    nrm = tex("normal", "Non-Color")
    orm = tex("orm", "Non-Color")
    sep = nb.n("ShaderNodeSeparateColor")
    nb.link(orm.outputs["Color"], sep.inputs[0])
    nm = nb.n("ShaderNodeNormalMap", uv_map="UVMap")
    nb.link(nrm.outputs["Color"], nm.inputs["Color"])
    col = alb.outputs["Color"]
    if tint:
        col = nb.mixrgb("MULTIPLY", 1.0, col, tuple(tint))      # linear multiplier (library.ts uses the same)
    # cavity from the packed AO channel
    cav = nb.math("MULTIPLY_ADD", sep.outputs[0], 0.5, 0.5)
    col = nb.mixrgb("MULTIPLY", 1.0, col, cav)
    pos = world_pos(nb)
    # macro variation in world space
    mtc = nb.n("ShaderNodeNewGeometry")
    mmap = nb.n("ShaderNodeMapping")
    sc = 1.0 / GRIME["macro"]["scale_m"]
    mmap.inputs["Scale"].default_value = (sc, sc, sc)
    nb.link(mtc.outputs["Position"], mmap.inputs["Vector"])
    mac = nb.n("ShaderNodeTexImage", image=image(os.path.join(ROOT, "assets/tex/src/tex.macro.noise.png")))
    nb.link(mmap.outputs[0], mac.inputs["Vector"])
    msep = nb.n("ShaderNodeSeparateColor")
    nb.link(mac.outputs["Color"], msep.inputs[0])
    amp = GRIME["macro"]["amplitude"]
    mfac = nb.math("MULTIPLY_ADD", msep.outputs[0], 2 * amp, 1 - amp)
    col = nb.mixrgb("MULTIPLY", 1.0, col, mfac)
    rough = sep.outputs[1]
    # geometry-driven grime: AO, height above floor
    g = GRIME
    if USE_AO_NODE[0]:
        ao = nb.n("ShaderNodeAmbientOcclusion", samples=6)
        ao.inputs["Distance"].default_value = 0.6
        occ = nb.math("POWER", nb.math("SUBTRACT", 1.0, ao.outputs["AO"]), g["aoGrime"]["power"])
        col = nb.mixrgb("MULTIPLY", nb.math("MULTIPLY", occ, g["aoGrime"]["darken"]), col, (0, 0, 0))
        rough = nb.math("MULTIPLY_ADD", occ, g["aoGrime"]["roughnessAdd"], rough)
    hg = g["heightGrime"]
    z = pos.outputs["Z"]
    splash = nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, nb.smooth(0.0, hg["floorSplash_m"], z)), hg["floorSplashDarken"])
    soot = nb.math("MULTIPLY", nb.smooth(hg["sootFrom_m"], hg["sootTo_m"], z), hg["sootDarken"])
    if slot_id not in FLOOR_MATS:
        col = nb.mixrgb("MULTIPLY", splash, col, (0.35, 0.3, 0.25))
    col = nb.mixrgb("MULTIPLY", soot, col, (0.25, 0.25, 0.25))
    if slot_id in FLOOR_MATS:
        fl = BS["atlases"]["floor"]
        X0, Y0 = fl["X_ft"][0] * FT, fl["Y_ft"][0] * FT
        Wf, Hf = (fl["X_ft"][1] - fl["X_ft"][0]) * FT, (fl["Y_ft"][1] - fl["Y_ft"][0]) * FT
        fm = nb.n("ShaderNodeMapping")
        fm.inputs["Location"].default_value = (-X0 / Wf, -Y0 / Hf, 0)
        fm.inputs["Scale"].default_value = (1 / Wf, 1 / Hf, 1)
        nb.link(mtc.outputs["Position"], fm.inputs["Vector"])
        mk = nb.n("ShaderNodeTexImage", image=image(os.path.join(OUT_LIGHT, "src/shop_se.floor_mask.png")), extension="EXTEND")
        nb.link(fm.outputs[0], mk.inputs["Vector"])
        ms = nb.n("ShaderNodeSeparateColor")
        nb.link(mk.outputs["Color"], ms.inputs[0])
        fmk = g["floorMask"]
        col = nb.mixrgb("MULTIPLY", nb.math("MULTIPLY", ms.outputs[0], fmk["oilDarken"]), col, (0.25, 0.22, 0.2))
        col = nb.mixrgb("SCREEN", nb.math("MULTIPLY", ms.outputs[1], fmk["wearLighten"]), col, (0.55, 0.5, 0.45))
        rough = nb.math("MULTIPLY_ADD", ms.outputs[0], fmk["oilRoughness"], rough)
        rough = nb.math("MULTIPLY_ADD", ms.outputs[1], fmk["wearRoughness"], rough)
    hm = s.get("heightMask")
    if hm:
        below = nb.math("LESS_THAN", z, hm["dadoTop_m"])
        wall = nb.mixrgb("MIX", 0.85, col, srgb_to_lin(hm["above"]["color"]))
        dado = nb.mixrgb("MIX", 0.9, col, srgb_to_lin(hm["below"]["color"]))
        col = nb.mixrgb("MIX", below, wall, dado)
        col = nb.mixrgb("MULTIPLY", soot, col, (0.3, 0.3, 0.3))
    if rough_add:
        rough = nb.math("ADD", rough, rough_add)
    rough = nb.math("MAXIMUM", nb.math("MINIMUM", rough, 1.0), 0.03)
    if lightmap is not None:
        img, decode = lightmap
        uvl = nb.n("ShaderNodeUVMap", uv_map="LMAtlas")
        lt = nb.n("ShaderNodeTexImage", image=img, extension="EXTEND")
        nb.link(uvl.outputs[0], lt.inputs["Vector"])
        g22 = nb.n("ShaderNodeGamma")
        g22.inputs["Gamma"].default_value = 2.2
        nb.link(lt.outputs["Color"], g22.inputs["Color"])
        e = nb.mixrgb("MULTIPLY", 1.0, col, g22.outputs[0])
        em = nb.n("ShaderNodeEmission")
        nb.link(e, em.inputs["Color"])
        em.inputs["Strength"].default_value = decode
        nb.link(em.outputs[0], out.inputs["Surface"])
        return mat
    nb.link(col, bsdf.inputs["Base Color"])
    nb.link(rough, bsdf.inputs["Roughness"])
    nb.link(sep.outputs[2], bsdf.inputs["Metallic"])
    nb.link(nm.outputs[0], bsdf.inputs["Normal"])
    nm.inputs["Strength"].default_value = 1.0
    if s.get("doubleSided") and not s.get("transmissive"):
        bsdf.inputs["Diffuse Roughness"].default_value = 0.5
    nb.link(bsdf.outputs[0], out.inputs["Surface"])
    mat.use_backface_culling = not s.get("doubleSided", False)
    return mat


def build_glass(mat, slot_id):
    """Dirty wired glass as a thin diffuser: transparent share passes shadow rays (sky and sun
    reach the room by next-event estimation), translucent share diffuses."""
    s = SLOTS[slot_id]
    p = s["params"]
    nb = NB(mat)
    out = nb.n("ShaderNodeOutputMaterial")
    uvn = nb.n("ShaderNodeUVMap", uv_map="UVMap")
    mp = nb.n("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / s["tile_m"],) * 3
    nb.link(uvn.outputs[0], mp.inputs["Vector"])
    alb = nb.n("ShaderNodeTexImage", image=image(tex_path(slot_id, "albedo"), "sRGB"))
    nb.link(mp.outputs[0], alb.inputs["Vector"])
    tr = nb.n("ShaderNodeBsdfTransparent")
    tr.inputs["Color"].default_value = (*srgb_to_lin(p["tint"]), 1)
    tl = nb.n("ShaderNodeBsdfTranslucent")
    nb.link(alb.outputs["Color"], tl.inputs["Color"])
    df = nb.n("ShaderNodeBsdfDiffuse")
    nb.link(alb.outputs["Color"], df.inputs["Color"])
    gl = nb.n("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = 0.25
    gl.inputs["Color"].default_value = (0.04, 0.04, 0.04, 1)
    m1 = nb.n("ShaderNodeMixShader")
    m1.inputs[0].default_value = 0.35
    nb.link(tl.outputs[0], m1.inputs[1])
    nb.link(df.outputs[0], m1.inputs[2])
    m2 = nb.n("ShaderNodeMixShader")
    nb.link(alb.outputs["Alpha"], m2.inputs[0])
    nb.link(tr.outputs[0], m2.inputs[1])
    nb.link(m1.outputs[0], m2.inputs[2])
    add = nb.n("ShaderNodeAddShader")
    nb.link(m2.outputs[0], add.inputs[0])
    nb.link(gl.outputs[0], add.inputs[1])
    nb.link(add.outputs[0], out.inputs["Surface"])
    mat.use_backface_culling = False
    return mat


def build_factor(mat, f):
    nb = NB(mat)
    out = nb.n("ShaderNodeOutputMaterial")
    if f.get("hidden"):
        tr = nb.n("ShaderNodeBsdfTransparent")
        nb.link(tr.outputs[0], out.inputs["Surface"])
        return mat
    bsdf = nb.n("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*srgb_to_lin(f["color"]), 1)
    bsdf.inputs["Roughness"].default_value = f["roughness"]
    bsdf.inputs["Metallic"].default_value = f["metalness"]
    if "emissive" in f:
        lamps = LIGHT["lamps"]
        em = nb.n("ShaderNodeEmission")
        em.inputs["Color"].default_value = (*lamps["color_linear"], 1)
        em.inputs["Strength"].default_value = lamps["bulbRadiance_rel"] if lamps["on"] else 0.0
        lp = nb.n("ShaderNodeLightPath")
        mix = nb.n("ShaderNodeMixShader")
        nb.link(lp.outputs["Is Camera Ray"], mix.inputs[0])
        nb.link(bsdf.outputs[0], mix.inputs[1])
        nb.link(em.outputs[0], mix.inputs[2])
        nb.link(mix.outputs[0], out.inputs["Surface"])
        return mat
    nb.link(bsdf.outputs[0], out.inputs["Surface"])
    return mat


def base_name(n):
    return n.split(".0")[0] if len(n) > 4 and n[-4] == "." and n[-3:].isdigit() else n


def bind_materials():
    """Rebuild every material whose (base) name is a slot, alias or factor-only entry."""
    done, unknown = [], set()
    for m in list(bpy.data.materials):
        nm = base_name(m.name)
        users = [o for o in bpy.data.objects if o.type == "MESH" and any(ms.material == m for ms in o.material_slots)]
        box = any(not o.name.startswith(("env.", "bake.", "mach.shafting")) for o in users) and not nm.startswith("mat.env.")
        if nm in SLOTS:
            if SLOTS[nm].get("recipe") == "glassWired":
                build_glass(m, nm)
            else:
                build_slot_material(m, nm, box=box)
        elif nm in ALIAS:
            a = ALIAS[nm]
            build_slot_material(m, a["slot"], tint=a.get("tint"), rough_add=a.get("roughnessAdd", 0.0), box=True)
        elif nm in FACTOR:
            build_factor(m, FACTOR[nm])
        else:
            unknown.add(nm)
            continue
        done.append(nm)
    log(f"materials bound: {len(set(done))}; unbound: {sorted(unknown)}")
    return sorted(unknown)


# ---- 3. lights, sky, haze ---------------------------------------------------------------------
def setup_cycles(samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception as ex:
        log("GPU not available:", ex)
    sc.cycles.samples = samples
    sc.cycles.max_bounces = 8
    sc.cycles.diffuse_bounces = 4
    sc.cycles.glossy_bounces = 2
    sc.cycles.transmission_bounces = 4
    sc.cycles.transparent_max_bounces = 16
    sc.cycles.volume_bounces = 1
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 4.0
    sc.cycles.use_light_tree = True


def setup_sky():
    b = LIGHT["bakes"][0]
    sky = b["sky"]
    w = bpy.data.worlds.new("overcast")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    # CIE overcast: L = Lz (1 + 2 cos(theta)) / 3, cos(theta) = z; below horizon: ground radiance
    zc = nt.nodes.new("ShaderNodeMath")
    zc.operation = "MAXIMUM"
    zc.inputs[1].default_value = 0.0
    nt.links.new(sep.outputs["Z"], zc.inputs[0])
    lum = nt.nodes.new("ShaderNodeMath")
    lum.operation = "MULTIPLY_ADD"
    nt.links.new(zc.outputs[0], lum.inputs[0])
    lum.inputs[1].default_value = 2 * sky["zenithRadiance"] / 3
    lum.inputs[2].default_value = sky["zenithRadiance"] / 3
    gt = nt.nodes.new("ShaderNodeMath")
    gt.operation = "GREATER_THAN"
    gt.inputs[1].default_value = 0.0
    nt.links.new(sep.outputs["Z"], gt.inputs[0])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    nt.links.new(gt.outputs[0], mix.inputs["Factor"])
    mix.inputs[2].default_value = sky["groundRadiance"]
    nt.links.new(lum.outputs[0], mix.inputs[3])
    bg.inputs["Color"].default_value = (*sky["color_linear"], 1)
    nt.links.new(mix.outputs[0], bg.inputs["Strength"])
    nt.links.new(bg.outputs[0], out.inputs["Surface"])
    w.light_settings.distance = BS["aoDistance_m"]


def add_lamps(inst, coll):
    L = LIGHT["lamps"]
    shop = PLANT["structure"]["bldg.shop"]["lighting"]
    zb = (shop["bottomHeight"]["ft"] + 0.25) * FT
    ld = bpy.data.lights.new("lamp", "POINT")
    ld.energy = L["power_rel"] if L["on"] else 0.0
    ld.color = L["color_linear"]
    ld.shadow_soft_size = 0.04
    for i, t in enumerate(inst["assets"]["env.shop.lamp_pendant"]):
        o = bpy.data.objects.new(f"light.lamp#{i}", ld)
        o.location = (t["X"] * FT, t["Y"] * FT, zb)
        coll.objects.link(o)


def add_haze(coll):
    h = LIGHT["haze"]
    se = next(b for b in PLANT["structure"]["bldg.shop"]["blocks"] if b["id"] == "se")
    x0, x1 = se["X"][0] * FT, se["X"][1] * FT
    y0, y1 = se["Y"][0] * FT, se["Y"][1] * FT
    split = h["layerSplit_ft"] * FT
    top = h["top_ft"] * FT
    boxes = []
    for nm, za, zb, sig in (("floor", 0.01, split, h["extinction_per_m"]["floor"]), ("roof", split, top, h["extinction_per_m"]["roof"])):
        me = bpy.data.meshes.new(f"haze.{nm}")
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f"haze.{nm}", me)
        o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (za + zb) / 2)
        o.scale = (x1 - x0, y1 - y0, zb - za)
        m = bpy.data.materials.new(f"mat.fx.haze_{nm}")
        nb = NB(m)
        out = nb.n("ShaderNodeOutputMaterial")
        vs = nb.n("ShaderNodeVolumeScatter")
        vs.inputs["Color"].default_value = (*h["color_linear"], 1)
        vs.inputs["Density"].default_value = sig * h["singleScatterAlbedo"]
        vs.inputs["Anisotropy"].default_value = h["anisotropy_g"]
        va = nb.n("ShaderNodeVolumeAbsorption")
        va.inputs["Density"].default_value = sig * (1 - h["singleScatterAlbedo"])
        add = nb.n("ShaderNodeAddShader")
        nb.link(vs.outputs[0], add.inputs[0])
        nb.link(va.outputs[0], add.inputs[1])
        nb.link(add.outputs[0], out.inputs["Volume"])
        me.materials.append(m)
        coll.objects.link(o)
        boxes.append(o)
    return boxes


# ---- 4. floor mask (geometry-driven grime in plan) --------------------------------------------
def floor_mask(inst):
    fl = BS["atlases"]["floor"]
    W, H = fl["px"][0] // 2, fl["px"][1] // 2
    X0, X1 = fl["X_ft"]
    Y0, Y1 = fl["Y_ft"]
    s = (X1 - X0) / W
    X = X0 + (np.arange(W) + 0.5) * s
    Y = Y0 + (np.arange(H) + 0.5) * s
    XX, YY = np.meshgrid(X, Y)                       # row 0 = Y0 (south) = Blender bottom row
    oil = np.zeros((H, W), np.float32)
    wear = np.zeros((H, W), np.float32)

    def splat(arr, pts, r, a):
        for (px, py) in pts:
            i0, i1 = int((py - Y0 - 3 * r) / s), int((py - Y0 + 3 * r) / s) + 1
            j0, j1 = int((px - X0 - 3 * r) / s), int((px - X0 + 3 * r) / s) + 1
            i0, j0 = max(i0, 0), max(j0, 0)
            if i1 <= 0 or j1 <= 0 or i0 >= H or j0 >= W:
                continue
            d2 = (XX[i0:i1, j0:j1] - px) ** 2 + (YY[i0:i1, j0:j1] - py) ** 2
            arr[i0:i1, j0:j1] = np.maximum(arr[i0:i1, j0:j1], a * np.exp(-d2 / (r * r)))
    splat(oil, [(t["X"], t["Y"]) for t in inst["assets"]["env.shop.column"]], 1.6, 0.75)
    for t in inst["assets"]["mach.shafting.belt_drop"]:
        a = math.radians(t["rotZ"])
        splat(oil, [(t["X"] - 1.5 * math.sin(a), t["Y"] + 1.5 * math.cos(a))], 4.0, 0.9)
    for st in ("A", "B"):
        lay = json.load(open(os.path.join(ROOT, f"world/layout/magneto_{st}.json")))
        for tp in lay["transports"]:
            p = tp["path"]
            for k in range(len(p) - 1):
                xa, ya, xb, yb = p[k]["X"], p[k]["Y"], p[k + 1]["X"], p[k + 1]["Y"]
                dx, dy = xb - xa, yb - ya
                L2 = dx * dx + dy * dy
                tt = np.clip(((XX - xa) * dx + (YY - ya) * dy) / L2, 0, 1)
                d = np.hypot(XX - (xa + tt * dx), YY - (ya + tt * dy))
                inside = ((XX - xa) * dx + (YY - ya) * dy >= -8 * math.sqrt(L2)) & ((XX - xa) * dx + (YY - ya) * dy <= L2 + 8 * math.sqrt(L2))
                oil = np.maximum(oil, 0.65 * np.exp(-(d / 2.2) ** 2) * inside)
                wear = np.maximum(wear, 0.8 * np.exp(-((d - 3.2) / 1.4) ** 2) * inside)
        splat(oil, [(pr["at"]["X"], pr["at"]["Y"]) for pr in lay["props"]], 2.0, 0.35)
    for dpt in PLANT["departments"]:
        if "aisle" in dpt["id"]:
            fx, fy = dpt["footprint"]["X"], dpt["footprint"]["Y"]
            cy = (fy[0] + fy[1]) / 2
            hw = (fy[1] - fy[0]) / 2
            band = np.exp(-((YY - cy) / max(hw * 0.6, 2.0)) ** 2) * ((XX > fx[0]) & (XX < fx[1]))
            wear = np.maximum(wear, 0.7 * band)
    for b in PLANT["structure"]["bldg.shop"]["blocks"]:
        for edge in (b["Y"][0], b["Y"][1]):
            oil = np.maximum(oil, 0.35 * np.exp(-((YY - edge) / 2.5) ** 2) * ((XX > b["X"][0]) & (XX < b["X"][1])))
    rng = np.random.default_rng(1913)

    def vn(c):
        g = rng.random((int(H / W * c) + 2, c + 2)).astype(np.float32)
        yi = np.linspace(0, g.shape[0] - 2, H)
        xi = np.linspace(0, g.shape[1] - 2, W)
        y0, x0 = yi.astype(int), xi.astype(int)
        fy, fx = (yi - y0)[:, None], (xi - x0)[None, :]
        a = g[np.ix_(y0, x0)]; bb = g[np.ix_(y0, x0 + 1)]; c_ = g[np.ix_(y0 + 1, x0)]; d = g[np.ix_(y0 + 1, x0 + 1)]
        return (a * (1 - fx) + bb * fx) * (1 - fy) + (c_ * (1 - fx) + d * fx) * fy
    n1 = 0.6 * vn(60) + 0.3 * vn(180) + 0.1 * vn(600)
    n2 = 0.6 * vn(40) + 0.4 * vn(240)
    oil = np.clip(oil * (0.45 + 1.1 * n1) + 0.08 * np.clip(n1 * 2 - 1.1, 0, 1), 0, 1)
    wear = np.clip(wear * (0.5 + n2), 0, 1)
    img = np.zeros((H, W, 4), np.float32)
    img[..., 0], img[..., 1], img[..., 3] = oil, wear, 1.0
    os.makedirs(SRC_LIGHT, exist_ok=True)
    save_np(img, os.path.join(SRC_LIGHT, "shop_se.floor_mask.png"), "PNG", bottom_up=True)
    save_np(img[..., :3], os.path.join(OUT_LIGHT, "shop_se.floor_mask.webp"), "WEBP", bottom_up=True, quality=85)
    log(f"floor mask {W}x{H}")
    return {"file": "assets/light/shop_se.floor_mask.webp", "px": [W, H], "channels": "R oil/dirt, G worn paths, B 0"}


# ---- 5. image io --------------------------------------------------------------------------------
def save_np(arr, path, fmt, bottom_up=False, quality=90):
    H, W, C = arr.shape
    rgba = np.ones((H, W, 4), np.float32)
    rgba[..., :C] = arr
    if not bottom_up:
        rgba = rgba[::-1]
    float_buf = fmt == "OPEN_EXR"
    img = bpy.data.images.new(os.path.basename(path), W, H, alpha=True, float_buffer=float_buf)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.ascontiguousarray(rgba).ravel())
    sc = bpy.context.scene
    st = sc.render.image_settings
    st.file_format = fmt
    st.color_mode = "RGBA" if C == 4 else "RGB"
    if fmt == "WEBP":
        st.quality = quality
    if fmt == "OPEN_EXR":
        st.color_depth = "16"
        st.exr_codec = "ZIP"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save_render(path, scene=sc)
    bpy.data.images.remove(img)
    return os.path.getsize(path)


def load_np(path, colorspace="Non-Color"):
    im = bpy.data.images.load(path, check_existing=False)
    im.colorspace_settings.name = colorspace
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]          # row 0 = top


def gblur(a, sigma, axes=(0, 1)):
    if sigma <= 0.05:
        return a
    r = max(1, int(math.ceil(3 * sigma)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    out = a
    for ax in axes:
        pad = [(0, 0)] * a.ndim
        pad[ax] = (r, r)
        p = np.pad(out, pad, mode="edge")
        acc = np.zeros_like(out)
        for i, w in enumerate(k):
            sl = [slice(None)] * a.ndim
            sl[ax] = slice(i, i + out.shape[ax])
            acc += w * p[tuple(sl)]
        out = acc
    return out


def denoise_and_dilate(rgb, cov, sigma=1.2, dilate=4):
    m = cov[..., None].astype(np.float32)
    num = gblur(rgb * m, sigma)
    den = gblur(m, sigma)
    out = np.where(m > 0, num / np.maximum(den, 1e-6), 0)
    filled = cov.copy()
    for _ in range(dilate):
        acc = np.zeros_like(out)
        cnt = np.zeros(cov.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(out, dy, 0), dx, 1)
            fm = np.roll(np.roll(filled, dy, 0), dx, 1)
            acc += sh * fm[..., None]
            cnt += fm
        new = (~filled) & (cnt > 0)
        out[new] = acc[new] / cnt[new][:, None]
        filled = filled | new
    return out


# ---- 6. bake ------------------------------------------------------------------------------------
def set_bake_target(objs, img):
    for o in objs:
        for ms in o.material_slots:
            m = ms.material
            if m is None or not m.use_nodes:
                continue
            nt = m.node_tree
            node = nt.nodes.get("LM_TARGET") or nt.nodes.new("ShaderNodeTexImage")
            node.name = "LM_TARGET"
            node.image = img
            nt.nodes.active = node


def bake_group(name, objs, W, H, samples):
    sc = bpy.context.scene
    out = {}
    for kind in ("DIFFUSE", "AO"):
        img = bpy.data.images.new(f"lm.{name}.{kind}", W, H, alpha=True, float_buffer=True)
        img.generated_color = (0, 0, 0, 0)
        set_bake_target(objs, img)
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        sc.cycles.samples = samples if kind == "DIFFUSE" else BS["samples"]["ao"]
        bk = sc.render.bake
        bk.use_pass_direct = True
        bk.use_pass_indirect = True
        bk.use_pass_color = False
        bk.margin = 0
        bk.use_clear = False
        bk.target = "IMAGE_TEXTURES"
        t = time.time()
        bpy.ops.object.bake(type=kind)
        a = np.empty(W * H * 4, np.float32)
        img.pixels.foreach_get(a)
        out[kind] = a.reshape(H, W, 4)          # row 0 = bottom
        log(f"bake {name} {kind} {W}x{H} {samples if kind == 'DIFFUSE' else BS['samples']['ao']} spp: {time.time() - t:.0f}s")
        bpy.data.images.remove(img)
    return out


def encode_lightmap(name, res, cov_from="DIFFUSE"):
    d, ao = res["DIFFUSE"], res["AO"]
    cov = d[..., 3] > 0.5
    rgb = denoise_and_dilate(d[..., :3], cov)
    aoc = denoise_and_dilate(ao[..., :1], ao[..., 3] > 0.5)[..., 0]
    vals = rgb[cov].max(axis=1) if cov.any() else np.array([1.0])
    rng_ = float(np.percentile(vals, 99.9) * 1.1) if vals.size else 1.0
    enc = np.clip(rgb / rng_, 0, 1) ** (1 / 2.2)
    img = np.concatenate([enc, np.clip(aoc, 0, 1)[..., None]], -1)
    img[~cov & ~(np.abs(rgb).sum(-1) > 0)] = 0
    save_np(np.concatenate([rgb, aoc[..., None]], -1), os.path.join(SRC_LIGHT, f"shop_se.{name}.lm.exr"), "OPEN_EXR", bottom_up=True)
    n = save_np(img, os.path.join(OUT_LIGHT, f"shop_se.{name}.lm.webp"), "WEBP", bottom_up=True, quality=90)
    save_np(img, os.path.join(SRC_LIGHT, f"shop_se.{name}.lm.png"), "PNG", bottom_up=True)
    stats = {"coverage": float(cov.mean()), "range": rng_, "meanEncoded": float(enc[cov].mean()) if cov.any() else 0, "bytes": n}
    log(f"lightmap {name}: {stats}")
    return rng_, stats


def make_probes(coll):
    P = BS["probes"]
    xs = np.arange(P["X_ft"][0], P["X_ft"][1] + 0.1, P["step_ft"])
    ys = np.arange(P["Y_ft"][0], P["Y_ft"][1] + 0.1, P["step_ft"])
    zs = P["Z_ft"]
    pts = [(x, y, z) for z in zs for y in ys for x in xs]
    nf = len(pts) * 6
    cols = int(math.ceil(math.sqrt(nf)))
    rows = int(math.ceil(nf / cols))
    cell = 4
    W, H = cols * cell, rows * cell
    # faces in Blender frame; world (glTF) order +x, -x, +y, -y, +z, -z  ->  Blender +X, -X, +Z, -Z, -Y, +Y
    dirs = [Vector((1, 0, 0)), Vector((-1, 0, 0)), Vector((0, 0, 1)), Vector((0, 0, -1)), Vector((0, -1, 0)), Vector((0, 1, 0))]
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("LMAtlas")
    e = 0.03
    k = 0
    for (x, y, z) in pts:
        c = Vector((x * FT, y * FT, z * FT))
        for d in dirs:
            u = d.orthogonal().normalized()
            v = d.cross(u)
            q = [c + d * e + (u * su + v * sv) * e for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            f = bm.faces.new([bm.verts.new(p) for p in q])
            ci, ri = k % cols, k // cols
            for lp, (su, sv) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                lp[uvl].uv = ((ci * cell + 0.3 + su * (cell - 0.6)) / W, (ri * cell + 0.3 + sv * (cell - 0.6)) / H)
            k += 1
    me = bpy.data.meshes.new("probes")
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new("mat.probe")
    nb = NB(m)
    o_ = nb.n("ShaderNodeOutputMaterial")
    df = nb.n("ShaderNodeBsdfDiffuse")
    nb.link(df.outputs[0], o_.inputs["Surface"])
    me.materials.append(m)
    o = bpy.data.objects.new("bake.probes", me)
    for attr in ("visible_camera", "visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter", "visible_shadow"):
        setattr(o, attr, False)
    coll.objects.link(o)
    return o, pts, (W, H, cols, cell), (len(xs), len(ys), len(zs))


def read_probes(res, pts, geom, dims):
    W, H, cols, cell = geom
    d = res["DIFFUSE"]
    vals = []
    for k in range(len(pts) * 6):
        ci, ri = k % cols, k // cols
        blk = d[ri * cell:(ri + 1) * cell, ci * cell:(ci + 1) * cell]
        m = blk[..., 3] > 0.5
        vals.append(blk[m][:, :3].mean(axis=0) if m.any() else np.zeros(3))
    v = np.array(vals).reshape(len(pts), 6, 3)
    P = BS["probes"]
    return {
        "schema": "probes/0.1", "bake": LIGHT["bakes"][0]["id"],
        "frame": "world (glTF): x = X ft * 0.3048, y = Z ft * 0.3048, z = -Y ft * 0.3048",
        "unit": "outgoing radiance of a white Lambertian surface facing that direction (E/pi), relative to overcast zenith radiance 1.0; same unit as the decoded lightmaps",
        "layout": "ambient cube per probe, faces +x, -x, +y, -y, +z, -z (world); probes ordered x fastest, then plant Y (world -z), then height",
        "origin_ft": {"X": P["X_ft"][0], "Y": P["Y_ft"][0]}, "step_ft": P["step_ft"], "Z_ft": P["Z_ft"],
        "dims": list(dims),
        "data": [round(float(x), 5) for x in v.ravel()],
    }


def bake_all(scene_objs, st_gltf, inst_px, inst):
    os.makedirs(OUT_LIGHT, exist_ok=True)
    setup_cycles(BS["samples"]["instances"])
    meta = {"schema": "lightmap/0.1", "bake": LIGHT["bakes"][0], "generator": "world/blender/light_pass.py --bake",
            "encoding": {"rgb": "stored = (L / range)^(1/2.2); L = outgoing radiance of a white Lambertian surface (E/pi) relative to overcast zenith radiance 1.0",
                         "alpha": "baked ambient occlusion, distance %.1f m (1 = open)" % BS["aoDistance_m"],
                         "three": "material.lightMap = texture (colorSpace NoColorSpace, flipY false for atlases); decode in the shader: L = pow(texel.rgb, 2.2) * range; with MeshStandardMaterial set lightMapIntensity = PI * range only after decoding the gamma (see world/src/lighting/lightmap.ts)"},
            "atlases": {}, "instances": {}, "timings_s": {}}
    sizes = {}
    fl = BS["atlases"]["floor"]
    fW, fH = int(fl["px"][0] * BAKE_SCALE), int(fl["px"][1] * BAKE_SCALE)
    groups = [
        ("floor", [scene_objs["shell"]["floor"]], fW, fH, BS["samples"]["floor"]),
        ("shell", [scene_objs["shell"]["rest"]], int(BS["atlases"]["shell"]["px"][0] * BAKE_SCALE), int(BS["atlases"]["shell"]["px"][1] * BAKE_SCALE), BS["samples"]["shell"]),
        ("inst", list(scene_objs["baked"].values()), inst_px[0], inst_px[1], BS["samples"]["instances"]),
    ]
    for name, objs, W, H, spp in groups:
        t = time.time()
        res = bake_group(name, objs, W, H, spp)
        rng_, stats = encode_lightmap(name, res)
        meta["timings_s"][name] = round(time.time() - t, 1)
        a = {"file": f"assets/light/shop_se.{name}.lm.webp", "px": [W, H], "range": round(rng_, 6), "stats": stats}
        if name == "floor":
            a["planar"] = {"X0_ft": fl["X_ft"][0], "Y0_ft": fl["Y_ft"][0], "W_ft": fl["X_ft"][1] - fl["X_ft"][0], "H_ft": fl["Y_ft"][1] - fl["Y_ft"][0],
                           "uv": "u = (X - X0) / W, v = (Y - Y0) / H with the texture's flipY = true (three.js TextureLoader default); applies to faces of mat.env.wood_block, mat.env.wood_plank and mat.env.concrete at floor level"}
        if name == "shell":
            a["asset"] = "env.bldg.shop_se.shell"
            a["uv"] = "TEXCOORD_1 of the shell, flipY = false; non-floor faces only"
        if name == "inst":
            a["uv"] = "per instance: uvAtlas = TEXCOORD_1 * lightmapST.xy + lightmapST.zw (glTF UV convention, flipY = false)"
        meta["atlases"][name] = a
    meta["instances"] = {k: {"atlas": "inst", "count": len(v), "lightmapST": v} for k, v in st_gltf.items()}
    meta["instanceOrder"] = "index i = i-th entry of expandEnvInstances(plant).assets[assetId] (world/src/instances.ts); counts are checked at load"
    # probes
    t = time.time()
    po, pts, geom, dims = make_probes(bpy.context.scene.collection)
    res = bake_group("probes", [po], geom[0], geom[1], BS["samples"]["probes"])
    probes = read_probes(res, pts, geom, dims)
    json.dump(probes, open(os.path.join(OUT_LIGHT, "shop_se.probes.json"), "w"))
    bpy.data.objects.remove(po)
    meta["timings_s"]["probes"] = round(time.time() - t, 1)
    meta["probes"] = "assets/light/shop_se.probes.json"
    meta["floorMask"] = scene_objs["mask"]
    meta["haze"] = LIGHT["haze"]
    json.dump(meta, open(os.path.join(OUT_LIGHT, "shop_se.lightmap.json"), "w"), separators=(",", ":"))
    log("bake done", meta["timings_s"])
    return meta


# ---- 7. renders, 1914-photo post, side-by-sides -------------------------------------------------
def srgb_enc(x):
    x = np.clip(x, 0, None)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def photo1914(lin):
    """Reference implementation (numpy) of world/src/photo1914.params.json; mirrors
    world/src/photo1914.ts. lin: H x W x 3 scene-linear. Returns display RGB."""
    P = PHOTO
    H, W = lin.shape[:2]
    w = np.array(P["orthochromaticResponse"]["weights_linearRGB"], np.float32)
    y = lin[..., :3] @ w
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.hypot((xx + 0.5) / W * 2 - 1, ((yy + 0.5) / H * 2 - 1) * H / W) / math.hypot(1, H / W)
    ls = P["lensSoftness"]
    b0 = gblur(y, ls["sigmaCentre_w"] * W)
    b1 = gblur(y, ls["sigmaEdge_w"] * W)
    y = b0 + (b1 - b0) * r ** 2
    vg = P["vignette"]
    y = y * (1 - vg["strength"] * r ** vg["power"])
    ex = P["exposure"]
    key = np.percentile(y, ex["keyPercentile"])
    y = y * (ex["keyValue"] / max(key, 1e-6))
    ha = P["halation"]
    cc = P["characteristicCurve"]
    hi = np.clip(y - ha["threshold_rel"] * cc["midIn"], 0, None)
    y = y + ha["strength"] * gblur(hi, ha["radius_w"] * W)
    m = (cc["midOut"] - cc["blackOut"]) / (cc["whiteOut"] - cc["blackOut"])
    k = 1 / m - 1
    t = 1 / (1 + np.power(np.maximum(y, 1e-6) / cc["midIn"], -cc["contrast"]) * k)
    v = cc["blackOut"] + (cc["whiteOut"] - cc["blackOut"]) * t
    gr = P["grain"]
    rng = np.random.default_rng(gr["seed"])
    n = gblur(rng.standard_normal((H, W)).astype(np.float32), gr["size_w"] * W)
    n /= max(float(n.std()), 1e-6)
    wgt = (1 - gr["midtoneWeight"]) + gr["midtoneWeight"] * 4 * v * (1 - v)
    v = np.clip(v + gr["sigma"] * wgt * n, 0, 1)
    return v[..., None] * np.array(P["printTone"]["rgb"], np.float32)[None, None, :]


def display_color(lin):
    """Colour preview: exposure keyed on the median luminance, simple filmic shoulder, sRGB."""
    lum = lin[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    k = 0.11 / max(float(np.percentile(lum, 50)), 1e-6)
    x = lin[..., :3] * k
    x = x / (1 + x / 4.0)            # gentle shoulder (white at about 4x)
    return np.clip(srgb_enc(x * 1.25), 0, 1)


def photo_panel(cfg, H):
    p = load_np(os.path.join(ROOT, cfg["photoFile"]), "Non-Color")[..., :3]
    if cfg.get("photoCrop"):
        x, y, w, h = cfg["photoCrop"]
        p = p[y:y + h, x:x + w]
    ph, pw = p.shape[:2]
    nw = int(round(pw * H / ph))
    ys = np.clip((np.arange(H) * ph / H).astype(int), 0, ph - 1)
    xs = np.clip((np.arange(nw) * pw / nw).astype(int), 0, pw - 1)
    return p[ys][:, xs]


def side_by_side(panels, path):
    H = panels[0].shape[0]
    gap = np.ones((H, 8, 3), np.float32)
    row = []
    for p in panels:
        row += [p, gap]
    save_np(np.concatenate(row[:-1], 1), path, "PNG")


def camera_setup(G, cfg, cid, flash_obj):
    co = G["camera_from"](cfg, f"cam.{cid}")
    fl = LIGHT["flash"]
    s = fl["perCamera"].get(cid, {}).get("strength", 0.0)
    flash_obj.data.energy = fl["unitPower_rel"] * s
    flash_obj.location = co.location + Vector(fl["offset_m"])
    return co


def render_cameras(G, lines, flash, tag="", cams=None):
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    os.makedirs(RENDER_DIR, exist_ok=True)
    out = {}
    for cid in cams or CAMERAS:
        if ONLY and cid not in ONLY:
            continue
        cfg = json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json")))
        for st, coll in lines.items():
            coll.hide_render = st != cfg["state"][0]
        camera_setup(G, cfg, cid, flash)
        exr = os.path.join(SRC_LIGHT, f"render_{cid}{tag}.exr")
        sc.render.image_settings.file_format = "OPEN_EXR"
        sc.render.image_settings.color_depth = "32"
        sc.render.image_settings.color_management = "FOLLOW_SCENE"
        sc.view_settings.view_transform = "Standard"
        sc.render.filepath = exr
        t = time.time()
        bpy.ops.render.render(write_still=True)
        dt = time.time() - t
        lin = load_np(exr)[..., :3]
        col = display_color(lin)
        ph = photo1914(lin)
        save_np(col, os.path.join(RENDER_DIR, f"{cid}{tag}_color.png"), "PNG")
        save_np(ph, os.path.join(RENDER_DIR, f"{cid}{tag}_photo1914.png"), "PNG")
        if not tag:
            side_by_side([photo_panel(cfg, col.shape[0]), col, ph], os.path.join(RENDER_DIR, f"{cid}_side_by_side.png"))
        out[cid] = round(dt, 1)
        log(f"render {cid}{tag}: {dt:.0f}s")
    return out


def preview_baked(G, scene_objs, meta, lines, flash):
    """Runtime-equivalent view: every baked surface emits albedo x decoded lightmap; nothing
    else is lit (machinery and haze hidden, flash and lamps off, sky visible through glass)."""
    for coll in lines.values():
        coll.hide_render = True
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = True
        if o.name.startswith("haze."):
            o.hide_render = True
    groups = {"floor": [scene_objs["shell"]["floor"]], "shell": [scene_objs["shell"]["rest"]], "inst": list(scene_objs["baked"].values())}
    for g, objs in groups.items():
        a = meta["atlases"][g]
        img = bpy.data.images.load(os.path.join(SRC_LIGHT, f"shop_se.{g}.lm.png"), check_existing=False)
        img.colorspace_settings.name = "Non-Color"
        cache = {}
        for o in objs:
            for ms in o.material_slots:
                m = ms.material
                nm = base_name(m.name)
                if nm not in SLOTS or SLOTS[nm].get("recipe") == "glassWired":
                    continue
                if nm not in cache:
                    cache[nm] = build_slot_material(bpy.data.materials.new(f"{nm}#lm.{g}"), nm, lightmap=(img, a["range"]))
                ms.material = cache[nm]
    # non-baked env pieces (lamps, sash, shafting) get a flat probe-average ambient
    pr = json.load(open(os.path.join(OUT_LIGHT, "shop_se.probes.json")))
    amb = float(np.mean(pr["data"]))
    for m in bpy.data.materials:
        nm = base_name(m.name)
        if nm in ("mat.env.enamel_dome", "mat.env.shaft_steel", "mat.mach.cast_iron", "mat.env.belt_leather", "mat.mach.iron_cast", "mat.mach.steel_shaft", "mat.mach.belt_leather", "mat.env.cord") and "#lm" not in m.name:
            slot = ALIAS.get(nm, {}).get("slot", nm)
            if slot in SLOTS:
                nb_img = bpy.data.images.new("amb", 1, 1)
                nb_img.pixels = [amb ** (1 / 2.2)] * 3 + [1.0]
                nb_img.colorspace_settings.name = "Non-Color"
                build_slot_material(m, slot, box=nm.startswith("mat.mach"), lightmap=(nb_img, 1.0))
    sc = bpy.context.scene
    sc.cycles.samples = 16
    return render_cameras(G, {}, flash, tag="_baked")


# ---- main -------------------------------------------------------------------------------------------
def main():
    G = run_build_env()
    log("build_env done")
    inst = json.load(open(os.path.join(ROOT, "assets/env/src/env_instances.json")))
    coll = bpy.data.collections.new("light_scene")
    bpy.context.scene.collection.children.link(coll)
    baked, st_gltf, inst_px = realize_baked(inst, coll)
    shell = split_shell(coll)
    link_instances(inst, coll)
    mask = floor_mask(inst)
    lines = {"A": G["place_line"]("A"), "B": G["place_line"]("B")}
    lines["A"].hide_render = True
    lines["B"].hide_render = True
    unbound = bind_materials()
    setup_cycles(SAMPLES)
    setup_sky()
    lamp_coll = bpy.data.collections.new("lamps")
    bpy.context.scene.collection.children.link(lamp_coll)
    add_lamps(inst, lamp_coll)
    fd = bpy.data.lights.new("flash", "POINT")
    fd.shadow_soft_size = 0.08
    fd.color = (1.0, 0.97, 0.92)
    flash = bpy.data.objects.new("light.flash", fd)
    flash.visible_camera = False
    bpy.context.scene.collection.objects.link(flash)
    fd.energy = 0.0
    scene_objs = {"baked": baked, "shell": shell, "mask": mask}
    meta = None
    if DO_BAKE:
        USE_AO_NODE[0] = False
        bind_materials()
        meta = bake_all(scene_objs, st_gltf, inst_px, inst)
        USE_AO_NODE[0] = True
        bind_materials()
    elif os.path.exists(os.path.join(OUT_LIGHT, "shop_se.lightmap.json")):
        meta = json.load(open(os.path.join(OUT_LIGHT, "shop_se.lightmap.json")))
    report = {"unboundMaterials": unbound}
    if DO_RENDER:
        haze = add_haze(coll)
        setup_cycles(SAMPLES)
        report["render_s"] = render_cameras(G, lines, flash)
        for h in haze:
            h.hide_render = True
    if DO_PREVIEW and meta:
        report["preview_s"] = preview_baked(G, scene_objs, meta, lines, flash)
    json.dump(report, open(os.path.join(SRC_LIGHT, "last_run.json"), "w"), indent=1)
    log("done", report)


main()
