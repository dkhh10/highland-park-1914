"""Cloth maps of the shared character atlas (crowd r13): where each garment gathers into folds,
measured on the garments' own geometry in the rest pose and in the clips' bent poses, and where
the garments' construction lines fall in chart coordinates. Input of gen_char_textures.py (fold
and seam normal map, AO tone break).

    HP_MAKEHUMAN_DIR=<makehuman data> blender -b --factory-startup -P world/blender/char_cloth_maps.py -- [--bodies b1,b4]

Method (no image input of any kind):
  1. Each body's lod0 mesh with its atlas coordinates (char_mh_build.body_arrays, TEXCOORD_2).
  2. For the extreme frames of every clip (check_workers._pose_frames: key times, deepest lean and
     4 spread frames), every garment triangle is skinned (char_rig.lbs) and its strain against the
     rest pose is taken in atlas space: J = E D^-1 maps atlas uv to 3D for the rest (Jr) and the
     posed (Jp) triangle; the eigenvalues of inv(Jr^T Jr)(Jp^T Jp) are the squared principal
     stretches. Compression c = max(0, 1 - sqrt(lambda_min)) along the eigenvector of lambda_min.
  3. c is splatted into a 512 px atlas grid (28 barycentric samples per triangle) as a mean over
     frames; the compression direction is carried as the doubled angle (cos 2a, sin 2a) so opposite
     directions add up. Mean over the bodies given (default all five). Folds run across the
     compression (gen_char_textures.py draws them perpendicular to it).
  4. Landmarks per chart in normalised chart coordinates (cu, cv of char_uv.params): waist, hip,
     crotch, knee, elbow, wrist, shoulder top, armpit, neck base, and the cv range of every garment
     piece on every chart (hems, cuffs, rolled cuffs, apron top and hem). Mean over the bodies.

Writes build/assets/char/tex/cloth_maps.npz (gather, c2, s2, count; 512 x 512, glTF uv rows) and
build/assets/char/tex/cloth_landmarks.json. Both git-ignored, rebuilt by this script.
"""

import json
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import build_paths  # noqa: E402
import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_garments as cg  # noqa: E402
import char_rig as cr  # noqa: E402
import char_uv as cu  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, build_paths.CHAR_TEX_BUILD)
M = 512
GARMENT_PIECES = ("shirt_long", "shirt_rolled", "jacket", "trousers", "overalls", "waistcoat", "apron_long",
                  "apron_half")


def pose_frames(sk, sol, c, fps=15, n_even=4):
    ts, poses, _, lean = cb.sample(sk, sol, c, fps)
    idx = set(int(round(i * (len(ts) - 1) / max(1, n_even - 1))) for i in range(n_even))
    idx.add(int(np.argmax(lean)))
    for k in c.key_times:
        idx.add(min(range(len(ts)), key=lambda i: abs(ts[i] - k)))
    return [poses[i] for i in sorted(idx)]


def strain(Er, Ep, Dinv):
    """lambda_min (squared stretch) and its atlas-space direction per triangle."""
    Jr = np.einsum("tij,tjk->tik", Er, Dinv)          # (t, 3, 2)
    Jp = np.einsum("tij,tjk->tik", Ep, Dinv)
    Gr = np.einsum("tji,tjk->tik", Jr, Jr)            # (t, 2, 2)
    Gp = np.einsum("tji,tjk->tik", Jp, Jp)
    det = Gr[:, 0, 0] * Gr[:, 1, 1] - Gr[:, 0, 1] * Gr[:, 1, 0]
    det = np.where(np.abs(det) < 1e-30, 1e-30, det)
    inv = np.stack([np.stack([Gr[:, 1, 1], -Gr[:, 0, 1]], -1), np.stack([-Gr[:, 1, 0], Gr[:, 0, 0]], -1)], 1) / det[:, None, None]
    A = np.einsum("tij,tjk->tik", inv, Gp)
    tr = A[:, 0, 0] + A[:, 1, 1]
    dt = A[:, 0, 0] * A[:, 1, 1] - A[:, 0, 1] * A[:, 1, 0]
    disc = np.sqrt(np.maximum(tr * tr / 4 - dt, 0.0))
    lmin = tr / 2 - disc
    # eigenvector of lmin: (A - l I) v = 0 -> v = (A01, lmin - A00) or (lmin - A11, A10)
    v1 = np.stack([A[:, 0, 1], lmin - A[:, 0, 0]], -1)
    v2 = np.stack([lmin - A[:, 1, 1], A[:, 1, 0]], -1)
    use2 = np.linalg.norm(v2, axis=1) > np.linalg.norm(v1, axis=1)
    v = np.where(use2[:, None], v2, v1)
    v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)
    return np.maximum(lmin, 0.0), v


def lattice(k):
    return np.array([(i / k, j / k, 1 - (i + j) / k) for i in range(k + 1) for j in range(k + 1 - i)])


BARY = lattice(6)          # 28 samples per triangle
BARY_DENSE = lattice(12)   # 91: outlines of the aprons and the bib


def splat(UVt, vals, grids, bary=None):
    """Add per-triangle values at barycentric samples into M x M grids (glTF uv: row = v)."""
    B = BARY if bary is None else bary
    P = np.einsum("sk,tkd->tsd", B, UVt)          # (t, s, 2)
    col = np.clip((P[..., 0] * M).astype(int), 0, M - 1).ravel()
    row = np.clip((P[..., 1] * M).astype(int), 0, M - 1).ravel()
    for g, v in zip(grids, vals):
        np.add.at(g, (row, col), np.repeat(v, len(B)))


def body_maps(bid, ctx):
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    arr = cr.body_arrays(sk, 0)
    V, F, P_, UV = arr["V"], arr["F"], arr["PIECE"], arr["UV2"]
    gp = [cr.PC[p] for p in GARMENT_PIECES]
    tri = F[np.isin(P_[F], gp).all(axis=1)]
    UVt = UV[tri]
    D = np.stack([UVt[:, 1] - UVt[:, 0], UVt[:, 2] - UVt[:, 0]], -1)          # (t, 2, 2) columns d1 d2
    detD = D[:, 0, 0] * D[:, 1, 1] - D[:, 0, 1] * D[:, 1, 0]
    ok = np.abs(detD) > 1e-12
    tri, UVt, D, detD = tri[ok], UVt[ok], D[ok], detD[ok]
    Dinv = np.stack([np.stack([D[:, 1, 1], -D[:, 0, 1]], -1), np.stack([-D[:, 1, 0], D[:, 0, 0]], -1)], 1) / detD[:, None, None]
    Er = np.stack([V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]], -1)
    acc = np.zeros(len(tri))
    c2 = np.zeros(len(tri))
    s2 = np.zeros(len(tri))
    n = 0
    for c in cc.make_clips(sk, ctx):
        for P in pose_frames(sk, sol, c):
            X, _ = cr.lbs(arr, cr.skin_matrices(sk, P))
            Ep = np.stack([X[tri[:, 1]] - X[tri[:, 0]], X[tri[:, 2]] - X[tri[:, 0]]], -1)
            lmin, v = strain(Er, Ep, Dinv)
            comp = np.clip(1.0 - np.sqrt(lmin), 0.0, 0.5)
            a = np.arctan2(v[:, 1], v[:, 0])
            acc += comp
            c2 += comp * np.cos(2 * a)
            s2 += comp * np.sin(2 * a)
            n += 1
    grids = [np.zeros((M, M)) for _ in range(4)]
    splat(UVt, [acc / n, c2 / n, s2 / n, np.ones(len(tri))], grids)
    # coverage of the aprons and the overall bib in the atlas (their outlines carry the hems)
    tp = P_[tri[:, 0]]
    for p in ("apron_long", "apron_half", "overalls"):
        g = np.zeros((M, M))
        m = tp == cr.PC[p]
        splat(UVt[m], [np.ones(int(m.sum()))], [g], BARY_DENSE)
        grids.append(g)
    print("cloth maps %s: %d garment triangles, %d posed frames, mean compression %.3f, p95 %.3f"
          % (bid, len(tri), n, float((acc / n).mean()), float(np.percentile(acc / n, 95))))
    return grids, landmarks(sk, arr)


def landmarks(sk, arr):
    import char_mh_build as mb
    b = mb._base(sk)
    L = cg.landmarks(sk, b)
    J = b["J"]
    fns = cu.params(arr, L, J)
    s, H = L["s"], L["H"]

    def cv(chart, p):
        f, _ = fns[chart]
        u, v = f(np.array([p], dtype=np.float64))
        return float(np.asarray(u)[0]), float(np.asarray(v)[0])
    knee = np.array(sk.bones["thigh_L"][1])
    hip = np.array(J["l-upper-leg"])
    sh = L["sh_l"]
    out = {
        "torso": {"waist": cv("torso", (0.0, L["yc"] - 0.2, L["waist"]))[1],
                  "hip": cv("torso", (0.0, L["yc"] - 0.2, hip[2]))[1],
                  "armpit": cv("torso", (0.0, L["yc"] - 0.2, sh[2] - 0.075 * s))[1],
                  "shoulder": cv("torso", (0.0, L["yc"] - 0.2, sh[2] + 0.03 * s))[1],
                  "neck": cv("torso", (0.0, L["yc"] - 0.2, L["neck"][2]))[1],
                  "side_u": cv("torso", (1.0, L["yc"], L["waist"]))[0]},
        "vest": {"waist": cv("vest", (0.0, L["yc"] - 0.2, L["waist"]))[1],
                 "armpit": cv("vest", (0.0, L["yc"] - 0.2, sh[2] - 0.075 * s))[1],
                 "neck": cv("vest", (0.0, L["yc"] - 0.2, L["neck"][2]))[1]},
        "sleeve_L": {"elbow": cv("sleeve_L", L["el_l"])[1], "wrist": cv("sleeve_L", L["wr_l"])[1],
                     "front_u": cv("sleeve_L", L["el_l"] + np.array([0.0, -0.1, 0.0]))[0]},
        "apron": {"waist": cv("apron", (0.0, -0.3, L["waist"]))[1], "knee": cv("apron", (0.0, -0.3, knee[2]))[1],
                  "crotch": cv("apron", (0.0, -0.3, hip[2] - 0.06 * s))[1]},
    }
    out["vest"]["back_strap"] = cv("vest", (0.0, L["yc"] + 0.2, L["waist"] + 0.06 * s))[1]
    yf = L["yc"] - 0.25          # in front of the body (rays from the front give the centre-front u)
    yb = L["yc"] + 0.25
    for S, sd in (("L", "l"), ("R", "r")):
        sg = 1.0 if S == "L" else -1.0
        kn = np.array(sk.bones["thigh_" + S][1])
        hp = np.array(J["%s-upper-leg" % sd])
        ch_ = "leg_" + S
        wz = L["waist"] - 0.02 * s
        out[ch_] = {"knee": cv(ch_, kn)[1], "crotch": cv(ch_, (hp[0], hp[1], hp[2] - 0.06 * s))[1],
                    "hip": cv(ch_, hp)[1], "waist": cv(ch_, (hp[0], hp[1], L["waist"]))[1],
                    "front_u": cv(ch_, kn + np.array([0.0, -0.2, 0.0]))[0],
                    "outer_u": cv(ch_, kn + np.array([sg * 0.2, 0.0, 0.0]))[0],
                    "fly_u": cv(ch_, (sg * 0.004, yf, wz))[0],
                    "brace_front_u": cv(ch_, (sg * 0.072 * s, yf, wz))[0],
                    "brace_back_u": cv(ch_, (sg * 0.061 * s, yb, wz))[0],
                    "pocket_u": cv(ch_, (sg * 0.15 * s, yf, wz))[0]}
    # cv range of every garment piece on every chart (hems, cuffs, apron edges)
    ch = arr["UV2_CHART"]
    UV = arr["UV2"]
    pr = {}
    for p in GARMENT_PIECES + ("braces",):
        m = arr["PIECE"] == cr.PC[p]
        for c in np.unique(ch[m]):
            if c not in cu.RECTS:
                continue
            x0, y0, w, h = cu.RECTS[c]
            mm = m & (ch == c)
            v = (1.0 - UV[mm, 1] - y0) / h
            pr.setdefault(p, {})[str(c)] = [round(float(np.percentile(v, 1)), 4), round(float(np.percentile(v, 99)), 4)]
    out["pieces"] = pr
    return out


def mean_dicts(ds):
    if isinstance(ds[0], dict):
        return {k: mean_dicts([d[k] for d in ds if k in d]) for k in ds[0]}
    if isinstance(ds[0], list):
        return [round(float(np.mean([d[i] for d in ds])), 4) for i in range(len(ds[0]))]
    return round(float(np.mean(ds)), 4)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    bodies = argv[argv.index("--bodies") + 1].split(",") if "--bodies" in argv else ["b1", "b2", "b3", "b4", "b5"]
    t0 = time.time()
    ctx = cc.build_context()
    tot = [np.zeros((M, M)) for _ in range(7)]
    lms = []
    for bid in bodies:
        g, lm = body_maps(bid, ctx)
        lms.append(lm)
        for a, b in zip(tot, g):
            a += b
    acc, c2, s2, cnt, cal, cah, cov = tot
    k = np.maximum(cnt, 1e-9)
    os.makedirs(OUT, exist_ok=True)
    np.savez_compressed(os.path.join(OUT, "cloth_maps.npz"), gather=acc / k, c2=c2 / k, s2=s2 / k, count=cnt,
                        cover_apron_long=cal, cover_apron_half=cah, cover_overalls=cov)
    lm = mean_dicts(lms)
    lm["bodies"] = bodies
    with open(os.path.join(OUT, "cloth_landmarks.json"), "w") as f:
        json.dump(lm, f, indent=1)
    print("cloth maps written (%s), %.0f s" % (", ".join(bodies), time.time() - t0))


if __name__ == "__main__":
    main()
