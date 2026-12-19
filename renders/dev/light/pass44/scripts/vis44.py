"""Light pass 44, offline prototype of the reflection-visibility channel (design light_pass43.md section 3).

Builds the bake scene of light_pass.py --bake-part floorvis (both lines; P36_NOFLOW=1 leaves out the flow parts, as the
path trace and the runtime's bare captures) and, per state, with light_pass.py's own helpers:
  1. the channel on the rect's texel grid (bakeSettings.atlases.floorLineVis) for three reaches at once
     (0.5x, 1x, 2x reach_m): build/p44/vis/grid_<state>.npz
  2. the exact visible share at the path trace's floor pixels inside the rect, each pixel's own view direction,
     64 visible-normal samples: build/p44/vis/exact_<view>.npz (pixel index, V per reach)
Nothing under assets/ is written.
  P36_NOFLOW=1 P44_VIEWS=R001:A,W02:A,R003:B,R111:B,R112:B blender -b --factory-startup -P vis44.py -- --bake-part floorvis
"""
import os
import sys
import time

import numpy as np

ROOT = os.getcwd()
OUT = os.path.join(ROOT, os.environ.get("P44_VIS", "build/p44/vis"))
PTD = os.path.join(ROOT, os.environ.get("P44_PT", "build/p44/pt"))
VIEWS = [v.split(":") for v in os.environ.get("P44_VIEWS", "R001:A,W02:A,R003:B,R111:B,R112:B").split(",")]
os.makedirs(OUT, exist_ok=True)

src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read().rstrip()
assert src.endswith("main()")
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
if os.environ.get("P36_NOFLOW") == "1":
    sys.path.insert(0, os.path.join(ROOT, "world/blender"))
    import render_line as _RL
    _RL.FLOW_PARTS = False
    print("p44: line built without flow parts", flush=True)
exec(compile(src[: -len("main()")], "light_pass.py", "exec"), G)


def exact(bvh, view, reaches, fv):
    f = os.path.join(PTD, f"pt_{view}_day.npz")
    while not os.path.exists(f):
        G["log"](f"p44: waiting for {f}")
        time.sleep(60)
    time.sleep(5)
    d = np.load(f)
    P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1).astype(np.float64)
    cam = d["cam"].astype(np.float64)
    mi = d["Material Index_X"]
    FT = G["FT"]
    X, Y = P[..., 0] / FT, P[..., 1] / FT
    m = (np.abs(mi - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & (np.abs(P).sum(-1) > 1e-6)
    m &= (X > fv["X_ft"][0]) & (X < fv["X_ft"][1]) & (Y > fv["Y_ft"][0]) & (Y < fv["Y_ft"][1])
    idx = np.flatnonzero(m.ravel())
    p = P.reshape(-1, 3)[idx]
    v = cam - p
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    nv = np.clip(v[:, 2], 1e-3, 1)
    phi = np.arctan2(-v[:, 1], -v[:, 0])        # plan azimuth of the mirror direction
    K = 8
    g1, g2 = np.meshgrid((np.arange(K) + 0.5) / K, (np.arange(K) + 0.5) / K, indexing="ij")
    rng = np.random.default_rng(4401)
    s1, s2 = rng.random(len(idx)), rng.random(len(idx))
    u1 = (g1.ravel()[None, :] + s1[:, None] / K) % 1.0
    u2 = (g2.ravel()[None, :] + s2[:, None]) % 1.0
    L, w = G["floorvis_lobe"](nv[:, None], phi[:, None], fv["roughness"] ** 2, u1, u2)
    org = p.copy()
    org[:, 2] = fv["originHeight_m"]
    t = time.time()
    hit = np.zeros((len(idx), K * K, len(reaches)), bool)
    B = 2000
    for a in range(0, len(idx), B):
        hit[a:a + B] = G["floorvis_cast"](bvh, org[a:a + B], L[a:a + B], reaches)
    V = ((~hit) * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-12)[:, None]
    np.savez(os.path.join(OUT, f"exact_{view}.npz"), idx=idx, shape=np.array(mi.shape), V=V.astype(np.float32), reaches=np.array(reaches),
             nv=nv.astype(np.float32), phi=phi.astype(np.float32))
    G["log"](f"p44 exact {view}: {len(idx)} px, mean V {V.mean(0)}, {time.time() - t:.0f} s")


def proto_part(part, scene_objs, st_gltf, inst_px, bg=None, dress=None, lines=None, tagged=None):
    assert part == "floorvis"
    fv = G["BS"]["atlases"]["floorLineVis"]
    R = fv["reach_m"]
    reaches = [R / 2, R, 2 * R]
    FT = G["FT"]
    X0, X1 = fv["X_ft"]
    Y0, Y1 = fv["Y_ft"]
    box = ((X0 * FT - 2 * R, Y0 * FT - 2 * R, -0.05), (X1 * FT + 2 * R, Y1 * FT + 2 * R, 2 * R + 0.05))
    only = os.environ.get("P44_STATES", "A,B").split(",")
    for st in fv["perState"]:
        if st not in only:
            continue
        t = time.time()
        G["floorvis_state_visible"](st, lines, dress or {}, tagged or {})
        only = G["floorvis_occluders"](st, lines, dress or {}, tagged or {}) if os.environ.get("P44_OCC", "state") == "state" else None
        bvh, ntri, alb = G["floorvis_bvh"](box, exclude={scene_objs["shell"]["floor"]}, only=only)
        G["log"](f"p44 {st}: BVH {ntri} triangles, {time.time() - t:.0f} s")
        G["log_mem"](f"p44 {st} bvh")
        if os.environ.get("P44_EXACT_FIRST") == "1":
            for vw, vs in VIEWS:
                if vs == st:
                    exact(bvh, vw, reaches, fv)
        if os.environ.get("P44_NOGRID") != "1":
            G["FLOORVIS_HITALB"][:] = [0.0, 0]
            res = G["floorvis_grid"](bvh, fv, reaches, alb=alb)
            np.savez(os.path.join(OUT, f"grid_{st}.npz"), reaches=np.array(reaches),
                     **{f"{b}_{q}_{r}": res[r][b][q] for r in range(len(reaches)) for b in ("low", "mid") for q in range(3)},
                     hitAlb=np.array(G["FLOORVIS_HITALB"]), triAlbMean=np.array(np.nanmean(alb)))
            G["log"](f"p44 grid {st}: {time.time() - t:.0f} s, hit albedo {G['FLOORVIS_HITALB']}")
        if os.environ.get("P44_EXACT_FIRST") != "1":
            for vw, vs in VIEWS:
                if vs == st:
                    exact(bvh, vw, reaches, fv)
        del bvh
    G["log"]("p44 done")


G["bake_part"] = proto_part
G["main"]()
print("p44 vis done", flush=True)
