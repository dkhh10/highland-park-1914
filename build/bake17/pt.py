"""
Light pass 13, task 1 (path-traced side). Builds the light_pass.py --render scene (shell, env
instances, dressing, background layer, the camera's magneto line, sky, lamps; flash by the bake-16
rule) and adds the runtime's own posed men and flow units exported by build/bake17/capture.ts as
real geometry with their albedo, then path traces the matched camera with ID passes:

    blender -b --factory-startup --python-exit-code 1 -P build/bake17/pt.py -- --cam R001 --samples 256 --variants nohaze,haze

Writes build/bake17/<cam>_pt_<variant>.<pass>.f32 (float32, rows top-down) and <cam>_pt_<variant>.json.
Men: object pass index 1000 + man number (export order), material pass index 100 + region
(char.worker.anim.json regions). Env: object index 1 floor (shell floor), 2 runtime flywheel units,
3 other runtime flow meshes, 4 the camera's magneto line (mach/prop), 0 the rest.
Options: --no-men (control render without the exported men), --flash (keep the rule's flash),
--noflash.
"""
import json
import math
import os
import sys

import bpy
import numpy as np

ROOT = os.getcwd()
MY = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(n, d=None):
    return MY[MY.index(n) + 1] if n in MY else d


CAM = opt("--cam", "R001")
SAMPLES = int(opt("--samples", "256"))
VARIANTS = opt("--variants", "nohaze").split(",")
NO_MEN = "--no-men" in MY
# bake 17: --drop-man <man id> (exported man label, e.g. "near3:crowd.near.w9") leaves one man out
# (emptied-station test); the men map is then written to <cam>_pt_men_drop.json
DROP = [x for x in opt("--drop-man", "").split(",") if x]
OUT = os.path.join(ROOT, os.environ.get("B17OUT", "build/bake17"))

# light_pass.py without its main() call, with an empty argument list (render mode functions only)
saved = sys.argv
sys.argv = [saved[0], "--"]
src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
assert src.rstrip().endswith("main()")
src = src.rstrip()[: -len("main()")]
LP = {"__name__": "light_pass_p13", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src, "light_pass.py", "exec"), LP)
sys.argv = saved
log = LP["log"]

cfg = json.load(open(os.path.join(ROOT, opt("--camfile", f"world/cameras/{CAM}.json"))))
STATE = cfg["state"][0]

G = LP["run_build_env"]()
inst = json.load(open(os.path.join(ROOT, G["BP"].ENV_INSTANCES)))
LP["INST_LIST"].update(inst["assets"])
tagged = {}
coll = bpy.data.collections.new("light_scene")
bpy.context.scene.collection.children.link(coll)
LP["link_instances"](inst, coll, LP["BAKED_ASSETS"], tagged=tagged)
shell = LP["split_shell"](coll)
LP["link_instances"](inst, coll, tagged=tagged)
lod_meshes = {(o.name[:-5], 0): o for o in bpy.data.objects if o.name.endswith("_lod0")}
dress = G["place_dressing"](lod_meshes)
bg = LP["place_background"](dress, own_mesh=False)
line = G["place_line"](STATE)
LP["log_mem"]("scene placed")

# the line's illustrative units are replaced by the runtime's flow units
hid = 0
for o in line.objects:
    o.pass_index = 4
    if o.name.startswith("part."):
        o.hide_render = True
        hid += 1
log(f"line {STATE}: {hid} illustrative unit objects hidden")
shell["floor"].pass_index = 1
# task 3 classes: lightmapped env instances 5 (inst atlas), shell walls/columns/roof 6, dressing and
# background placements 7 (bg atlas or probe-lit)
shell["rest"].pass_index = 6
baked_data = {bpy.data.objects[f"{a}_lod0"].data for a in LP["BAKED_ASSETS"] if f"{a}_lod0" in bpy.data.objects}
for o in list(coll.objects) + [o for c in tagged.values() for o in c.objects]:
    if o.data in baked_data:
        o.pass_index = 5
for c in dress.values():
    for o in c.all_objects:
        o.pass_index = 7

# ---- runtime export ---------------------------------------------------------------------------
EX = json.load(open(os.path.join(OUT, f"{CAM}_export.json")))
pos = np.fromfile(os.path.join(OUT, f"{CAM}_export.pos.f32"), np.float32).reshape(-1, 3)
att = np.fromfile(os.path.join(OUT, f"{CAM}_export.att.f32"), np.float32).reshape(-1, 8)
idx = np.fromfile(os.path.join(OUT, f"{CAM}_export.idx.u32"), np.uint32).reshape(-1, 3)
# three world (x, y up, z = -plant Y) -> Blender (X east, Y north, Z up)
bpos = np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], axis=1)
REG = json.load(open(os.path.join(ROOT, "assets/char/char.worker.anim.json")))["regions"]
excoll = bpy.data.collections.new("p13_runtime")
bpy.context.scene.collection.children.link(excoll)

men_mats = []
for r, nm in enumerate(REG):
    m = bpy.data.materials.new(f"p13.men.{nm}")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o_ = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "alb"
    nt.links.new(at.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = 0.85
    bs.inputs["Metallic"].default_value = 0.0
    nt.links.new(bs.outputs[0], o_.inputs["Surface"])
    m.pass_index = 100 + r
    men_mats.append(m)
flow_mats = {}

nmen = 0
for k, ob in enumerate(EX["objs"]):
    kind = ob["kind"]
    if kind in ("near", "far") and (NO_MEN or ob.get("man") in DROP):
        continue
    if kind == "mesh" and not ob.get("material"):
        continue      # shadow-only proxies
    tri = idx[ob["ioff"] // 3: ob["ioff"] // 3 + ob["nt"]].astype(np.int64)
    if len(tri) == 0:
        continue
    vids, inv = np.unique(tri.ravel(), return_inverse=True)
    faces = inv.reshape(-1, 3)
    me = bpy.data.meshes.new(f"p13.{k}")
    me.vertices.add(len(vids))
    me.vertices.foreach_set("co", bpos[vids].ravel())
    me.loops.add(len(faces) * 3)
    me.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, len(faces) * 3, 3, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(len(faces), 3, np.int32))
    me.update()
    me.validate(clean_customdata=False)
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    o = bpy.data.objects.new(f"p13.{kind}.{k}", me)
    excoll.objects.link(o)
    a = att[vids]
    if kind in ("near", "far"):
        ca = me.color_attributes.new("alb", "FLOAT_COLOR", "POINT")
        alb = np.concatenate([a[:, :3] * a[:, 5:6], np.ones((len(a), 1), np.float32)], axis=1)
        ca.data.foreach_set("color", alb.ravel())
        for m in men_mats:
            me.materials.append(m)
        reg = a[:, 3].astype(np.int64)
        # polygon region: the region of the majority of its corners (else the first)
        fr = reg[faces]
        pr = np.where(fr[:, 1] == fr[:, 2], fr[:, 1], fr[:, 0])
        me.polygons.foreach_set("material_index", pr.astype(np.int32))
        o.pass_index = 1000 + nmen
        o["p13_man"] = ob["man"]
        nmen += 1
    else:
        nm = ob["material"]
        if nm not in flow_mats:
            flow_mats[nm] = bpy.data.materials.new(nm)
        me.materials.append(flow_mats[nm])
        uvl = me.uv_layers.new(name="UVMap")
        uv = a[:, 6:8][faces.ravel()]
        uvl.data.foreach_set("uv", np.stack([uv[:, 0], 1 - uv[:, 1]], axis=1).ravel())
        o.pass_index = 2 if "flywheel" in ob["name"] else 3
log(f"runtime export: {nmen} men, {len(excoll.objects) - nmen} other meshes")
json.dump({str(o.pass_index): o["p13_man"] for o in excoll.objects if "p13_man" in o}, open(os.path.join(OUT, f"{CAM}_pt_men{'_drop' if DROP else ''}.json"), "w")) if not NO_MEN else None

unbound = LP["bind_materials"]()
LP["setup_cycles"](SAMPLES)
LP["setup_sky"]()
lamp_coll = bpy.data.collections.new("lamps")
bpy.context.scene.collection.children.link(lamp_coll)
LP["add_lamps"](inst, lamp_coll)
fd = bpy.data.lights.new("flash", "POINT")
fd.shadow_soft_size = 0.08
fd.color = (1.0, 0.97, 0.92)
flash = bpy.data.objects.new("light.flash", fd)
flash.visible_camera = False
fd.volume_factor = 0.0
bpy.context.scene.collection.objects.link(flash)
for tg, c in tagged.items():
    c.hide_render = tg != STATE
for tg, c in dress.items():
    c.hide_render = tg not in ("AB", STATE)
co = LP["camera_setup"](G, cfg, CAM, flash)
if "--noflash" in MY:
    fd.energy = 0.0
log(f"flash energy {fd.energy:.3f}")

sc = bpy.context.scene
vl = sc.view_layers[0]
vl.use_pass_object_index = True
vl.use_pass_material_index = True
vl.use_pass_position = True
vl.use_pass_normal = True
vl.use_pass_diffuse_color = True
vl.use_pass_z = True
sc.cycles.use_denoising = False
sc.render.film_transparent = False
try:
    sc.render.image_settings.media_type = "MULTI_LAYER_IMAGE"
except Exception as ex:
    log("media_type:", ex)
sc.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
sc.render.image_settings.color_depth = "32"
sc.view_settings.view_transform = "Standard"
haze_objs = []
import OpenImageIO as oiio

E_RULE = fd.energy


def no_bounce(mats, tag):
    """Diagnosis: the materials stay visible to the camera and keep occluding, but reflect nothing
    onto other surfaces (Is Camera Ray mix with a black diffuse). Returns an undo list."""
    undo = []
    for m in mats:
        if not m or not m.node_tree:
            continue
        nt = m.node_tree
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)
        if not out or not out.inputs["Surface"].is_linked:
            continue
        lk = out.inputs["Surface"].links[0]
        src = lk.from_socket
        lp = nt.nodes.new("ShaderNodeLightPath")
        bk = nt.nodes.new("ShaderNodeBsdfDiffuse")
        bk.inputs["Color"].default_value = (0, 0, 0, 1)
        mx = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Camera Ray"], mx.inputs[0])
        nt.links.new(bk.outputs[0], mx.inputs[1])
        nt.links.new(src, mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs["Surface"])
        undo.append((nt, src, out, [lp, bk, mx]))
    log(f"no bounce from {tag}: {len(undo)} materials")
    return undo


def undo_bounce(undo):
    for nt, src, out, nodes in undo:
        nt.links.new(src, out.inputs["Surface"])
        for n in nodes:
            nt.nodes.remove(n)


def mats_of(objs):
    out = set()
    for o in objs:
        if o.type == "MESH":
            for ms in o.material_slots:
                if ms.material:
                    out.add(ms.material)
    return out


def black_glass(names):
    """Diagnosis: the named glass materials opaque black (blocks the light through them)."""
    undo = []
    for m in bpy.data.materials:
        if LP["base_name"](m.name) in names and m.node_tree:
            nt = m.node_tree
            out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)
            if not out or not out.inputs["Surface"].is_linked:
                continue
            src = out.inputs["Surface"].links[0].from_socket
            bk = nt.nodes.new("ShaderNodeBsdfDiffuse")
            bk.inputs["Color"].default_value = (0, 0, 0, 1)
            nt.links.new(bk.outputs[0], out.inputs["Surface"])
            undo.append((nt, src, out, [bk]))
    log(f"black glass {names}: {len(undo)} materials")
    return undo


men_objs = [o for o in excoll.objects if o.pass_index >= 1000]
groups_nb = {
    "nbfloor": lambda: [shell["floor"]],
    "nbline": lambda: list(line.objects) + [o for o in excoll.objects if o.pass_index in (2, 3)],
    "nbmen": lambda: men_objs,
    "nbenv": lambda: [shell["rest"]] + [o for o in coll.objects if o.pass_index == 5],
    "nbshell": lambda: [shell["rest"]],
    "nbinst": lambda: [o for o in coll.objects if o.pass_index == 5],
    "nbdress": lambda: [o for c in dress.values() for o in c.all_objects],
}
GLASS = {"mat.env.glass_wired", "mat.env.glass_window"}
lamp_objs = [o for o in lamp_coll.objects]
db_default = sc.cycles.diffuse_bounces
for var in VARIANTS:
    fd.energy = 0.0 if "noflash" in var else E_RULE
    toks = var.split("-")
    for o in lamp_objs:
        o.hide_render = "nolamps" in toks
    sc.cycles.diffuse_bounces = 0 if "db0" in toks else db_default
    undo = []
    for t in toks:
        if t in groups_nb:
            # each material once (shared materials of other groups are affected too: noted in the report)
            # glazing excluded: its translucent share is how the daylight enters (pass 13 fix of the split)
            undo += no_bounce({m for m in mats_of(groups_nb[t]()) if LP["base_name"](m.name) not in GLASS}, t)
    if "nosash" in toks:
        undo += black_glass({"mat.env.glass_window"})
    if "noroof" in toks:
        undo += black_glass({"mat.env.glass_wired"})
    if var.startswith("haze") and not haze_objs:
        haze_objs = LP["add_haze"](coll)
    for h in haze_objs:
        h.hide_render = not var.startswith("haze")
    var_out = var + ("_nomen" if NO_MEN else "") + opt("--suffix", "")
    exr = os.path.join(OUT, f"{CAM}_pt_{var_out}.exr")
    sc.render.filepath = exr
    import time
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    log(f"render {CAM} {var}: {time.time() - t0:.0f}s")
    LP["log_mem"](f"after render {var}")
    inp = oiio.ImageInput.open(exr)
    names, planes = [], []
    si = 0
    while inp.seek_subimage(si, 0):
        spec = inp.spec()
        px = inp.read_image(si, 0, 0, spec.nchannels, oiio.FLOAT)
        planes.append(np.asarray(px).reshape(spec.height, spec.width, spec.nchannels))
        names += list(spec.channelnames)
        si += 1
    inp.close()
    arr = np.concatenate(planes, axis=2)
    meta = {"width": spec.width, "height": spec.height, "channels": names, "unbound": unbound, "flashEnergy": fd.energy, "samples": SAMPLES, "noMen": NO_MEN}
    want = {"Combined": ("R", "G", "B"), "Object Index": ("X",), "Material Index": ("X",), "Position": ("X", "Y", "Z"), "Normal": ("X", "Y", "Z"), "Diffuse Color": ("R", "G", "B"), "Depth": ("Z",)}
    for p, chs in want.items():
        cols = []
        for c in chs:
            hit = [i for i, n in enumerate(names) if n.endswith(f"{p}.{c}")]
            if hit:
                cols.append(hit[0])
        if len(cols) != len(chs):
            log(f"pass {p} missing in {names[:12]}")
            continue
        np.ascontiguousarray(arr[:, :, cols].astype(np.float32)).tofile(os.path.join(OUT, f"{CAM}_pt_{var_out}.{p.replace(' ', '')}.f32"))
    json.dump(meta, open(os.path.join(OUT, f"{CAM}_pt_{var_out}.json"), "w"), indent=1)
    undo_bounce(undo)
    os.remove(exr)
log("done")
