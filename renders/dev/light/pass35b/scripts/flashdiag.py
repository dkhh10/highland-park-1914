"""Light pass 35b: where does the path trace's flash lose 20-25 % in the bake scene?
Builds the R111 path-trace scene exactly as pt34.py (light_pass.py main with the render replaced), then
renders the FLASH ALONE (world strength 0, lamps are off by day) in several variants and compares
Cycles' Diffuse Direct (albedo-free, E/pi) with the analytic I cos / (pi d^2) at every pixel
(Position, Normal passes; I = flash power / 4 pi; lamp position as logged). A proxy capsule (camera-only,
Diffuse BSDF 0.5) as in light pass 35a measures the light on the near man.
  blender -b --factory-startup -P renders/dev/light/pass35b/scripts/flashdiag.py -- --samples 64 --p34width 400 \
     --man 171.925,43.152,0,1.5389 --variants base,nohaze,isolate,isolate_haze,notree,nosoft
Output: $P35B_OUT/flashdiag.json (default build/p35b/flashdiag)."""
import json, math, os, sys, time
import bpy
import numpy as np
ROOT = os.getcwd()
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
WIDTH = int(ARGS[ARGS.index("--p34width") + 1])
CIDS = ARGS[ARGS.index("--cam") + 1].split(",") if "--cam" in ARGS else ["R111"]
MAN = [float(v) for v in ARGS[ARGS.index("--man") + 1].split(",")] if "--man" in ARGS else None
VARIANTS = ARGS[ARGS.index("--variants") + 1].split(",") if "--variants" in ARGS else ["base"]
OUT = os.path.join(ROOT, os.environ.get("P35B_OUT", "build/p35b/flashdiag"))
os.makedirs(OUT, exist_ok=True)
src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read().rstrip()
assert src.endswith("main()")
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
exec(compile(src[: -len("main()")], "light_pass.py", "exec"), G)
P34 = {"__name__": "p34mod"}
p34src = open(os.path.join(ROOT, "renders/dev/light/pass34/scripts/pt34.py")).read()
add_man_src = p34src[p34src.index("def add_man"):p34src.index("def p34_render")]
exec(add_man_src, {**G, "MAN": MAN, "MAN_ALB": 0.5, "bpy": bpy, "G": G, "__builtins__": __builtins__}, P34)


def read_exr(path):
    import OpenImageIO as oiio
    inp = oiio.ImageInput.open(path)
    arr, si = {}, 0
    while inp.seek_subimage(si, 0):
        spec = inp.spec()
        px = inp.read_image(si, 0, 0, spec.nchannels, "float").reshape(spec.height, spec.width, spec.nchannels)
        for i, n in enumerate(spec.channelnames):
            parts = n.split(".")
            arr.setdefault(parts[-2] if len(parts) > 1 else parts[0], {})[parts[-1]] = px[..., i]
        si += 1
    inp.close()
    return arr


def stats(arr, L, I, cam):
    g3 = lambda k: np.stack([arr[k]["R"], arr[k]["G"], arr[k]["B"]], -1).astype(np.float64)
    P = np.stack([arr["Position"][c] for c in "XYZ"], -1).astype(np.float64)
    N = np.stack([arr["Normal"][c] for c in "XYZ"], -1).astype(np.float64)
    mi = arr["IndexMA"]["X"] if "IndexMA" in arr else arr["Material Index"]["X"]
    nl = np.linalg.norm(N, axis=-1)
    valid = (np.abs(P).sum(-1) > 1e-6) & (nl > 0.98)
    N = N / np.maximum(nl, 1e-9)[..., None]
    dd = g3("DiffDir") if "DiffDir" in arr else g3("Diffuse Direct")
    vl = L - P; dl = np.linalg.norm(vl, axis=-1); cl = np.clip((N * vl).sum(-1) / np.maximum(dl, 1e-9), 0, None)
    E = I * cl / (np.pi * dl ** 2)
    dist = np.linalg.norm(P - cam, axis=-1)
    lit = valid & (E > 1e-4)
    cap = (np.abs(mi - 900) < 0.5) & lit
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & lit
    out = {}
    for nm, m in (("capsule", cap), ("floor 2-6 m", floor & (dist >= 2) & (dist < 6)), ("floor 6-15 m", floor & (dist >= 6) & (dist < 15)), ("all lit", lit)):
        if m.sum() < 20:
            continue
        r = dd[m] / E[m][:, None]
        out[nm] = {"n": int(m.sum()), "median R,G,B": [round(float(np.median(r[:, c])), 4) for c in range(3)],
                   "p25 R": round(float(np.percentile(r[:, 0], 25)), 4), "p75 R": round(float(np.percentile(r[:, 0], 75)), 4),
                   "mean R": round(float(r[:, 0].mean()), 4)}
    return out


def diag_render(GG, lines, flash, tag="", cams=None, dress=None, tagged=None):
    global CID
    for CID in CIDS:
        one_cam(GG, lines, flash, dress, tagged)
    return {}


def one_cam(GG, lines, flash, dress, tagged):
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.cycles.use_denoising = False
    vl = sc.view_layers[0]
    for k in ("diffuse_direct", "diffuse_color", "position", "normal", "material_index"):
        setattr(vl, f"use_pass_{k}", True)
    for m in bpy.data.materials:
        if m.name.startswith(("mat.env.wood_plank", "mat.env.wood_block", "mat.env.concrete")):
            m.pass_index = 1
        elif m.name != "mat.p34_man":
            m.pass_index = 2
    man = (bpy.data.objects.get("p34.man") or P34["add_man"](sc.collection)) if MAN else None
    if man is None:
        class _M: name = "__none__"
        man = _M()
    cfg = dict(json.load(open(os.path.join(ROOT, f"world/cameras/{CID}.json"))), renderWidth=WIDTH)
    st = cfg["state"][0]
    for s, coll in lines.items():
        coll.hide_render = s != st
    for tg, coll in (tagged or {}).items():
        coll.hide_render = tg != st
    for tg, coll in (dress or {}).items():
        coll.hide_render = tg not in ("AB", st)
    co = G["camera_setup"](GG, cfg, CID, flash)
    # flash alone: no daylight (world strength 0); lamps are off by day (shop_se.json lamps.on)
    w = sc.world
    for lk in list(w.node_tree.links):
        if lk.to_node.type == "BACKGROUND" and lk.to_socket.name == "Strength":
            w.node_tree.links.remove(lk)
    for n in w.node_tree.nodes:
        if n.type == "BACKGROUND":
            n.inputs["Strength"].default_value = 0.0
    lamps_e = [o.data.energy for o in bpy.data.objects if o.type == "LIGHT" and o.name.startswith("light.lamp")]
    G["log"](f"diag: lamps {len(lamps_e)}, max energy {max(lamps_e) if lamps_e else 0}")
    L = np.array([float(v) for v in flash.location]); I = float(flash.data.energy) / (4 * math.pi)
    cam = np.array([float(v) for v in co.location])
    if "--raycast" in ARGS:
        # every surface between the lamp and sample points (capsule front, floor ahead), visible to render
        from mathutils import Vector
        dg = bpy.context.evaluated_depsgraph_get()
        fwd = Vector((MAN[0], MAN[1], 1.2)) - Vector(L)
        pts = [Vector((MAN[0], MAN[1], z)) for z in (0.6, 1.0, 1.4)] + [Vector(L) + Vector((fwd.x, fwd.y, 0)).normalized() * d + Vector((0, 0, -L[2] + 0.01)) for d in (1.0, 2.0, 3.0, 5.0, 8.0)]
        hits = {}
        for q in pts:
            o_ = Vector(L); tgt = q
            for k in range(20):
                d_ = tgt - o_; dist = d_.length
                if dist < 1e-4: break
                ok, loc, nrm, idx, ob, mw = bpy.context.scene.ray_cast(dg, o_, d_.normalized(), distance=dist - 1e-4)
                if not ok: break
                nm = ob.name if ob else "?"
                mats = [m.name for m in ob.data.materials] if ob and ob.type == "MESH" else []
                hits.setdefault(tuple(round(v, 2) for v in q), []).append({"obj": nm, "at": [round(v, 3) for v in loc], "hide_render": ob.hide_render if ob else None, "mats": mats[:4], "vis_shadow": getattr(ob, "visible_shadow", None)})
                o_ = loc + d_.normalized() * 1e-3
        json.dump({str(k): v for k, v in hits.items()}, open(os.path.join(OUT, "raycast.json"), "w"), indent=1)
        G["log"]("diag raycast " + json.dumps({str(k): [h["obj"] for h in v] for k, v in hits.items()})[:3000])
    haze = [o for o in bpy.data.objects if o.name.startswith("haze.")]
    base_vis = {o.name: o.hide_render for o in bpy.data.objects}
    base_coll = {c.name: c.hide_render for c in bpy.data.collections}
    res = {"nearUnblock": G["FLASH_NEAR_LOG"].get(flash.name), "flash": {"pos": L.tolist(), "I": I, "type": flash.data.type, "radius": flash.data.shadow_soft_size,
                     "color": list(flash.data.color), "soft_falloff": getattr(flash.data, "use_soft_falloff", None)},
           "blender": bpy.app.version_string, "samples": sc.cycles.samples, "width": WIDTH,
           "settings": {"light_tree": sc.cycles.use_light_tree, "clamp_direct": sc.cycles.sample_clamp_direct,
                        "clamp_indirect": sc.cycles.sample_clamp_indirect, "light_threshold": sc.cycles.light_sampling_threshold,
                        "simplify": sc.render.use_simplify, "film_exposure": sc.cycles.film_exposure,
                        "adaptive": sc.cycles.use_adaptive_sampling},
           "variants": {}}
    for v in VARIANTS:
        for o in bpy.data.objects:
            o.hide_render = base_vis.get(o.name, o.hide_render)
        for c in bpy.data.collections:
            c.hide_render = base_coll.get(c.name, c.hide_render)
        sc.cycles.use_light_tree = True
        flash.data.use_soft_falloff = True
        flash.data.color = (1.0, 1.0, 1.0)
        sc.render.use_simplify = False
        if v in ("nohaze", "isolate"):
            for o in haze:
                o.hide_render = True
        if v.startswith("isolate"):
            keep = {man.name} | ({o.name for o in haze} if v == "isolate_haze" else set())
            if v == "isolate_pipe":
                keep |= {o.name for o in bpy.data.objects if o.name.startswith("env.shop.pipe_hung.20ft#AB2")}
            if v == "isolate_floor":
                keep |= {o.name for o in bpy.data.objects if o.name.startswith("shell") and "floor" in o.name.lower()}
            for o in bpy.data.objects:
                if o.type in ("MESH", "CURVE", "EMPTY") and o.name not in keep:
                    o.hide_render = True
        for o in G["FLASH_NEAR_OFF"]:
            o.visible_shadow = v == "nofix"
        if man is not None and hasattr(man, "hide_render"):
            man.hide_render = CID != "R111"
        if v == "noshadowobj":
            for o in bpy.data.objects:
                if o.name.startswith("env.shop.pipe_hung.20ft#AB2"):
                    o.visible_shadow = False
        if v == "linkinc":
            inc = bpy.data.collections.get("diag_inc") or bpy.data.collections.new("diag_inc")
            if not len(inc.objects):
                near = {n for n, _d in (G["FLASH_NEAR_LOG"].get(flash.name) or [])}
                for o in bpy.context.scene.objects:
                    if o.type == "MESH" and o.name not in near:
                        inc.objects.link(o)
            flash.light_linking.blocker_collection = inc
        if v == "hidepipe":
            for o in bpy.data.objects:
                if o.name.startswith("env.shop.pipe_hung.20ft#AB2"):
                    o.hide_render = True
        if v == "notree":
            sc.cycles.use_light_tree = False
        if v == "nosoft":
            flash.data.use_soft_falloff = False
        nb = bpy.data.collections.get("flash_near_unblock")
        flash.light_linking.blocker_collection = None if v == "nolink" else (nb if nb and len(nb.objects) else None)
        if v == "white":
            flash.data.color = (1.0, 1.0, 1.0)
        nvis = sum(1 for o in bpy.data.objects if o.type == "MESH" and not o.hide_render)
        sc.cycles.seed = 1
        exr = os.path.join(OUT, f"fd_{CID}_{v}.exr")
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
        arr = read_exr(exr)
        s = stats(arr, L, I, cam)
        res["variants"][v] = {"render_s": round(time.time() - t, 1), "visible_meshes_obj_flag": nvis, "stats": s}
        G["log"](f"diag {v}: {json.dumps(res['variants'][v])}")
        np.savez_compressed(exr[:-4] + ".npz", **{f"{p}_{c}": a.astype(np.float32) for p, d in arr.items() for c, a in d.items() if p in ("Diffuse Direct", "DiffDir", "Position", "Normal", "Material Index", "IndexMA")})
        os.remove(exr)
        json.dump(res, open(os.path.join(OUT, f"flashdiag_{CID}.json"), "w"), indent=1)
    return {}


G["render_cameras"] = diag_render
G["DO_RENDER"] = True
G["DO_PREVIEW"] = False
G["SRC_LIGHT"] = OUT
G["RENDER_DIR"] = OUT
G["main"]()
print("flashdiag done", flush=True)
