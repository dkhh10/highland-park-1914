"""No holes where covered geometry was removed (crowd r15, Part B; char_cover.py, world/src/coverMask.ts).

    blender -b --factory-startup --python-exit-code 1 -P world/blender/check_cover_holes.py -- \
        [--bodies b1,b2] [--out renders/dev/crowd/r15/cover_holes.json] [--px 0.005] [--quick]

For every body (lod0, the near men's mesh), every outfit (each paired with a headwear kind, cycling through
all six so every cap and hat is tested too; with and without the moustache alternately) and every clip
frame the penetration measure poses (check_workers._pose_frames: key times, deepest lean, six even frames),
the man is "rendered" four times, orthographic, from the front, back, left and right, at a pixel of PX
metres, as two pictures: A with every triangle of the worn pieces, B with the covered triangles removed
(the runtime's rule). Only where a removed triangle projects can A and B differ, so those pixels are the
ones cast (ray against the posed triangles, mathutils BVH):
  changed pixels: A's first hit is a removed triangle (removed geometry that would have shown);
  hole pixels:    of those, B hits nothing: background colour inside the man's silhouette.
Holes must be zero (exit 1 otherwise). The report also records, per body and outfit, the triangles drawn
and removed, which world/test/coverMask.test.ts recomputes from the shipped glb with the runtime's code.
"""
import hashlib
import json
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_clips as cc  # noqa: E402
import char_cover as ccv  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402
import check_workers as cw  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default=None):
    return ARGV[ARGV.index(name) + 1] if name in ARGV else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
OUT = os.path.join(REPO, opt("--out", "renders/dev/crowd/r15/cover_holes.json"))
PX = float(opt("--px", "0.005"))
VIEWS = {"front": (0.0, -1.0, 0.0), "back": (0.0, 1.0, 0.0), "left": (1.0, 0.0, 0.0), "right": (-1.0, 0.0, 0.0)}
HEADWEAR = [h for h, _ in cs.HEADWEAR]


def outfit_masks():
    out = []
    for k, o in enumerate(cs.OUTFITS):
        hw = HEADWEAR[k % len(HEADWEAR)]
        pcs = ["body"] + list(o["pieces"]) + ([hw] if hw != "none" else []) + (["moustache"] if k % 2 else [])
        m = 0
        for p in pcs:
            m |= 1 << cr.PC[p]
        out.append((o["id"] + "+" + hw, pcs, m))
    return out


def _raster_mask(P2, F, lo, shape):
    """Pixels (row, col) whose centres fall inside any of the projected triangles F (P2 in metres)."""
    hit = np.zeros(shape, dtype=bool)
    q = (P2 - lo) / PX - 0.5
    for f in F:
        xs, ys = q[f, 0], q[f, 1]
        x0, x1 = max(0, int(math.floor(xs.min()))), min(shape[1] - 1, int(math.ceil(xs.max())))
        y0, y1 = max(0, int(math.floor(ys.min()))), min(shape[0] - 1, int(math.ceil(ys.max())))
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(d) < 1e-14:
            continue
        l0 = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / d
        l1 = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / d
        m = (l0 >= 0) & (l1 >= 0) & (1 - l0 - l1 >= 0)
        hit[gy[m], gx[m]] = True
    return np.argwhere(hit)


def check_body(bid, ctx, quick=False):
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    arr = cr.body_arrays(sk, 0)
    if "COVER" not in arr:
        raise SystemExit("check_cover_holes: body %s lod0 has no COVER mask (HP_CHAR_NO_COVER set?)" % bid)
    F, P, cover = arr["F"], arr["PIECE"], arr["COVER"]
    fpc = P[F[:, 0]]
    rows = []
    frames = []
    for c in cc.make_clips(sk, ctx):
        for t, pose in cw._pose_frames(sk, sol, c):
            frames.append((c.name, t, pose))
    if quick:
        frames = frames[::7]
    masks = outfit_masks()
    worn_sets = []
    for name, pcs, m in masks:
        worn = np.isin(fpc, [cr.PC[p] for p in pcs])
        hid = worn & ccv.hidden_faces(F, cover, m)
        worn_sets.append((name, m, np.where(worn)[0], np.where(hid)[0], np.where(worn & ~hid)[0]))
        rows.append(dict(body=bid, outfit=name, mask=m, drawnTriangles=int((worn & ~hid).sum()),
                         removedTriangles=int(hid.sum()), frames=0, views=0, candidatePixels=0,
                         changedPixels=0, holePixels=0, worst=None))
    for fi, (cname, t, pose) in enumerate(frames):
        X, _ = cr.lbs(arr, cr.skin_matrices(sk, pose))
        Xl = [tuple(v) for v in X]
        for (name, m, wa, hd, vb), row in zip(worn_sets, rows):
            row["frames"] += 1
            if not len(hd):
                continue
            ta = BVHTree.FromPolygons(Xl, [tuple(int(i) for i in F[k]) for k in wa])
            tb = BVHTree.FromPolygons(Xl, [tuple(int(i) for i in F[k]) for k in vb])
            hidden_local = set(np.searchsorted(wa, hd).tolist())
            for vn, d in VIEWS.items():
                d = np.array(d)
                # image plane basis: right = up x d, up = z
                up = np.array([0.0, 0.0, 1.0])
                right = np.cross(up, d)
                P2 = np.stack([X @ right, X[:, 2]], axis=1)
                lo = P2[np.unique(F[wa])].min(axis=0) - 2 * PX
                hi = P2[np.unique(F[wa])].max(axis=0) + 2 * PX
                shape = (int((hi[1] - lo[1]) / PX) + 1, int((hi[0] - lo[0]) / PX) + 1)
                pix = _raster_mask(P2, F[hd], lo, shape)
                row["views"] += 1
                row["candidatePixels"] += int(len(pix))
                depth = float((X @ d).min()) - 1.0
                dv = Vector(tuple(d))
                ch = holes = 0
                for r_, c_ in pix:
                    px_ = lo[0] + (c_ + 0.5) * PX
                    py_ = lo[1] + (r_ + 0.5) * PX
                    o = Vector(tuple(right * px_ + up * py_ + d * depth))
                    ha = ta.ray_cast(o, dv, 10.0)
                    if ha[0] is None or ha[2] not in hidden_local:
                        continue
                    ch += 1
                    if tb.ray_cast(o, dv, 10.0)[0] is None:
                        holes += 1
                row["changedPixels"] += ch
                row["holePixels"] += holes
                if holes and (row["worst"] is None or holes > row["worst"]["holes"]):
                    row["worst"] = dict(clip=cname, t=round(float(t), 3), view=vn, holes=holes)
        if fi % 40 == 0:
            print("holes %s: frame %d of %d (%s), holes so far %d" % (bid, fi, len(frames), cname, sum(r["holePixels"] for r in rows)))
    h = hashlib.sha256()
    for a in (F.astype(np.int64), P.astype(np.int64), cover.astype(np.int64)):
        h.update(np.ascontiguousarray(a).tobytes())
    return rows, len(frames), h.hexdigest()


def main():
    t0 = time.time()
    ctx = cc.build_context()
    rep = {"tool": "world/blender/check_cover_holes.py", "pixel_m": PX, "views": list(VIEWS),
           "rule": "a triangle is removed when the AND of its vertices' COVER masks shares a bit with the piece mask",
           "bodies": {}, "rows": []}
    for bid in BODIES:
        rows, nfr, digest = check_body(bid, ctx, "--quick" in ARGV)
        rep["bodies"][bid] = dict(frames=nfr, arraysSha256=digest)
        rep["rows"] += rows
        print("holes %s: %d frames, %d hole pixels, %d changed pixels over %d candidates" % (
            bid, nfr, sum(r["holePixels"] for r in rows), sum(r["changedPixels"] for r in rows),
            sum(r["candidatePixels"] for r in rows)))
    rep["holePixels"] = sum(r["holePixels"] for r in rep["rows"])
    rep["changedPixels"] = sum(r["changedPixels"] for r in rep["rows"])
    rep["seconds"] = round(time.time() - t0, 1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(rep, f, indent=1)
        f.write("\n")
    print("cover holes: %d hole pixels, %d changed pixels (%s)" % (rep["holePixels"], rep["changedPixels"], OUT))
    if rep["holePixels"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
