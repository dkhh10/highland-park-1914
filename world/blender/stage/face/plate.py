"""The close picture of the man of the story, drawn in Cycles picture by picture with a clear ground (D630); tools/face_pack.ts puts the pictures into the film.
His place, his stance and the eye are those of the page at that moment (tools/face_dump.ts); only what a face does by itself is ours: breath, blink, a swallow, eyes and head that sink.
    Blender -b --factory-startup -t 4 -P world/blender/stage/face/plate.py -- --frames 45 --out build/face/still [--height 1080] [--samples 96] [--set key=value,...]"""
import bpy, sys, os, json, math, time
import numpy as np
from mathutils import Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, *[".."] * 4)); B_ = os.path.join(REPO, "build")
a_ = sys.argv[sys.argv.index("--") + 1:]; arg = lambda n, d: a_[a_.index("--" + n) + 1] if "--" + n in a_ else d
FPS = 30; OUT = os.path.join(REPO, arg("out", "build/face/still")); os.makedirs(OUT, exist_ok=True); fr = arg("frames", "45"); FR = range(*[int(x) + i for i, x in enumerate(fr.split("-"))]) if "-" in fr else [int(x) for x in fr.split(",")]
K = dict(key=1., fill=1., rim=1., sss=1., bump=1., exposure=-.55, only="", crop=1); K.update({p.split("=")[0]: (float(p.split("=")[1]) if p.split("=")[1].replace(".", "").replace("-", "").isdigit() else p.split("=")[1]) for p in arg("set", "").split(",") if p})
P = dict(np.load(B_ + "/face/prep.npz", allow_pickle=False)); DUMP = json.load(open(B_ + "/face/dump/frames.json")); POSE = DUMP[45]; rows = np.array(POSE["rows"]); nb = POSE["bones"]; BM = rows[:nb * 12].reshape(nb, 3, 4); AT = rows[nb * 12 + 40:nb * 12 + 43]; OFF = rows[nb * 12 + 44:nb * 12 + 47]; WC = np.r_[rows[nb * 12:nb * 12 + 32]]
HEAD = 7; O = AT + [0, 0, 0]; conv = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1).astype(np.float32)   # the hall is y up, Blender z up; his own place is the middle
sm = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

# ------------------------------------------------------------ what his face does, by the second of the scene
def act(t):
    lid = lambda t0, down, up: sm(t0, t0 + down, t) * (1 - sm(t0 + down + .03, t0 + down + .03 + up, t))
    blink = max(lid(.62, .10, .26), .97 * lid(2.13, .11, .34)); gulp = sm(1.22, 1.50, t) * (1 - sm(1.58, 1.98, t)); sink = sm(1.75, 2.75, t); br = .5 - .5 * math.cos(2 * math.pi * (t + .55) / 3.7)
    drift = lambda a, b, c: math.sin(a * t + b) * .6 + math.sin(a * 2.17 * t + c) * .4
    dart = .55 * sm(.66, .70, t) - .35 * sm(1.42, 1.45, t)   # the eyes jump, they do not swim
    return dict(blinkL=.30 + .16 * sink + (1 - .30 - .16 * sink) * blink * .98, blinkR=.27 + .16 * sink + (1 - .27 - .16 * sink) * blink, gx=-.16 + .05 * dart + .008 * drift(2.1, 1, 2), gy=.24 + .045 * dart + .17 * sm(2.16, 2.22, t) + .006 * drift(1.7, 0, 4), worry=.62 + .30 * sink + .05 * drift(1.1, 2, 0), gulp=gulp, breath=br,
                yaw=math.radians(1.0 * drift(.9, .5, 1.7) + 1.6 * sink), pitch=math.radians(3.5 + .5 * drift(1.3, 2.2, .4) - .9 * gulp + 3.4 * sink), roll=math.radians(2.2 + .35 * drift(.8, 3., 1.) + .8 * sink), press=.25 * gulp + .12 * sink)
def express(q):
    e = dict(eyeBlink_L=q["blinkL"] + .42 * max(0, q["gy"]), eyeBlink_R=q["blinkR"] + .42 * max(0, q["gy"]), worry=q["worry"], browDown_L=.06, browDown_R=.12, mouthFrown_L=.50 + .1 * q["press"], mouthFrown_R=.42, mouthPress_L=-.20 + q["press"], mouthPress_R=-.15 + q["press"], jawOpen=.045 - .05 * q["gulp"], mouthRollLower=.10 * q["gulp"], mouthShrugLower=.10 + .2 * q["gulp"], cheekSquint_L=-.05, cheekSquint_R=-.03)
    for s in "LR": e["eyeBlink_" + s] = min(1.02, e["eyeBlink_" + s])
    N = list(map(str, P["names"])); return sum(w * P["moves"][N.index(k)].astype(float) for k, w in e.items())

def rot(ax, a): x, y, z = ax; c, s = math.cos(a), math.sin(a); d = 1 - c; return np.array([[c + x * x * d, x * y * d - z * s, x * z * d + y * s], [y * x * d + z * s, c + y * y * d, y * z * d - x * s], [z * x * d - y * s, z * y * d + x * s, c + z * z * d]])
def bones(q):
    M = BM.copy(); J = P["head"] + OFF; c = BM[HEAD][:, :3] @ J + BM[HEAD][:, 3]; A = BM[HEAD][:, :3] / np.linalg.norm(BM[HEAD][:, :3], axis=0)
    for b, s in ((HEAD, 1.), (HEAD - 1, .45), (HEAD - 2, .15)):
        R = rot(A[:, 1], q["yaw"] * s) @ rot(A[:, 0], q["pitch"] * s) @ rot(A[:, 2], q["roll"] * s); M[b][:, :3] = R @ BM[b][:, :3]; M[b][:, 3] = R @ (BM[b][:, 3] - c) + c
    return M
skinned = lambda V, W, M: np.einsum("nb,bij,nj->ni", W, M[:, :, :3], V) + W @ M[:, :, 3]
def breath(V, q): s = .30 + .70 * (1 - sm(1.52, 1.64, V[:, 1])); return V + (np.array([.35, .9, .85]) * (.0050 * (q["breath"] - .5)))[None] * s[:, None]

# ------------------------------------------------------------ Blender side
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = "CYCLES"; S.world = bpy.data.worlds.new("w")
def mesh(name, V, F, uv=None, mat=None, sub=0, attrs=None, uv2=None):
    m = bpy.data.meshes.new(name); m.vertices.add(len(V)); m.vertices.foreach_set("co", conv(V).ravel()); n = len(F); m.loops.add(3 * n); m.loops.foreach_set("vertex_index", np.asarray(F, np.int32).ravel()); m.polygons.add(n); m.polygons.foreach_set("loop_start", np.arange(n, dtype=np.int32) * 3); m.update(calc_edges=True); m.shade_smooth()
    if uv is not None: l = m.uv_layers.new(name="uv"); l.data.foreach_set("uv", np.asarray(uv, np.float32)[np.asarray(F).ravel()].ravel())
    for k, v in (attrs or {}).items(): x = m.attributes.new(k, "FLOAT", "POINT"); x.data.foreach_set("value", np.asarray(v, np.float32))
    o = bpy.data.objects.new(name, m); S.collection.objects.link(o); m.materials.append(mat)
    if uv2 is not None: l = m.uv_layers.new(name="uv2"); l.data.foreach_set("uv", np.asarray(uv2, np.float32)[np.asarray(F).ravel()].ravel())
    if sub: d = o.modifiers.new("s", "SUBSURF"); d.levels = d.render_levels = sub; d.boundary_smooth = "PRESERVE_CORNERS"
    return o
def move(o, V): o.data.vertices.foreach_set("co", conv(V).ravel()); o.data.update()
def strands(name, Q, rad, mat):
    c = bpy.data.hair_curves.new(name); n, s = Q.shape[:2]; c.add_curves([s] * n); r = c.attributes.get("radius") or c.attributes.new("radius", "FLOAT", "POINT"); r.data.foreach_set("value", (np.asarray(rad)[:, None] * np.linspace(1, .25, s)[None]).astype(np.float32).ravel()); c.materials.append(mat); o = bpy.data.objects.new(name, c); S.collection.objects.link(o); comb(o, Q); return o
def comb(o, Q): o.data.attributes["position"].data.foreach_set("vector", conv(Q).ravel()); o.data.update_tag()

class Mat:
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.n("OutputMaterial")
    def n(s, kind, **kw):
        q = s.t.nodes.new("ShaderNode" + kind)
        for k, v in kw.items():
            if k in q.inputs and not hasattr(q, k): s.set(q.inputs[k], v)
            else: setattr(q, k, v)
        return q
    def set(s, sock, v):
        if hasattr(v, "is_output"): s.t.links.new(v, sock)
        elif hasattr(v, "outputs"): s.t.links.new(v.outputs[0], sock)
        else: sock.default_value = (*v, 1.) if isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == "RGBA" else v
    def on(s, node, **kw):
        for k, v in kw.items(): s.set(node.inputs[k.replace("_", " ")], v)
        return node
    def math(s, op, a, b=0., c=0.):
        q = s.n("Math", operation=op)
        for i, v in enumerate((a, b, c)): s.set(q.inputs[i], v)
        return q
    def mix(s, f, a, b, mode="MIX"):
        q = s.n("Mix", data_type="RGBA", blend_type=mode); s.set(q.inputs[0], f); s.set(q.inputs[6], a); s.set(q.inputs[7], b); return q.outputs[2]
    def img(s, path, vec=None, data=False, ext="REPEAT"):
        q = s.n("TexImage", interpolation="Cubic", extension=ext); q.image = bpy.data.images.load(path, check_existing=True); q.image.colorspace_settings.name = "Non-Color" if data else "sRGB"
        if vec is not None: s.set(q.inputs[0], vec)
        return q
    def uv(s, scale=(1, 1, 1), of="uv"): q = s.n("Mapping"); u = s.n("UVMap", uv_map=of); s.set(q.inputs[0], u); q.inputs["Scale"].default_value = scale; return q
    def noise(s, scale, detail=4., vec=None): q = s.n("TexNoise"); q.inputs["Scale"].default_value = scale; q.inputs["Detail"].default_value = detail; s.set(q.inputs["Vector"], vec or s.n("TexCoord").outputs["Object"]); return q
    def end(s, node): s.set(s.out.inputs[0], node); return s.m

def skin():
    m = Mat("skin"); u = m.uv((.5, 1, 1)); d = B_ + "/face/"; col = m.img(d + "skin_col.png", u); oil = m.img(d + "skin_oil.png", u, True); h = m.img(d + "skin_h.png", u, True); nz = m.noise(900, 3); fine = m.noise(2600, 2)
    bump = m.n("Bump", Strength=1.0, Distance=.0032 * K["bump"]); m.on(bump, Height=m.math("ADD", h, m.math("ADD", m.math("MULTIPLY", nz, .010), m.math("MULTIPLY", fine, .006)))); rough = m.math("SUBTRACT", m.math("ADD", .50, m.math("MULTIPLY", nz, .10)), m.math("MULTIPLY", oil, .20))
    sc = m.n("Attribute", attribute_name="scalp"); col = m.mix(m.math("MULTIPLY", sc.outputs["Fac"], .72), col, (.085, .058, .043)); b = m.n("BsdfPrincipled", subsurface_method="RANDOM_WALK_SKIN"); m.on(b, Base_Color=col, Roughness=rough, Normal=bump, IOR=1.4, Subsurface_Weight=1. if K["sss"] else 0., Subsurface_Radius=(1., .32, .14), Subsurface_Scale=.0032 * max(K["sss"], .01), Specular_IOR_Level=.42, Coat_Weight=m.math("MULTIPLY", oil, .22), Coat_Roughness=.27, Coat_IOR=1.35, Coat_Normal=bump); return m.end(b)
def hairs(name, melanin, red, rough, jitter=.25):
    m = Mat(name); b = m.n("BsdfHairPrincipled"); b.parametrization = "MELANIN"; r = m.n("HairInfo").outputs["Random"]; m.on(b, Melanin=m.math("ADD", melanin - jitter / 2, m.math("MULTIPLY", r, jitter)), Melanin_Redness=red, Roughness=rough, Radial_Roughness=.45, IOR=1.55, Random_Roughness=.2); return m.end(b)
def eye():
    n = 768; yy, xx = (np.mgrid[0:n, 0:n] + .5) / n * 24 - 12; r = np.hypot(xx, yy); an = np.arctan2(yy, xx); g = np.random.default_rng(5); ph = g.uniform(0, 6.28, 60); fq = g.integers(8, 90, 60); fib = sum(np.sin(fq[i] * an + ph[i] + .5 * np.sin(r * 2 + i)) for i in range(60)) / 8; sm_ = lambda a, b: sm(a, b, r)
    iris = np.array([.034, .019, .010]) * (1 + .38 * fib * sm_(2, 3.4))[..., None] * (1.5 - .55 * sm_(2.4, 5.2))[..., None] + np.array([.03, .016, .004]) * np.exp(-((r - 2.7) / .6) ** 2)[..., None]; iris *= (1 - .78 * sm_(4.7, 5.75))[..., None]; iris = iris * sm_(1.75, 2.05)[..., None]
    w = np.array([.33, .28, .24]) * (1 - sm_(7.5, 12)[..., None] * np.array([.22, .46, .50])); vein = np.zeros((n, n))
    for i in range(46):
        a0 = g.choice([0, np.pi]) + g.normal(0, .42); p = np.array([math.cos(a0), math.sin(a0)]) * 12.; d = -p / 12
        for k in range(int(g.uniform(40, 150))):
            d = d + g.normal(0, .22, 2); d /= np.linalg.norm(d); p = p + d * .06; i0, j0 = int((p[1] + 12) / 24 * n), int((p[0] + 12) / 24 * n)
            if 1 <= i0 < n - 1 and 1 <= j0 < n - 1: vein[i0 - 1:i0 + 1, j0 - 1:j0 + 1] = np.maximum(vein[i0 - 1:i0 + 1, j0 - 1:j0 + 1], .5 * (1 - k / 150))
    w = w * (1 - vein[..., None] * np.array([.18, .62, .60]) * sm_(6.4, 9)[..., None]); c = iris + (w - iris) * sm_(5.35, 6.25)[..., None]; im = bpy.data.images.new("eye", n, n, float_buffer=True); im.colorspace_settings.name = "Non-Color"; im.pixels.foreach_set(np.concatenate([c, np.ones((n, n, 1))], -1).astype(np.float32).ravel())
    m = Mat("eye"); t = m.n("TexImage", interpolation="Cubic", extension="EXTEND"); t.image = im; m.set(t.inputs[0], m.uv()); b = m.n("BsdfPrincipled"); m.on(b, Base_Color=t, Roughness=.35, Subsurface_Weight=.25, Subsurface_Radius=(1., .5, .3), Subsurface_Scale=.0016, Coat_Weight=1., Coat_Roughness=.035, Coat_IOR=1.376, Specular_IOR_Level=.3); return m.end(b)
def wet():
    m = Mat("wet"); g = m.n("BsdfGlass", Roughness=.03, IOR=1.33); t = m.n("BsdfTransparent"); x = m.n("MixShader"); lp = m.n("LightPath"); m.set(x.inputs[0], lp.outputs["Is Shadow Ray"]); m.set(x.inputs[1], g); m.set(x.inputs[2], t); return m.end(x)
FAB = os.path.join(REPO, "assets/stage/men/fabrics.webp")
def fabric(m, layer, tile, u, all_=False): # one square of the strip of fabrics as (colour b, normal xy); `u` in metres
    sep = m.n("SeparateXYZ"); m.set(sep.inputs[0], u); fx = m.math("FRACT", m.math("DIVIDE", sep.outputs[0], tile)); fy = m.math("FRACT", m.math("DIVIDE", sep.outputs[1], tile)); c = m.n("CombineXYZ"); m.set(c.inputs[0], fx); m.set(c.inputs[1], m.math("SUBTRACT", 1 - layer / 8, m.math("DIVIDE", m.math("ADD", m.math("MULTIPLY", fy, .994), .003), 8))); q = m.img(FAB, c, True); q.interpolation = "Linear"; s = m.n("SeparateColor"); m.set(s.inputs[0], q); return s.outputs if all_ else s.outputs[2]
def wool(name, colour, band=False):
    m = Mat(name); u = m.uv(); w = fabric(m, 1, .14, u); big = m.noise(9, 5); sp = m.noise(420, 3); base = m.mix(m.math("MULTIPLY", w, 1.), tuple(c * .30 for c in colour), tuple(c * 1.75 for c in colour)); base = m.mix(m.math("MULTIPLY", sm_node(m, sp,   .58, .70), .6), base, tuple(c * 2.2 + .01 for c in colour)); base = m.mix(m.math("MULTIPLY", sm_node(m, big, .48, .72), .45), base, (.050, .043, .035))
    bump = m.n("Bump", Strength=.9, Distance=.0006); m.on(bump, Height=m.math("ADD", w, m.math("MULTIPLY", m.noise(1500, 2), .25))); b2 = m.n("Bump", Strength=.35, Distance=.006); m.on(b2, Height=m.noise(13, 2), Normal=bump); b = m.n("BsdfPrincipled"); m.on(b, Base_Color=base, Roughness=.95, Sheen_Weight=.22, Sheen_Roughness=.5, Sheen_Tint=(.9, .87, .82), Specular_IOR_Level=.15, Normal=b2); return m.end(b)
def sm_node(m, v, a, b): q = m.n("MapRange", interpolation_type="SMOOTHSTEP"); m.set(q.inputs[0], v); q.inputs[1].default_value = a; q.inputs[2].default_value = b; return q.outputs[0]
def relief(m, x, y, k, uvm): # a normal map whose third number is something else
    c = m.n("CombineColor"); m.set(c.inputs[0], x); m.set(c.inputs[1], y); c.inputs[2].default_value = 1.; n = m.n("NormalMap", uv_map=uvm); m.set(n.inputs["Color"], c); n.inputs["Strength"].default_value = k; return n
def linen(colour):
    m = Mat("shirt"); u = m.uv(); w = fabric(m, 0, .16, u); big = m.noise(7, 5); mid = m.noise(38, 4); base = m.mix(w, tuple(c * .66 for c in colour), tuple(min(.8, c * 1.22) for c in colour)); d = B_ + "/men/cache/outfit_shirt_d_"; u2 = m.uv(of="uv2"); mac = m.n("SeparateColor"); m.set(mac.inputs[0], m.img(d + "mac.png", u2, True)); mac2 = m.n("SeparateColor"); m.set(mac2.inputs[0], m.img(d + "mac2.png", u2, True)); shade = m.math("MULTIPLY", mac2.outputs[1], 2.); base = m.mix(1., base, shade, "MULTIPLY")
    grime = m.math("MULTIPLY", sm_node(m, m.math("ADD", m.math("MULTIPLY", mac.outputs[2], .8), m.math("ADD", m.math("MULTIPLY", big, .5), m.math("MULTIPLY", mid, .25))), .55, 1.05), .62); base = m.mix(grime, base, (.17, .145, .112)); at = m.n("Attribute", attribute_name="sweat"); base = m.mix(m.math("MULTIPLY", at.outputs["Fac"], .45), base, (.26, .225, .17))
    cr = fabric(m, 7, .5, u, True); n1 = relief(m, mac.outputs[0], m.math("SUBTRACT", 1., mac.outputs[1]), 2.2 * K["bump"], "uv2"); n2 = relief(m, cr[0], cr[1], 1.1 * K["bump"], "uv"); add = m.n("VectorMath", operation="ADD"); m.set(add.inputs[0], n1); m.set(add.inputs[1], n2); nn = m.n("VectorMath", operation="NORMALIZE"); m.set(nn.inputs[0], add)
    bump = m.n("Bump", Strength=.8, Distance=.0005); m.on(bump, Height=w, Normal=nn); b = m.n("BsdfPrincipled"); m.on(b, Base_Color=base, Roughness=.9, Sheen_Weight=.10, Specular_IOR_Level=.15, Normal=bump); tr = m.n("BsdfTranslucent"); m.on(tr, Color=base, Normal=bump); x = m.n("MixShader"); m.set(x.inputs[0], .12); m.set(x.inputs[1], b); m.set(x.inputs[2], tr); return m.end(x)
def knit():
    m = Mat("knit"); w = m.n("TexWave", wave_type="BANDS", bands_direction="X"); w.inputs["Scale"].default_value = 210; w.inputs["Distortion"].default_value = .6; m.set(w.inputs["Vector"], m.n("TexCoord").outputs["Object"]); h = m.n("Attribute", attribute_name="hem"); seam = sm_node(m, m.math("ABSOLUTE", m.math("ADD", h.outputs["Fac"], .011)), .0016, .0004); base = m.mix(m.noise(30, 5), (.30, .265, .21), (.21, .18, .14)); base = m.mix(m.math("MULTIPLY", seam, .55), base, (.10, .08, .06)); bump = m.n("Bump", Strength=.6, Distance=.0008); m.on(bump, Height=m.math("SUBTRACT", m.math("MULTIPLY", w, .5), seam)); b = m.n("BsdfPrincipled"); m.on(b, Base_Color=base, Roughness=.95, Sheen_Weight=.2, Specular_IOR_Level=.1, Normal=bump, Alpha=m.math("LESS_THAN", h.outputs["Fac"], 0.)); return m.end(b)
def plain(name, colour, rough, spec=.5): m = Mat(name); b = m.n("BsdfPrincipled"); m.on(b, Base_Color=colour, Roughness=rough, Specular_IOR_Level=spec); return m.end(b)

# ------------------------------------------------------------ the man
X0 = P["X"].astype(float); n0 = 14062; F = P["F"]; L = P["lm"]; W = np.pad(P["W"], ((0, 0), (0, nb - P["W"].shape[1]))); nrm0 = np.zeros((n0, 3)); tri = X0[F]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); [np.add.at(nrm0, F[:, k], fn) for k in range(3)]; nrm0 /= np.maximum(np.linalg.norm(nrm0, axis=1), 1e-12)[:, None]
chin = L[8]; adam = np.array([0, chin[1] - .050, 0]); front = sm(.030, .060, X0[:n0, 2] - P["neck"][2])
def rest(q):
    X = X0 + express(q); V = X[:n0]; V -= nrm0 * P["back"][:, None]; y = adam[1] + .013 * q["gulp"]; V += np.array([0, .15, 1.])[None] * (.0034 * np.exp(-((V[:, 0] / .0095) ** 2 + ((V[:, 1] - y) / .0125) ** 2)) * front)[:, None]; X[:n0] = V
    for s, c, a, b in (("L", P["eyeL"], 21451, 23021), ("R", P["eyeR"], 23021, 24591)):
        gy = q["gy"] - .02; R = rot((0, 1, 0), q["gx"]) @ rot((1, 0, 0), gy); k = np.array([c[0], c[1], X0[a:a + 770, 2].min() + .0118]); X[a:b] = (X0[a:b] - k) @ R.T + k
    return X
only = str(K["only"]); MS = skin(); ME = eye(); MW = wet(); MB = hairs("beard", .80, .35, .34, .30); MH = hairs("hair", .97, .12, .30, .06); MD = hairs("down", .12, .4, .4, .1); obj = {}
def pose(t, first=False):
    q = act(t); M = bones(q); X = rest(q); w = np.zeros((1, nb)); V = X[:n0] + OFF; V = under(breath(skinned(V, W, M), q), breath(SV, q)); rig = lambda Y: breath(skinned(Y + OFF, np.tile(np.eye(nb)[HEAD], (len(Y), 1)), M), q)
    if first: obj["skin"] = mesh("skin", V, F[P["shown"]], P["uv"][:n0], MS, 1, dict(scalp=P["scalp"]))
    else: move(obj["skin"], V)
    n_ = np.zeros((n0, 3)); T = V[F]; fn_ = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); [np.add.at(n_, F[:, k], fn_) for k in range(3)]; n_ /= np.maximum(np.linalg.norm(n_, axis=1), 1e-12)[:, None]; vf = F[P["shown"] & (P["vest"][F].min(1) < .003)]; Y = V + n_ * .0032   # the knitted undershirt, buttoned under the open shirt
    if first: obj["vest"] = mesh("vest", Y, vf, P["uv"][:n0], knit(), 1, dict(hem=P["vest"]))
    else: move(obj["vest"], Y)
    for s, a, b in (("L", 21451, 22221), ("R", 23021, 23791)):
        f = P["part_sclera" + s] - a; Y = rig(X[a:b])
        if first: E_ = X0[a:b]; c = np.array([(E_[:, 0].max() + E_[:, 0].min()) / 2, (E_[:, 1].max() + E_[:, 1].min()) / 2, E_[:, 2].min() + .0118]); e = (E_ - c)[:, :2] / .024 + .5; e[E_[:, 2] < c[2]] = .0; obj["eye" + s] = mesh("eye" + s, Y, f, e, ME, 1)
        else: move(obj["eye" + s], Y)
    a, b = 24591, 24999; Y = rig(X[a:b]); obj["tear"] = mesh("tear", Y, P["part_tear"] - a, None, MW) if first else (move(obj["tear"], Y), obj["tear"])[1]
    for c, mt in (("cap", "cap"), ("capband", "band"), ("peak", "cap"), ("capbtn", "cap")):
        Y = rig(tip(P[c + "_V"]))
        if first: obj[c] = mesh(c, Y, P[c + "_F"], P[c + "_uv"], MC if mt == "cap" else plain("band", (.03, .02, .014), .5), 1 if c == "cap" else 0)
        else: move(obj[c], Y)
    # single hairs go with the triangle they stand on
    fr_ = lambda T: (lambda e1, n_: (lambda u, v: np.stack([u, np.cross(v, u), v], 1))(e1 / np.linalg.norm(e1, axis=1)[:, None], n_ / np.linalg.norm(n_, axis=1)[:, None]))(T[:, 1] - T[:, 0], np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]))
    for h, mt in (("beard", MB), ("down", MD), ("brow", MH), ("lash", MH), ("hair", MH)):
        T = V[F[P[h + "_t"]]]; r = np.einsum("nk,nkj->nj", P[h + "_w"], T); A = fr_(T)
        if h not in LOCAL: T0 = X0[F[P[h + "_t"]]]; LOCAL[h] = np.einsum("nij,nsj->nsi", fr_(T0), P[h + "_Q"] - np.einsum("nk,nkj->nj", P[h + "_w"], T0)[:, None])
        Q = r[:, None] + np.einsum("nij,nsi->nsj", A, LOCAL[h])
        if first: obj[h] = strands(h, Q, P[h + "_rad"], mt)
        else: comb(obj[h], Q)
    C = rig(tip(P["cap_V"])) ; T = np.concatenate([C[P["cap_F"]], rig(tip(P["peak_V"]))[P["peak_F"]]]); r = np.einsum("nk,nkj->nj", FZ[1], T[FZ[0]]); A = fr_(T[FZ[0]]); Q = r[:, None] + np.einsum("nij,nsi->nsj", A, FZ[2])
    if first: obj["fuzz"] = strands("fuzz", Q, np.full(len(Q), .000016), plain("fuzz", (.060, .056, .052), .8, .2))
    else: comb(obj["fuzz"], Q)
    Y = breath(SV, q)
    for k, (i, f) in SH.items():
        if first: obj[k] = mesh(k, Y[i], f, SU[i], MT if k in ("shirt", "collar") else plain("arm", (.33, .19, .13), .5) if k == "arm" else plain("btn", (.10, .075, .05), .35), 1 if k in ("shirt", "collar") else 0, dict(sweat=SW[i]), SU2[i] * [1, -1] + [0, 1])
        else: move(obj[k], Y[i])
from mathutils.bvhtree import BVHTree
def under(V, Y):
    # where the shirt lies over him his skin stays 3 mm behind the cloth; only the open throat is free
    f = np.concatenate([f + 0 * i[0] if False else i[f] for k, (i, f) in SH.items() if k in ("shirt", "collar")]); t = BVHTree.FromPolygons(Y.tolist(), f.tolist()); i_ = np.where(P["X"][:n0, 1] < P["neck"][1] + .045)[0]; d = np.zeros((n0, 3))
    for i in i_:
        c_, n_, k, r = t.find_nearest(V[i].tolist(), .022)
        if c_ is None: continue
        n_ = np.array(n_); out_ = np.array([V[i][0] - AXIS[0], .0, V[i][2] - AXIS[1]]); n_ = n_ if n_ @ out_ > 0 else -n_; h = (V[i] - np.array(c_)) @ n_; lat = np.linalg.norm(V[i] - np.array(c_) - h * n_)
        if h > -.0055 and lat < .004: d[i] = -n_ * (h + .0055)
    deep = d.copy()
    for _ in range(8):   # no single point stands out: the push goes over into the free throat
        a = np.zeros((n0, 3)); m = np.zeros(n0); [(np.add.at(a, F[:, p_], d[F[:, q_]]), np.add.at(m, F[:, p_], 1)) for p_ in range(3) for q_ in range(3) if p_ != q_]; d = a / np.maximum(m, 1)[:, None]; d = np.where(np.linalg.norm(deep, axis=1)[:, None] > np.linalg.norm(d, axis=1)[:, None], .5 * deep + .5 * d, d)
    V = V + d
    return V
tip = lambda V: (V - CC) @ rot((1, 0, 0), math.radians(-5.)).T + CC + [0, .002, -.001]; CC = np.array([0, P['lm'][0][1] + .05, 0.]); CC[2] = P['cap_V'][:, 2].mean()
LOCAL = {}; MC = wool("cap", (.040, .038, .038)); g = np.random.default_rng(3)
_T = np.concatenate([tip(P["cap_V"])[P["cap_F"]], tip(P["peak_V"])[P["peak_F"]]]); _ar = np.linalg.norm(np.cross(_T[:, 1] - _T[:, 0], _T[:, 2] - _T[:, 0]), axis=1); nf = 60000; _b = g.dirichlet((1, 1, 1), nf); _u = np.linspace(0, 1, 3)[None, :, None]; _d = np.stack([g.normal(size=nf) * .9, g.normal(size=nf) * .9, g.uniform(.15, .9, nf)], 1); FZ = (g.choice(len(_T), nf, p=_ar / _ar.sum()), _b, _d[:, None] * _u * g.uniform(.0006, .0020, nf)[:, None, None])
J_ = json.load(open(B_ + "/men/raw/part_shirt_d.json")); raw = open(B_ + "/men/raw/part_shirt_d.bin", "rb").read(); rd = lambda k: (lambda o, ty, sh: np.frombuffer(raw, "<" + ty, int(np.prod(sh)), o).reshape(sh))(*J_["files"][k]); SP = rd("pos").astype(float).copy(); nd = J_["nd"]; SP[:nd] += np.einsum("k,kij->ij", WC, rd("bp").astype(float)); wi, ww = rd("wi"), rd("ww"); Ws = np.zeros((len(SP), nb)); [np.add.at(Ws, (np.arange(len(SP)), wi[:, k]), ww[:, k]) for k in range(4)]; SV = skinned(SP, Ws, BM); SU = rd("uv").astype(float); pt = rd("part"); ix = rd("idx"); AXIS = (skinned(P['neck'][None] + OFF, np.tile(np.eye(nb)[5], (1, 1)), BM)[0])[[0, 2]]; SU2 = rd('uv2').astype(float); SH = {}; SW = np.clip(1 - np.abs(SP[:, 1] - 1.50) / .07, 0, 1) * np.clip(1.25 - np.hypot(SP[:, 0], SP[:, 2]) / .12, 0, 1)
for i, k in enumerate(J_["parts"]):
    if k not in ("shirt", "collar", "button", "arm"): continue
    f = ix[pt[ix[:, 0]] == i]; u = np.unique(f); mp = np.full(len(SP), -1); mp[u] = np.arange(len(u)); SH[k if k not in SH else k + str(i)] = (u, mp[f])
MT = linen((.60, .55, .465)); pose(FR[0] / FPS, True)

# ------------------------------------------------------------ light: the long windows of the hall, which look east, on his left; the sky alone at this hour. Floor and far side give a little back
c = np.array(POSE["cam"]).reshape(4, 4).T; E0 = c[:3, 3] - O; cv = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]]); m4 = np.eye(4); m4[:3, :3] = cv @ c[:3, :3]; m4[:3, 3] = cv @ E0; cam = bpy.data.cameras.new("cam"); oc = bpy.data.objects.new("cam", cam); S.collection.objects.link(oc); oc.matrix_world = Matrix(m4.tolist()); S.camera = oc; cam.sensor_fit = "VERTICAL"; cam.angle = math.radians(POSE["fov"]); cam.clip_start = .05; cam.shift_y = .04 * 9 / 16   # the whole cap in the picture
S.world.use_nodes = True; bg = S.world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.50, .47, .43, 1); bg.inputs[1].default_value =   .060 * K["fill"]
def area(name, loc, look, size, watt, colour, spread=180.):
    l = bpy.data.lights.new(name, "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = size; l.energy = watt; l.color = colour; l.spread = math.radians(spread); o = bpy.data.objects.new(name, l); S.collection.objects.link(o); d = Matrix(np.eye(3).tolist()); v = np.array(look, float) - loc; v /= np.linalg.norm(v); z = -v; x = np.cross((0, 0, 1.), z); x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-3 else np.array([1., 0, 0]); y = np.cross(z, x); M4 = np.eye(4); M4[:3, 0], M4[:3, 1], M4[:3, 2], M4[:3, 3] = x, y, z, loc; o.matrix_world = Matrix(M4.tolist()); o.visible_camera = False; return o
for i, zz in enumerate((-5.4, -2.7, 0, 2.7, 5.4)):   # bays of the window wall, the piers between them stay dark; seen as such in his eyes
    area(f"win{i}", (3.4, zz, 2.45), (0, zz * .6, 1.5), (2.1, 2.5), (38, 64, 150, 170, 110)[i] * K["key"], (.90, .955, 1.))
area("floor", (1.2, .3, .02), (1.2, .3, 1), (3, 5), 5.5 * K["fill"], (1., .90, .76)); area("far", (-4.5, 3.2, 2.9), (0, 0, 1.6), (5, 2.4), 9 * K["rim"], (.95, .97, 1.))

# ------------------------------------------------------------ picture
H = int(arg("height", "1080")); S.render.resolution_x, S.render.resolution_y = H * 16 // 9, H; S.render.film_transparent = True; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"; S.render.image_settings.compression = 20
box = [float(x) for x in arg("box", "0.12,0.80").split(",")]; S.render.use_border = True; S.render.use_crop_to_border = bool(K["crop"]); S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = box[0], box[1], 0, 1
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = K["exposure"]
cy = S.cycles; cy.samples = int(arg("samples", "96")); cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; cy.denoising_use_gpu = True; cy.max_bounces = 8; cy.transparent_max_bounces = 8; cy.sample_clamp_indirect = 4; S.cycles_curves.shape = "RIBBONS"; S.render.use_persistent_data = True; cy.seed = 7
pr = bpy.context.preferences.addons["cycles"].preferences if "cycles" in bpy.context.preferences.addons else None
if pr and arg("device", "GPU") == "GPU":
    pr.compute_device_type = "METAL"; pr.get_devices(); [setattr(d, "use", d.type == "METAL") for d in pr.devices]; cy.device = "GPU"
json.dump(dict(box=box, fov=POSE["fov"], height=H, fps=FPS, of=[int(x) for x in FR]), open(OUT + "/plate.json", "w"))
for i in FR:
    f = f"{OUT}/{i:03d}.png"
    if os.path.exists(f) and "--again" not in a_ and len(FR) > 3: continue
    t0 = time.time(); pose(i / FPS); S.render.filepath = f; bpy.ops.render.render(write_still=True); print(f"picture {i}: {time.time() - t0:.1f} s", flush=True)
