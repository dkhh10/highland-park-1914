"""Indirect light of the hall in Cycles: light maps (floor, soffit, walls, columns) and probe grid.
docs/showpiece/hall_light.md. Resumable: every finished step leaves build/hall/bake/<year>_<step>.npy
and is skipped next time (delete it, or pass --redo, to repeat it).

  tools/gpu_lock.sh hall-bake blender -b --factory-startup -t 4 -P world/blender/stage/hall/bake.py -- \
      --year 1914 --steps lm_sky,lm_sun,pr_sky,pr_sun [--samples 256] [--redo]
  python3 world/blender/stage/hall/bake_pack.py        (combine, denoise, dilate, encode)
Two more layers for the evening shift of the story (D590), each with a light map and probes of its own: *_eve is the sky alone with the sun in the west, *_lamp are
the hanging lamps, one unit of light each and white; the viewer gives both their strength and colour:  --steps lm_eve,pr_eve,lm_lamp,pr_lamp
"""
import json, math, os, sys, time
import bpy
import mathutils
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from meshlib import FT, LID
import sky as skylib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
arg = lambda k, d: argv[argv.index("--" + k) + 1] if "--" + k in argv else d
YEAR, STEPS, SAMPLES = arg("year", "1914"), arg("steps", "lm_sky,lm_sun,pr_sky,pr_sun").split(","), int(arg("samples", "256"))
OUT = f"{ROOT}/build/hall/bake"; os.makedirs(OUT, exist_ok=True)
KIT = json.load(open(f"{ROOT}/build/hall/kit/kit.json")); RAW = np.memmap(f"{ROOT}/build/hall/kit/kit.bin", np.uint8, "r")
LAY = json.load(open(f"{ROOT}/assets/stage/hall/layout.json")); SET, LM = LAY["sets"][YEAR], LAY["lm"][YEAR]
D = json.load(open(f"{ROOT}/build/hall/derived.json"))
PX = LM["px"]; SUN = np.array(LAY["sun"][YEAR]["directionWorld"]); SUN = np.array([SUN[0], -SUN[2], SUN[1]])  # to plant axes
EVE = np.array([-.933, .185, .306])  # plant axes: 15 April, 4:30 by the clock of Detroit in 1914 (Central time), sun.ts
STEP = ""

# reflectances (hall_light.md section 6)
PAINT, DADO, BARE, BRICK, FLOOR = (.535, .510, .455), (.080, .070, .058), (.29, .275, .245), (.17, .095, .070), (.142, .130, .112)
SHOP = (.052, .050, .045)  # radiance seen through the west panes; 1 = 6000 lux x sr^-1
T_SKY, T_SUN, SCATTER, OBSCURED = .72 * .91, .70, .05, .62


def lod(name, i):
    l = KIT[name]["lods"][min(i, len(KIT[name]["lods"]) - 1)]; n, f = l["verts"], l["tris"]
    v = np.frombuffer(RAW[l["off"]:l["off"] + n * 72].tobytes(), "<f4").reshape(n, 18)
    t = np.frombuffer(RAW[l["off"] + n * 72:l["off"] + n * 72 + f * 12].tobytes(), "<u4").reshape(f, 3)
    return v, t.astype(np.int64)


def place(name, rows, level, lm):
    v, t = lod(name, level); P, UV, C, A, F, k = [], [], [], [], [], 0
    layer = np.round(v[:, 13]); mask = v[:, 14:18]
    for r in rows:
        a = math.radians(r[3]); c, s = math.cos(a), math.sin(a)
        p = v[:, :3] * [r[4], r[4], r[5]]
        P.append(np.c_[p[:, 0] * c - p[:, 1] * s + r[0], p[:, 0] * s + p[:, 1] * c + r[1], p[:, 2] + r[2]]); F.append(t + k); k += len(p)
        if lm:
            x, y, w, h = LM["rects"][r[6]]; UV.append(np.c_[(x + v[:, 8] * w) / PX, (y + v[:, 9] * h) / PX])
            col = np.tile(np.array(PAINT), (len(v), 1)); bare = mask[:, 3] < .5; col[bare] = BARE; col[bare & (layer == LID["brick"])] = BRICK
            if name == "ceiling": col *= .92  # greyed by soot (materials.ts)
            if KIT[name]["cls"] == "floor": col[:] = FLOOR
            C.append(col); A.append(mask[:, 2] * 4)
    return [np.concatenate(x) if x else None for x in (P, UV, C, A, F)]


def mesh(name, P, F, uv=None, col=None, dado=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set("co", np.asarray(P, "f4").ravel())
    me.loops.add(len(F) * 3); me.loops.foreach_set("vertex_index", F.ravel().astype("i4"))
    me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, len(F) * 3, 3, dtype="i4"))
    if uv is not None: me.uv_layers.new(name="lm").data.foreach_set("uv", np.asarray(uv, "f4")[F.ravel()].ravel())
    if col is not None: me.attributes.new("alb", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[col, np.ones(len(col))].astype("f4").ravel())
    if dado is not None: me.attributes.new("dado", "FLOAT", "POINT").data.foreach_set("value", np.asarray(dado, "f4"))
    me.update(calc_edges=True); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def mat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(build(nt), out.inputs["Surface"]); return m


def diffuse(rgb):
    def b(nt): n = nt.nodes.new("ShaderNodeBsdfDiffuse"); n.inputs["Color"].default_value = (*rgb, 1); return n.outputs[0]
    return b


def masonry(img):
    def b(nt):
        at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "alb"; da = nt.nodes.new("ShaderNodeAttribute"); da.attribute_name = "dado"
        g = nt.nodes.new("ShaderNodeNewGeometry"); x = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(g.outputs["Position"], x.inputs[0])
        lt = nt.nodes.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; nt.links.new(x.outputs["Z"], lt.inputs[0]); nt.links.new(da.outputs["Fac"], lt.inputs[1])
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; nt.links.new(lt.outputs[0], mx.inputs[0]); c = [i for i in mx.inputs if i.type == "RGBA"]
        nt.links.new(at.outputs["Color"], c[0]); c[1].default_value = (*DADO, 1)
        n = nt.nodes.new("ShaderNodeBsdfDiffuse"); nt.links.new([o for o in mx.outputs if o.type == "RGBA"][0], n.inputs["Color"])
        if img:
            t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; nt.nodes.active = t
        return n.outputs[0]
    return b


def glass(nt):
    """Clean share passes straight on, dirt scatters."""
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); tl = nt.nodes.new("ShaderNodeBsdfTranslucent"); add = nt.nodes.new("ShaderNodeAddShader")
    t = T_SUN if STEP.endswith("sun") else T_SKY; tr.inputs[0].default_value = (t * .985, t, t * .97, 1); tl.inputs[0].default_value = (SCATTER, SCATTER * .96, SCATTER * .85, 1)
    nt.links.new(tr.outputs[0], add.inputs[0]); nt.links.new(tl.outputs[0], add.inputs[1]); return add.outputs[0]


def obscured(nt):
    n = nt.nodes.new("ShaderNodeBsdfTranslucent"); n.inputs[0].default_value = (OBSCURED, OBSCURED * .98, OBSCURED * .92, 1); return n.outputs[0]


def scene(img):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"
    pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
    for d in pr.devices: d.use = d.type == "METAL"
    cy = sc.cycles; cy.device = "GPU"; cy.samples = SAMPLES; cy.use_adaptive_sampling = False; cy.use_denoising = False
    cy.max_bounces = 10; cy.diffuse_bounces = 8; cy.transparent_max_bounces = 16; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 20; cy.seed = 1914
    sc.render.threads_mode = "FIXED"; sc.render.threads = 4
    acc = [[], [], [], [], []]; k = 0
    for name, rows in SET.items():
        if KIT[name]["cls"] not in ("masonry", "floor"): continue
        r = place(name, rows, 0 if name.startswith(("column", "shaft", "pit")) else 1, True)
        for i, b in enumerate(r): acc[i].append(b + k if i == 4 else b)
        k += len(r[0])
    P, UV, C, A, F = [np.concatenate(a) for a in acc]
    lmo = mesh("lm", P, F, UV, C, A); lmo.data.materials.append(mat("masonry", masonry(img))); lmo.data.shade_smooth()
    for name, rows in SET.items():
        if KIT[name]["cls"] in ("masonry", "floor", "glass", "glow") or KIT[name].get("nobake"): continue
        p, _, _, _, f = place(name, rows, 9, False)
        o = mesh(name, p, f); o.data.materials.append(mat(name, diffuse(KIT[name].get("albedo", [.10, .09, .08]))))
    mg, mo = mat("glass", glass), mat("obscured", obscured)
    for name, rows in SET.items():
        if KIT[name]["cls"] != "glass": continue
        v, t = lod(name, 0); low = v[t[:, 0], 11] > .5
        p, _, _, _, f = place(name, rows, 0, False); sel = np.tile(low, len(rows))
        o = mesh(name, p, f[~sel]); o.data.materials.append(mg); o = mesh(name + "_low", p, f[sel]); o.data.materials.append(mo)
    if "glass_shop" in SET:  # borrowed light of the sawtooth shop behind the west sash (estimate, hall_light.md section 6)
        def glow(nt): e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*SHOP, 1); e.inputs[1].default_value = 1. if STEP.endswith(("sky", "eve")) else 0.; return e.outputs[0]
        p, _, _, _, f = place("glass_shop", SET["glass_shop"], 0, False); o = mesh("shop", p, f); o.data.materials.append(mat("shop", glow))
    xe = LAY["x"][1]; ym = sum(LAY["y"]) / 2
    v = np.array([[xe + .5, ym - 400, -.05], [xe + 260, ym - 400, -.05], [xe + 260, ym + 400, -.05], [xe + .5, ym + 400, -.05]])
    o = mesh("street", v, np.array([[0, 1, 2], [0, 2, 3]])); o.data.materials.append(mat("street", diffuse((.215, .2, .175))))
    v = np.array([[xe + 30, ym - 300, 0], [xe + 30, ym + 300, 0], [xe + 30, ym + 300, 5.5], [xe + 30, ym - 300, 5.5], [xe + 60, ym - 300, 5.5], [xe + 60, ym + 300, 5.5]], float)
    o = mesh("yard", v, np.array([[0, 1, 2], [0, 2, 3], [3, 2, 5], [3, 5, 4]])); o.data.materials.append(mat("yard", diffuse((.18, .15, .12))))
    return sc, lmo


def lights(sc, kind):
    if kind == "lamp":
        for name, cord in (("lamp", 1.), ("lamp_high", .14)):  # kit.py lamp(): the mouth of the dome
            for q in SET.get(name, []):
                l = bpy.data.lights.new("lamp", "AREA"); l.shape = "DISK"; l.size = .24; l.energy = 1; o = bpy.data.objects.new("lamp", l); o.location = (q[0], q[1], q[2] - (cord + .152) * q[5]); sc.collection.objects.link(o)
    elif kind in ("sky", "eve"):
        w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; nt = w.node_tree; env = nt.nodes.new("ShaderNodeTexEnvironment"); bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
        h, wd = 256, 512; im = bpy.data.images.new("sky", wd, h, float_buffer=True, is_data=True)
        # Cycles equirect: u = 0.5 - atan2(y, x) / 2pi, v = 0.5 + asin(z) / pi
        th = ((np.arange(h) + .5) / h - .5) * np.pi; ph = (.5 - (np.arange(wd) + .5) / wd) * 2 * np.pi
        T, PH = np.meshgrid(th, ph, indexing="ij"); d = np.stack([np.cos(T) * np.cos(PH), np.cos(T) * np.sin(PH), np.sin(T)], -1)
        L = skylib.radiance(d.reshape(-1, 3), SUN if kind == "sky" else EVE).reshape(h, wd, 3); L[d[..., 2] < 0] = 0
        im.pixels.foreach_set(np.dstack([L, np.ones((h, wd))]).astype("f4").ravel()); im.update(); im.pack()
        env.image = im; nt.links.new(env.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1
        def portal(x, y, z, h, w):
            l = bpy.data.lights.new("portal", "AREA"); l.shape = "RECTANGLE"; l.size = h; l.size_y = w; l.cycles.is_portal = True
            o = bpy.data.objects.new("portal", l); o.location = (x, y, z); o.rotation_euler = (0, math.pi / 2, 0); sc.collection.objects.link(o)
        sw, sh = D["sash"]["w"] * FT, D["sash"]["h"] * FT
        for r in [r for n, rows in SET.items() if n.startswith("sash_") for r in rows if r[0] > LAY["x"][1]]: portal(r[0] + .4, r[1] + sw / 2, r[2] + sh / 2, sh + .3, sw + .3)
        a, b = D["door"]["Y"][0] * FT, D["door"]["Y"][1] * FT; portal(LAY["x"][1] + .5, (a + b) / 2, D["door"]["height"] * FT / 2, D["door"]["height"] * FT, b - a)
    else:
        l = bpy.data.lights.new("sun", "SUN"); l.energy = skylib.SUN_OUTSIDE; l.color = skylib.SUN_COLOUR; l.angle = math.radians(.6); o = bpy.data.objects.new("sun", l)
        o.rotation_mode = "QUATERNION"; o.rotation_quaternion = mathutils.Vector(SUN).to_track_quat("Z", "Y"); sc.collection.objects.link(o)


def bake(sc, o, kind):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    b = sc.render.bake; b.use_pass_direct = kind != "sun"; b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 0; b.use_clear = True
    bpy.ops.object.bake(type="DIFFUSE")


def probe_grid():
    x0, x1 = LAY["x"]; y0, y1 = LAY["y"]
    return np.linspace(x0 + .25, x1 - .15, 24), np.linspace(y0 + .4, y1 - .4, 229), np.linspace(.18, LAY["clear"] - .12, 6)


def probes_object(img):
    """Six 2-cm facets per probe (+x -x +y -y +z -z, plant axes), one texel each; seen by no ray."""
    X, Y, Z = probe_grid(); q = np.meshgrid(Y, Z, X, indexing="ij"); G = np.stack([q[2], q[0], q[1]], -1).reshape(-1, 3)
    n = len(G); W = img.size[0]; e = .01; P, UV, F = [], [], []
    for a in range(6):
        ax, s = a // 2, 1 if a % 2 == 0 else -1; nrm = np.zeros(3); nrm[ax] = s; u = np.roll(np.abs(nrm), 1); v = np.cross(nrm, u)
        idx = np.arange(n) * 6 + a; px, py = idx % W, idx // W
        for (cu, cv) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            P.append(G + nrm * .015 + u * cu * e + v * cv * e); UV.append(np.c_[(px + .5 + cu * .5) / W, (py + .5 + cv * .5) / W])
        b = a * 4 * n; i = np.arange(n); F += [np.c_[b + i, b + n + i, b + 2 * n + i], np.c_[b + i, b + 2 * n + i, b + 3 * n + i]]
    o = mesh("probes", np.concatenate(P), np.concatenate(F), np.concatenate(UV))
    def b(nt):
        d = nt.nodes.new("ShaderNodeBsdfDiffuse"); t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; nt.nodes.active = t; return d.outputs[0]
    o.data.materials.append(mat("probes", b))
    for k in ("visible_diffuse", "visible_glossy", "visible_transmission", "visible_shadow", "visible_volume_scatter"): setattr(o, k, False)
    return o


for STEP in STEPS:
    dst = f"{OUT}/{YEAR}_{STEP}.npy"
    if os.path.exists(dst) and "--redo" not in argv: print("have", dst); continue
    t0 = time.time(); kind = STEP.split("_")[1]; is_lm = STEP.startswith("lm")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    size = PX if is_lm else 512
    img = bpy.data.images.new("bake", size, size, float_buffer=True, is_data=True)
    sc, lmo = scene(img if is_lm else None); lights(sc, kind)
    o = lmo if is_lm else probes_object(img)
    if not is_lm: sc.cycles.samples = SAMPLES * 4
    t1 = time.time(); bake(sc, o, kind)
    a = np.empty(size * size * 4, "f4"); img.pixels.foreach_get(a); a = a.reshape(size, size, 4)
    np.save(dst, (a * math.pi).astype("f4")); print(f"STEP {YEAR} {STEP}: build {t1 - t0:.0f} s, bake {time.time() - t1:.0f} s, mean {a[..., :3].mean() * math.pi:.4f}", flush=True)
