"""CC0 garment pilot (D055 item 3): reading and fitting MakeHuman community clothes (.mhclo + .obj)
to the worker body. Never shipped; pilot only.

Data: the five MakeHuman community packs downloaded under D055 into build/vendor/mh_packs/<pack>/
(outside git; $HP_MH_PACKS overrides). The pack files are untrusted data: they are parsed as text
(numbers and keywords), nothing in them is executed, and nothing is copied into the repository.

Licence rule (D055 item 1): an item is used only if every one of its files that carries a licence
line says CC0. licence_check() reads every text file of the item folder and refuses the item
otherwise; it returns the provenance rows (file, licence line as written, SHA-256).

Fitting (MakeHuman's own proxy rule, makehuman/apps/proxy.py getCoords): each garment vertex is
    w1 * B[i1] + w2 * B[i2] + w3 * B[i3] + S * offset
over the morphed base mesh B (all 19158 hm08 vertices, helpers included, MakeHuman units and frame),
S = diag(|B[a].c - B[b].c| / den) from the x/y/z_scale lines. The result is then taken into the
character frame exactly as char_mh.fitted() takes the body (to_char, sole at z = 0, stature H, ankle
midpoint at the origin), so the garment sits on the shipped body shape. Skin weights: the same
barycentric rule over the body's dense bone weights (char_mh_build._base, bone heat to our own
skeleton); helper vertices take the weights of their nearest body vertex.
"""
import hashlib
import os

import numpy as np

import char_mh as mh

PACKS = os.environ.get("HP_MH_PACKS") or os.path.join(
    os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")), "build", "vendor", "mh_packs")
# the main checkout keeps the packs (D055); a worktree has no build/vendor of its own
if not os.path.isdir(PACKS):
    PACKS = "/Users/dk/Projects/First Ford Factory 3D/build/vendor/mh_packs"

ITEMS = {
    "trousers": ("pants01", "toigo_wool_pants", "toigo_wool_pants.mhclo"),
    "boots": ("shoes01", "toigo_ankle_boots_male", "toigo_ankle_boots_male.mhclo"),
    "shirt": ("shirts01", "toigo_basic_tucked_t-shirt", "toigo_basic_tucked_t-shirt.mhclo"),
    "suit": ("suits01", "toigo_male_suit_3", "toigo_male_suit_3.mhclo"),
}
# items that must be refused (D055 item 1, AGPL3 lines); checked to prove the check refuses them
REFUSED = {
    "newsboy_cap": ("hats01", "jujube_newsboy_cap"),
    "male_boots": ("shoes01", "culturalibre_male_boots"),
}
TEXT_EXT = (".mhclo", ".obj", ".mhmat", ".mhpxy", ".proxy", ".txt", ".md", ".json", ".target", ".mhw")


def item_dir(pack, item):
    return os.path.join(PACKS, pack, "x", "clothes", item)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def licence_lines(path):
    out = []
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for k, line in enumerate(f):
            if "licen" in line.lower():
                out.append(line.strip())
            if k > 200 and not out:
                break
    return out


def licence_check(pack, item, refuse=True):
    """-> (ok, rows); rows: dict(file, licence, sha256, bytes) for every file of the item folder."""
    d = item_dir(pack, item)
    rows, ok = [], True
    for fn in sorted(os.listdir(d)):
        p = os.path.join(d, fn)
        if not os.path.isfile(p):
            continue
        lic = licence_lines(p) if fn.lower().endswith(TEXT_EXT) else []
        for line in lic:
            if "cc0" not in line.lower().replace("-", "").replace(" ", ""):
                ok = False
        rows.append(dict(file="%s/x/clothes/%s/%s" % (pack, item, fn), licence=" | ".join(lic) or "(no licence line)",
                         sha256=sha256(p), bytes=os.path.getsize(p)))
    if refuse and not ok:
        raise RuntimeError("%s: a licence line does not say CC0; refused (D055 item 1)" % item)
    return ok, rows


def _ranges(tokens):
    out, i = [], 0
    while i < len(tokens):
        if i + 2 < len(tokens) and tokens[i + 1] == "-":
            out.extend(range(int(tokens[i]), int(tokens[i + 2]) + 1))
            i += 3
        else:
            out.append(int(tokens[i]))
            i += 1
    return out


def parse_mhclo(path):
    scales, refs, wts, offs, delete = {}, [], [], [], []
    obj_file = material = None
    mode = None
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            tok = line.split()
            key = tok[0]
            if key in ("x_scale", "y_scale", "z_scale"):
                scales["xyz".index(key[0])] = (int(tok[1]), int(tok[2]), float(tok[3]))
                continue
            if key == "obj_file":
                obj_file = tok[1]
                continue
            if key == "material":
                material = tok[1]
                continue
            if key == "verts":
                mode = "verts"
                continue
            if key == "delete_verts":
                mode = "delete"
                continue
            if key[0].isalpha():
                mode = None if key not in ("verts", "delete_verts") else mode
                continue
            if mode == "verts":
                if len(tok) == 9:
                    refs.append([int(t) for t in tok[:3]])
                    wts.append([float(t) for t in tok[3:6]])
                    offs.append([float(t) for t in tok[6:9]])
                elif len(tok) == 1:
                    refs.append([int(tok[0])] * 3)
                    wts.append([1.0, 0.0, 0.0])
                    offs.append([0.0, 0.0, 0.0])
                else:
                    raise ValueError("%s: unexpected verts row %r" % (path, line))
            elif mode == "delete":
                delete.extend(_ranges(tok))
    return dict(scales=scales, refs=np.array(refs, dtype=np.int64), w=np.array(wts), off=np.array(offs),
                delete=np.array(sorted(set(delete)), dtype=np.int64), obj_file=obj_file, material=material)


def parse_obj(path):
    V, VT, F, FT = [], [], [], []
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            if line.startswith("v "):
                V.append([float(x) for x in line.split()[1:4]])
            elif line.startswith("vt "):
                VT.append([float(x) for x in line.split()[1:3]])
            elif line.startswith("f "):
                vs, ts = [], []
                for t in line.split()[1:]:
                    p = t.split("/")
                    vs.append(int(p[0]) - 1)
                    ts.append(int(p[1]) - 1 if len(p) > 1 and p[1] else -1)
                F.append(vs)
                FT.append(ts)
    return dict(V=np.array(V), VT=np.array(VT) if VT else np.zeros((0, 2)), F=F, FT=FT)


def parse_mhmat(path):
    out = {}
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            s = line.strip()
            if not s or s.startswith("#") or s.startswith("//"):
                continue
            tok = s.split(None, 1)
            if len(tok) == 2:
                out[tok[0]] = tok[1]
    return out


class Frame:
    """MakeHuman frame -> character frame of one body (as char_mh.fitted)."""

    def __init__(self, bid, H):
        self.Vmh = mh.morphed(bid)
        Vc0 = mh.to_char(self.Vmh)
        body = mh.group_verts("body")
        self.zmin, zmax = Vc0[body, 2].min(), Vc0[body, 2].max()
        self.s = H / (zmax - self.zmin)
        Vc = (Vc0 - np.array([0, 0, self.zmin])) * self.s
        am = 0.5 * (np.array(mh.joint(Vc, "l-ankle")) + np.array(mh.joint(Vc, "r-ankle")))
        self.shift = np.array([am[0], am[1], 0.0])
        self.Vc = Vc - self.shift

    def to_char(self, Pmh):
        return (mh.to_char(Pmh) - np.array([0, 0, self.zmin])) * self.s - self.shift


def fit_positions(fr, clo):
    B = fr.Vmh
    S = np.ones(3)
    for c, (a, b, den) in clo["scales"].items():
        S[c] = abs(B[a, c] - B[b, c]) / den
    P = (B[clo["refs"]] * clo["w"][:, :, None]).sum(axis=1) + clo["off"] * S
    return fr.to_char(P)


def full_weights(fr, base_W, used):
    """Dense bone weights for all hm08 vertices: body/eye vertices from the body's bone heat weights,
    the rest (helpers) from their nearest body vertex."""
    from mathutils.kdtree import KDTree
    n = len(fr.Vc)
    W = np.zeros((n, base_W.shape[1]))
    W[used] = base_W
    kd = KDTree(len(used))
    for k, i in enumerate(used):
        kd.insert(fr.Vc[i].tolist(), k)
    kd.balance()
    mask = np.ones(n, dtype=bool)
    mask[used] = False
    for i in np.where(mask)[0]:
        _, k, _ = kd.find(fr.Vc[i].tolist())
        W[i] = base_W[k]
    return W


def garment_weights(clo, Wfull):
    w = np.clip(clo["w"], 0.0, None)
    w /= np.maximum(w.sum(axis=1, keepdims=True), 1e-9)
    W = (Wfull[clo["refs"]] * w[:, :, None]).sum(axis=1)
    return W / np.maximum(W.sum(axis=1, keepdims=True), 1e-12)


def top4(Wd):
    J = np.argsort(-Wd, axis=1)[:, :4]
    W = np.take_along_axis(Wd, J, axis=1)
    W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-12)
    return J.astype(np.int64), W


def load_item(key, fr, Wfull):
    pack, item, clo_name = ITEMS[key]
    ok, rows = licence_check(pack, item)
    d = item_dir(pack, item)
    clo = parse_mhclo(os.path.join(d, clo_name))
    obj = parse_obj(os.path.join(d, clo["obj_file"]))
    if len(obj["V"]) != len(clo["refs"]):
        raise ValueError("%s: %d obj vertices, %d mhclo rows" % (item, len(obj["V"]), len(clo["refs"])))
    mat = parse_mhmat(os.path.join(d, clo["material"])) if clo["material"] else {}
    P = fit_positions(fr, clo)
    Wd = garment_weights(clo, Wfull)
    used_files = [clo_name, clo["obj_file"]] + ([clo["material"]] if clo["material"] else [])
    for k in ("diffuseTexture", "normalmapTexture", "bumpTexture", "specularmapTexture"):
        if k in mat:
            used_files.append(mat[k])
    return dict(key=key, item=item, pack=pack, dir=d, clo=clo, obj=obj, mat=mat, P=P, Wd=Wd, rows=rows,
                used_files=used_files)
