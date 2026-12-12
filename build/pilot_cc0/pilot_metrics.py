"""CC0 garment pilot: cloth penetration by the measure of world/blender/check_workers.py
(check_penetration), for the pilot and for the present man in the nearest shipped outfit, over the
same clips and frames; and the pilot as a skinned glb (3 LODs, the two clips).

Measure (as check_workers.check_penetration, lod 0, 2 mm): at the extreme frames of each clip
(check_workers._pose_frames: six spread frames, the deepest lean, the key times; 15 fps sampling)
  - "<garment>": garment vertices more than 2 mm inside the VISIBLE skin (body piece: head, neck,
    hands, forearms, boots; nearest skin triangle within 3 cm, its normal);
  - "<outer>/<inner>": an outer garment's vertex below the garment it is worn over (heights along
    the hidden body's normal, within 1 cm across), sleeveless outer garments against the inner
    garment's body faces only (check_workers SLEEVELESS);
  - "hidden <garment>": inside the bare body (char_mh_build REF), reported, not budgeted.
Pairs counted: the check_workers LAYERS that apply to this outfit (waistcoat/shirt_rolled,
apron_long/shirt_rolled, apron_long/trousers). apron_long/waistcoat is not in check_workers'
list; it is reported separately for both men and not added to the total.
Budget in check_workers: 32 per frame (all clips, five bodies); here one body, two clips.

  HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/pilot_cc0/pilot_metrics.py
Writes build/pilot_cc0/out/pilot_metrics.json, build/pilot_cc0/out/char.worker.pilot_cc0_b1.glb
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_rig as cr  # noqa: E402
import check_workers as cw  # noqa: E402
import pilot_render as prd  # noqa: E402  (module level: definitions only; main() runs below only if __main__)

CLIPS = ("wait.h27", "place.small_part.magnet.h27")
GARMENTS = ("shirt_rolled", "trousers", "waistcoat", "apron_long")
LAYERS = [("waistcoat", "shirt_rolled"), ("apron_long", "shirt_rolled"), ("apron_long", "trousers")]
EXTRA = [("apron_long", "waistcoat")]
SLEEVELESS = ("waistcoat", "apron_long")


def bvh(X, F):
    return BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in F])


def measure(arr, ref, skin_v, sk, sol, clips, inside=0.002):
    P_ = arr["PIECE"]
    F = arr["F"]
    keep_piece = np.isin(P_, [cr.PC[g] for g in GARMENTS + ("body",)])
    skin_f = F[skin_v[F].all(axis=1)]
    test = {g: np.where((P_ == cr.PC[g]) & ~skin_v)[0] for g in GARMENTS}
    garm_f = {g: F[(P_[F] == cr.PC[g]).all(axis=1) & ~skin_v[F].any(axis=1)] for g in GARMENTS}
    arm_ids = [cr.BONE_ORDER.index(n + s_) for n in ("upperarm_", "forearm_", "hand_") for s_ in "LR"]
    a_arm = np.zeros(len(arr["V"]))
    for k in range(arr["J"].shape[1]):
        a_arm += np.where(np.isin(arr["J"][:, k], arm_ids), arr["W"][:, k], 0.0)
    garm_f_body = {n: f[(a_arm[f] < 0.5).all(axis=1)] for n, f in garm_f.items()}
    rows, per_frame, frames = {}, [], 0
    for c in clips:
        for t, P in cw._pose_frames(sk, sol, c):
            S = cr.skin_matrices(sk, P)
            X, _ = cr.lbs(arr, S)
            Xr, _ = cr.lbs(ref, S)
            frames += 1
            b_ref = bvh(Xr, ref["F"])
            b_s = bvh(X, skin_f)
            checks = [(g, test[g], "skin") for g in GARMENTS] + [("hidden " + g, test[g], "hidden") for g in GARMENTS]
            for o, inn in LAYERS + EXTRA:
                gfi = garm_f_body[inn] if o in SLEEVELESS else garm_f[inn]
                if len(gfi):
                    checks.append(("%s/%s" % (o, inn), test[o], bvh(X, gfi)))
            fr_total = 0
            for name, idx, tree in checks:
                bad = 0
                for i in idx:
                    v = Vector(X[i])
                    if tree == "skin":
                        q, n, _, d = b_s.find_nearest(v, 0.03)
                        if q is not None and (v - q).dot(n) < -inside:
                            bad += 1
                        continue
                    if tree == "hidden":
                        q, n, _, _ = b_ref.find_nearest(v)
                        if q is not None and (v - q).dot(n) < -inside:
                            bad += 1
                        continue
                    qw, _, _, _ = tree.find_nearest(v, 0.06)
                    qb, n, fb, _ = b_ref.find_nearest(v)
                    if qw is None or qb is None:
                        continue
                    dv = qw - v
                    if (dv - n * dv.dot(n)).length > 0.01:
                        continue
                    if (v - qb).dot(n) < (qw - qb).dot(n) - inside:
                        bad += 1
                rows[name] = rows.get(name, 0) + bad
                counted = not name.startswith("hidden") and name not in ["%s/%s" % e for e in EXTRA]
                if counted:
                    fr_total += bad
            per_frame.append(dict(clip=c.name, t=round(float(t), 3), counted=fr_total))
    total = sum(v for k, v in rows.items() if not k.startswith("hidden") and k not in ["%s/%s" % e for e in EXTRA])
    return dict(frames=frames, total_counted=total, per_frame_mean=round(total / max(frames, 1), 2), by_piece=rows,
                per_frame=per_frame)


def main():
    sk = cr.Skeleton(cr.BODY_TYPES["b1"])
    sol = cr.Solver(sk)
    ctx = cc.build_context()
    allc = {c.name: c for c in cc.make_clips(sk, ctx)}
    clips = [allc[n] for n in CLIPS]
    arr0 = mb.body_arrays(sk, 0)
    ref = arr0["REF"]
    # present man: the outfit's pieces only
    style = prd.present_style()
    keep = np.isin(arr0["PIECE"], [cr.PC[p] for p in style["pieces"]])
    F0 = arr0["F"][keep[arr0["F"]].all(axis=1)]
    pres = dict(arr0, F=F0)
    P_ = arr0["PIECE"]
    skin0 = (P_ == cr.PC["body"]) | ((P_ == cr.PC["shirt_rolled"]) & (arr0["REG"] == cr.R["forearm_lower"]))
    pil = prd.load_pilot(0)
    skinp = pil["PIECE"] == cr.PC["body"]
    out = {"clips": list(CLIPS), "measure": __doc__.split("Measure")[1].split("  HP_MAKEHUMAN_DIR")[0].strip()}
    out["present"] = measure(pres, ref, skin0, sk, sol, clips)
    out["pilot"] = measure(pil, ref, skinp, sk, sol, clips)
    for who in ("present", "pilot"):
        r = out[who]
        print("PEN %s: %d over %d frames = %.2f per frame; %s" % (who, r["total_counted"], r["frames"], r["per_frame_mean"],
                                                                 json.dumps(r["by_piece"])))
    # ---- glb: 3 LODs, the two clips (30 fps); TEXCOORD_2 = garment UVs
    z = np.load(os.path.join(HERE, "out", "pilot_b1.npz"))
    lods = []
    for l in range(3):
        pre = "lod%d_" % l
        L = {k[len(pre):]: z[k] for k in z.files if k.startswith(pre)}
        L["AO"] = np.full(len(L["V"]), 1.0)
        lods.append(L)
    baked = []
    for c in clips:
        ts, poses, _, _ = cb.sample(sk, sol, c, 30)
        baked.append((c, ts, poses))
    path = os.path.join(HERE, "out", "char.worker.pilot_cc0_b1.glb")
    n = cb.write_near_glb(path, "char.worker.pilot_cc0_b1", sk, lods, style, baked,
                          {"assetId": "char.worker.pilot_cc0_b1", "pilot": "D055 item 3, never shipped"})
    out["glb"] = dict(path=os.path.relpath(path, REPO), bytes_raw=int(os.path.getsize(path)),
                      triangles=[int(len(L["F"])) for L in lods], vertices=[int(len(L["V"])) for L in lods])
    shipped = os.path.join(REPO, "assets", "char", "char.worker.b1.glb")
    out["shipped_b1_glb_bytes_packed"] = int(os.path.getsize(shipped))
    tex = os.path.join(HERE, "out", "tex")
    out["procedural_textures_png_bytes"] = {f: os.path.getsize(os.path.join(tex, f)) for f in sorted(os.listdir(tex))}
    import pilot_lib as pl
    it = {k: pl.item_dir(*pl.ITEMS[k][:2]) for k in pl.ITEMS}
    out["cc0_maps_png_bytes"] = {
        "suit NewSuit3-norm.png": os.path.getsize(os.path.join(it["suit"], "NewSuit3-norm.png")),
        "boots BootsAnkle-norm.png": os.path.getsize(os.path.join(it["boots"], "BootsAnkle-norm.png")),
        "tee T-shirt_basic-bump.png": os.path.getsize(os.path.join(it["shirt"], "T-shirt_basic-bump.png"))}
    with open(os.path.join(HERE, "out", "pilot_metrics.json"), "w") as f:
        json.dump(out, f, indent=1)
    print("GLB", json.dumps(out["glb"]))


if __name__ == "__main__":
    main()
