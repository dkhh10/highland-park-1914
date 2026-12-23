"""BVH motion (CMU, via the cgspeed BVH conversion; free to use, see docs/showpiece/credits.md) to the
men's rig: global rotations relative to the rest pose, per frame at 30 fps."""
from core import *

FPS = 30


def rot(ax, a):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); a = np.asarray(a, float); c, s = np.cos(a)[..., None, None], np.sin(a)[..., None, None]
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + s * K + (1 - c) * (K @ K)


def align(a, b):
    """Smallest rotation taking direction a to b."""
    a = np.asarray(a, float) / np.linalg.norm(a); b = np.asarray(b, float) / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c > 1 - 1e-9: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)


def ortho(M):
    U, _, Vt = np.linalg.svd(M); D = np.linalg.det(U @ Vt); U = U.copy(); U[..., :, -1] *= np.sign(D)[..., None]; return U @ Vt


def rlog(R):
    """Rotation vectors of (...,3,3)."""
    from scipy.spatial.transform import Rotation as Ro
    return Ro.from_matrix(R.reshape(-1, 3, 3)).as_rotvec().reshape(R.shape[:-1])
def rexp(v):
    from scipy.spatial.transform import Rotation as Ro
    return Ro.from_rotvec(v.reshape(-1, 3)).as_matrix().reshape(v.shape + (3,))


def bvh(path):
    L = open(path).read().split("\n"); names, par, off, chan, st, i = [], [], [], [], [], 0; end = False
    while not L[i].startswith("MOTION"):
        t = L[i].split(); i += 1
        if not t: continue
        if t[0] in ("ROOT", "JOINT"): names.append(t[1]); par.append(st[-1] if st else -1); off.append(None); chan.append([])
        elif t[0] == "End": end = True
        elif t[0] == "{": st.append(-2 if end else len(names) - 1)
        elif t[0] == "}": 
            if st.pop() == -2: end = False
        elif t[0] == "OFFSET" and not end: off[-1] = [float(x) for x in t[1:]]
        elif t[0] == "CHANNELS": chan[-1] = t[2:]
    D = np.array([[float(x) for x in l.split()] for l in L[i + 3:] if l.strip()]); T = len(D); R = np.zeros((T, len(names), 3, 3)); P = np.zeros((T, len(names), 3)); k = 0; ax = {"X": (1, 0, 0), "Y": (0, 1, 0), "Z": (0, 0, 1)}
    for j, (p, o, c) in enumerate(zip(par, off, chan)):
        Rl = np.tile(np.eye(3), (T, 1, 1)); t = np.tile(np.array(o, float), (T, 1))
        for q in c:
            if q.endswith("position"): t[:, "XYZ".index(q[0])] = D[:, k]
            else: Rl = Rl @ rot(ax[q[0]], np.radians(D[:, k]))
            k += 1
        if p < 0: R[:, j] = Rl; P[:, j] = t
        else: R[:, j] = R[:, p] @ Rl; P[:, j] = P[:, p] + np.einsum("tij,j->ti", R[:, p], o)
    return names, R, P


SRC = {"pelvis": "Hips", "spine1": ("Hips", "LowerBack"), "spine2": "LowerBack", "spine3": "Spine", "spine4": "Spine1", "neck": "Neck", "neck2": "Neck1", "head": "Head"}
for s, S in (("L", "Left"), ("R", "Right")):
    SRC.update({"clav." + s: S + "Shoulder", "uparm." + s: S + "Arm", "forea." + s: S + "ForeArm", "hand." + s: S + "Hand", "thigh." + s: S + "UpLeg", "shin." + s: S + "Leg", "foot." + s: S + "Foot", "toe." + s: S + "ToeBase"})


def tpose_fix(J):
    """Per bone rotation from the MakeHuman rest (A pose) to the BVH T pose, rest joint positions J."""
    Q = {b: np.eye(3) for b in BONES}; d = lambda a, b: J[BI[b]] - J[BI[a]]
    for s, x in (("L", 1), ("R", -1)):
        Q["uparm." + s] = align(d("uparm." + s, "forea." + s), (x, 0, 0)); Q["forea." + s] = align(d("forea." + s, "hand." + s), (x, 0, 0)); Q["foreb." + s] = Q["forea." + s]
        Q["hand." + s] = align(d("hand." + s, "f31." + s), (x, 0, 0)); Q["thigh." + s] = align(d("thigh." + s, "shin." + s), (0, -1, 0)); Q["shin." + s] = align(d("shin." + s, "foot." + s), (0, -1, 0))
    for b in BONES:
        if b[0] == "f" and b[1].isdigit(): Q[b] = Q["hand." + b[-1]]
    return Q


def retarget(path, J, fps=FPS):
    """-> R (T,nb,3,3), root (T,3) at fps; the first (T pose) frame is dropped."""
    names, Rb, Pb = bvh(path); ix = {n: i for i, n in enumerate(names)}; Q = tpose_fix(J); T0 = Rb[0]; st = int(round(120 / fps)); Rb, Pb = Rb[1:], Pb[1:]; sel = np.arange(0, len(Rb), st); Rb, Pb = Rb[sel], Pb[sel]
    rel = np.einsum("tjik,jlk->tjil", Rb, T0); R = np.zeros((len(sel), len(BONES), 3, 3))
    for b in BONES:
        if b in SRC: s = SRC[b]; r = ortho((rel[:, ix[s[0]]] + rel[:, ix[s[1]]]) / 2) if isinstance(s, tuple) else rel[:, ix[s]]; R[:, BI[b]] = r @ Q[b]
    for s in "LR":
        fa, ha = R[:, BI["forea." + s]], R[:, BI["hand." + s]]; R[:, BI["foreb." + s]] = fa
        for b in BONES:
            if b[0] == "f" and b[1].isdigit() and b[-1] == s: R[:, BI[b]] = ha
    leg = lambda n, P: np.linalg.norm(P[ix["LeftUpLeg"]] - P[ix["LeftLeg"]]) + np.linalg.norm(P[ix["LeftLeg"]] - P[ix["LeftFoot"]])
    mine = np.linalg.norm(J[BI["thigh.L"]] - J[BI["shin.L"]]) + np.linalg.norm(J[BI["shin.L"]] - J[BI["foot.L"]]); root = Pb[:, 0] * (mine / leg(names, Pb[0])); return R, root


def fk_all(J, R, root): return np.stack([fk(J, r, p) for r, p in zip(R, root)])
