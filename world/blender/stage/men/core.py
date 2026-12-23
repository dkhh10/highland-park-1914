"""Shared helpers for the men pipeline (plain Python + numpy, no Blender): native library wrapper,
MakeHuman body (CC0), ICT-FaceKit head (MIT), rig. Frame: metres, +Y up, the man faces +Z, his left
is +X (the runtime frame of world/stage/contract.ts at heading 0)."""
import ctypes as C, json, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, *[".."] * 4))
BUILD = os.path.join(REPO, "build", "men")
CACHE = os.path.join(BUILD, "cache")
DL = os.path.join(REPO, ".claude", "downloads", "men")
MH = os.environ.get("HP_MAKEHUMAN_DIR") or os.path.join(REPO, "..", "..", "..", "build", "vendor", "makehuman")
os.makedirs(CACHE, exist_ok=True)

L = C.CDLL(os.path.join(BUILD, "libmen.dylib"))
def _f(a): return a.ctypes.data_as(C.c_void_p)
def f32(a): return np.ascontiguousarray(a, np.float32)
def i32(a): return np.ascontiguousarray(a, np.int32)
for n in ("bvh_new", "cloth_new"): getattr(L, n).restype = C.c_void_p
fl = C.c_float


class BVH:
    def __init__(s, V, F):
        s.V, s.F = f32(V), i32(F)
        s.h = C.c_void_p(L.bvh_new(_f(s.V), len(s.V), _f(s.F), len(s.F)))
    def __del__(s): L.bvh_free(s.h)
    def refit(s, V): s.V = f32(V); L.bvh_refit(s.h, _f(s.V))
    def closest(s, P, maxd=1e3):
        P = f32(P); n = len(P); q = np.zeros((n, 3), np.float32); t = np.zeros(n, np.int32); w = np.zeros((n, 3), np.float32); d = np.zeros(n, np.float32)
        L.bvh_closest(s.h, _f(P), n, fl(maxd), _f(q), _f(t), _f(w), _f(d)); return q, t, w, d
    def rays(s, O, D, tmax=1e3):
        O, D = f32(O), f32(D); n = len(O); t = np.zeros(n, np.float32); k = np.zeros(n, np.int32); uv = np.zeros((n, 2), np.float32)
        L.bvh_rays(s.h, _f(O), _f(D), n, fl(tmax), _f(t), _f(k), _f(uv)); return t, k, uv
    def ao(s, P, N, nr=48, maxd=.5, eps=.002):
        P, N = f32(P), f32(N); o = np.zeros(len(P), np.float32); L.bvh_ao(s.h, _f(P), _f(N), len(P), nr, fl(maxd), fl(eps), _f(o)); return o


def raster_uv(UV, F, W, H):
    UV, F = f32(UV), i32(F); t = np.zeros((H, W), np.int32); b = np.zeros((H, W, 3), np.float32)
    L.raster_uv(_f(UV), _f(F), len(F), W, H, _f(t), _f(b)); return t, b


def vnormals(V, F):
    V = np.asarray(V, np.float64); n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def preview(path, parts, eye, at, fov=30, light=(-.6, .75, .7), W=700, H=900, ss=4, nao=6):
    """parts: list of (V, F, rgb linear (3,) or (n,3)). Writes a PNG."""
    from PIL import Image
    Vs, Fs, Cs, Ns, o = [], [], [], [], 0
    for V, F, c in parts:
        Vs.append(f32(V)); Fs.append(i32(F) + o); Cs.append(f32(np.broadcast_to(np.asarray(c, np.float32), (len(V), 3)))); Ns.append(f32(vnormals(V, F))); o += len(V)
    V, F, c, N = f32(np.concatenate(Vs)), i32(np.concatenate(Fs)), f32(np.concatenate(Cs)), f32(np.concatenate(Ns))
    out = np.zeros((H, W, 3), np.float32); e, a, l = f32(eye), f32(at), f32(light)
    L.preview(_f(V), len(V), _f(F), len(F), _f(N), _f(c), _f(e), _f(a), fl(np.radians(fov)), _f(l), W, H, ss, nao, _f(out))
    x = np.clip(out, 0, None); x = x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14); Image.fromarray((np.clip(x, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(path)


# ------------------------------------------------------------------ MakeHuman
def load_obj(path, groups=False):
    V, T, F, FT, G, g = [], [], [], [], [], ""
    for l in open(path):
        if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("vt "): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith(("g ", "usemtl ")): g = l.split()[1]
        elif l.startswith("f "):
            c = [p.split("/") for p in l.split()[1:]]; F.append([int(p[0]) - 1 for p in c]); FT.append([int(p[1]) - 1 for p in c] if len(c[0]) > 1 and c[0][1] else [0] * len(c)); G.append(g)
    return np.array(V), np.array(T), F, FT, np.array(G)


def tri_fan(F): return np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)], np.int32)


_base = None
def mh_base():
    global _base
    if _base is None:
        V, T, F, FT, G = load_obj(os.path.join(MH, "base.obj")); m = G == "body"
        _base = dict(V=V, T=T, F=[f for f, k in zip(F, m) if k], FT=[f for f, k in zip(FT, m) if k])
    return _base


def mh_target(name):
    for r in (MH, os.path.join(DL, "mh", "targets")):
        p = os.path.join(r, name + ".target")
        if os.path.exists(p): break
    ids, D = [], []
    for l in open(p):
        if l.startswith("#") or not l.strip(): continue
        a = l.split(); ids.append(int(a[0])); D.append([float(x) for x in a[1:4]])
    return np.array(ids), np.array(D)


BONES = ["pelvis", "spine1", "spine2", "spine3", "spine4", "neck", "neck2", "head"]
PARENT = {"pelvis": None, "spine1": "pelvis", "spine2": "spine1", "spine3": "spine2", "spine4": "spine3", "neck": "spine4", "neck2": "neck", "head": "neck2"}
_JH = {"pelvis": "root____head", "spine1": "spine05____head", "spine2": "spine04____head", "spine3": "spine02____head", "spine4": "spine01____head", "neck": "neck01____head", "neck2": "neck03____head", "head": "head____head"}
MAP = {"root": "pelvis", "pelvis.L": "pelvis", "pelvis.R": "pelvis", "spine05": "spine1", "spine04": "spine2", "spine03": "spine2", "spine02": "spine3", "spine01": "spine4", "breast.L": "spine3", "breast.R": "spine3", "neck01": "neck", "neck02": "neck", "neck03": "neck2"}
for s in "LR":
    ch = [("clav", "spine4", "clavicle.%s____head", ["clavicle", "shoulder01"]), ("uparm", "clav.", "upperarm01.%s____head", ["upperarm01", "upperarm02"]), ("forea", "uparm.", "lowerarm01.%s____head", ["lowerarm01"]), ("foreb", "forea.", "lowerarm02.%s____head", ["lowerarm02"]), ("hand", "foreb.", "wrist.%s____head", ["wrist", "metacarpal1", "metacarpal2", "metacarpal3", "metacarpal4"]),
          ("thigh", "pelvis", "upperleg01.%s____head", ["upperleg01", "upperleg02"]), ("shin", "thigh.", "lowerleg01.%s____head", ["lowerleg01", "lowerleg02"]), ("foot", "shin.", "foot.%s____head", ["foot"]), ("toe", "foot.", "toe2-1.%s____head", [])]
    for i in range(1, 6):
        for j in range(1, 4): ch.append(("f%d%d" % (i, j), "hand." if j == 1 else "f%d%d." % (i, j - 1), "finger%d-%d.%%s____head" % (i, j), ["finger%d-%d" % (i, j)]))
    for n, p, h, m in ch:
        b = n + "." + s; BONES.append(b); PARENT[b] = p + s if p.endswith(".") else p; _JH[b] = h % s
        for q in m: MAP[q + "." + s] = b
BI = {b: i for i, b in enumerate(BONES)}
PI = np.array([-1 if PARENT[b] is None else BI[PARENT[b]] for b in BONES])

_sk = None
def mh_skel():
    global _sk
    if _sk is None:
        d = json.load(open(os.path.join(DL, "mh", "default.mhskel"))); w = json.load(open(os.path.join(DL, "mh", "default_weights.mhw")))["weights"]
        W = np.zeros((19158, len(BONES)))
        for b, l in w.items():
            t = MAP.get(b)
            if t is None: t = ("toe." + b[-1]) if b.startswith("toe") else "head"
            a = np.array(l); W[a[:, 0].astype(int), BI[t]] += a[:, 1]
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9); _sk = (d["joints"], W)
    return _sk


def body(mix, height):
    """Morphed MakeHuman body scaled to `height` metres (barefoot). Returns V (all 19158, metres, feet at y=0), joints (nb,3)."""
    b = mh_base(); V = b["V"].copy()
    for n, w in mix.items():
        i, D = mh_target(n); V[i] += w * D
    bodyv = np.unique(np.concatenate([np.array(f) for f in b["F"]])); lo, hi = V[bodyv, 1].min(), V[bodyv, 1].max(); s = height / (hi - lo)
    V = (V - [0, lo, 0]) * s; j, _ = mh_skel(); J = np.array([V[j[_JH[k]]].mean(0) for k in BONES]); return V, J


def tips(V):
    """Finger tip joints per side: dict side -> (5,3)."""
    j, _ = mh_skel(); return {s: np.array([V[j["finger%d-3.%s____tail" % (i, s)]].mean(0) for i in range(1, 6)]) for s in "LR"}


# ------------------------------------------------------------------ pose maths: R (nb,3,3) global rotations relative to rest
def fk(J, R, root):
    P = np.zeros_like(J); P[0] = root
    for i in range(1, len(J)): p = PI[i]; P[i] = P[p] + R[p] @ (J[i] - J[p])
    return P


def skin(V, W, J, R, P):
    """V (n,3), W (n,nb). Linear blend skinning."""
    M = np.einsum("nb,bij->nij", W, R); t = W @ (P - np.einsum("bij,bj->bi", R, J)); return np.einsum("nij,nj->ni", M, V) + t


def unskin(X, W, J, R, P):
    M = np.einsum("nb,bij->nij", W, R); t = W @ (P - np.einsum("bij,bj->bi", R, J)); return np.linalg.solve(M, (X - t)[..., None])[..., 0], M


# ------------------------------------------------------------------ ICT head
_ict = None
def ict():
    global _ict
    if _ict is None:
        c = os.path.join(CACHE, "ict.npz"); D = os.path.join(DL, "ict")
        if not os.path.exists(c):
            V, T, F, FT, G = load_obj(os.path.join(D, "generic_neutral_mesh.obj")); rd = lambda n: np.array([l.split()[1:4] for l in open(os.path.join(D, n)) if l.startswith("v ")], float)
            I = np.stack([rd("identity%03d.obj" % i) - V for i in range(100)]).astype(np.float32); ex = sorted(f[:-4] for f in os.listdir(D) if f.endswith(".obj") and not f.startswith(("identity", "generic")))
            E = np.stack([rd(e + ".obj") - V for e in ex]).astype(np.float32); m = max(len(f) for f in F); P = np.full((len(F), m), -1); PT = P.copy()
            for i, (f, t) in enumerate(zip(F, FT)): P[i, :len(f)] = f; PT[i, :len(f)] = t
            np.savez(c, V=V, T=T, F=P, FT=PT, G=G, I=I, E=E, ex=np.array(ex))
        _ict = dict(np.load(c, allow_pickle=False)); _ict["lm"] = np.array(json.load(open(os.path.join(D, "vertex_indices.json")))["idx_to_landmark_verts"])
    return _ict
