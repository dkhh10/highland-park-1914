"""Light pass 37: pt35d.py plus object and material index maps (IndexOB, IndexMA passes; idmap_<cams>.json) so a band
can be split by surface. Light pass 35d: pass 34 pt34.py with its camera directory from $P35D_CAMDIR (default pass43/scripts/cams, the sash walk poses). Light pass 34: Cycles path trace of the bake scene photographed as the runtime's photo mode does:
matched camera, haze volumes of world/lighting/shop_se.json (light_pass.py add_haze), the
photographer's flash at the camera exactly as light_pass.py camera_setup defines it (mirrors lit.ts
setFlash: eDay from the probes at the camera, I = 9 s eDay, lamp at pan.height_m, side_m, charge from
the dose rule), lamps as in shop_se.json (off by day). Linear EXR passes, no denoiser.

For a view with flash two renders: `day` (flash energy 0) and `full` (flash on); flash term = full - day.
Optional proxy man (--man X,Y,Z_m,yaw_rad): one elliptic capsule of bakeSettings.lineProbes.proxyMan
size, diffuse albedo --man-albedo (default 0.5), visible to the camera only (casts no shadow, adds no
bounce), so it measures the light arriving at the nearest man without changing the floor.

Nothing under assets/ or renders/ is written: light_pass.py builds the scene (its main() with
render_cameras replaced); outputs go to $P34_PT (default build/p34/pt).
  blender -b --factory-startup -P renders/dev/light/pass34/scripts/pt34.py -- --p34cams R004,R001 --samples 128 --p34width 640 [--man ...]
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np

ROOT = os.getcwd()
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CAMS = ARGS[ARGS.index("--p34cams") + 1].split(",")
WIDTH = int(ARGS[ARGS.index("--p34width") + 1])
MAN = [float(v) for v in ARGS[ARGS.index("--man") + 1].split(",")] if "--man" in ARGS else None
MAN_ALB = float(ARGS[ARGS.index("--man-albedo") + 1]) if "--man-albedo" in ARGS else 0.5
OUT = os.path.join(ROOT, os.environ.get("P34_PT", "build/p34/pt"))
CAMDIR = os.path.join(ROOT, os.environ.get("P35D_CAMDIR", "renders/dev/light/pass43/scripts/cams"))
os.makedirs(OUT, exist_ok=True)

src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
assert src.rstrip().endswith("main()")
src = src.rstrip()[: -len("main()")]
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src, "light_pass.py", "exec"), G)

# Light pass 36 item 2: P36_NOFLOW=1 builds the magneto line without the parts the runtime draws under its `flow`
# root (units per station, skid stock, finished-rack fill; render_line.FLOW_PARTS), i.e. the scene of the
# runtime's bare captures (flow off), which cmp34's bands use. Same module object as build_env's import.
# Light pass 36 item 1 diagnosis: P36_NOAO=1 drops the AO-node grime from every material (light_pass.py USE_AO_NODE)
# Light pass 43: P43_MASK=<png> renders with that floor mask (main's or the branch's) instead of build/light's, so two
# path traces with different masks can run from one tree.
if os.environ.get("P43_MASK"):
    _mask43 = os.path.join(ROOT, os.environ["P43_MASK"])
    G["floor_mask_png"] = lambda: _mask43
    print(f"p43: floor mask {_mask43}", flush=True)
if os.environ.get("P36_NOAO") == "1":
    G["USE_AO_NODE"][0] = False
    print("p36: AO node off", flush=True)
if os.environ.get("P36_NOFLOW") == "1":
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import render_line as _RL
    _RL.FLOW_PARTS = False
    print("p36: line built without flow parts", flush=True)


def add_man(coll):
    pm = G["BS"]["lineProbes"]["proxyMan"]
    import bmesh
    h, rl, rd = pm["height_m"], pm["radiusLateral_m"], pm["radiusDepth_m"]
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=24, radius=1.0)
    for v in bm.verts:
        up = v.co.z > 0
        v.co.x *= rl
        v.co.y *= rd
        v.co.z = v.co.z * rd + (h - rd if up else rd)
    me = bpy.data.meshes.new("p34_man")
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new("mat.p34_man")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o_ = nt.nodes.new("ShaderNodeOutputMaterial")
    df = nt.nodes.new("ShaderNodeBsdfDiffuse")
    df.inputs["Color"].default_value = (MAN_ALB, MAN_ALB, MAN_ALB, 1.0)
    nt.links.new(df.outputs[0], o_.inputs["Surface"])
    m.pass_index = 900
    me.materials.append(m)
    o = bpy.data.objects.new("p34.man", me)
    o.location = (MAN[0], MAN[1], MAN[2])
    o.rotation_euler = (0.0, 0.0, MAN[3])
    for k in ("visible_shadow", "visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter"):
        setattr(o, k, False)
    coll.objects.link(o)
    G["log"](f"p34 man at {MAN}, albedo {MAN_ALB}, camera-only visibility")
    return o


def p34_render(GG, lines, flash, tag="", cams=None, dress=None, tagged=None):
    import OpenImageIO as oiio
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.cycles.use_denoising = False
    # light pass 35d: Cycles' factory default is adaptive sampling (noise threshold 0.01, automatic minimum).
    # A pixel whose first samples all return zero is judged converged and stops black, so dark, rarely lit
    # pixels are biased low. Off here unless P35D_ADAPTIVE=1 (to reproduce the pass 34 references).
    sc.cycles.use_adaptive_sampling = os.environ.get("P35D_ADAPTIVE") == "1"
    G["log"](f"p35d: adaptive sampling {sc.cycles.use_adaptive_sampling}")
    vl = sc.view_layers[0]
    for k in ("diffuse_direct", "diffuse_indirect", "diffuse_color", "glossy_direct", "glossy_indirect", "glossy_color",
              "emit", "environment", "position", "normal", "material_index"):
        setattr(vl, f"use_pass_{k}", True)
    for k in ("volume_direct", "volume_indirect"):     # Cycles-only passes live on view_layer.cycles
        try:
            setattr(vl.cycles, f"use_pass_{k}", True)
        except Exception as ex_:
            G["log"](f"p34: no {k} pass ({ex_})")
    # light pass 37: object index per base name (name before '#', '.lod', '.0'), material index per material; maps written
    vl.use_pass_object_index = True
    import re as _re
    obase = sorted({_re.split(r"[#]", o.name)[0] for o in bpy.data.objects})
    omap = {b: i + 1 for i, b in enumerate(obase)}
    for o in bpy.data.objects:
        o.pass_index = omap[_re.split(r"[#]", o.name)[0]]
    nfl = 0
    mnames = sorted(m.name for m in bpy.data.materials)
    mmap = {n: i + 10 for i, n in enumerate(mnames)}
    for m in bpy.data.materials:
        fl_ = m.name.startswith("mat.env.wood_plank") or m.name.startswith("mat.env.wood_block") or m.name.startswith("mat.env.concrete")
        m.pass_index = 1 if fl_ else (900 if m.name == "mat.p34_man" else mmap[m.name])
        nfl += fl_
    json.dump({"object": omap, "material": mmap}, open(os.path.join(OUT, f"idmap_{'_'.join(CAMS)}.json"), "w"), indent=0)
    for m in []:
        if m.name.startswith("mat.env.wood_plank") or m.name.startswith("mat.env.wood_block") or m.name.startswith("mat.env.concrete"):
            m.pass_index = 1
            nfl += 1
        elif m.name != "mat.p34_man":
            m.pass_index = 2
    G["log"](f"p34: floor materials indexed: {nfl} (index 1; others 10+ per idmap)")
    if MAN:
        add_man(bpy.context.scene.collection)
    out = {}
    for cid in CAMS:
        cf = os.path.join(ROOT, f"world/cameras/{cid}.json")
        if not os.path.exists(cf):
            cf = os.path.join(CAMDIR, f"{cid}.json")
        cfg = dict(json.load(open(cf)), renderWidth=WIDTH)
        st = cfg["state"][0]
        for s, coll in lines.items():
            coll.hide_render = s != st
        for tg, coll in (tagged or {}).items():
            coll.hide_render = tg != st
        for tg, coll in (dress or {}).items():
            coll.hide_render = tg not in ("AB", st)
        if os.environ.get("P35D_FLOORSCENE") == "1":
            # light pass 35d item 4: the floor bake's scene (no line, no state-tagged instance or dressing)
            for coll in list(lines.values()) + list((tagged or {}).values()):
                coll.hide_render = True
            for tg, coll in (dress or {}).items():
                coll.hide_render = tg != "AB"
            G["log"]("p35d: floor-bake scene (lines, state-tagged instances and dressing hidden)")
        co = G["camera_setup"](GG, cfg, cid, flash)
        # light pass 37 follow-up: region render (P37_BORDER JSON {cam: [x0, x1, y0, y1]}, Blender border fractions, y
        # from the bottom), cropped to the border at full resolution
        bd = json.loads(os.environ.get("P37_BORDER", "{}")).get(cid)
        sc.render.use_border = bool(bd)
        sc.render.use_crop_to_border = bool(bd)
        if bd:
            sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = bd
            G["log"](f"p37: border {cid} {bd}")
        energy = float(flash.data.energy)
        fse = G["FLASH_SUBJECT_E"].get(cid, 0.0)
        runs = [("day", 0.0)] + ([("full", energy)] if energy > 0 else [])
        if os.environ.get("P39_FLASHONLY") == "1":
            # light pass 39 item 3: the flash alone (world background strength 0, lamps off by day as in shop_se.json),
            # so the flash term is not the difference of two noisy daylight renders
            for nd in sc.world.node_tree.nodes:
                if nd.type == "BACKGROUND":
                    nd.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)   # Strength is linked (setup_sky)
            runs = [("flashonly", energy)] if energy > 0 else []
            G["log"]("p39: flash only (world colour black)")
        cam = [float(v) for v in co.location]
        for name, en in runs:
            flash.data.energy = en
            sc.cycles.seed = 1
            exr = os.path.join(OUT, f"pt_{cid}_{name}.exr")
            ims = sc.render.image_settings
            try:
                ims.media_type = "MULTI_LAYER_IMAGE"
            except Exception:
                pass
            ims.file_format = "OPEN_EXR_MULTILAYER"
            ims.color_depth = "32"
            sc.render.filepath = exr
            t = time.time()
            bpy.ops.render.render(write_still=True)
            dt = time.time() - t
            inp = oiio.ImageInput.open(exr)
            arr = {}
            si = 0
            while inp.seek_subimage(si, 0):
                spec = inp.spec()
                px = inp.read_image(si, 0, 0, spec.nchannels, "float").reshape(spec.height, spec.width, spec.nchannels)
                for i, n in enumerate(spec.channelnames):
                    parts = n.split(".")
                    arr.setdefault(parts[-2] if len(parts) > 1 else parts[0], {})[parts[-1]] = px[..., i]
                si += 1
            inp.close()
            np.savez_compressed(os.path.join(OUT, f"pt_{cid}_{name}.npz"), cam=np.array(cam), flashEnergy=np.array(en),
                                flashSubjectE=np.array(fse), flashPos=np.array([float(v) for v in flash.location]),
                                **{f"{p}_{c}": v.astype(np.float32) for p, d in arr.items() for c, v in d.items()})
            os.remove(exr)
            G["log"](f"p34 render {cid} {name}: {dt:.0f}s, {spec.width}x{spec.height}, flash energy {en:.3f}, flashSubjectE {fse:.5f}")
            G["log_mem"](f"after p34 {cid} {name}")
            out[f"{cid}_{name}"] = round(dt, 1)
        flash.data.energy = energy
    json.dump({"renders_s": out, "flashSubjectE": G["FLASH_SUBJECT_E"], "samples": G["SAMPLES"], "width": WIDTH}, open(os.path.join(OUT, f"run_{'_'.join(CAMS)}.json"), "w"), indent=1)
    return out


G["render_cameras"] = p34_render
G["DO_RENDER"] = True
G["DO_PREVIEW"] = False
G["SRC_LIGHT"] = OUT
G["RENDER_DIR"] = OUT
G["main"]()
print("p34 done", flush=True)
