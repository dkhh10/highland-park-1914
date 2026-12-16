"""Registration of the painted face features on the head geometry (crowd r15 follow-up).

    blender -b --factory-startup --python-exit-code 1 -P world/blender/check_face_registration.py -- \
        [--regen] [--out renders/dev/crowd/r16/face_registration.json] [--tol-mm 4]

Read-only by default (crowd r30): no tracked file is written. The generator layers come from
build/assets/char/tex/face_features.npz and skin_features.npz (git-ignored, written when the textures are generated)
when they exist and their recorded hash matches the shipped texture; otherwise they are made in this process from the
generators in memory (gen_char_faces.texture after make_maps; char_head.bake_textures(write=False)), and the report
says so ("featuresFrom"): the shipped textures are still the ones read for the moustache tiles. A fresh checkout has
neither file, and the skin features are what the bodies with the shared head part (crowd r21 step (b): all five) are
measured on; without them the check fell back to the face chart, which those heads no longer carry, and crashed.
--regen (as before) rebuilds the face maps and texture and WRITES assets/char/tex/tex.char.face.webp and
tex.char.atlas.json (tracked) and face_features.npz; it does not rebuild the skin textures.

For each body (b1..b5, lod0: the mesh the near men draw, built by char_mh_build with the shipped code) the
head-chart triangles are sampled on a barycentric lattice; each sample carries its rest-pose position, its
area and its texel in the head chart (TEXCOORD_2, the runtime's rule: t = ((u - x0) / w, (v' - (1 - y0 - h)) / h)).
Painted features, weighted by their layer at the sample:
  moustache k (k = face 0..3)  from the SHIPPED texture: alpha of tile faces + k minus alpha of tile k
                               (assets/char/tex/tex.char.face.webp, decoded with dwebp), so tile order and row
                               orientation are tested end to end; and from the generator's layer
  brows (per face, per side), lid lines (per side), lip line: the generator's layers
                               (build/assets/char/tex/face_maps' face_features.npz, written with the texture;
                               its recorded webp hash must match the shipped file)
Landmarks, measured on the body's dense MakeHuman skin (char_face_landmarks.py) and geometry:
  moustache  -> the middle of the upper lip: x 0, z halfway between the nose base and the lip line; also the
                share of its weight above the nose base (on the nose) and below the lip line
  lip line   -> the lip line at the middle (stomion) and the lip corners (the line's 2nd and 98th percentile of x)
  brows      -> the centre row of the body's brow ridge strip (char_mh_build._brows), per side
  lid lines  -> the upper lash strip (on the lid edge), per side
Distances are in the frontal plane (x across, z up, millimetres): a curved band's 3D centroid lies behind the
skin, its frontal position does not. A distance above --tol-mm (4) fails (exit 1).
"""
import hashlib
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import build_paths  # noqa: E402
import char_uv as cu  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return ARGV[ARGV.index(name) + 1] if name in ARGV else default


OUT = os.path.join(REPO, opt("--out", "renders/dev/crowd/r16/face_registration.json"))
TOL = float(opt("--tol-mm", "4"))
WEBP = os.path.join(REPO, "assets", "char", "tex", "tex.char.face.webp")
META = os.path.join(REPO, "assets", "char", "tex", "tex.char.atlas.json")
FEATURES = os.path.join(REPO, build_paths.CHAR_TEX_BUILD, "face_features.npz")
# crowd r21: the bodies carrying the shared head part (char_head.py; vertices flagged HFL) are read from its own texture
SKIN_WEBP = os.path.join(REPO, "assets", "char", "tex", "tex.char.skin.albedo.webp")
SKIN_FEATURES = os.path.join(REPO, build_paths.CHAR_TEX_BUILD, "skin_features.npz")
BODIES = ["b1", "b2", "b3", "b4", "b5"]
X0, Y0, RW, RH = cu.RECTS["head"]
SUB = 8          # lattice subdivisions per triangle edge


def sha(p):
    return hashlib.sha256(open(p, "rb").read()).hexdigest()


def decode_webp(p):
    """RGBA float array (rows top to bottom) via dwebp -pam."""
    tmp = os.path.join(REPO, "build", "face_reg_tmp.pam")
    os.makedirs(os.path.dirname(tmp), exist_ok=True)
    subprocess.run(["dwebp", "-quiet", p, "-pam", "-o", tmp], check=True)
    raw = open(tmp, "rb").read()
    os.remove(tmp)
    head_end = raw.index(b"ENDHDR\n") + len(b"ENDHDR\n")
    hd = dict(l.split(b" ", 1) for l in raw[:head_end].split(b"\n")[1:-2])
    w, h, d = int(hd[b"WIDTH"]), int(hd[b"HEIGHT"]), int(hd[b"DEPTH"])
    return np.frombuffer(raw[head_end:], dtype=np.uint8).reshape(h, w, d).astype(np.float64) / 255.0


def bilinear(img, fx, fy):
    """img (H, W[, C]) sampled at fractional pixel coordinates (texel centres at integers), clamped."""
    H, W = img.shape[:2]
    fx = np.clip(fx, 0, W - 1)
    fy = np.clip(fy, 0, H - 1)
    x0 = np.floor(fx).astype(int)
    y0 = np.floor(fy).astype(int)
    x1, y1 = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1)
    ax, ay = fx - x0, fy - y0
    if img.ndim == 3:
        ax, ay = ax[:, None], ay[:, None]
    return (img[y0, x0] * (1 - ax) * (1 - ay) + img[y0, x1] * ax * (1 - ay)
            + img[y1, x0] * (1 - ax) * ay + img[y1, x1] * ax * ay)


def samples(arr, skin=False):
    """Lattice samples of the body piece's head-chart triangles: positions, area weights, chart t (tx, ty).
    skin=True (crowd r21): the flagged triangles of the shared head part instead, t = their skin-texture coordinates
    (HUV, glTF: v down from the top of a tile); the same visibility filters."""
    import char_rig as cr
    ch = arr["UV2_CHART"]
    keep = (ch == "head") & (arr["PIECE"] == cr.PC["body"]) & (arr["REG"] != cr.R["eyes"])
    if skin:
        keep = arr["HFL"] & (arr["REG"] != cr.R["eyes"])
    F = arr["F"][keep[arr["F"]].all(axis=1)]
    V, UV = arr["V"], (arr["HUV"] if skin else arr["UV2"])
    # visible, forward-facing surface only: the chart's cylindrical projection gives the lips' inner faces and
    # the mouth's inside the same texels as the outer lips (the paint there never shows), and they pulled the
    # moustache's and lips' centroids down and, through the asymmetric decimation inside the mouth, sideways
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    eye_y = float(arr["V"][arr["REG"] == cr.R["eyes"]][:, 1].mean())
    face_side = V[F].mean(axis=1)[:, 1] < eye_y + 0.03
    fwd = np.median(fn[face_side][:, 1])
    sgn = -1.0 if fwd < 0 else 1.0                         # winding: outward normals face -y on the face
    F = F[~face_side | (sgn * fn[:, 1] > 0.2)]
    bc = np.array([(i, j, SUB - i - j) for i in range(SUB + 1) for j in range(SUB + 1 - i)], dtype=np.float64) / SUB
    P = np.einsum("sk,fkd->fsd", bc, V[F]).reshape(-1, 3)
    U = np.einsum("sk,fkd->fsd", bc, UV[F]).reshape(-1, 2)
    area = 0.5 * np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
    W = np.repeat(area / len(bc), len(bc))
    tx = U[:, 0] if skin else (U[:, 0] - X0) / RW
    ty = U[:, 1] if skin else (U[:, 1] - (1.0 - Y0 - RH)) / RH
    ok = (tx >= 0) & (tx <= 1) & (ty >= 0) & (ty <= 1)
    # seen from the front: on the face only the front-most surface of each 2.5 mm (x, z) cell shows (a depth
    # buffer along -y); forward-facing inner lip faces behind it are painted but never seen
    front = P[:, 1] < eye_y + 0.03
    cx = np.floor(P[:, 0] / 0.0025).astype(np.int64)
    cz = np.floor(P[:, 2] / 0.0025).astype(np.int64)
    key = (cx - cx.min()) * 100000 + (cz - cz.min())
    ymin = {}
    for k_, y_ in zip(key[front], P[front, 1]):
        if y_ < ymin.get(k_, 1e9):
            ymin[k_] = y_
    seen = np.array([not f or y_ <= ymin[k_] + 0.003 for f, k_, y_ in zip(front, key, P[:, 1])])
    ok &= seen
    return P[ok], W[ok], tx[ok], ty[ok]


class _Layers(dict):
    """crowd r30: layers made in memory, read like the npz files (.files, [key])."""
    @property
    def files(self):
        return list(self.keys())


def centroid(P, w):
    s = w.sum()
    return (P * w[:, None]).sum(axis=0) / s if s > 0 else np.full(3, np.nan)


def fdist(a, b):
    return float(1000 * np.hypot(a[0] - b[0], a[2] - b[2]))


def wpct(x, w, q):
    if not len(x):
        raise SystemExit("check_face_registration: a feature layer is empty on the samples (wrong layer source?)")
    o = np.argsort(x)
    c = np.cumsum(w[o])
    return float(x[o][np.searchsorted(c, q * c[-1])])


def check_body(bid, arr, sk, b, feat, tex, meta, skin=None):
    import char_face_landmarks as cfl
    import char_mh_build as mb
    from mathutils.bvhtree import BVHTree
    P, W, tx, ty = samples(arr)
    lm = cfl.of_base(sk, b)
    fh, fw = feat["lidline"].shape
    fx, fy = tx * fw - 0.5, ty * fh - 0.5               # generator layers: row 0 at the chart's low v
    layer = lambda k: bilinear(feat[k], fx, fy)
    faces, nv = int(meta["faces"]), int(meta["variants"])
    th = tex.shape[0] // nv
    tw = tex.shape[1]
    rows = []
    if skin is not None and "HFL" in arr:
        # crowd r21: moustache, lid line and lip line from the shared head part's texture and its generator layers
        # (char_head.py skin_features.npz: rows top to bottom, as the texture); brows stay on the face texture path
        Pb, Wb, txb, tyb = P, W, tx, ty
        P, W, tx, ty = samples(arr, skin=True)
        feat, tex = skin["feat"], skin["tex"]
        fh, fw = feat["lidline"].shape
        th, tw = tex.shape[0] // int(skin["meta"]["tiles"]), tex.shape[1]
        fx, fy = tx * fw - 0.5, ty * fh - 0.5
        layer = lambda k: bilinear(feat[k], fx, fy)
    mid = np.array([0.0, 0.0, 0.5 * (lm["subnasale"][2] + lm["stomion"][2])])
    for k in range(faces):
        # shipped texture: tile k (no moustache) and tile faces + k (moustache); tile rows top to bottom in the
        # file, inside a tile row 0 = the chart's low v (gen_char_faces._raster, RULE)
        a0 = bilinear(tex[..., 3], tx * tw - 0.5, (k + ty) * th - 0.5)
        a1 = bilinear(tex[..., 3], tx * tw - 0.5, (faces + k + ty) * th - 0.5)
        wm = np.clip(a1 - a0, 0, None) * W
        for src, wgt in (("shipped texture", wm), ("generator layer", layer("moustache%d" % k) * W)):
            c = centroid(P, wgt)
            tot = wgt.sum()
            on_nose = float(wgt[P[:, 2] > lm["subnasale"][2] + 0.001].sum() / tot) if tot > 0 else 1.0
            below = float(wgt[P[:, 2] < lm["stomion"][2] - 0.002].sum() / tot) if tot > 0 else 1.0
            rows.append(dict(body=bid, face=k, feature="moustache", source=src, mm=fdist(c, mid),
                             onNoseShare=round(on_nose, 4), belowLipLineShare=round(below, 4),
                             centroid_mm=[round(1000 * float(v), 1) for v in c - mid]))
        # brows: the body's brow strip centre row, per side
    dense = BVHTree.FromPolygons([tuple(v) for v in b["V"]], [tuple(int(i) for i in f) for f in b["bf"]])
    brow = mb._brows(sk, b["J"], dense)
    BV = np.asarray(brow["V"])[1::3]
    if skin is not None and "HFL" in arr:
        P, W, tx, ty = Pb, Wb, txb, tyb
        feat, tex = skin["face_feat"], skin["face_tex"]
        fh, fw = feat["lidline"].shape
        fx, fy = tx * fw - 0.5, ty * fh - 0.5
        layer = lambda k: bilinear(feat[k], fx, fy)
    for k in range(faces):
        wb = layer("brow%d" % k) * W
        for side, sg in (("l", 1.0), ("r", -1.0)):
            sel = np.sign(P[:, 0]) == sg
            c = centroid(P[sel], wb[sel])
            g = BV[np.sign(BV[:, 0]) == sg].mean(axis=0)
            rows.append(dict(body=bid, face=k, feature="brow_" + side, source="generator layer", mm=fdist(c, g)))
    if skin is not None and "HFL" in arr:
        P, W, tx, ty = samples(arr, skin=True)
        feat = skin["feat"]
        fh, fw = feat["lidline"].shape
        fx, fy = tx * fw - 0.5, ty * fh - 0.5
        layer = lambda k: bilinear(feat[k], fx, fy)
    wl = layer("lidline") * W
    for side, sg in (("l", 1.0), ("r", -1.0)):
        sel = np.sign(P[:, 0]) == sg
        c = centroid(P[sel], wl[sel])
        rows.append(dict(body=bid, face=None, feature="lidline_" + side, source="generator layer",
                         mm=fdist(c, lm["lid_" + side])))
    # crowd r16: each face's own lip line (its expression, gen_char_faces EXPRESSIONS) is tested as well, when the
    # generator wrote it (mouthline<k>); the generic layer as before
    lines = [(None, "mouthline")] + [(k, "mouthline%d" % k) for k in range(faces) if ("mouthline%d" % k) in feat.files]
    for fk, key in lines:
        wq = layer(key) * W
        c = centroid(P, wq)
        rows.append(dict(body=bid, face=fk, feature="lipline_middle", source="generator layer", mm=fdist(c, lm["stomion"])))
        m = wq > 0.05 * wq.max()
        for side, q in (("l", 0.98), ("r", 0.02)):
            xe = wpct(P[m, 0], wq[m], q)
            cn = lm["lip_corner_" + side]
            sel = m & (np.abs(P[:, 0] - xe) < 0.002)
            ze = centroid(P[sel], wq[sel])[2] if sel.any() else cn[2]
            rows.append(dict(body=bid, face=fk, feature="lipline_end_" + side, source="generator layer",
                             mm=fdist(np.array([xe, 0, ze]), cn)))
    return rows


def main():
    import char_mh_build as mb
    import char_rig as cr
    import gen_char_faces as gf
    src = {}
    if "--regen" in ARGV:
        gf.make_maps()
        gf.main_texture()
    if os.path.exists(FEATURES) and str(np.load(FEATURES)["webp_sha"]) == sha(WEBP):
        feat = np.load(FEATURES)
        src["face"] = FEATURES
    else:
        # crowd r30: in memory, nothing written but the git-ignored face maps (when missing)
        if not os.path.exists(gf.MAPS):
            gf.make_maps()
        gf.FEAT.clear()
        gf.texture()
        feat = _Layers(gf.FEAT)
        src["face"] = "made in this process (gen_char_faces.texture)"
    tex = decode_webp(WEBP)
    meta = json.load(open(META))["files"]["face"]
    skin = None
    if os.path.exists(SKIN_WEBP):
        if os.path.exists(SKIN_FEATURES) and str(np.load(SKIN_FEATURES)["webp_sha"]) == sha(SKIN_WEBP):
            sfeat = np.load(SKIN_FEATURES)
            src["skin"] = SKIN_FEATURES
        else:
            import char_head as chd
            sfeat = _Layers(chd.bake_textures(write=False)["feat"])
            src["skin"] = "made in this process (char_head.bake_textures(write=False))"
        skin = dict(feat=sfeat, tex=decode_webp(SKIN_WEBP), meta=json.load(open(META))["files"]["skin"], face_feat=feat, face_tex=tex)
    print("feature layers: face %s; skin %s" % (src.get("face"), src.get("skin")), flush=True)
    rows = []
    for bid in BODIES:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        arr = cr.body_arrays(sk, 0)
        b = mb._base(sk)
        rows += check_body(bid, arr, sk, b, feat, tex, meta, skin)
        worst = max(r["mm"] for r in rows if r["body"] == bid)
        print("registration %s: worst %.1f mm" % (bid, worst), flush=True)
    for r in rows:
        r["mm"] = round(r["mm"], 2)
    per_face = {}
    for k in range(int(meta["faces"])):
        rk = [r for r in rows if r["face"] in (k, None)]
        per_face[str(k)] = max(r["mm"] for r in rk)
    worst = max(r["mm"] for r in rows)
    fails = [r for r in rows if r["mm"] > TOL]
    nose = max(r["onNoseShare"] for r in rows if r["feature"] == "moustache")
    rep = dict(tool="world/blender/check_face_registration.py", featuresFrom=src, tolMm=TOL, worstMm=worst, worstPerFaceMm=per_face,
               moustacheOnNoseShareMax=nose, failures=len(fails), webpSha256=sha(WEBP),
               skinWebpSha256=sha(SKIN_WEBP) if skin is not None else None,
               glbSha256={bid: sha(os.path.join(REPO, "assets", "char", "char.worker.%s.glb" % bid)) for bid in BODIES},
               rows=rows)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT + ".tmp", "w") as f:
        json.dump(rep, f, indent=1)
        f.write("\n")
    os.replace(OUT + ".tmp", OUT)
    for r in sorted(rows, key=lambda r: -r["mm"])[:8]:
        print("  %s face %s %-16s %-16s %.2f mm" % (r["body"], r["face"], r["feature"], r["source"], r["mm"]))
    print("face registration: worst %.2f mm (tolerance %.1f), %d failures, moustache weight on the nose at most %.3f (%s)"
          % (worst, TOL, len(fails), nose, OUT))
    if fails:
        sys.exit(1)


if __name__ == "__main__":
    main()
