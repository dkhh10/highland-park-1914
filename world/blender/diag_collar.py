"""Crowd pass 9 diagnostic: where in the pipeline does a collar meet the neck and jaw?

    blender -b --factory-startup -P world/blender/diag_collar.py -- [--body b3] [--lod 0]
            [--clips fasten.brace.bolt.h27,wait.h27]

Prints, per collar ring (soft_collar 6 rings, band_collar 4, jacket_collar 6), for every stage:
  S0 dense draped garment (char_garments.build): the neck boundary loop
  S1 the decimated, resampled loop handed to char_garment_lod.rings
  S2 the collar profile rings before jaw_clear
  S3 after jaw_clear
  S4 after char_resolve (rest pose), the shipped vertex order before the UV split
  S5 posed: S4 skinned in each clip frame (deepest lean, key times, spread frames)
the height over the whole bare body (REF/dense body, along its normal; < 0 = inside), the height
over the VISIBLE skin within 3 cm (what check_workers.py counts; < 0 = inside), and the distance to
the face and jaw skin (skin_head above the neck joint). Distances in mm, min / median per ring.
Also the mean skin weight of each ring on head, neck, chest and spine1. No files are written.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_garment_lod as gl  # noqa: E402
import char_garments as cg  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_resolve as cres  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BID = opt("--body", "b3")
LOD = int(opt("--lod", "0"))
CLIPS = opt("--clips", "fasten.brace.bolt.h27,wait.h27").split(",")
GIDS = ("shirt_long", "shirt_rolled", "jacket")
NRING = {"soft_collar": 6 if LOD == 0 else 3, "jacket_collar": 6 if LOD == 0 else 3, "band_collar": 4}

CAP = {"cur": None, "rings": {}, "jaw": {}, "pre": None, "post": None, "G": None}

_garment_lod, _rings, _jaw_clear = gl.garment_lod, gl.rings, gl.jaw_clear


def garment_lod(gid, g, lod, L, target):
    CAP["cur"] = gid
    return _garment_lod(gid, g, lod, L, target)


def rings(P, Nn, A, Wl, spec, closed=True, **kw):
    V, F, W = _rings(P, Nn, A, Wl, spec, closed, **kw)
    CAP["last_rings"] = (P.copy(), V.copy(), W.copy(), len(spec["rings"]))
    return V, F, W


def jaw_clear(Vr, L):
    out = _jaw_clear(Vr, L)
    P, V, W, nr = CAP["last_rings"]
    CAP["rings"].setdefault(CAP["cur"], []).append(dict(P=P, V=V, W=W, nr=nr, after=out.copy()))
    CAP["L"] = L
    return out


_resolve_cached = cres.resolve_cached


def resolve_cached(arr, sk, lod, log=print):
    CAP["pre"] = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in arr.items()}
    out = _resolve_cached(arr, sk, lod, log)
    CAP["post"] = out
    return out


_build = cg.build


def build(sk, base, poses=()):
    G = _build(sk, base, poses)
    CAP["G"] = G
    CAP["base"] = base
    return G


gl.garment_lod, gl.rings, gl.jaw_clear = garment_lod, rings, jaw_clear
cg.build = build
cres.resolve_cached = resolve_cached
mb.cres.resolve_cached = resolve_cached
mb.gl.garment_lod = garment_lod
mb.cg.build = build

sk = cr.Skeleton(cr.BODY_TYPES[BID])
arr = cr.body_arrays(sk, LOD)
L = CAP["L"]
base = CAP["base"]
H = sk.H


def bone_w(J, W, names):
    ids = [cr.BONE_ORDER.index(n) for n in names]
    return np.where(np.isin(J, ids), W, 0.0).sum(axis=1)


def heights(X, bvh, reach=None):
    out = np.full(len(X), np.nan)
    for i, v in enumerate(X):
        q, n, _, _ = (bvh.find_nearest(Vector(v), reach) if reach else bvh.find_nearest(Vector(v)))
        if q is not None:
            out[i] = (Vector(v) - q).dot(n)
    return out


def dists(X, bvh):
    out = np.full(len(X), np.nan)
    for i, v in enumerate(X):
        q, _, _, d = bvh.find_nearest(Vector(v), 0.2)
        if q is not None:
            out[i] = d
    return out


def fmt(x):
    x = x[~np.isnan(x)]
    if not len(x):
        return "    --/--  "
    return "%6.1f/%5.1f" % (1000 * x.min(), 1000 * np.median(x))


def row(tag, X, nr, ref_bvh, vis_bvh, jaw_bvh, extra=""):
    n = len(X) // nr
    for k in range(nr):
        Xk = X[k * n:(k + 1) * n]
        print("  %-14s ring %d  body %s  visible %s  jaw %s  z-neck %+6.1f %s" % (
            tag, k, fmt(heights(Xk, ref_bvh)), fmt(heights(Xk, vis_bvh, 0.03)), fmt(dists(Xk, jaw_bvh)),
            1000 * (Xk[:, 2].mean() - L["neck"][2]), extra))


# rest surfaces: the dense body (as jaw_clear sees it) and the shipped visible skin / REF
dense_bvh = L["body_bvh"]
jaw_dense = L["jaw_bvh"]
pre = CAP["pre"]
P_, F, REG = pre["PIECE"], pre["F"], pre["REG"]
skin_v = (P_ == cr.PC["body"]) | ((P_ == cr.PC["shirt_rolled"]) & (REG == cr.R["forearm_lower"]))
body_f = F[(P_[F] == cr.PC["body"]).all(axis=1)]
head_f = body_f[(REG[body_f] == cr.R["skin_head"]).all(axis=1) & (pre["V"][body_f][:, :, 2] > L["neck"][2]).all(axis=1)]
neck_f = body_f[(REG[body_f] == cr.R["neck"]).any(axis=1)]
print("visible skin faces %d, of which head/jaw %d, neck-region %d" % (len(body_f), len(head_f), len(neck_f)))
print("neck joint z %.3f; H %.3f" % (L["neck"][2], H))

ref = pre["REF"]


def bvh(V, Fx):
    return BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in Fx])


for gid in GIDS:
  if gid not in CAP["rings"]:
      continue
  G = CAP["G"][gid]
  GF = np.asarray(G["F"])
  loops = cg.boundary_loops(GF)
  comp = cg.components(GF, len(G["V"]))
  print("\n== %s %s: dense garment %d faces, %d components (sizes %s), %d boundary loops" % (
      BID, gid, len(GF), len(np.unique(comp[GF[:, 0]])), sorted(np.bincount(comp[GF[:, 0]])[np.bincount(comp[GF[:, 0]]) > 0])[-4:], len(loops)))
  for lp in loops:
      Pl = np.asarray(G["V"])[lp]
      print("   loop %-7s %4d pts comp %d  centre z-neck %+6.1f mm  |x| %.3f  y %.3f" % (
          gl.classify(gid, Pl, L), len(lp), comp[lp[0]], 1000 * (Pl[:, 2].mean() - L["neck"][2]), abs(Pl[:, 0].mean()), Pl[:, 1].mean()))
      if gl.classify(gid, Pl, L) == "neck":
          row("S0 dense", Pl, 1, dense_bvh, dense_bvh, jaw_dense, "(%d pts)" % len(lp))
  for ci, c in enumerate(CAP["rings"][gid]):
      kind = gl.KIND[(gid, "neck")]
      nr = c["nr"]
      print("\n== %s %s lod%d collar %d (%s, %d rings x %d points)" % (BID, gid, LOD, ci, kind, nr, len(c["P"])))
      row("S1 loop", c["P"], 1, dense_bvh, dense_bvh, jaw_dense)
      row("S2 profile", c["V"], nr, dense_bvh, dense_bvh, jaw_dense)
      row("S3 jaw_clear", c["after"], nr, dense_bvh, dense_bvh, jaw_dense)
      moved = np.linalg.norm(c["after"] - c["V"], axis=1)
      print("  jaw_clear moved %d of %d points, max %.1f mm, mean of moved %.1f mm; dz mean %.1f mm" % (
          (moved > 1e-6).sum(), len(moved), 1000 * moved.max(), 1000 * moved[moved > 1e-6].mean() if (moved > 1e-6).any() else 0,
          1000 * (c["after"][:, 2] - c["V"][:, 2])[moved > 1e-6].mean() if (moved > 1e-6).any() else 0))
      # locate the collar in the merged arrays (exact positions before resolve)
      from mathutils.kdtree import KDTree
      sel = np.where(P_ == cr.PC[gid])[0]
      kd = KDTree(len(sel))
      for j, i in enumerate(sel):
          kd.insert(Vector(pre["V"][i]), j)
      kd.balance()
      idx = []
      for v in c["after"]:
          _, j, d = kd.find(Vector(v))
          idx.append(sel[j] if d < 1e-7 else -1)
      idx = np.array(idx)
      print("  matched %d of %d collar points in the merged arrays" % ((idx >= 0).sum(), len(idx)))
      if (idx < 0).any():
          continue
      vis_rest = bvh(pre["V"], body_f)
      row("S3 vs shipped", pre["V"][idx], nr, bvh(ref["V"], ref["F"]), vis_rest, bvh(pre["V"], head_f))
      post = CAP["post"]
      row("S4 resolve", post["V"][idx], nr, bvh(ref["V"], ref["F"]), vis_rest, bvh(pre["V"], head_f))
      mv = np.linalg.norm(post["V"][idx] - pre["V"][idx], axis=1)
      print("  resolve moved collar points: max %.1f mm, mean %.1f mm" % (1000 * mv.max(), 1000 * mv.mean()))
      n = len(idx) // nr
      for k in range(nr):
          ii = idx[k * n:(k + 1) * n]
          print("  weights ring %d: head %.2f neck %.2f chest %.2f spine1 %.2f clav %.2f" % (
              k, bone_w(post["J"][ii], post["W"][ii], ["head"]).mean(), bone_w(post["J"][ii], post["W"][ii], ["neck"]).mean(),
              bone_w(post["J"][ii], post["W"][ii], ["chest"]).mean(), bone_w(post["J"][ii], post["W"][ii], ["spine1"]).mean(),
              bone_w(post["J"][ii], post["W"][ii], ["clavicle_L", "clavicle_R"]).mean()))
      # skin under it (visible neck skin) weights for comparison
      nv = np.unique(body_f.ravel())
      nv = nv[(np.abs(post["V"][nv][:, 2] - L["neck"][2] + 0.02) < 0.02)]
      print("  visible skin at the collar height (%d v): head %.2f neck %.2f chest %.2f" % (
          len(nv), bone_w(post["J"][nv], post["W"][nv], ["head"]).mean(), bone_w(post["J"][nv], post["W"][nv], ["neck"]).mean(),
          bone_w(post["J"][nv], post["W"][nv], ["chest"]).mean()))
      CAP.setdefault("idx", {})["%s#%d" % (gid, ci)] = (idx, nr)

# S5: posed
ctx = cc.build_context()
sol = cr.Solver(sk)
clips = {c.name: c for c in cc.make_clips(sk, ctx)}
post = CAP["post"]
for cname in CLIPS:
    c = clips[cname]
    ts, poses, _, lean = cb.sample(sk, sol, c, 15)
    fr = sorted(set([int(np.argmax(lean)), 0, len(ts) // 2]))
    for fi in fr:
        S = cr.skin_matrices(sk, poses[fi])
        X, _ = cr.lbs(post, S)
        Xr, _ = cr.lbs(post["REF"], S)
        rb = bvh(Xr, post["REF"]["F"])
        vb = bvh(X, body_f)
        jb = bvh(X, head_f)
        for gid, (idx, nr) in CAP.get("idx", {}).items():
            print("\n-- %s t=%.2f (lean %.1f) %s" % (cname, ts[fi], lean[fi], gid))
            row("S5 posed", X[idx], nr, rb, vb, jb)
