"""Crowd r30 (QA round 16 W02 "blocky head"): how much of each near man's hair shell a view's camera sees, in pixels.

For every view (a render sidecar: camera position, yaw, pitch, horizontal field and frame size) and its who record,
the men drawn on the near rig (who "near", the 24 nearest) are posed as the scene check poses them (the build's clip
code, the per-man stance, the stance root, the mirror) with the pieces each man wears (build/r30/pieces.ts: body,
face_detail, his outfit's pieces, his headwear, a moustache). The hair shell (region hair of the body piece, layer 1)
is sampled on a barycentric lattice; a sample counts as seen when it faces the camera, lies in the frame, and a ray
from the camera reaches it (within 3 mm) past every worn triangle of every posed man within 14 m (the man himself,
his cap, his neighbours). Machinery, benches and the building are not in the occluder set (the count is an upper
bound for them). A sample's pixels: its area x cos(view angle) / distance^2 x f^2, f = (width / 2) / tan(hfov / 2).

    blender -b --factory-startup -P world/blender/diag_shell_visible.py -- <out.json> <pieces.json> \
        <sidecar.json> <who.json> [<sidecar.json> <who.json> ...]

Prints per view the near men with their seen shell pixels; a man "shows shell" above SHOW_PX, and "shows long facets"
when the pixels on shell triangles with a longest edge over BIG_M are above SHOW_PX. A diagnostic: never
part of a score. Uses the build's arrays (the code in this tree), not the shipped glbs.
"""
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402
import char_stance  # noqa: E402
import check_workers as cw  # noqa: E402

SHOW_PX = 25.0       # pixels of the render frame: about 5 x 5 (estimate of "more than a few pixels")
NEAR_MAX = 24        # the runtime's near slots (crowd.ts maxNear)
NEAR_M = 12.0        # the high tier's near distance (crowd.ts nearDistM)
OCC_M = 14.0
SUB = 3
BIG_M = 0.045        # a shell triangle with a longest edge over this reads as a flat plate at 3 m (estimate; main's b5 has
                     # 17 such triangles, the refined shell none)
_B = {}


def body(bid, var, ctx):
    if (bid, "arr") not in _B:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        arr = cr.body_arrays(sk, 0)
        _B[(bid, "arr")] = arr
    if (bid, var) not in _B:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sk.variant = var
        _B[(bid, var)] = (sk, cr.Solver(sk), {c.name: c for c in cc.make_clips(sk, ctx)}, {})
    return _B[(bid, var)], _B[(bid, "arr")]


def posed(m, worn, ctx):
    name, var = m["clip"], None
    if re.search(r"\.v\d$", name):
        name, var = name[:-3], name[-2:]
    (sk, sol, clips, samp), arr = body(m["body"], var, ctx)
    c = clips[name]
    if name not in samp:
        sk.variant = var
        samp[name] = cb.sample(sk, sol, c, 30)[:2]
    ts, poses = samp[name]
    tt = m["t"] % c.duration if c.duration > 0 else 0.0
    P_ = poses[min(range(len(ts)), key=lambda i: abs(ts[i] - tt))]
    if not re.match(r"(walk|carry)\.", m["clip"]):
        P_ = char_stance.apply(P_, char_stance.params(m["id"]))
    S = cr.skin_matrices(sk, P_)
    X = np.asarray(cr.lbs(arr, S)[0], dtype=float)
    root, yaw = cw._stance_root(m["pos"], m["yaw"], m["id"], m["clip"])
    sx = -1.0 if m["mirror"] else 1.0
    cy, sy = math.cos(yaw), math.sin(yaw)
    g = np.stack([X[:, 0] * sx, X[:, 2], -X[:, 1]], axis=1)
    Xw = np.stack([cy * g[:, 0] + sy * g[:, 2] + root[0], g[:, 1] + root[1], -sy * g[:, 0] + cy * g[:, 2] + root[2]], axis=1)
    F = np.asarray(arr["F"])
    if sx < 0:
        F = F[:, ::-1]
    pc = np.asarray(arr["PIECE"])
    wmask = np.isin(pc, [cr.PC[p] for p in worn if p in cr.PC])
    Fw = F[wmask[F].all(axis=1)]
    reg, lay = np.asarray(arr["REG"]), np.asarray(arr["LAYER"])
    shell = (pc == cr.PC["body"]) & (reg == cr.R["hair"]) & (lay == 1)
    Fs = F[shell[F].all(axis=1)]
    return dict(X=Xw, Fw=Fw, Fs=Fs)


def camera(sc):
    p = sc["cameraPose"] if sc.get("cameraPose") else sc["pose"]
    pos = np.array(p["position"], dtype=float)
    yaw, pitch = float(p["yaw"]), float(p["pitch"])
    fwd = np.array([-math.sin(yaw) * math.cos(pitch), math.sin(pitch), -math.cos(yaw) * math.cos(pitch)])
    right = np.array([math.cos(yaw), 0.0, -math.sin(yaw)])
    up = np.cross(right, fwd)
    W, H = int(sc["width"]), int(sc["height"])
    tx = math.tan(math.radians(float(p["hfovDeg"])) / 2)
    return pos, fwd, right, up, W, H, tx, tx * H / W


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out, pieces = argv[0], json.load(open(argv[1]))
    pairs = list(zip(argv[2::2], argv[3::2]))
    ctx = cc.build_context()
    bc = np.array([(i, j, SUB - i - j) for i in range(SUB + 1) for j in range(SUB + 1 - i)], dtype=float) / SUB
    res = []
    for scp, whop in pairs:
        sc, who = json.load(open(scp)), json.load(open(whop))
        pos, fwd, right, up, W, H, tx, ty = camera(sc)
        f = (W / 2) / tx
        wp = pieces[os.path.basename(whop)]
        men = [m for m in who["men"] if not m["bg"]]
        near = sorted([m for m in men if m["near"] and m["d"] <= NEAR_M], key=lambda m: m["d"])[:NEAR_MAX]
        occ = [m for m in men if m["d"] <= OCC_M]
        P = {m["id"]: posed(m, wp[m["id"]]["pieces"], ctx) for m in occ}
        allV, allF, off = [], [], 0
        for q in P.values():
            allV.append(q["X"])
            allF.append(q["Fw"] + off)
            off += len(q["X"])
        V_ = np.concatenate(allV)
        F_ = np.concatenate(allF)
        tree = BVHTree.FromPolygons([tuple(v) for v in V_], [tuple(int(i) for i in t) for t in F_])
        rows = []
        for m in near:
            q = P[m["id"]]
            X, Fs = q["X"], q["Fs"]
            if not len(Fs):
                continue
            A, Bv, Cv = X[Fs[:, 0]], X[Fs[:, 1]], X[Fs[:, 2]]
            n = np.cross(Bv - A, Cv - A)
            area = 0.5 * np.linalg.norm(n, axis=1)
            n = n / np.maximum(2 * area[:, None], 1e-12)
            px = big_px = 0.0
            seen_t = 0
            le = np.max(np.stack([np.linalg.norm(Bv - A, axis=1), np.linalg.norm(Cv - Bv, axis=1), np.linalg.norm(A - Cv, axis=1)]), axis=0)
            for t in range(len(Fs)):
                vis_t = False
                for w in bc:
                    p = w[0] * A[t] + w[1] * Bv[t] + w[2] * Cv[t]
                    d = p - pos
                    L = float(np.linalg.norm(d))
                    dz = d @ fwd
                    if dz <= 0.05 or abs(d @ right) / dz > tx or abs(d @ up) / dz > ty:
                        continue
                    cosv = -(n[t] @ d) / L
                    if cosv <= 0:
                        continue
                    hit = tree.ray_cast(Vector(pos), Vector(d / L), L - 0.003)
                    if hit[0] is not None:
                        continue
                    a_px = area[t] / len(bc) * cosv / (L * L) * f * f
                    px += a_px
                    if le[t] > BIG_M:
                        big_px += a_px
                    vis_t = True
                seen_t += vis_t
            # the shell's centre on screen (pixels from the top left) and a head-sized radius, for crops
            hc = X[np.unique(Fs)].mean(axis=0) - pos
            hz = max(float(hc @ fwd), 0.05)
            head_px = [round(W / 2 + float(hc @ right) / hz * f, 1), round(H / 2 - float(hc @ up) / hz * f, 1), round(0.16 / hz * f, 1)]
            rows.append(dict(id=m["id"], body=m["body"], headwear=wp[m["id"]]["headwear"], d=m["d"], shellTris=int(len(Fs)),
                             headPx=head_px, trisSeen=seen_t, shellPx=round(float(px), 1), shows=bool(px > SHOW_PX),
                             bigTriPx=round(float(big_px), 1), showsBig=bool(big_px > SHOW_PX)))
        nshow = sum(1 for r in rows if r["shows"])
        nbig = sum(1 for r in rows if r["showsBig"])
        print("%s: %d near men, %d show the hair shell over %.0f px, %d of them on shell triangles longer than %.0f mm; %s" % (
            os.path.basename(scp), len(rows), nshow, SHOW_PX, nbig, 1000 * BIG_M,
            ", ".join("%s %s %.0f px (%.0f on long)" % (r["id"], r["headwear"], r["shellPx"], r["bigTriPx"])
                      for r in sorted(rows, key=lambda r: -r["shellPx"]) if r["shows"])), flush=True)
        res.append(dict(view=os.path.basename(scp), who=os.path.basename(whop), width=W, height=H, nearMen=len(rows),
                        showShell=nshow, showShellOnLong=nbig, rows=rows))
    json.dump(dict(tool="world/blender/diag_shell_visible.py", showPx=SHOW_PX, results=res), open(out, "w"), indent=1)
    print("total: %d near-man views, %d show the hair shell, %d of them on shell triangles longer than %.0f mm" % (
        sum(r["nearMen"] for r in res), sum(r["showShell"] for r in res), sum(r["showShellOnLong"] for r in res), 1000 * BIG_M))


if __name__ == "__main__":
    main()
