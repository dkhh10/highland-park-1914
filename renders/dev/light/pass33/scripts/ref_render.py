"""Light pass 31 part 3: Cycles path-traced reference of the bake scene at matched views, with the
diffuse and glossy passes separated (direct, indirect, colour), position and material-index passes.
No haze, no flash, no men (the bake has none), lamps as baked, same sky. Nothing under assets/ or
renders/ is written: light_pass.py builds the scene (its own main(), with render_cameras replaced
by the function below); outputs go to build/p33/ref/.

  blender -b --factory-startup -P build/p33/ref_render.py -- --p31cams R004,W04,R111 --p31seeds 1,2 --samples 128 --p31width 800
"""
import json
import os
import sys
import time

import bpy
import numpy as np

ROOT = os.getcwd()
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CAMS = ARGS[ARGS.index("--p31cams") + 1].split(",")
SEEDS = [int(s) for s in ARGS[ARGS.index("--p31seeds") + 1].split(",")]
WIDTH = int(ARGS[ARGS.index("--p31width") + 1])
OUT = os.path.join(ROOT, os.environ.get("P33_REF", "build/p33/ref"))
os.makedirs(OUT, exist_ok=True)
os.environ["HP_DIAG_NO_HAZE"] = "1"

src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
assert src.rstrip().endswith("main()")
src = src.rstrip()[: -len("main()")]
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src, "light_pass.py", "exec"), G)


def p31_render(GG, lines, flash, tag="", cams=None, dress=None, tagged=None):
    import OpenImageIO as oiio
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.cycles.use_denoising = False
    vl = sc.view_layers[0]
    for k in ("diffuse_direct", "diffuse_indirect", "diffuse_color", "glossy_direct", "glossy_indirect", "glossy_color",
              "emit", "environment", "transmission_direct", "transmission_indirect", "transmission_color", "position", "material_index"):
        setattr(vl, f"use_pass_{k}", True)
    # floor materials (the wood_plank slot and its variants) get material index 1
    nfl = 0
    # light pass 33: every other material gets its own index >= 2 (map written beside the npz), and
    # every object an object index (map written too), for the far-field surface diagnosis
    vl.use_pass_object_index = True
    vl.use_pass_normal = True
    mmap, nxt = {}, 2
    for m in bpy.data.materials:
        if m.name.startswith("mat.env.wood_plank"):
            m.pass_index = 1
            nfl += 1
        else:
            m.pass_index = nxt
            mmap[nxt] = m.name
            nxt += 1
    omap = {}
    for i, o in enumerate(bpy.data.objects):
        o.pass_index = i + 1
        omap[i + 1] = o.name
    json.dump({"materials": mmap, "objects": omap}, open(os.path.join(OUT, "index_map.json"), "w"))
    G["log"](f"p31: floor materials indexed: {nfl}; other materials {len(mmap)}; objects {len(omap)}")
    out = {}
    for cid in CAMS:
        cf = os.path.join(ROOT, f"world/cameras/{cid}.json")
        if not os.path.exists(cf):
            cf = os.path.join(ROOT, "build/p33/cams", f"{cid}.json")
        cfg = json.load(open(cf))
        cfg = dict(cfg, renderWidth=WIDTH)
        st = cfg["state"][0]
        for s, coll in lines.items():
            coll.hide_render = s != st
        for tg, coll in (tagged or {}).items():
            coll.hide_render = tg != st
        for tg, coll in (dress or {}).items():
            coll.hide_render = tg not in ("AB", st)
        co = G["camera_setup"](GG, cfg, cid, flash)
        flash.data.energy = 0.0          # daylight only (the runtime side runs with flashScale 0)
        cam = [float(v) for v in co.location]
        for seed in SEEDS:
            sc.cycles.seed = seed
            exr = os.path.join(OUT, f"ref_{cid}_s{seed}.exr")
            ims = sc.render.image_settings
            try:
                ims.media_type = "MULTI_LAYER_IMAGE"   # Blender 5: multilayer EXR
            except Exception:
                pass
            ims.file_format = "OPEN_EXR_MULTILAYER"
            sc.render.image_settings.color_depth = "32"
            sc.render.filepath = exr
            t = time.time()
            bpy.ops.render.render(write_still=True)
            dt = time.time() - t
            inp = oiio.ImageInput.open(exr)
            arr = {}
            names = []
            si = 0
            while inp.seek_subimage(si, 0):
                spec = inp.spec()
                px = inp.read_image(si, 0, 0, spec.nchannels, "float").reshape(spec.height, spec.width, spec.nchannels)
                for i, n in enumerate(spec.channelnames):
                    names.append(n)
                    parts = n.split(".")
                    arr.setdefault(parts[-2] if len(parts) > 1 else parts[0], {})[parts[-1]] = px[..., i]
                si += 1
            inp.close()
            np.savez_compressed(os.path.join(OUT, f"ref_{cid}_s{seed}.npz"), cam=np.array(cam),
                                **{f"{p}_{c}": v.astype(np.float32) for p, d in arr.items() for c, v in d.items()})
            G["log"](f"p31 render {cid} seed {seed}: {dt:.0f}s, {spec.width}x{spec.height}, channels {names[:40]}")
            G["log_mem"](f"after p31 {cid} s{seed}")
            os.remove(exr)
            out[f"{cid}_s{seed}"] = round(dt, 1)
    return out


G["render_cameras"] = p31_render
G["DO_RENDER"] = True
G["DO_PREVIEW"] = False
G["SRC_LIGHT"] = OUT       # last_run.json goes to build/p33/ref
G["main"]()
print("p31 done", flush=True)
