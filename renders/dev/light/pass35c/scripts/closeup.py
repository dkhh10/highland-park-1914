"""Light pass 35c: close-up Cycles renders of chosen surface points in the bake scene (light_pass.py render mode,
as pt34.py), Diffuse Direct / Indirect / Position / Normal passes, with and without the haze volumes; outputs
npz per shot to $P35_OUT. Shots: name,X,Y,Z (Blender world m, the point looked at),dirX,dirY,dirZ (unit, from the
point towards the camera),dist_m,fov_deg  separated by ';' in --shots.
  blender -b --factory-startup -P closeup.py -- --shots "..." --samples 1024 --px 48"""
import json, math, os, sys, time
import bpy
import numpy as np
ROOT = os.getcwd()
ARGS = sys.argv[sys.argv.index("--") + 1:]
SHOTS = [s.split(",") for s in ARGS[ARGS.index("--shots") + 1].split(";") if s]
SPP = int(ARGS[ARGS.index("--samples") + 1]); PX = int(ARGS[ARGS.index("--px") + 1])
OUT = os.path.join(ROOT, os.environ.get("P35_OUT", "build/p35c/closeup"))
os.makedirs(OUT, exist_ok=True)
src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read().rstrip()
src = src[: -len("main()")]
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src, "light_pass.py", "exec"), G)
haze_objs = []
_orig_add_haze = G["add_haze"]
def add_haze_rec(coll):
    b = _orig_add_haze(coll); haze_objs.extend(b); return b
G["add_haze"] = add_haze_rec

def shots(GG, lines, flash, tag="", cams=None, dress=None, tagged=None):
    import OpenImageIO as oiio
    sc = bpy.context.scene
    sc.cycles.use_denoising = False
    sc.cycles.samples = SPP
    sc.render.resolution_x = PX; sc.render.resolution_y = PX; sc.render.resolution_percentage = 100
    vl = sc.view_layers[0]
    for k in ("diffuse_direct", "diffuse_indirect", "diffuse_color", "position", "normal"):
        setattr(vl, f"use_pass_{k}", True)
    for s_, coll in lines.items():
        coll.hide_render = s_ != "B"
    for tg, coll in (tagged or {}).items():
        coll.hide_render = tg != "B"
    for tg, coll in (dress or {}).items():
        coll.hide_render = tg not in ("AB", "B")
    flash.data.energy = 0.0
    camd = bpy.data.cameras.new("cu"); cam = bpy.data.objects.new("cu", camd); sc.collection.objects.link(cam); sc.camera = cam
    camd.clip_start = 0.01
    res = {}
    for sh in SHOTS:
        nm = sh[0]; P = np.array([float(v) for v in sh[1:4]]); D = np.array([float(v) for v in sh[4:7]]); dist = float(sh[7]); fov = float(sh[8])
        D = D / np.linalg.norm(D)
        cam.location = tuple(P + D * dist)
        look = -D
        cam.rotation_euler = (math.atan2(math.hypot(look[0], look[1]), -look[2]), 0.0, math.atan2(look[1], look[0]) - math.pi / 2)
        camd.angle = math.radians(fov)
        for hz in (True, False):
            for h in haze_objs:
                h.hide_render = not hz
            exr = os.path.join(OUT, f"cu_{nm}_{'haze' if hz else 'nohaze'}.exr")
            ims = sc.render.image_settings
            try:
                ims.media_type = "MULTI_LAYER_IMAGE"
            except Exception:
                pass
            ims.file_format = "OPEN_EXR_MULTILAYER"; ims.color_depth = "32"
            sc.render.filepath = exr
            t = time.time(); bpy.ops.render.render(write_still=True)
            inp = oiio.ImageInput.open(exr); arr = {}; si = 0
            while inp.seek_subimage(si, 0):
                spec = inp.spec(); px = inp.read_image(si, 0, 0, spec.nchannels, "float").reshape(spec.height, spec.width, spec.nchannels)
                for i, n in enumerate(spec.channelnames):
                    parts = n.split("."); arr.setdefault(parts[-2] if len(parts) > 1 else parts[0], {})[parts[-1]] = px[..., i]
                si += 1
            inp.close(); os.remove(exr)
            np.savez_compressed(exr[:-4] + ".npz", **{f"{p}_{c}": v.astype(np.float32) for p, d in arr.items() for c, v in d.items()})
            G["log"](f"closeup {nm} haze={hz}: {time.time() - t:.0f}s")
    # Light pass 35c: bake test. One instance of an asset (--bake-inst asset#i) baked alone into its own image
    # through its lod0 UV2 (no atlas, no blur, no dilation), DIFFUSE direct + indirect, no colour, in this
    # render-mode scene; saved raw (rows bottom-up, Blender) as npy.
    if "--bake-inst" in ARGS:
        on = ARGS[ARGS.index("--bake-inst") + 1]
        npx = int(ARGS[ARGS.index("--bake-px") + 1]) if "--bake-px" in ARGS else 160
        o = bpy.data.objects[on]
        o.data = o.data.copy()
        o.data.uv_layers.active = o.data.uv_layers["Lightmap"]
        img = bpy.data.images.new("cu_bake", npx, npx, alpha=True, float_buffer=True)
        img.generated_color = (0, 0, 0, 0)
        G["set_bake_target"]([o], img)
        for ob in bpy.context.view_layer.objects:
            ob.select_set(False)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for h in haze_objs:
            h.hide_render = True
        bk = sc.render.bake
        bk.use_pass_direct = True; bk.use_pass_indirect = True; bk.use_pass_color = False
        bk.margin = 0; bk.use_clear = False; bk.target = "IMAGE_TEXTURES"
        sc.cycles.samples = SPP
        t = time.time(); bpy.ops.object.bake(type="DIFFUSE")
        a = np.empty(npx * npx * 4, np.float32); img.pixels.foreach_get(a)
        np.save(os.path.join(OUT, f"bake_{on.replace('#', '_')}.npy"), a.reshape(npx, npx, 4))
        G["log"](f"closeup bake {on} {npx}px {SPP} spp: {time.time() - t:.0f}s")
    return res

G["render_cameras"] = shots
G["DO_RENDER"] = True
G["DO_PREVIEW"] = False
G["SRC_LIGHT"] = OUT
G["RENDER_DIR"] = OUT
G["main"]()
print("closeup done", flush=True)
