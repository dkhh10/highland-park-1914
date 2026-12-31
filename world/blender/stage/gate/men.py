"""Men in winter coats for the crowd at the gate (world/stage/gate), from the posed men of tools/gate/pose.ts.

  tools/gpu_lock.sh gate-men blender -t 4 -b -P world/blender/stage/gate/men.py [-- m0 m3] [--sheet out.png]
  ... -- --near [n0 n3] [--sheet out.png]   the men before the eye (tools/gate/near.json): one fine level, faces and hands as the crowd file has them, collar and folds of their own

The coat is no cloth simulation: sleeves and jacket of the posed man, thickened, joined with a shell that hangs from his shoulders to the hem,
made one skin (voxel remesh), smoothed and thinned. Cut, lengths and thickness of cloth are estimates by eye. Axes: x left, y up, z ahead (m).
"""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../.."))
A = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
NEAR = "--near" in A
POSE, OUT = REPO + "/build/gate/pose" + ("_near" if NEAR else ""), REPO + "/build/gate/raw" + ("_near" if NEAR else "")
os.makedirs(OUT, exist_ok=True)
SHEET = A[A.index("--sheet") + 1] if "--sheet" in A else None
ONLY = [a for a in A if a[0] in "mn"]
# materials of the crowd file (crowdMaterial.ts) and of this scene
HEAD, ARM, EYE, SHIRT, TROUSERS, VEST, VBACK, APRON, WEB, LEATHER, SOLE, HAIR, METAL, BUTTON, STEEL, LACE, CAP, BROW = range(18)
COAT, LEGS, BOOT, SKIN, HAIRS, HAT, HAND, SCARF, EYES, DARK = range(10)
# triangles of coat, legs, boots, head, headwear, hair, hands, scarf in each level
LODS = [dict(coat=4200, legs=700, boot=500, skin=2600, hat=1100, hair=900, hand=500, scarf=500, eye=200, trim=1),
        dict(coat=1100, legs=160, boot=100, skin=520, hat=260, hair=150, hand=60, scarf=100, eye=0, trim=0),
        dict(coat=260, legs=40, boot=20, skin=80, hat=70, hair=20, hand=0, scarf=24, eye=0, trim=0),
        dict(coat=66, legs=12, boot=0, skin=18, hat=20, hair=0, hand=0, scarf=0, eye=0, trim=0)]
if NEAR: LODS = [dict(coat=15000, legs=1500, boot=900, skin=1, hat=9000, hair=1, hand=1, scarf=2400, eye=1, trim=1)]
STEPS = 96 if NEAR else 48


def mesh(v, f, uv=None):
    me = bpy.data.meshes.new("m"); me.from_pydata(np.asarray(v, float).tolist(), [], np.asarray(f, int).tolist())
    if uv is not None:
        l = me.uv_layers.new(name="uv"); idx = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", idx); l.data.foreach_set("uv", np.asarray(uv, "f4")[idx].ravel())
    o = bpy.data.objects.new("m", me); bpy.context.scene.collection.objects.link(o); return o


def run(o, *mods):
    for kind, kw in mods:
        m = o.modifiers.new("x", kind)
        for k, v in kw.items(): setattr(m, k, v)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return me


def arrays(me):
    me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", v); n = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("normal", n)
    t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get("vertices", t); uv = np.full((len(me.vertices), 2), -1, "f4")
    if me.uv_layers:
        l = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", l); u = np.empty(len(me.loops) * 2, "f4"); me.uv_layers[0].data.foreach_get("uv", u); uv[l] = u.reshape(-1, 2)
    return v.reshape(-1, 3), n.reshape(-1, 3), t.reshape(-1, 3), uv


def thin(v, f, uv, count):
    """The same surface in about so many triangles; points doubled along a seam of the maps are joined first, or the seam opens."""
    if not len(f) or not count: return None
    o = mesh(v, f, uv); mods = [("WELD", dict(merge_threshold=1e-4))]
    if len(f) > count: mods.append(("DECIMATE", dict(ratio=count / len(f), use_collapse_triangulate=True)))
    return arrays(run(o, *mods))


def pick(P, F, M, which):
    k = np.isin(M[F[:, 0]], which); f = F[k]; u, i = np.unique(f, return_inverse=True); return u, i.reshape(-1, 3)


def loft(rings, close=True):
    n = rings[0].shape[0]; v = np.concatenate(rings); f = []
    for r in range(len(rings) - 1):
        for i in range(n):
            a, b = r * n + i, r * n + (i + 1) % n; f += [[a, b, b + n], [a, b + n, a + n]]
    if close:
        for r, s in ((0, -1), (len(rings) - 1, 1)):
            c = len(v); v = np.vstack([v, rings[r].mean(0)])
            for i in range(n):
                a, b = r * n + i, r * n + (i + 1) % n; f.append([c, b, a] if s < 0 else [c, a, b])
    return v, np.array(f)


def shell(P, arm, hem, top, seed, long_):
    """The coat as it hangs: seen from above, how far trunk and legs reach in every direction, never much less than what hangs above."""
    th = np.arange(STEPS) / STEPS * 2 * math.pi; d = np.stack([np.sin(th), np.cos(th)], 1); rings = []; last = None; body = P[~arm]
    hip = body[(body[:, 1] > 0.92) & (body[:, 1] < 1.0)]; c0 = (hip.max(0) + hip.min(0)) / 2
    ys = np.arange(top, hem - 1e-6, -0.02)
    for y in ys:
        s = body[abs(body[:, 1] - y) < 0.018]
        if len(s) < 6: r = last
        else:
            q = s[:, [0, 2]] - c0[[0, 2]]; pr = q @ d.T; r = pr.max(0)   # the convex outline, as its support in each direction
            near = np.abs(((np.arctan2(q[:, 0], q[:, 1])[:, None] - th + math.pi) % (2 * math.pi)) - math.pi) < 0.2; own = np.where(near, np.hypot(q[:, 0], q[:, 1])[:, None], 0).max(0); r = own * 0.55 + np.minimum(r, own + 0.05) * 0.45 if y > 0.95 else np.maximum(own, r * 0.96)
        r = np.maximum(r, 0.03)
        for _ in range(3): r = 0.25 * np.roll(r, 1) + 0.5 * r + 0.25 * np.roll(r, -1)
        if last is not None: r = np.maximum(r, last * (0.985 if y < 1.05 else 0.93)) if y < 1.25 else r
        last = r; g = max(0.0, min(1.0, (1.0 - y) / 0.5)); fold = np.array([noise.noise(Vector((math.sin(a) * 1.7 + seed * 3.1, math.cos(a) * 1.7, 2.5 * y))) for a in th]) * 0.5 + 0.5 * np.sin(th * 7 + seed + 1.2 * np.sin(th * 2 + seed))
        out = r + (0.012 if y > 1.0 else 0.018) + g * (0.035 + 0.022 * fold) * (1 if long_ else 0.4)
        if long_: back = np.exp(-((((th - math.pi + math.pi) % (2 * math.pi)) - math.pi) / 0.05) ** 2); out = out - 0.03 * np.roll(back, 0)[::1] * 0
        rings.append(np.stack([c0[0] + d[:, 0] * out, np.full(STEPS, y), c0[2] + d[:, 1] * out], 1))
    return loft(rings), c0


def ring(c, r0, r1, h, y, open_, tilt, thick):
    """A collar turned up, or a scarf: a band round the neck, open in front by so many radians."""
    a = np.linspace(open_ / 2, 2 * math.pi - open_ / 2, 28); lines = []
    for o, k in ((thick, 0), (thick, 1), (0, 1), (0, 0)):
        r = r0 + (r1 - r0) * k + o; yy = y + h * k + tilt * np.cos(a) * -1
        lines.append(np.stack([c[0] + np.sin(a) * r, yy, c[2] + np.cos(a) * r * 1.08], 1))
    v = np.concatenate(lines); n = len(a); f = []
    for r in range(4):
        for i in range(n - 1):
            p, q = r * n + i, r * n + i + 1; s = ((r + 1) % 4) * n; f += [[p, q, s + i + 1], [p, s + i + 1, s + i]]
    f += [[0, n, 2 * n], [0, 2 * n, 3 * n], [n - 1, 3 * n - 1, 2 * n - 1], [n - 1, 4 * n - 1, 3 * n - 1]]; return v, np.array(f)


def collar(c, r, h, y, seed, open_, tight=0.0):
    """A collar turned up against the wind: high behind, its points falling outwards in front, the edge rounded and not quite even; or a scarf (tight): a roll wound round the neck."""
    n, rows = 56, 9; a = np.linspace(open_ / 2, 2 * math.pi - open_ / 2, n) if open_ else np.arange(n) / n * 2 * math.pi; ahead = 0.5 + 0.5 * np.cos(a); end = np.exp(-((np.minimum(a, 2 * math.pi - a) - open_ / 2) / 0.22) ** 2) if open_ else 0 * a
    wob = np.array([noise.noise(Vector((math.sin(q) * 2 + seed * 5.3, math.cos(q) * 2, seed))) for q in a]); V = []
    for i in range(rows):
        k = i / (rows - 1)
        if tight: b = math.pi * (k - 0.5) * 1.02; rr = r + 0.012 + 0.020 * math.cos(b) + 0.006 * wob; yy = y + h * (0.5 + 0.5 * math.sin(b)) + 0.010 * wob * k - 0.012 * ahead + 0.004 * np.sin(a * 9 + 5 * k + seed)
        else: rr = r + 0.010 + 0.022 * (1 - k) ** 2 + ahead * (0.030 * k ** 2 + 0.018) + end * 0.022 * k + 0.008 * wob * k; yy = y - 0.030 * ahead + h * (1 - 0.42 * ahead) * k * (1 - 0.30 * end * k) + 0.010 * wob * k
        V.append(np.stack([c[0] + np.sin(a) * rr, yy, c[2] + np.cos(a) * rr * 1.10], 1))
    f = []
    for i in range(rows - 1):
        for j in range(n if not open_ else n - 1): p, q = i * n + j, i * n + (j + 1) % n; f += [[p, q, q + n], [p, q + n, p + n]]
    o = mesh(np.concatenate(V), np.array(f)); v, nn, t, _ = arrays(run(o, ("SOLIDIFY", dict(thickness=0.009 if not tight else 0.012, offset=0.0)), ("BEVEL", dict(width=0.003, segments=2)), ("SUBSURF", dict(levels=1)))); return v, t


def lathe(profile, c, squash, n=40, roll=0.0, dent=0.0):
    a = np.arange(n) / n * 2 * math.pi; rings = []
    for r, y in profile:
        x, z = np.sin(a) * r * squash, np.cos(a) * r; yy = y + roll * (np.abs(np.sin(a)) ** 2) * max(0, (r - 0.1) / 0.05) - (dent * np.exp(-(x / 0.03) ** 2) * (1 if r < 0.075 and y > 0.09 else 0)); rings.append(np.stack([c[0] + x, c[1] + yy, c[2] + z], 1))
    v, f = loft(rings, False); return v, f


HATS = {  # radius, height over the brow (m): crown from the brim up; estimates by eye after photographs of the time
    "derby": dict(p=[(.146, .012), (.150, .008), (.132, .001), (.106, .0), (.103, .02), (.101, .045), (.095, .075), (.082, .100), (.060, .117), (.032, .126), (.002, .128)], roll=.016, dent=0),
    "soft": dict(p=[(.158, .002), (.160, -.002), (.130, .0), (.106, .0), (.104, .025), (.102, .05), (.097, .08), (.088, .104), (.072, .115), (.045, .116), (.002, .115)], roll=.008, dent=.028)}


def make(name):
    j = json.load(open(f"{POSE}/{name}.json")); raw = open(f"{POSE}/{name}.bin", "rb").read(); g = lambda k: np.frombuffer(raw, {"f4": "<f4", "u4": "<u4", "u1": "u1"}[j["files"][k][0]], j["files"][k][2], j["files"][k][1])
    P, F, M, UV, W = g("o.pos").reshape(-1, 3), g("o.idx").reshape(-1, 3), g("o.mat"), g("o.uv").reshape(-1, 2), g("o.arm") / 255; HP, HF, HM, HU = g("h.pos").reshape(-1, 3), g("h.idx").reshape(-1, 3), g("h.mat"), g("h.uv").reshape(-1, 2)
    seed = int(name[1:]); long_ = j["coat"] == "long"; hem = 0.44 + 0.05 * ((seed * 0.37) % 1) if long_ else 0.80; parts = {}
    face = HP[HM == HEAD]; low = face[:, 1].min(); neck = face[(face[:, 1] > low + 0.04) & (face[:, 1] < low + 0.09)]; nc = (neck.max(0) + neck.min(0)) / 2; nr = (neck[:, 0].max() - neck[:, 0].min()) / 2
    cloth = [SHIRT, VEST, VBACK, APRON]; u, f = pick(P, F, M, cloth); top = low + 0.055
    near = NEAR and dict(o=(g("o.nrm").reshape(-1, 4), None), h=(g("h.nrm").reshape(-1, 4), g("h.ways").reshape(-1, 12))); given = {}
    # sleeves and jacket, thickened outwards
    o = mesh(P[u], f); a = run(o, ("WELD", dict(merge_threshold=1e-3)), ("SOLIDIFY", dict(thickness=0.013 if NEAR else 0.016, offset=1.0, use_even_offset=False)))
    (sv, sf), c0 = shell(P, W > 0.25, hem, top - 0.03, seed, long_)
    keep = [arrays(a)[0], sv]; faces = [arrays(a)[2], sf + len(keep[0])]
    if j.get("arms") in ("pocket", "rail1"):  # the hands are in the pockets: the cloth bulges over them
        for s in (0, 1) if j["arms"] == "pocket" else (0,):
            h = P[(M == ARM) & (W > 0.9) & ((P[:, 0] > c0[0]) == (s == 0))]; h = h[h[:, 1] < h[:, 1].min() + 0.13]; m = h.mean(0); bv, bf = lathe([(.002, -.075), (.03, -.065), (.05, -.02), (.052, .04), (.042, .085), (.002, .095)], (m[0] * 0.95 + c0[0] * 0.05, m[1] + 0.02, m[2]), 0.55, 16); faces.append(bf + sum(map(len, keep))); keep.append(bv)
    o = mesh(np.concatenate(keep), np.concatenate(faces)); me = run(o, ("REMESH", dict(mode="VOXEL", voxel_size=0.0062 if NEAR else 0.0105)), ("SMOOTH", dict(factor=0.5, iterations=4 if NEAR else 5))); cv, cn, cf, _ = arrays(me)
    # what lies inside is never seen: only the outer skin stays
    o = bpy.data.objects.new("c", me); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.separate(type="LOOSE"); bpy.ops.object.mode_set(mode="OBJECT")
    big = max(bpy.context.selected_objects, key=lambda q: max(q.dimensions)); cv, cn, cf, _ = arrays(big.data); [bpy.data.objects.remove(q) for q in list(bpy.context.selected_objects)]
    parts["coat"] = (cv, cf, None, COAT)
    tree = BVHTree.FromPolygons(cv.tolist(), cf.tolist())
    if NEAR:
        parts["collar"] = (*collar(nc, nr + 0.014, 0.128, low + 0.048, seed, 1.0 if "scarf" not in j else 0.8), None, COAT)
        if "scarf" in j: parts["scarf"] = (*collar(nc, nr + 0.002, 0.070, low + 0.050, seed + 9, 0, 1.0), None, SCARF)
    else: v, f = ring(nc, nr + 0.026, nr + 0.034, 0.095, low + 0.05, 1.05 if "scarf" not in j else 0.75, -0.012, 0.016); parts["collar"] = (v, f, None, COAT)
    if "scarf" in j and not NEAR: v, f = ring(nc, nr + 0.010, nr + 0.012, 0.075, low + 0.045, 0.02, 0.006, 0.016); parts["scarf"] = (v, f, None, SCARF)
    u, f = pick(P, F, M, [TROUSERS]); k = P[u][f][:, :, 1].min(1) < hem + 0.05; parts["legs"] = (P[u], f[k], None, LEGS)
    u, f = pick(P, F, M, [LEATHER, SOLE, LACE]); k = P[u][f][:, :, 1].max(1) < 0.4; parts["boot"] = (P[u], f[k], None, BOOT)
    if j.get("arms") != "pocket": u, f = pick(P, F, M, [ARM]); parts["hand"] = (P[u], f, None, HAND); given["hand"] = ("o", u)
    u, f = pick(HP, HF, HM, [HEAD]); parts["skin"] = (HP[u], f, HU[u], SKIN); given["skin"] = ("h", u)
    u, f = pick(HP, HF, HM, [EYE]); parts["eye"] = (HP[u], f, HU[u] if NEAR else None, EYES); given["eye"] = ("h", u)
    u, f = pick(HP, HF, HM, [HAIR, BROW]); parts["hair"] = (HP[u], f, None, HAIRS); given["hair"] = ("h", u)
    if "hat" in j:  # over the hair, a little down on the brow
        top_ = np.concatenate([face, HP[HM == HAIR]]); crown = top_[:, 1].max(); s = top_[abs(top_[:, 1] - (crown - 0.10)) < 0.015]; c = (s.max(0) + s.min(0)) / 2; w = (s[:, 0].max() - s[:, 0].min()) / 2; dpt = (s[:, 2].max() - s[:, 2].min()) / 2; H = HATS[j["hat"]]; k = (dpt + 0.004) / 0.103
        v, f = lathe([(r * k, y) for r, y in H["p"]], (c[0], crown - (0.124 if NEAR else 0.108), c[2]), min(1, (w + 0.004) / (dpt + 0.004)), roll=H["roll"], dent=H["dent"], n=72 if NEAR else 40)
        if NEAR: v, _, f, _ = arrays(run(mesh(v, f), ("WELD", dict(merge_threshold=1e-4)), ("SOLIDIFY", dict(thickness=0.0045, offset=0.0)), ("SUBSURF", dict(levels=1))))
        parts["hat"] = (v, f, None, HAT)
        if NEAR:   # nothing of the skull comes through the felt
            sv, sf2, su, sm = parts["skin"]; t = np.clip((sv[:, 1] - (crown - 0.118)) / 0.02, 0, 1)[:, None]; mid = np.array([c[0], 0, c[2]]); sv = sv.copy(); sv[:, [0, 2]] += (mid[[0, 2]] - sv[:, [0, 2]]) * 0.12 * t; sv[:, 1] -= 0.012 * t[:, 0]; parts["skin"] = (sv, sf2, su, sm)
        hv, hf, hu, hm = parts["hair"]; parts["hair"] = (np.stack([hv[:, 0], np.minimum(hv[:, 1], crown - (0.112 if NEAR else 0.10)), hv[:, 2]], 1), hf, hu, hm)
    else: u, f = pick(HP, HF, HM, [CAP, WEB, METAL] if NEAR else [CAP]); parts["hat"] = (HP[u], f, None, HAT); given["hat"] = ("h", u)
    # buttons down the front, two rows on a long coat (estimate)
    bt = []; 
    for y in np.arange(low - 0.10, max(hem + 0.18, 0.72), -0.13):
        for x in ((-0.055, 0.055) if long_ else (0.0,)):
            hit = tree.ray_cast(Vector((c0[0] + x, y, c0[2] + 0.8)), Vector((0, 0, -1)))
            if hit[0]: n = hit[1]; t1 = n.orthogonal().normalized(); t2 = n.cross(t1); p = hit[0]; q = [p + n * 0.006] + [p + (t1 * math.cos(b) + t2 * math.sin(b)) * 0.0125 for b in np.arange(6) / 6 * 2 * math.pi]; bt.append((np.array(q), np.array([[0, 1 + i, 1 + (i + 1) % 6] for i in range(6)])))
    if bt: parts["trim"] = (np.concatenate([b[0] for b in bt]), np.concatenate([b[1] + 7 * i for i, b in enumerate(bt)]), None, DARK)
    # how much sky each point sees, against the man himself
    allv, allf, n = [], [], 0
    for k in ("coat", "collar", "hat", "skin", "legs"): allv.append(parts[k][0]); allf.append(parts[k][1] + n); n += len(parts[k][0])
    body = BVHTree.FromPolygons(np.concatenate(allv).tolist(), np.concatenate(allf).tolist()); rng = np.random.default_rng(3); D = rng.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; D[:, 1] = D[:, 1] * 0.8 + 0.25; D /= np.linalg.norm(D, axis=1)[:, None]; D = [Vector(q) for q in D]
    def open_(v, n):
        out = np.empty(len(v))
        for i in range(len(v)):
            p, m = Vector(v[i]), Vector(n[i]); s = t = 0.0; p = p + m * 0.012
            for q in D:
                w = q.dot(m)
                if w <= 0: continue
                t += w
                if body.ray_cast(p, q, 0.5)[0] is None: s += w
            out[i] = s / t if t else 0.5
        return out
    levels = []
    for L in LODS:
        V, N, T, U, K, O = [], [], [], [], [], []; at = 0; X = []
        for k, (v, f, uv, mat) in parts.items():
            want = dict(collar=L["scarf"], trim=len(f) if L["trim"] else 0).get(k, L.get(k, 0))
            if not want: continue
            q = thin(v, f, uv, want) if not (NEAR and k in given) else (v, near[given[k][0]][0][given[k][1], :3], f, uv if uv is not None else np.full((len(v), 2), -1, "f4"))
            if q is None or not len(q[2]): continue
            if NEAR: src = given.get(k); X.append(near["h"][1][src[1]] if src and src[0] == "h" else np.zeros((len(q[0]), 12), "f4"))
            V.append(q[0]); N.append(q[1]); T.append(q[2] + at); U.append(q[3]); K.append(np.full(len(q[0]), mat)); O.append(open_(q[0], q[1]) * (near[given[k][0]][0][given[k][1], 3] ** 0.6 if NEAR and k in given else 1)); at += len(q[0])
        levels.append([np.concatenate(x) for x in (V, N, T, U, K, O)])
        if NEAR:   # what stays where the hands hold on: they themselves wholly, less and less up the sleeve
            hold = np.zeros(len(levels[-1][0])); held = np.array(j["held"]).reshape(-1, 3)
            for h in held: d = np.linalg.norm(levels[-1][0] - h, axis=1); e = np.clip((d - 0.10) / 0.36, 0, 1); hold = np.maximum(hold, 1 - e * e * (3 - 2 * e))
            extra = [("ways", np.concatenate(X)), ("hold", hold)]
    out = dict(name=name, layer=j["layer"], arms=j.get("arms", ""), hair=j["look"]["looks"]["hair"]["colour"] if NEAR else None, long=long_, neck=[float(x) for x in nc], low=float(low), hem=float(hem), levels=[]); buf = b""
    for V, N, T, U, K, O in levels:
        d = {}
        for k, a, t in (("pos", V, "<f4"), ("nrm", N, "<f4"), ("idx", T, "<u4"), ("uv", U, "<f4"), ("mat", K, "<f4"), ("ao", O, "<f4"), *([(k, a, "<f4") for k, a in extra] if NEAR else [])): b = a.astype(t).tobytes(); d[k] = [len(buf), a.size]; buf += b
        out["levels"].append(d)
    json.dump(out, open(f"{OUT}/{name}.json", "w")); open(f"{OUT}/{name}.bin", "wb").write(buf); print(name, [len(l[2]) for l in levels], "hem", round(hem, 2), flush=True); return levels


def sheet(all_):
    col = {COAT: (.23, .22, .22), LEGS: (.15, .15, .18), BOOT: (.08, .06, .05), SKIN: (.75, .55, .45), HAIRS: (.12, .08, .05), HAT: (.3, .27, .22), HAND: (.4, .3, .25), SCARF: (.45, .2, .15), EYES: (.9, .9, .9), DARK: (.05, .05, .05)}; ms = []
    for k in range(10): m = bpy.data.materials.new(str(k)); m.diffuse_color = (*col[k], 1); ms.append(m)
    s = bpy.context.scene
    for n, L in enumerate(all_):
        for lv, row in ((0, 0), (0, 1), (1, 2), (2, 3), (3, 4)) if not NEAR else ((0, 0), (0, 1)):
            V, N, T, U, K, O = L[lv]; o = mesh(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1), T); [o.data.materials.append(m) for m in ms]; o.data.polygons.foreach_set("material_index", K[T[:, 0]].astype("i4")); o.data.polygons.foreach_set("use_smooth", [True] * len(T)); o.location = (n * 0.95, 0, -2.0 * row); o.rotation_euler = (0, 0, (0.35 if row != 1 else math.pi + 0.35) if not NEAR else (-0.15 if row else 0.6))
    s.render.engine = "BLENDER_WORKBENCH"; s.display.shading.color_type = "MATERIAL"; s.display.shading.light = "STUDIO"; s.display.shading.show_cavity = True; c = bpy.data.cameras.new("c"); c.type = "ORTHO"; n = len(all_); c.ortho_scale = max(n * 0.95 + 0.3, 10.2); o = bpy.data.objects.new("c", c); o.location = ((n - 1) * 0.475, -10, -3.1); o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o; s.render.resolution_x = s.render.resolution_y = 1900; s.render.filepath = SHEET
    if NEAR: c.ortho_scale = max(n * 0.95, 3.4); o.location.z = 0.25; s.render.resolution_x = s.render.resolution_y = 2400
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
names = ONLY or [m["name"] for m in json.load(open(REPO + "/tools/gate/" + ("near" if NEAR else "men") + ".json"))]
done = [make(n) for n in names]
if SHEET: sheet(done)
