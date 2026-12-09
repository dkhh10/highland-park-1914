"""
Matched-camera dev renders of the background layer (D014): the shop (build_env.py), the dressing,
the magneto line of the camera's state (render_line.py) and world/layout/background_se.json with
its illustrative men, each camera rendered with the layer off and on, plus the photograph next
to the "on" render. Eevee, check exposure: light is NOT judged in these images (the lighting
agent owns light; no lightmaps are used here).

    npx tsx world/tools/expand_instances.ts
    blender -b --factory-startup -P world/blender/render_background.py -- --engine eevee [--only R001,W09]

Outputs renders/dev/env/bg_<cam>_off.png, bg_<cam>_on.png, bg_<cam>_side_by_side.png.
Men: the crowd builder's char.worker.<body>.glb with the layer's clip (an NLA strip with a
per-man phase), clothing pieces chosen by a hash of the man's id from the variant outfits, and
flat region colours (a stand-in for the runtime's look texture).
"""
import hashlib
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_env as BE  # noqa: E402
import render_line as RL  # noqa: E402

ROOT = BE.ROOT
FT = BE.FT
OUT = os.path.join(ROOT, "renders/dev/env")
LAYER = json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))
VAR = json.load(open(os.path.join(ROOT, "assets/char/char.worker.variants.json")))
PIECES = VAR["pieces"]
REGIONS = VAR["regions"]
CAMS = ["R001", "R003", "R004", "R006", "R108", "W03", "W06", "W09"]


def h01(s, salt):
    return int(hashlib.sha1(f"{s}/{salt}".encode()).hexdigest()[:8], 16) / 2**32


# ---- men -----------------------------------------------------------------------------------
_bodies = {}
_meshes = {}
_mat = None


def char_material():
    global _mat
    if _mat:
        return _mat
    m = bpy.data.materials.new("mat.bg.char_dev")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    a = nt.nodes.new("ShaderNodeVertexColor")
    a.layer_name = "dev"
    nt.links.new(a.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.85
    _mat = m
    return m


def load_body(b):
    if b in _bodies:
        return _bodies[b]
    before_o, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, f"assets/char/char.worker.{b}.glb"))
    new = [o for o in bpy.data.objects if o not in before_o]
    arm = next(o for o in new if o.type == "ARMATURE")
    mesh = next(o for o in new if o.type == "MESH" and o.name.split(".00")[0].endswith("_lod0"))
    acts = {a.name.split(".00")[0]: a for a in bpy.data.actions if a not in before_a}
    for o in new:
        o.hide_render = True
        o.hide_viewport = True
        if arm.animation_data:
            arm.animation_data.action = None
    _bodies[b] = (arm, mesh, acts)
    return _bodies[b]


PALETTE = {  # linear RGB, dev stand-in only
    "skin": (0.42, 0.28, 0.2), "light": (0.55, 0.53, 0.48), "dark": (0.05, 0.05, 0.055),
    "mid": (0.16, 0.15, 0.13), "apron": (0.5, 0.48, 0.42), "denim": (0.12, 0.14, 0.18),
}


def outfit_mesh(b, mesh, outfit, head):
    key = (b, outfit["id"], head)
    if key in _meshes:
        return _meshes[key]
    me = mesh.data.copy()
    keep = {"body", "face_detail", *outfit["pieces"]}
    if head != "none":
        keep.add(head)
    bm = bmesh.new()
    bm.from_mesh(me)
    uv1 = bm.loops.layers.uv["UVMap.001"]
    uv0 = bm.loops.layers.uv["UVMap"]
    dead = []
    for f in bm.faces:
        p = int(round(1 - f.loops[0][uv1].uv[1]))
        if p < 0 or p >= len(PIECES) or PIECES[p] not in keep:
            dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    col = bm.loops.layers.color.new("dev")
    jacket = outfit["shirt"] == "jacket"
    for f in bm.faces:
        reg = REGIONS[min(15, int(f.loops[0][uv0].uv[0] * 16))]
        c = {"skin_head": "skin", "skin_hands": "skin", "neck": "skin", "forearm_lower": "dark" if jacket else ("skin" if outfit["rolled"] else "light"),
             "torso_upper": "dark" if jacket else "light", "sleeve_upper": "dark" if jacket else "light", "trousers": "mid", "boots": "dark",
             "hair": "dark", "cap": "mid", "cap_band": "dark", "apron": "apron", "waistcoat": "dark", "moustache": "dark",
             "overall_bib": "denim", "eyes": "dark"}.get(reg, "mid")
        for lp in f.loops:
            lp[col] = (*PALETTE[c], 1.0)
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    me.materials.append(char_material())
    _meshes[key] = me
    return me


def place_man(m, coll):
    arm0, mesh0, acts = load_body(m["body"])
    outfit = VAR["outfits"][int(h01(m["id"], "outfit") * len(VAR["outfits"]))]
    heads = VAR.get("headwear") or [["cap_flat", 1.0]]
    u, c, head = h01(m["id"], "head"), 0.0, heads[-1][0]
    tot = sum(w for _, w in heads)
    for hname, w in heads:
        c += w / tot
        if u < c:
            head = hname
            break
    arm = arm0.copy()
    arm.data = arm0.data
    arm.hide_render = arm.hide_viewport = False
    coll.objects.link(arm)
    arm.matrix_world = Matrix.Translation(Vector((m["at"]["X"], m["at"]["Y"], 0)) * FT) @ Matrix.Rotation(math.radians(m["rotZ"]), 4, "Z") @ arm0.matrix_world.normalized()
    me = bpy.data.objects.new(m["id"], outfit_mesh(m["body"], mesh0, outfit, head))
    coll.objects.link(me)
    me.parent = arm
    me.matrix_parent_inverse = mesh0.matrix_parent_inverse.copy()
    me.matrix_basis = mesh0.matrix_basis.copy()
    mod = me.modifiers.new("arm", "ARMATURE")
    mod.object = arm
    act = acts.get(m["clip"]) or acts.get("idle.stand")
    ad = arm.animation_data_create()
    tr = ad.nla_tracks.new()
    st = tr.strips.new(m["clip"], int(-h01(m["id"], "phase") * 300), act)
    st.repeat = 20
    return arm


# ---- layer ---------------------------------------------------------------------------------
def place_layer():
    colls = {}
    for tag in ("AB", "A", "B"):
        c = bpy.data.collections.new(f"bg_{tag}")
        bpy.context.scene.collection.children.link(c)
        colls[tag] = c
    for p in LAYER["placements"]:
        before = set(bpy.data.objects)
        RL.place(p["asset"], Vector((p["at"]["X"], p["at"]["Y"], p["at"]["Z"])) * FT, p["rotZ"])
        for o in bpy.data.objects:
            if o not in before and not o.hide_render:
                for c in list(o.users_collection):
                    c.objects.unlink(o)
                colls[p["state"]].objects.link(o)
    for m in LAYER["men"]:
        place_man(m, colls[m["state"]])
    print(f"[bg] layer: {len(LAYER['placements'])} placements, {len(LAYER['men'])} men")
    return colls


def tour_cfg(wid):
    t = json.load(open(os.path.join(ROOT, "world/cameras/tour.json")))
    w = next(x for x in t["waypoints"] if x["id"] == wid)
    return {**w, "focalLength_mm_35eq": 18.0 / math.tan(math.radians(w["hfov_deg"]) / 2), "sensorAspect": 16 / 9, "renderWidth": 1280}


def main():
    only = BE.ONLY
    BE.reset()
    mats = BE.make_materials()
    lod = BE.build_assets(mats)
    BE.place_instances(lod)
    dress = BE.place_dressing(lod)
    lines = {"A": BE.place_line("A"), "B": BE.place_line("B")}
    layer = place_layer()
    BE.setup_render()
    sc = bpy.context.scene
    sc.view_settings.exposure = 0.3   # build_env's 2.5 is for Cycles; Eevee check renders read at about 0.3
    sc.frame_set(120)
    os.makedirs(OUT, exist_ok=True)
    for cid in CAMS:
        if only and cid not in only:
            continue
        cfg = tour_cfg(cid) if cid.startswith("W") else json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json")))
        st = cfg["state"][0]
        for s, c in lines.items():
            c.hide_render = s != st
        for tag, c in dress.items():
            c.hide_render = tag not in ("AB", st)
        BE.camera_from(cfg, f"cam.{cid}")
        for on in (False, True):
            if cid.startswith("W") and not on:
                continue
            for tag, c in layer.items():
                c.hide_render = not on or tag not in ("AB", st)
            out = os.path.join(OUT, f"bg_{cid}_{'on' if on else 'off'}.png")
            BE.render_to(out)
        if cfg.get("photoFile"):
            BE.side_by_side(out, os.path.join(ROOT, cfg["photoFile"]), os.path.join(OUT, f"bg_{cid}_side_by_side.png"), cfg.get("photoCrop"))


main()
