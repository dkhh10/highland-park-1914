"""No holes where covered geometry was removed (crowd r15, Part B; char_cover.py, world/src/coverMask.ts).

    blender -b --factory-startup --python-exit-code 1 -P world/blender/check_cover_holes.py -- \
        [--bodies b1,b2] [--out renders/dev/crowd/r15/cover_holes.json] [--px 0.005] [--every 1] [--offset 0] [--fix [--rings 1]]

For every body (lod0, the near men's mesh), every outfit (each paired with a headwear kind, cycling through
all of them so every cap and hat is tested; with and without the moustache alternately) and every clip frame
the penetration measure poses (check_workers._pose_frames; --every N takes every Nth), the posed man is
projected orthographically from the front, back, left and right onto a grid of PX metres, twice:
  A: the triangles of the worn pieces (everything, the r14 drawing),
  B: the same less the covered triangles the runtime leaves out.
Only triangles facing the view count (so a gap that would show the inside of the far side counts as a hole,
whether the material culls back faces or not). Coverage is the set of pixels hit by a barycentric lattice
over each triangle with spacing at most PX/2 (every pixel a triangle fully contains, and every pixel its
edges cross, is hit). Since B's triangles are a subset of A's,
  hole pixels = pixels covered in A and not in B = background (or the far side's inside) shown inside the
                silhouette where the r14 drawing showed the man.
Hole pixels must be zero (exit 1 otherwise).

--fix: every removed triangle with a lattice sample on a hole pixel is restored: the cover bits that removed it
are cleared on its three vertices and their one-ring neighbours, and the clears are written (merged with the
earlier ones) to build/char_cover/char.worker.uncover.json (not shipped), which char_cover.apply_uncover applies at build time.
Restoring triangles only adds to B, so the hole pixels of the frames checked go to zero; a run without --fix
on other frames (--offset) is the independent check. The report also records, per body and outfit, the triangles drawn
and removed, which world/test/coverMask.test.ts recomputes from the shipped glb with the runtime's code.
"""
import hashlib
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
# crowd r15 follow-up (D-ruling of the chief architect): cover masking is not shipped; the build computes the
# masks only when asked (HP_CHAR_COVER=1), which this tool does for its own in-memory build
os.environ["HP_CHAR_COVER"] = "1"

import numpy as np  # noqa: E402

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
EVERY = int(opt("--every", "1"))
OFFSET = int(opt("--offset", "0"))
FIX = "--fix" in ARGV
RINGS = int(opt("--rings", "1"))   # --fix: neighbour rings restored with each culprit triangle
VIEWS = {"front": (0.0, -1.0, 0.0), "back": (0.0, 1.0, 0.0), "left": (1.0, 0.0, 0.0), "right": (-1.0, 0.0, 0.0)}
HEADWEAR = [h for h, _ in cs.HEADWEAR]
_LAT = {}


def lattice(n):
    """Barycentric lattice with n steps per edge (all (i, j, k) with i + j + k = n) / n."""
    if n not in _LAT:
        pts = [(i, j, n - i - j) for i in range(n + 1) for j in range(n + 1 - i)]
        _LAT[n] = np.array(pts, dtype=np.float64) / n
    return _LAT[n]


def culprits(P2, F, lo, shape, holes):
    """Indices into F of the triangles with a lattice sample on a hole pixel."""
    T = P2[F]
    e = np.max(np.linalg.norm(T - np.roll(T, 1, axis=1), axis=2), axis=1)
    steps = np.maximum(1, np.ceil(e / (0.5 * PX))).astype(int)
    out = []
    for n in np.unique(steps):
        idx = np.where(steps == n)[0]
        L = lattice(int(n))
        pts = np.einsum("mk,tkd->tmd", L, T[idx])
        c = ((pts - lo) / PX).astype(int)
        ok = (c[..., 0] >= 0) & (c[..., 0] < shape[1]) & (c[..., 1] >= 0) & (c[..., 1] < shape[0])
        h = np.zeros(ok.shape, dtype=bool)
        h[ok] = holes[c[..., 1][ok], c[..., 0][ok]]
        out.append(idx[h.any(axis=1)])
    return np.concatenate(out) if out else np.zeros(0, dtype=int)


def coverage(P2, F, lo, shape):
    """Boolean (rows, cols) grid: pixels hit by the lattices of the triangles F (P2: projected positions)."""
    hit = np.zeros(shape, dtype=bool)
    if not len(F):
        return hit
    T = P2[F]                                                     # (n, 3, 2)
    e = np.max(np.linalg.norm(T - np.roll(T, 1, axis=1), axis=2), axis=1)
    steps = np.maximum(1, np.ceil(e / (0.5 * PX))).astype(int)
    for n in np.unique(steps):
        sel = T[steps == n]
        L = lattice(int(n))                                       # (m, 3)
        pts = np.einsum("mk,tkd->tmd", L, sel).reshape(-1, 2)
        c = ((pts - lo) / PX).astype(int)
        ok = (c[:, 0] >= 0) & (c[:, 0] < shape[1]) & (c[:, 1] >= 0) & (c[:, 1] < shape[0])
        hit[c[ok, 1], c[ok, 0]] = True
    return hit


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


def check_body(bid, ctx):
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    arr = cr.body_arrays(sk, 0)
    if "COVER" not in arr:
        raise SystemExit("check_cover_holes: body %s lod0 has no COVER mask (the tool sets HP_CHAR_COVER=1; a cached build without it?)" % bid)
    F, P, cover = arr["F"], arr["PIECE"], arr["COVER"]
    fpc = P[F[:, 0]]
    frames = []
    for c in cc.make_clips(sk, ctx):
        for t, pose in cw._pose_frames(sk, sol, c):
            frames.append((c.name, t, pose))
    frames = frames[OFFSET::EVERY]
    cover = cover.astype(np.int64).copy()
    clear = {}
    nbr = [set() for _ in range(len(arr["V"]))]
    if FIX:
        for a, b_, c_ in F:
            nbr[a] |= {b_, c_}
            nbr[b_] |= {a, c_}
            nbr[c_] |= {a, b_}
    outfits = outfit_masks()

    def make_sets():
        out = []
        for name, pcs, m in outfits:
            worn = np.isin(fpc, [cr.PC[p] for p in pcs])
            hid = worn & ccv.hidden_faces(F, cover, m)
            out.append((np.where(worn & ~hid)[0], np.where(hid)[0]))
        return out
    sets = make_sets()
    rows = []
    for (name, pcs, m), (vis, hd) in zip(outfits, sets):
        rows.append(dict(body=bid, outfit=name, mask=m, drawnTriangles=int(len(vis)),
                         removedTriangles=int(len(hd)), frames=0, views=0, removedPixels=0, holePixels=0, worst=None))
    up = np.array([0.0, 0.0, 1.0])
    changed = False
    for fi, (cname, t, pose) in enumerate(frames):
        X, _ = cr.lbs(arr, cr.skin_matrices(sk, pose))
        Fn = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
        for vn, d in VIEWS.items():
            d = np.array(d)
            right = np.cross(up, d)
            P2 = np.stack([X @ right, X[:, 2]], axis=1)
            facing = (Fn @ d) < 0                                  # towards the camera (camera looks along d)
            lo = P2.min(axis=0) - 2 * PX
            hi = P2.max(axis=0) + 2 * PX
            shape = (int((hi[1] - lo[1]) / PX) + 2, int((hi[0] - lo[0]) / PX) + 2)
            for oi, ((vis, hd), row) in enumerate(zip(sets, rows)):
                if vn == "front":
                    row["frames"] += 1
                row["views"] += 1
                if not len(hd):
                    continue
                hf = hd[facing[hd]]
                if not len(hf):
                    continue
                rem = coverage(P2, F[hf], lo, shape)
                drawn = coverage(P2, F[vis[facing[vis]]], lo, shape)
                hm = rem & ~drawn
                holes = int(hm.sum())
                if FIX and holes:
                    m = outfits[oi][2]
                    for t in hf[culprits(P2, F[hf], lo, shape, hm)]:
                        bits = int(cover[F[t, 0]] & cover[F[t, 1]] & cover[F[t, 2]] & m)
                        ring = set(int(i) for i in F[t])
                        for _ in range(RINGS):                   # the triangle and RINGS rings round it
                            ring |= set().union(*(nbr[i] for i in ring))
                        for v in ring:
                            if cover[v] & bits:
                                clear[v] = clear.get(v, 0) | (int(cover[v]) & bits)
                                cover[v] &= ~bits
                    changed = True
                row["removedPixels"] += int(rem.sum())
                row["holePixels"] += holes
                if holes and (row["worst"] is None or holes > row["worst"]["holes"]):
                    row["worst"] = dict(clip=cname, t=round(float(t), 3), view=vn, holes=holes)
        if FIX and changed:
            sets = make_sets()
            changed = False
        if fi % 25 == 0:
            print("holes %s: frame %d of %d (%s), hole pixels so far %d" % (
                bid, fi, len(frames), cname, sum(r["holePixels"] for r in rows)), flush=True)
    if FIX:
        for r, (vis, hd) in zip(rows, make_sets()):
            r["drawnTriangles"], r["removedTriangles"] = int(len(vis)), int(len(hd))
    h = hashlib.sha256()
    for a in (F.astype(np.int64), P.astype(np.int64), cover.astype(np.int64)):
        h.update(np.ascontiguousarray(a).tobytes())
    return rows, len(frames), h.hexdigest(), dict(meshKey=ccv.mesh_key(arr), clear=clear)


def write_uncover(bid, fx):
    p = os.path.join(REPO, ccv.UNCOVER)
    d = json.load(open(p)) if os.path.exists(p) else {
        "note": "cover bits cleared by world/blender/check_cover_holes.py --fix (crowd r15): [vertex, bits] per body, "
                "for the lod0 mesh with this meshKey (char_cover.mesh_key); applied by char_cover.apply_uncover",
        "bodies": {}}
    old = d["bodies"].get(bid)
    merged = {}
    if old and old["meshKey"] == fx["meshKey"]:
        merged = {int(v): int(b) for v, b in old["clear"]}
    for v, b in fx["clear"].items():
        merged[int(v)] = merged.get(int(v), 0) | int(b)
    d["bodies"][bid] = dict(meshKey=fx["meshKey"], clear=[[v, merged[v]] for v in sorted(merged)])
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + ".tmp", "w") as f:            # written whole, then moved: a crash leaves the old file
        json.dump(d, f, separators=(",", ":"))
        f.write("\n")
    os.replace(p + ".tmp", p)
    print("uncover %s: %d new vertices, %d in all (%s)" % (bid, len(fx["clear"]), len(merged), p), flush=True)


def main():
    t0 = time.time()
    ctx = cc.build_context()
    rep = {"tool": "world/blender/check_cover_holes.py", "pixel_m": PX, "views": list(VIEWS), "everyNthFrame": EVERY, "frameOffset": OFFSET, "fix": FIX,
           "rule": "a triangle is removed when the AND of its vertices' COVER masks shares a bit with the piece mask",
           "hole": "pixel covered by the view-facing worn triangles (r14 drawing) and not by the view-facing drawn ones",
           "bodies": {}, "rows": []}
    for bid in BODIES:
        rows, nfr, digest, fx = check_body(bid, ctx)
        if FIX:
            write_uncover(bid, fx)
        rep["bodies"][bid] = dict(frames=nfr, arraysSha256=digest)
        rep["rows"] += rows
        print("holes %s: %d frames, %d hole pixels over %d removed-triangle pixels" % (
            bid, nfr, sum(r["holePixels"] for r in rows), sum(r["removedPixels"] for r in rows)), flush=True)
    rep["holePixels"] = sum(r["holePixels"] for r in rep["rows"])
    rep["removedPixels"] = sum(r["removedPixels"] for r in rep["rows"])
    rep["seconds"] = round(time.time() - t0, 1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(rep, f, indent=1)
        f.write("\n")
    print("cover holes: %d hole pixels over %d removed-triangle pixels (%s)" % (rep["holePixels"], rep["removedPixels"], OUT))
    if rep["holePixels"] and not FIX:
        sys.exit(1)


if __name__ == "__main__":
    main()
