"""Light pass 47 (D206 ruling 2): the floor reflection table's panoramas, part of the bake (world/blender/floor_refl.sh,
run by bake_all.sh after the probes part or when the table's recorded inputs no longer match). Byte for byte light pass
46's renders/dev/light/pass46/scripts/floorrefl46.py (= pass 38's floorrefl38.py + the floor mask log) apart from this
docstring and the default output directory; P38_* env names kept.
Earlier text:
Light pass 38 item 1 (floor reflection table bake): pano38.py looped over every coarse probe of the floor level (bakeSettings.probes, Z_ft[0]) for one state, at low resolution; all panoramas of the state in one npz (float16 RGB, depth). Offline: frefl38.py.
  blender -b --factory-startup -P renders/dev/light/pass38/scripts/floorrefl38.py -- --samples 256 --state A --panow 128

Based on: Cycles equirectangular radiance panoramas at coarse-probe positions, in the path-trace
reference scene (pt37.py: light_pass.py's scene, P36_NOFLOW for the bare line, haze box of D185 unless
HP_DIAG_NO_HAZE=1, lamps as in shop_se.json, flash off). With P38_PROBESCENE=1 the scene of the coarse probe bake
instead: no magneto line, no state-tagged instances, dressing AB only, no AO-node grime, no haze.

  blender -b --factory-startup -P renders/dev/light/pass38/scripts/pano38.py -- --samples 1024 \
      --pano "P1:573,160,1:A;P2:593,160,1:B" --panow 512
Positions in plant ft (X, Y, Z). Output $P38_PANO (default build/p38/pano): pano_<id>.npz with Combined RGB,
Position XYZ, Depth, the camera (Blender metres) and the row/column -> direction convention (equirect, row 0 = top,
column 0 = world -x... written as `dirs`, a (h, w, 3) array of unit directions in the glTF world frame).
Nothing under assets/ or renders/ is written.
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
STATE = ARGS[ARGS.index("--state") + 1]
PW = int(ARGS[ARGS.index("--panow") + 1]) if "--panow" in ARGS else 128
OUT = os.path.join(ROOT, os.environ.get("P38_PANO", "build/light/frefl/ref"))
PROBESCENE = os.environ.get("P38_PROBESCENE") == "1"
os.makedirs(OUT, exist_ok=True)
if PROBESCENE:
    os.environ["HP_DIAG_NO_HAZE"] = "1"

src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read()
assert src.rstrip().endswith("main()")
src = src.rstrip()[: -len("main()")]
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src, "light_pass.py", "exec"), G)
if os.environ.get("P36_NOFLOW") == "1":
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import render_line as _RL
    _RL.FLOW_PARTS = False
if PROBESCENE:
    G["USE_AO_NODE"][0] = False
FT = 0.3048


def pano_render(GG, lines, flash, tag="", cams=None, dress=None, tagged=None):
    import OpenImageIO as oiio
    sc = bpy.context.scene
    if PROBESCENE:
        G["bind_materials"]()           # rebinding with the AO node off (light_pass main's bake branch does the same)
    sc.render.film_transparent = False
    sc.render.use_persistent_data = True     # light pass 38: keep the BVH between the panoramas (camera moves only)
    sc.cycles.use_denoising = False
    sc.cycles.use_adaptive_sampling = False
    vl = sc.view_layers[0]
    for k in ("position", "z"):
        setattr(vl, f"use_pass_{k}", True)
    flash.data.energy = 0.0
    cd = bpy.data.cameras.new("cam.p38pano")
    cd.type = "PANO"
    try:
        cd.panorama_type = "EQUIRECTANGULAR"
    except Exception:
        cd.cycles.panorama_type = "EQUIRECTANGULAR"
    cd.clip_start = 0.005
    cd.clip_end = 1000.0
    co = bpy.data.objects.new("cam.p38pano", cd)
    sc.collection.objects.link(co)
    sc.camera = co
    # Blender camera looking along +X (horizontal), up +Z
    co.rotation_euler = (math.pi / 2, 0.0, -math.pi / 2)
    sc.render.resolution_x, sc.render.resolution_y = PW, PW // 2
    sc.render.resolution_percentage = 100
    sc.render.use_border = False
    out = {}
    P = G["BS"]["probes"]
    xs = np.arange(P["X_ft"][0], P["X_ft"][1] + 0.1, P["step_ft"])
    ys = np.arange(P["Y_ft"][0], P["Y_ft"][1] + 0.1, P["step_ft"])
    PANOS = [(f"{int(x)}_{int(y)}", (float(x), float(y), float(P["Z_ft"][0])), STATE) for y in ys for x in xs]
    RGB, DEP = [], []
    t0 = time.time()
    for pid, (X, Y, Z), st in PANOS:
        for s, coll in lines.items():
            coll.hide_render = PROBESCENE or s != st
        for tg, coll in (tagged or {}).items():
            coll.hide_render = PROBESCENE or tg != st
        for tg, coll in (dress or {}).items():
            coll.hide_render = (tg != "AB") if PROBESCENE else tg not in ("AB", st)
        co.location = (X * FT, Y * FT, Z * FT)
        sc.cycles.seed = 1
        exr = os.path.join(OUT, f"pano_{pid}.exr")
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
        os.remove(exr)
        RGB.append(np.stack([arr["Combined"]["R"], arr["Combined"]["G"], arr["Combined"]["B"]], -1)[::-1].astype(np.float16) if False else np.stack([arr["Combined"]["R"], arr["Combined"]["G"], arr["Combined"]["B"]], -1).astype(np.float16))
        DEP.append(arr["Depth"]["Z"].astype(np.float16) if "Depth" in arr else np.zeros(arr["Combined"]["R"].shape, np.float16))
        out[pid] = round(dt, 2)
        if len(RGB) % 24 == 1:
            G["log"](f"p38 frefl {STATE} {len(RGB)}/{len(PANOS)} {pid}: {dt:.1f}s, total {time.time() - t0:.0f}s")
            G["log_mem"](f"frefl {len(RGB)}")
    np.savez_compressed(os.path.join(OUT, f"frefl_{STATE}.npz"), rgb=np.stack(RGB), depth=np.stack(DEP), ids=np.array([p[0] for p in PANOS]),
                        plant_ft=np.array([p[1] for p in PANOS]), state=STATE, samples=np.array(G["SAMPLES"]), width=np.array(PW))
    G["log"](f"p38 frefl {STATE} done: {len(PANOS)} panoramas in {time.time() - t0:.0f}s")
    PANOS_ = PANOS
    run = {"renders_s": out, "samples": G["SAMPLES"], "width": PW, "probescene": PROBESCENE}
    try:      # light pass 46: the floor mask this scene's materials read (light_pass.py floor_mask_input)
        run["floorMaskPixelSha256"] = G["floor_mask_input"]()["pixelSha256"]
    except Exception as e:
        run["floorMaskPixelSha256Error"] = str(e)
    json.dump(run, open(os.path.join(OUT, f"run_frefl_{STATE}.json"), "w"), indent=1)
    return out


G["render_cameras"] = pano_render
G["DO_RENDER"] = True
G["DO_PREVIEW"] = False
G["SRC_LIGHT"] = OUT
G["RENDER_DIR"] = OUT
G["main"]()
print("p38 frefl done", flush=True)
