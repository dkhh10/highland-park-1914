"""Turntable sheets of the workers' garments (crowd r13): each outfit on bodies b1 to b5, four views
(front, three-quarter back, side, back) from 2 m in neutral light, with the cloth atlas bound as the
runtime binds it (world/src/garmentDetail.ts garmentAtlasNodes: normal x, y in R, G along +u, +v of
the glTF uv; tone in B, on cloth only). Eevee, a grey studio: a judgement of the cloth, not of the
plant's light (the lighting agent owns that).

    blender -b --factory-startup -P world/blender/render_garment_sheet.py -- --out renders/dev/crowd/r13/turntable [--atlas off] [--outfits jacket,shirt_braces]

Reads the raw near glbs (build/assets/char/char.worker.<b>.glb, lod0 only, the first frame of
idle.stand) and build/assets/char/tex/tex.char.atlas.normal.png (2048 px source of the shipped file).
Writes <out>/<outfit>.png (5 bodies x 4 views) per outfit.
"""

import json
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
import build_paths  # noqa: E402

VAR = json.load(open(os.path.join(REPO, "assets/char/char.worker.variants.json")))
PIECES, REGIONS = VAR["pieces"], VAR["regions"]
# crowd r13 atlas binding (world/src/garmentKinds.ts atlasKinds)
ATLAS_BARE = {"skin_head", "skin_hands", "forearm_lower", "hair", "moustache", "neck", "eyes"}
ATLAS_NO_PIECE = {"braces", "hat_bowler", "hat_felt", "cap_knit", "belt", "spectacles"}   # crowd r38: + hat_felt, belt, spectacles
TONE_MAX = 1.25
BODIES = ["b1", "b2", "b3", "b4", "b5"]
VIEWS = [("front", 0.0), ("back34", 145.0), ("side", 90.0), ("back", 180.0)]
CELL = (300, 440)


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def colours(outfit):
    P = VAR["palettes"]
    shirt = "#c2c5c8" if outfit["shirt"] != "stripe" else P["shirtStripe"][0][0]
    torso = P["jacket"][0][0] if outfit["shirt"] == "jacket" else shirt
    trous = P["denim"][0][0] if outfit["id"] == "overalls" else P["trousers"][1][0]
    c = {"skin_head": P["skin"][1][0], "skin_hands": P["skin"][1][0], "neck": P["skin"][1][0],
         "forearm_lower": P["skin"][1][0] if outfit["rolled"] else torso, "torso_upper": torso, "sleeve_upper": torso,
         "trousers": trous, "boots": P["boots"], "hair": P["hair"][1][0], "cap": P["cap"][0][0],
         "cap_band": P["cap"][0][0], "apron": P["apron"][0][0], "waistcoat": P["waistcoat"][0][0],
         "moustache": P["hair"][1][0], "overall_bib": trous, "eyes": P["eyes"]}
    return {k: srgb(v) for k, v in c.items()}


def material(img, atlas):
    m = bpy.data.materials.new("mat.sheet")
    m.use_nodes = True
    nt = m.node_tree
    N, Ln = nt.nodes, nt.links
    bsdf = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.85
    col = N.new("ShaderNodeVertexColor")
    col.layer_name = "dev"
    w = N.new("ShaderNodeAttribute")
    w.attribute_name = "atl"
    if not atlas:
        Ln.new(col.outputs["Color"], bsdf.inputs["Base Color"])
        return m
    uv = N.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap.002"
    tex = N.new("ShaderNodeTexImage")
    tex.image = img
    tex.image.colorspace_settings.name = "Non-Color"
    tex.interpolation = "Linear"
    Ln.new(uv.outputs["UV"], tex.inputs["Vector"])
    sep = N.new("ShaderNodeSeparateColor")
    Ln.new(tex.outputs["Color"], sep.inputs["Color"])
    # tone = B * TONE_MAX on cloth, 1 elsewhere
    tone = N.new("ShaderNodeMath")
    tone.operation = "MULTIPLY"
    tone.inputs[1].default_value = TONE_MAX
    Ln.new(sep.outputs["Blue"], tone.inputs[0])
    mixt = N.new("ShaderNodeMix")
    mixt.data_type = "FLOAT"
    mixt.inputs["A"].default_value = 1.0
    Ln.new(w.outputs["Fac"], mixt.inputs["Factor"])
    Ln.new(tone.outputs["Value"], mixt.inputs["B"])
    mulc = N.new("ShaderNodeMix")
    mulc.data_type = "RGBA"
    mulc.blend_type = "MULTIPLY"
    mulc.inputs["Factor"].default_value = 1.0
    Ln.new(col.outputs["Color"], mulc.inputs["A"])
    comb0 = N.new("ShaderNodeCombineColor")
    for k in ("Red", "Green", "Blue"):
        Ln.new(mixt.outputs["Result"], comb0.inputs[k])
    Ln.new(comb0.outputs["Color"], mulc.inputs["B"])
    Ln.new(mulc.outputs["Result"], bsdf.inputs["Base Color"])
    # normal: x = R, y = -(G) in Blender's uv (v up; the texture's y is along +v of the glTF uv, v down),
    # z rebuilt; the Normal Map node takes [0, 1]
    gflip = N.new("ShaderNodeMath")
    gflip.operation = "SUBTRACT"
    gflip.inputs[0].default_value = 1.0
    Ln.new(sep.outputs["Green"], gflip.inputs[1])
    # z = sqrt(1 - x^2 - y^2) with x = 2R - 1, y = 2G - 1; encoded (z + 1) / 2
    def lin(sock):
        a = N.new("ShaderNodeMath")
        a.operation = "MULTIPLY_ADD"
        a.inputs[1].default_value = 2.0
        a.inputs[2].default_value = -1.0
        Ln.new(sock, a.inputs[0])
        sq = N.new("ShaderNodeMath")
        sq.operation = "MULTIPLY"
        Ln.new(a.outputs["Value"], sq.inputs[0])
        Ln.new(a.outputs["Value"], sq.inputs[1])
        return sq
    sx, sy = lin(sep.outputs["Red"]), lin(sep.outputs["Green"])
    s = N.new("ShaderNodeMath")
    s.operation = "ADD"
    Ln.new(sx.outputs["Value"], s.inputs[0])
    Ln.new(sy.outputs["Value"], s.inputs[1])
    one = N.new("ShaderNodeMath")
    one.operation = "SUBTRACT"
    one.inputs[0].default_value = 1.0
    one.use_clamp = True
    Ln.new(s.outputs["Value"], one.inputs[1])
    z = N.new("ShaderNodeMath")
    z.operation = "SQRT"
    Ln.new(one.outputs["Value"], z.inputs[0])
    ze = N.new("ShaderNodeMath")
    ze.operation = "MULTIPLY_ADD"
    ze.inputs[1].default_value = 0.5
    ze.inputs[2].default_value = 0.5
    Ln.new(z.outputs["Value"], ze.inputs[0])
    comb = N.new("ShaderNodeCombineColor")
    Ln.new(sep.outputs["Red"], comb.inputs["Red"])
    Ln.new(gflip.outputs["Value"], comb.inputs["Green"])
    Ln.new(ze.outputs["Value"], comb.inputs["Blue"])
    nm = N.new("ShaderNodeNormalMap")
    nm.space = "TANGENT"
    nm.uv_map = "UVMap.002"
    Ln.new(comb.outputs["Color"], nm.inputs["Color"])
    Ln.new(w.outputs["Fac"], nm.inputs["Strength"])
    Ln.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def load_body(b):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=build_paths.raw_glb(REPO, "char.worker.%s" % b))
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == "ARMATURE")
    mesh = next(o for o in new if o.type == "MESH" and o.name.split(".00")[0].endswith("_lod0"))
    for o in new:
        if o.type == "MESH" and o is not mesh:
            bpy.data.objects.remove(o, do_unlink=True)
    act = next((a for a in bpy.data.actions if a.name.startswith("idle.stand")), None)
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = act
    return arm, mesh


def dress(mesh, outfit, mat):
    keep = {"body", *outfit["pieces"], "cap_flat"}
    me = mesh.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv1 = bm.loops.layers.uv["UVMap.001"]
    uv0 = bm.loops.layers.uv["UVMap"]
    dead, pcs = [], {}
    for f in bm.faces:
        p = int(round(1 - f.loops[0][uv1].uv[1]))
        if p < 0 or p >= len(PIECES) or PIECES[p] not in keep:
            dead.append(f)
        else:
            pcs[f.index] = PIECES[p]
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    col = bm.loops.layers.color.new("dev")
    atl = bm.loops.layers.float_color.new("atl") if hasattr(bm.loops.layers, "float_color") else None
    C = colours(outfit)
    for f in bm.faces:
        p = PIECES[int(round(1 - f.loops[0][uv1].uv[1]))]
        reg = REGIONS[min(15, int(f.loops[0][uv0].uv[0] * 16))]
        c = C.get(reg, (0.2, 0.2, 0.2))
        a = 0.0 if (reg in ATLAS_BARE or p in ATLAS_NO_PIECE) else 1.0
        for lp in f.loops:
            lp[col] = (*c, 1.0)
            if atl is not None:
                lp[atl] = (a, a, a, 1.0)
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    me.materials.append(mat)


def studio():
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = CELL
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.18, 0.18, 0.18, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "SUN"))
    key.data.energy = 2.2
    key.data.angle = math.radians(8)
    key.rotation_euler = (math.radians(50), 0, math.radians(35))
    sc.collection.objects.link(key)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 25          # 2 m away: a vertical field of about 51 deg holds the whole man
    cam.data.sensor_width = 24
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = os.path.join(REPO, argv[argv.index("--out") + 1]) if "--out" in argv else os.path.join(REPO, "renders/dev/crowd/r13/turntable")
    atlas = not ("--atlas" in argv and argv[argv.index("--atlas") + 1] == "off")
    want = argv[argv.index("--outfits") + 1].split(",") if "--outfits" in argv else None
    os.makedirs(out, exist_ok=True)
    tmp = os.path.join(REPO, build_paths.CHAR_BUILD, "sheet_tmp")
    os.makedirs(tmp, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    img = bpy.data.images.load(os.path.join(REPO, build_paths.CHAR_TEX_BUILD, "tex.char.atlas.normal.png"))
    cam = studio()
    mat = material(img, atlas)
    sc = bpy.context.scene
    outfits = [o for o in VAR["outfits"] if want is None or o["id"] in want]
    for b in BODIES:
        arm, mesh = load_body(b)
        base = mesh.data.copy()
        sc.frame_set(1)
        for o in outfits:
            mesh.data = base.copy()
            dress(mesh, o, mat)
            for vname, deg in VIEWS:
                a = math.radians(deg)
                # the worker faces +Z in glTF = -Y in Blender; camera 2 m out at chest height
                d = Vector((2.0 * math.sin(a), -2.0 * math.cos(a), 0.0))
                cam.location = Vector((0, 0, 0.92)) + d
                cam.rotation_euler = (math.radians(90), 0, a)
                sc.render.filepath = os.path.join(tmp, "%s_%s_%s.png" % (o["id"], b, vname))
                bpy.ops.render.render(write_still=True)
        for ob in (arm, mesh):
            bpy.data.objects.remove(ob, do_unlink=True)
    # sheets: rows = bodies, columns = views
    for o in outfits:
        W, H = CELL[0] * len(VIEWS), CELL[1] * len(BODIES)
        sheet = bpy.data.images.new("sheet_" + o["id"], W, H)
        px = [0.0] * (W * H * 4)
        for r, b in enumerate(BODIES):
            for c, (vname, _) in enumerate(VIEWS):
                im = bpy.data.images.load(os.path.join(tmp, "%s_%s_%s.png" % (o["id"], b, vname)))
                src = list(im.pixels)
                y0 = (len(BODIES) - 1 - r) * CELL[1]
                for yy in range(CELL[1]):
                    row = src[yy * CELL[0] * 4:(yy + 1) * CELL[0] * 4]
                    st = ((y0 + yy) * W + c * CELL[0]) * 4
                    px[st:st + CELL[0] * 4] = row
                bpy.data.images.remove(im)
        sheet.pixels = px
        sheet.filepath_raw = os.path.join(out, "%s%s.png" % (o["id"], "" if atlas else "_noatlas"))
        sheet.file_format = "PNG"
        sheet.save()
        print("sheet", sheet.filepath_raw)


if __name__ == "__main__":
    main()
