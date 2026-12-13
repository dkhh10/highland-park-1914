"""Round-trip check of the worker assets (headless Blender, no rendering).

    blender -b --factory-startup -P world/blender/check_workers.py

1. Imports each near glb with Blender's own glTF importer, plays a few clips and compares the
   imported joints' world positions with the solver's poses (catches skin/animation export bugs).
2. Decodes a few VAT rows and compares them with numpy skinning of the far mesh.
3. Measures how far each hand's grip point is from its target (tool grip socket or work point)
   over every frame of every work clip.
4. Rest-pose mesh sanity of every body and LOD (char_meshcheck.py: long edges, cross-piece
   triangles, stray vertices); `--mesh-only` runs this alone.
Exits non-zero on failure.
"""

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import build_paths  # noqa: E402
import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
FAIL = []
# cloth penetration budget, vertices more than 2 mm inside per posed frame (all clips, five bodies):
# 2026-12-09 measured 27.3 (35,806 over 1,312 frames; before the cloth pass 125); a regression guard
PEN_BUDGET = 32.0
# crowd r11: counted vertex-frames per (clip, piece, body), filled by check_penetration (the breakdown of
# the measure by body; the measure itself is unchanged)
PEN_CELLS = {}
# crowd r13: layer pairs added to the measure (braces over the long shirt, the long apron over the braces)
NEW_PAIRS = (("braces", "shirt_long"), ("apron_long", "braces"))
# crowd r15 (Part B): the same measure on visible surfaces only: an inner surface's triangles that the outer
# piece hides (char_cover.py COVER masks, AND over the triangle, the runtime's rule in world/src/coverMask.ts)
# are left out of the surface a vertex is tested against. Thresholds, pairs and frames unchanged.
PEN_CELLS_VIS = {}
PEN_VIS = {"total": 0, "byPiece": {}}


def check_glb(bid, ctx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # the raw build output (Blender's importer does not decode EXT_meshopt_compression); the packed
    # file differs only by lossless-in-position Meshopt and 8-12 bit normals/uv0/weights (pack_char.ts)
    path = build_paths.raw_glb(REPO, "char.worker.%s" % bid)
    bpy.context.scene.render.fps = 30  # keys land on whole frames; walk/carry durations are not, so only
    bpy.context.scene.render.fps_base = 1.0  # sample indices on the 30 fps grid are compared below
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    clips = {c.name: c for c in cc.make_clips(sk, ctx)}
    worst = 0.0
    names = ["fasten.brace.bolt.h27", "place.small_part.h35", "walk.loop", "place.heavy_part.load.h27"]
    sc = bpy.context.scene
    fps = sc.render.fps / sc.render.fps_base
    for name in names:
        act = bpy.data.actions.get(name) or next((a for a in bpy.data.actions if a.name.startswith(name)), None)
        if act is None:
            FAIL.append("%s: action %s not imported" % (bid, name))
            continue
        arm.animation_data_create()
        arm.animation_data.action = act
        try:
            if act.slots:
                arm.animation_data.action_slot = act.slots[0]
        except AttributeError:
            pass
        c = clips[name]
        ts, poses, _, _ = cb.sample(sk, sol, c, 30)
        for i in range(0, len(ts), max(1, len(ts) // 5)):
            if abs(ts[i] * fps - round(ts[i] * fps)) > 1e-3:
                continue
            sc.frame_set(int(round(ts[i] * fps)))
            bpy.context.view_layer.update()
            for bn in ("hand_L", "hand_R", "head", "foot_L", "prop"):
                pb = arm.pose.bones.get("char.worker.%s/%s" % (bid, bn))
                if pb is None:
                    FAIL.append("%s: bone %s missing" % (bid, bn))
                    continue
                got = arm.matrix_world @ pb.head
                want = poses[i][bn].translation
                d = (Vector(got) - Vector(want)).length
                worst = max(worst, d)
                if d > 0.01:
                    print("  dev", name, i, bn, round(d, 4), tuple(round(x, 3) for x in got), tuple(round(x, 3) for x in want))
    print("glb %s: worst joint deviation %.4f m" % (bid, worst))
    if worst > 0.01:
        FAIL.append("%s: glb joint deviation %.4f m" % (bid, worst))


def check_vat(bid):
    meta = json.load(open(os.path.join(REPO, "assets", "char", "char.worker.anim.json")))
    b = meta["bodies"][bid]
    vat = b["vat"]
    st = vat["sets"]["fasten.brace"]
    data = np.fromfile(os.path.join(REPO, st["file"]), dtype="<u2").reshape(st["height"], st["width"], 4)
    bmin, bmax = np.array(vat["bboxMin"]), np.array(vat["bboxMax"])
    pos = bmin + data[..., :3] / 65535.0 * (bmax - bmin)
    ctx = cc.build_context()
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    c = next(c for c in cc.make_clips(sk, ctx) if c.name == "fasten.brace.bolt.h35")
    info = st["clips"][c.name]
    ts, poses, _, _ = cb.sample(sk, sol, c, vat["fps"])
    far = cr.body_arrays(sk, 2)
    fr = cb.vat_frames(sk, far, [poses[5]])
    d = np.abs(pos[info["row"] + 5] - fr[0][0]).max()
    print("vat %s: max decode error %.5f m" % (bid, d))
    if d > 0.002:
        FAIL.append("%s: VAT decode error %.4f m" % (bid, d))


def check_grips(ctx, bodies=("b1", "b2", "b3", "b4", "b5"), fps=30):
    """Hand-to-target table: for every contact a clip declares (spec['contacts']), the distance
    between the solved grip point and the target, over every frame of the contact and at the
    clip's key poses. 'tip' contacts compare the tool's tip socket with the fastener head."""
    rows = {}
    worst_all = 0.0
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        for c in cc.make_clips(sk, ctx):
            ts, poses, _, lean = cb.sample(sk, sol, c, fps)
            keyt = set(round(k, 3) for k in c.key_times)
            for t, P, ln in zip(ts, poses, lean):
                spec = c.fn(t)
                for who, (label, pnt) in (spec.get("contacts") or {}).items():
                    if who == "tip":
                        tip = ctx["tools"][c.prop]["tip"]
                        got = (P["prop"] @ tip.to_4d()).xyz
                    else:
                        got = sol.grip_point(P, who)
                    d = (got - pnt).length
                    r = rows.setdefault((c.name, who, label), {"clip": c.name, "hand": who, "target": label,
                                                               "worst_m": 0.0, "frames": 0, "bodies": set(),
                                                               "key": [], "maxLean_deg": 0.0})
                    r["worst_m"] = max(r["worst_m"], d)
                    r["frames"] += 1
                    r["bodies"].add(bid)
                    r["maxLean_deg"] = max(r["maxLean_deg"], float(ln))
                    if any(abs(t - k) < 0.5 / fps for k in keyt):
                        r["key"].append([bid, round(t, 3), round(d, 4), [round(x, 3) for x in pnt]])
                    worst_all = max(worst_all, d)
    out = []
    for r in rows.values():
        r["bodies"] = sorted(r["bodies"])
        r["worst_m"] = round(r["worst_m"], 4)
        r["maxLean_deg"] = round(r["maxLean_deg"], 1)
        out.append(r)
    out.sort(key=lambda r: (r["clip"], r["hand"]))
    meta = {"note": "grip point (solver hand frame + grip offset) to declared target, metres; all frames of each contact, "
                    "all body types; key = [body, t, distance, target xyz (character frame)]",
            "lineHeights": {k: {"rail_m": round(v["h"], 4), "standOff_m": round(v["so"], 4),
                                "sources": v.get("source_info")} for k, v in ctx["heights"].items()},
            "worst_m": round(worst_all, 4), "rows": out}
    os.makedirs(os.path.join(REPO, "renders", "dev", "char"), exist_ok=True)
    with open(os.path.join(REPO, "renders", "dev", "char", "hand_targets.json"), "w") as f:
        json.dump(meta, f, indent=1)
    for r in out:
        print("%-38s %-4s %-44s worst %.4f m  frames %4d  lean<=%5.1f" % (r["clip"], r["hand"], r["target"][:44], r["worst_m"], r["frames"], r["maxLean_deg"]))
    print("hand-to-target worst over all contacts: %.4f m" % worst_all)
    if worst_all > 0.02:
        FAIL.append("hand-to-target distance %.4f m > 0.02 m" % worst_all)
    return out


def _angle(a, b):
    a, b = Vector(a), Vector(b)
    if a.length < 1e-9 or b.length < 1e-9:
        return 0.0
    return math.degrees(a.angle(b))


def posture_metrics(sk, sol, P):
    """Torso lean (deg from vertical, pelvis joint -> neck joint), face-down angle (deg below the
    horizontal of the head's forward axis), neck flexion relative to the chest (deg), and the
    interior elbow angles (deg, 180 = straight)."""
    hip = P["hips"].translation
    neck = P["neck"].translation
    lean = _angle(neck - hip, (0, 0, 1))
    fwd = P["head"].col[2].xyz.normalized()
    face_down = math.degrees(math.asin(max(-1.0, min(1.0, -fwd.z))))
    neck_flex = _angle(P["head"].col[1].xyz, P["chest"].col[1].xyz)
    elbows = {}
    for s in "LR":
        S = P["upperarm_" + s].translation
        E = P["forearm_" + s].translation
        W = P["hand_" + s].translation
        elbows[s] = _angle(S - E, W - E)
    return lean, face_down, neck_flex, elbows


def check_posture(ctx, bodies=("b1", "b2", "b3", "b4", "b5"), fps=15):
    """Maximum torso lean, face-down angle and neck flexion per clip over all bodies, and the
    elbow angle while a hand is on a contact (median and minimum extension)."""
    out = {}
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        for c in cc.make_clips(sk, ctx):
            ts, poses, _, _ = cb.sample(sk, sol, c, fps)
            r = out.setdefault(c.name, {"clip": c.name, "maxLean_deg": 0.0, "meanLean_deg": [], "maxFaceDown_deg": -90.0,
                                        "maxNeckFlex_deg": 0.0, "elbowAtContact_deg": [], "worstBody": None})
            for t, P in zip(ts, poses):
                lean, fd, nf, el = posture_metrics(sk, sol, P)
                if lean > r["maxLean_deg"]:
                    r["maxLean_deg"], r["worstBody"] = lean, "%s t=%.2f" % (bid, t)
                r["meanLean_deg"].append(lean)
                r["maxFaceDown_deg"] = max(r["maxFaceDown_deg"], fd)
                r["maxNeckFlex_deg"] = max(r["maxNeckFlex_deg"], nf)
                for who in (c.fn(t).get("contacts") or {}):
                    if who in "LR":
                        r["elbowAtContact_deg"].append(el[who])
    rows = []
    for r in out.values():
        e = sorted(r["elbowAtContact_deg"])
        rows.append({"clip": r["clip"], "maxLean_deg": round(r["maxLean_deg"], 1),
                     "meanLean_deg": round(float(np.mean(r["meanLean_deg"])), 1), "worst": r["worstBody"],
                     "maxFaceDown_deg": round(r["maxFaceDown_deg"], 1), "maxNeckFlex_deg": round(r["maxNeckFlex_deg"], 1),
                     "elbowAtContact_median_deg": round(e[len(e) // 2], 1) if e else None,
                     "elbowAtContact_max_deg": round(e[-1], 1) if e else None})
    rows.sort(key=lambda r: r["clip"])
    for r in rows:
        print("%-36s lean max %5.1f mean %5.1f  face-down %5.1f  neck %5.1f  elbow@contact med %s max %s  (%s)" % (
            r["clip"], r["maxLean_deg"], r["meanLean_deg"], r["maxFaceDown_deg"], r["maxNeckFlex_deg"],
            r["elbowAtContact_median_deg"], r["elbowAtContact_max_deg"], r["worst"]))
    return rows


def _pose_frames(sk, sol, c, fps=15, n_even=6):
    """Extreme frames of a clip: key times, the frame of deepest lean, and n_even spread frames."""
    ts, poses, _, lean = cb.sample(sk, sol, c, fps)
    idx = set(int(round(i * (len(ts) - 1) / max(1, n_even - 1))) for i in range(n_even))
    idx.add(int(np.argmax(lean)))
    for k in c.key_times:
        idx.add(min(range(len(ts)), key=lambda i: abs(ts[i] - k)))
    return [(ts[i], poses[i]) for i in sorted(idx)]


def check_penetration(ctx, bodies=("b1", "b2", "b3", "b4", "b5"), lod=0, inside=0.002, layers=None, skin_pieces=None):
    """Cloth penetration at the extreme frames of every clip: a vertex of a clothing piece that lies
    more than `inside` metres under the posed body surface (nearest body triangle, its normal),
    and apron vertices under a waistcoat worn with it. Returns (total count, rows).
    crowd r10: `layers` (list of (outer, inner)) and `skin_pieces` (garments tested against the skin)
    restrict or extend the tests for a diagnostic (build/r10/apron_pen.py); the defaults are the measure."""
    from mathutils.bvhtree import BVHTree
    rows = {}
    total = 0
    frames_checked = 0
    # crowd pass 10: the body part under each counted vertex (its own dominant bone, sides merged)
    parts = {}
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        arr = cr.body_arrays(sk, lod)
        ref = arr["REF"]                      # the whole bare body (not shipped)
        P_ = arr["PIECE"]
        F = arr["F"]
        body_f = ref["F"]
        # since 2026-12-10 the garments are their own meshes and the shipped skin is only what shows
        # (head, neck, forearms under a rolled sleeve, hands, boots). Counted, per posed frame:
        #  - "<garment>": garment vertices more than 2 mm inside the VISIBLE skin (within 3 cm of it);
        #  - "<outer>/<inner>": layering, an outer garment's vertex under the garment it is worn
        #    over (heights along the hidden body's normal, as the apron/waistcoat check before).
        # Cloth inside the hidden whole body (REF) cannot show skin (none is drawn there); it is
        # reported separately as "hidden" and not budgeted.
        skin_v = (P_ == cr.PC["body"]) | ((P_ == cr.PC["shirt_rolled"]) & (arr["REG"] == cr.R["forearm_lower"]))
        skin_f = F[skin_v[F].all(axis=1)]
        # long sleeves and jackets are never worn with the rolled-sleeve forearm skin: their own
        # visible skin is the body piece only
        body_only_f = F[(P_[F] == cr.PC["body"]).all(axis=1)]
        cover = arr.get("COVER")

        def shown(fs, piece):
            """Rows of face set fs a man wearing `piece` still draws (all of them without a cover mask)."""
            if cover is None or not len(fs):
                return fs
            c = cover[fs[:, 0]] & cover[fs[:, 1]] & cover[fs[:, 2]]
            return fs[((c.astype(np.int64) >> cr.PC[piece]) & 1) == 0]
        test = {}
        for name in (skin_pieces or ("shirt_long", "shirt_rolled", "trousers", "overalls", "waistcoat", "jacket",
                                     "apron_long", "apron_half", "braces")):
            test[name] = np.where((P_ == cr.PC[name]) & ~skin_v)[0]
        garm_f = {n: F[(P_[F] == cr.PC[n]).all(axis=1) & ~skin_v[F].any(axis=1)] for n in test}
        # 2026-12-10 (crowd pass 7): an outer garment without sleeves (waistcoat, apron, braces,
        # overalls) is worn over the inner garment's BODY, not over its sleeves: in a working pose
        # the arm in front of the apron put the apron "under" the shirt sleeve and was counted as
        # layering penetration. The sleeve faces (arm-weighted) are left out of the inner surface
        # for those outer garments; set PEN_LAYER_SLEEVES=1 for the earlier count.
        arm_ids = [cr.BONE_ORDER.index(n + s_) for n in ("upperarm_", "forearm_", "hand_") for s_ in "LR"]
        a_arm = np.zeros(len(arr["V"]))
        for k in range(arr["J"].shape[1]):
            a_arm += np.where(np.isin(arr["J"][:, k], arm_ids), arr["W"][:, k], 0.0)
        garm_f_body = {n: f[(a_arm[f] < 0.5).all(axis=1)] for n, f in garm_f.items()}
        SLEEVELESS = ("waistcoat", "apron_long", "apron_half", "braces", "overalls")
        if os.environ.get("PEN_LAYER_SLEEVES") == "1":
            SLEEVELESS = ()
        LAYERS = [("waistcoat", "shirt_long"), ("waistcoat", "shirt_rolled"), ("apron_long", "shirt_long"),
                  ("apron_long", "shirt_rolled"), ("apron_long", "trousers"), ("apron_half", "waistcoat"),
                  ("apron_half", "jacket"), ("braces", "shirt_rolled"), ("overalls", "shirt_rolled"),
                  ("jacket", "trousers")]
        # crowd r13: braces are also worn over shirt_long and under apron_long (char_style); both pairs are
        # counted, and the total over the r12 pairs alone is printed too (NEW_PAIRS)
        LAYERS += list(NEW_PAIRS)
        if layers is not None:
            LAYERS = list(layers)
            for o, inn in LAYERS:
                for n in (o, inn):
                    if n not in test:
                        test[n] = np.where((P_ == cr.PC[n]) & ~skin_v)[0]
                        garm_f[n] = F[(P_[F] == cr.PC[n]).all(axis=1) & ~skin_v[F].any(axis=1)]
                        garm_f_body[n] = garm_f[n][(a_arm[garm_f[n]] < 0.5).all(axis=1)]
        for c in cc.make_clips(sk, ctx):
            # PEN_MATCH=<text>: only the clips whose name contains it (diagnostic, crowd r08)
            if os.environ.get("PEN_MATCH") and os.environ["PEN_MATCH"] not in c.name:
                continue
            for t, P in _pose_frames(sk, sol, c):
                S = cr.skin_matrices(sk, P)
                X, _ = cr.lbs(arr, S)
                Xr, _ = cr.lbs(ref, S)
                frames_checked += 1
                bvh = BVHTree.FromPolygons([tuple(v) for v in Xr], [tuple(int(i) for i in f) for f in body_f])
                bvh_s = BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in skin_f])
                bvh_b = BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in body_only_f])

                def tree_of(fs):
                    return BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in fs]) if len(fs) else None
                skin_test = {n: idx for n, idx in test.items() if skin_pieces is None or n in skin_pieces}
                checks = []
                for n, idx in skin_test.items():
                    kind = "skin_body" if n in ("shirt_long", "jacket") else "skin"
                    full_f = body_only_f if kind == "skin_body" else skin_f
                    vis_f = shown(full_f, n)
                    tv = None if len(vis_f) == len(full_f) else tree_of(vis_f)
                    checks.append((n, idx, kind, tv, len(vis_f) == len(full_f)))
                checks += [("hidden " + n, idx, "hidden", None, True) for n, idx in skin_test.items()]
                for o, inn in LAYERS:
                    gfi = garm_f_body[inn] if o in SLEEVELESS else garm_f[inn]
                    if len(gfi):
                        tw = tree_of(gfi)
                        gv = shown(gfi, o)
                        same = len(gv) == len(gfi)
                        checks.append(("%s/%s" % (o, inn), test[o], tw, None if same else tree_of(gv), same))
                for name, idx, tree, tree_v, same in checks:
                    bad = 0
                    bad_v = 0
                    for i in idx:
                        v = Vector(X[i])
                        if tree in ("skin", "skin_body"):
                            q, n, _, d = (bvh_s if tree == "skin" else bvh_b).find_nearest(v, 0.03)
                            if q is not None and (v - q).dot(n) < -inside:
                                bad += 1
                                parts[(name, _part(arr, i))] = parts.get((name, _part(arr, i)), 0) + 1
                                if same:
                                    bad_v += 1
                            if not same and tree_v is not None:
                                q, n, _, d = tree_v.find_nearest(v, 0.03)
                                if q is not None and (v - q).dot(n) < -inside:
                                    bad_v += 1
                            continue
                        if tree == "hidden":
                            q, n, _, _ = bvh.find_nearest(v)
                            if q is not None and (v - q).dot(n) < -inside:
                                bad += 1
                            continue
                        # layering: the waistcoat is a two-sided sheet, so its face normal is no
                        # guide; compare heights above the body along the body normal, for apron
                        # vertices that lie under the waistcoat (within 1 cm across the surface)
                        qb, n, fb, _ = bvh.find_nearest(v)
                        for tr, is_vis in ((tree, False), (tree_v, True)):
                            if is_vis and same:
                                break
                            if tr is None or qb is None:
                                continue
                            qw, _, _, _ = tr.find_nearest(v, 0.06)
                            if qw is None:
                                continue
                            dv = qw - v
                            if (dv - n * dv.dot(n)).length > 0.01:
                                continue
                            if (v - qb).dot(n) < (qw - qb).dot(n) - inside:
                                if is_vis:
                                    bad_v += 1
                                    continue
                                bad += 1
                                if same:
                                    bad_v += 1
                                pk = (name, _part(ref, int(body_f[fb][0])))
                                parts[pk] = parts.get(pk, 0) + 1
                    if bad_v and not name.startswith("hidden"):
                        PEN_VIS["total"] += bad_v
                        PEN_VIS["byPiece"][name] = PEN_VIS["byPiece"].get(name, 0) + bad_v
                        ck = (c.name, name, bid)
                        PEN_CELLS_VIS[ck] = PEN_CELLS_VIS.get(ck, 0) + bad_v
                    if bad:
                        r = rows.setdefault((c.name, name), {"clip": c.name, "piece": name, "count": 0, "frames": 0,
                                                             "worst": 0, "at": None})
                        r["count"] += bad
                        r["frames"] += 1
                        if bad > r["worst"]:
                            r["worst"], r["at"] = bad, "%s t=%.2f" % (bid, t)
                        if not name.startswith("hidden"):
                            total += bad
                            ck = (c.name, name, bid)
                            PEN_CELLS[ck] = PEN_CELLS.get(ck, 0) + bad
    out = sorted(rows.values(), key=lambda r: -r["count"])
    by_piece = {}
    for r in out:
        by_piece[r["piece"]] = by_piece.get(r["piece"], 0) + r["count"]
    print("penetration: %d piece vertex-frames more than %.0f mm inside visible skin or the garment beneath, "
          "over %d posed frames (%s)" % (total, inside * 1000, frames_checked,
                                         ", ".join("%s %d" % kv for kv in sorted(by_piece.items()))))
    new = sum(n for p, n in by_piece.items() if tuple(p.split("/")) in NEW_PAIRS)
    print("penetration over the r12 pairs only (without %s): %d, %.1f per frame; the new pairs %d"
          % (", ".join("/".join(p) for p in NEW_PAIRS), total - new, (total - new) / max(1, frames_checked), new))
    PEN_VIS["frames"] = frames_checked
    vnew = sum(n for p, n in PEN_VIS["byPiece"].items() if tuple(p.split("/")) in NEW_PAIRS)
    print("penetration on visible surfaces only (crowd r15, cover masks): %d, %.1f per frame (%s); r12 pairs %.1f per frame"
          % (PEN_VIS["total"], PEN_VIS["total"] / max(1, frames_checked),
             ", ".join("%s %d" % kv for kv in sorted(PEN_VIS["byPiece"].items())),
             (PEN_VIS["total"] - vnew) / max(1, frames_checked)))
    for r in [r for r in out if not r["piece"].startswith("hidden")][:25]:
        print("  %-36s %-22s %6d over %3d frames, worst %d at %s" % (r["clip"], r["piece"], r["count"], r["frames"], r["worst"], r["at"]))
    for (name, part), n in sorted(parts.items(), key=lambda kv: -kv[1])[:30]:
        if not name.startswith("hidden"):
            print("  part %-22s %-10s %6d" % (name, part, n))
    return total, frames_checked, by_piece, out


def _part(arr, i):
    """Body part carrying vertex i: its dominant bone, side suffix dropped."""
    j = int(arr["J"][i][int(np.argmax(arr["W"][i]))])
    n = cr.BONE_ORDER[j]
    return n[:-2] if n.endswith(("_L", "_R")) else n


def check_footprint(ctx, bodies=("b1", "b2", "b3", "b4", "b5"), fps=15):
    """How far each clip's body reaches along the line (character X: + = his left, upstream for
    right-flowing clips) over all frames, from the skinned far mesh; and each body's rest shoulder
    width. Compared with the layout's man-to-man spacing by the caller."""
    rows = {}
    shoulders = {}
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        arr = cr.body_arrays(sk, 2)["REF"]     # the whole bare body (not shipped)
        body = np.ones(len(arr["V"]), dtype=bool)
        V0 = arr["V"][body]
        zs = sk.bones["upperarm_L"][0].z
        band = V0[np.abs(V0[:, 2] - zs) < 0.06]
        shoulders[bid] = round(float(band[:, 0].max() - band[:, 0].min()), 3)
        for c in cc.make_clips(sk, ctx):
            ts, poses, _, _ = cb.sample(sk, sol, c, fps)
            r = rows.setdefault(c.name, {"clip": c.name, "left_m": 0.0, "right_m": 0.0, "back_m": 0.0, "worst": {}})
            for t, P in zip(ts, poses):
                X, _ = cr.lbs(arr, cr.skin_matrices(sk, P))
                Xb = X[body]
                # torso and limbs above the knees: men pass knees and boots, not shoulders
                Xb = Xb[Xb[:, 2] > 0.45]
                lft, rgt, back = float(Xb[:, 0].max()), float(-Xb[:, 0].min()), float(Xb[:, 1].max())
                if lft > r["left_m"]:
                    r["left_m"], r["worst"]["left"] = lft, "%s t=%.2f" % (bid, t)
                if rgt > r["right_m"]:
                    r["right_m"], r["worst"]["right"] = rgt, "%s t=%.2f" % (bid, t)
                r["back_m"] = max(r["back_m"], back)
    out = []
    for r in sorted(rows.values(), key=lambda r: r["clip"]):
        r = dict(r, left_m=round(r["left_m"], 3), right_m=round(r["right_m"], 3), back_m=round(r["back_m"], 3))
        out.append(r)
        print("%-36s reach along the line: left %.3f m, right %.3f m; back %.3f m  %s" % (
            r["clip"], r["left_m"], r["right_m"], r["back_m"], r["worst"]))
    print("rest shoulder width (above-knee body, at shoulder height): %s" % shoulders)
    return out, shoulders


def check_neighbours(ctx, body_l="b3", body_r="b4", lod=2, n_t=24, step=3, phases=(0, 8, 16)):
    """Neighbour interpenetration at the layout spacing, with and without the D015 stagger
    (world/layout/crowd_stagger.json). For every ordered pair of the at-line clips of a line height
    (left man station i, right man station i+1 one spacing downstream along -X), both men posed
    at n_t/step frames and len(phases) phase offsets, the depth by which a vertex of one man
    (all pieces) lies inside the other man's body surface (skin piece, nearest triangle and its
    normal). Clothing stands off the skin by 1 to 3 cm, so a depth of 0 can still show cloth
    touching cloth. Writes renders/dev/char/neighbours.json and returns the rows."""
    from mathutils.bvhtree import BVHTree
    IN = 0.0254
    with open(os.path.join(REPO, "world", "layout", "crowd_stagger.json")) as f:
        stag = json.load(f)
    pat = stag["lines"]["magneto.A.line"]["pattern"]
    cases = [("A h27 22 in", "h27", 22 * IN), ("B h35 36 in", "h35", 36 * IN), ("B h35 18 in (unit pitch)", "h35", 18 * IN)]
    cache = {}

    def posed(bid, clip_name, var):
        key = (bid, clip_name, var)
        if key in cache:
            return cache[key]
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sk.variant = var
        sol = cr.Solver(sk)
        arr = cr.body_arrays(sk, lod)
        # the surface is the whole bare reference body (REF, not shipped; the shipped skin has
        # no torso since the garments are their own meshes); the tested vertices are every piece
        # plus the reference body, appended after them
        ref = arr["REF"]
        body_f = ref["F"] + len(arr["V"])
        c = [c for c in cc.make_clips(sk, ctx) if c.name == clip_name][0]
        fps = n_t / c.duration
        ts, poses, _, _ = cb.sample(sk, sol, c, fps)
        out = []
        for k in range(n_t):
            i = min(len(ts) - 1, int(round(k * (len(ts) - 1) / n_t)))
            S = cr.skin_matrices(sk, poses[i])
            X, _ = cr.lbs(arr, S)
            Xr, _ = cr.lbs(ref, S)
            out.append(np.concatenate([np.asarray(X, dtype=float), np.asarray(Xr, dtype=float)]))
        sk.variant = None
        cache[key] = (out, body_f)
        return cache[key]

    def depth(Xa, fa, Xb):
        """deepest vertex of Xb inside the skin of Xa (m), 0 if none"""
        lo = np.maximum(Xa.min(0), Xb.min(0)) - 0.01
        hi = np.minimum(Xa.max(0), Xb.max(0)) + 0.01
        if (hi < lo).any():
            return 0.0, 0
        sel = np.where(((Xb >= lo) & (Xb <= hi)).all(axis=1))[0]
        if not len(sel):
            return 0.0, 0
        tree = BVHTree.FromPolygons([tuple(v) for v in Xa], [tuple(int(i) for i in f) for f in fa])

        def parity(v, axis):
            hits, o = 0, v.copy()
            for _ in range(12):
                q, _, _, _ = tree.ray_cast(o, axis)
                if q is None:
                    break
                hits += 1
                o = q + axis * 1e-4
            return hits % 2 == 1

        d, cnt = 0.0, 0
        for i in sel:
            v = Vector(Xb[i])
            q, n, _, dist = tree.find_nearest(v, 0.30)
            if q is None or (v - q).dot(n) >= 0:
                continue
            # the skin is decimated and not watertight everywhere: confirm by ray parity both ways
            if parity(v, Vector((0, 0, 1))) and parity(v, Vector((1, 0, 0))):
                d = max(d, dist)
                cnt += 1
        return d, cnt

    rows = []
    for label, hk, spacing in cases:
        names = sorted({c.name for c in cc.make_clips(cr.Skeleton(cr.BODY_TYPES[body_l]), ctx)
                        if c.name.endswith("." + hk) and c.name.startswith(cr.STAGGER_CLIPS)})
        for mode in ("stagger", "none"):
            pairs = [(pat[i % len(pat)], pat[(i + 1) % len(pat)]) for i in range(len(pat))] if mode == "stagger" \
                else [(cr.BODY_VARIANT[body_l], cr.BODY_VARIANT[body_r])]
            for a in names:
                for b in names:
                    worst, at, hit, nf = 0.0, None, 0, 0
                    for va, vb in pairs:
                        XA, fA = posed(body_l, a, va)
                        XB, fB = posed(body_r, b, vb)
                        for ph in phases:
                            for k in range(0, n_t, step):
                                xa = XA[k]
                                xb = XB[(k + ph) % n_t] + np.array([-spacing, 0.0, 0.0])
                                d1, n1 = depth(xa, fA, xb)
                                d2, n2 = depth(xb, fB, xa)
                                nf += 1
                                if n1 + n2:
                                    hit += 1
                                if max(d1, d2) > worst:
                                    worst, at = max(d1, d2), "%s/%s u=%.2f phase=%.2f" % (va, vb, k / n_t, ph / n_t)
                    rows.append({"case": label, "mode": mode, "left": a, "right": b, "depth_m": round(worst, 3),
                                 "framesInside": round(hit / max(1, nf), 2), "at": at})
    out = {"note": check_neighbours.__doc__.strip(), "bodies": [body_l, body_r], "lod": lod, "rows": rows}
    with open(os.path.join(REPO, "renders", "dev", "char", "neighbours.json"), "w") as f:
        json.dump(out, f, indent=1)
    for label, _, _ in cases:
        for mode in ("stagger", "none"):
            rs = [r for r in rows if r["case"] == label and r["mode"] == mode]
            bad = [r for r in rs if r["depth_m"] > 0.0]
            print("%-26s %-8s pairs %3d, interpenetrating %3d, worst %.3f m, mean share of frames inside %.2f" % (
                label, mode, len(rs), len(bad), max([r["depth_m"] for r in rs] or [0]),
                sum(r["framesInside"] for r in rs) / max(1, len(rs))))
            for r in sorted(rs, key=lambda r: (-r["depth_m"], -r["framesInside"]))[:6]:
                print("    %-32s | %-32s %.3f m  frames %.2f  %s" % (r["left"], r["right"], r["depth_m"], r["framesInside"], r["at"]))
    return rows


def check_meshes(bodies=("b1", "b2", "b3", "b4", "b5")):
    """Rest-pose sanity of every body and LOD (char_meshcheck.py): longest rest edge per piece,
    triangles spanning two pieces, stray vertices far from the body, non-finite positions."""
    import char_meshcheck as cmc
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        for lod in (0, 1, 2):
            probs, st = cmc.check(cr.body_arrays(sk, lod), lod, bid)
            print("mesh %s lod%d: longest rest edge %.3f m (%d over 0.2 m), farthest vertex from the body %.3f m%s"
                  % (bid, lod, st.get("edgeMax_m", -1), st.get("edgesOver0.2", -1), st.get("strayMax_m", -1),
                     "" if not probs else "  FAIL"))
            for p in probs:
                print("  " + p)
            FAIL.extend(probs)


if __name__ == "__main__":
    ctx = cc.build_context()
    if "--mesh-only" in sys.argv:
        check_meshes()
        if FAIL:
            print("FAIL:\n  " + "\n  ".join(FAIL))
            sys.exit(1)
        print("OK")
        sys.exit(0)
    if "--neighbours" in sys.argv:
        check_neighbours(ctx)
        sys.exit(0)
    if "--measure" in sys.argv:
        # posture, penetration and footprint only (no glb round trip); writes renders/dev/char/measure_<tag>.json
        tag = sys.argv[sys.argv.index("--measure") + 1] if len(sys.argv) > sys.argv.index("--measure") + 1 else "now"
        bodies = tuple(sys.argv[sys.argv.index("--bodies") + 1].split(",")) if "--bodies" in sys.argv else \
            ("b1", "b2", "b3", "b4", "b5")
        res = {"bodies": bodies, "posture": check_posture(ctx, bodies)}
        if "--no-pen" not in sys.argv:
            tot, nfr, byp, rows = check_penetration(ctx, bodies)
            res["penetration"] = {"total": tot, "frames": nfr, "byPiece": byp, "rows": rows if os.environ.get("PEN_ALL_ROWS") else rows[:60],
                                  "cells": [dict(clip=k[0], piece=k[1], body=k[2], count=n)
                                            for k, n in sorted(PEN_CELLS.items(), key=lambda kv: -kv[1])],
                                  "visible": {"total": PEN_VIS["total"], "byPiece": PEN_VIS["byPiece"],
                                              "cells": [dict(clip=k[0], piece=k[1], body=k[2], count=n)
                                                        for k, n in sorted(PEN_CELLS_VIS.items(), key=lambda kv: -kv[1])]}}
        if "--no-foot" not in sys.argv:
            fp, sh = check_footprint(ctx, bodies)
            res["footprint"] = {"clips": fp, "shoulders_m": sh}
        if "--grips" in sys.argv:
            check_grips(ctx, bodies)
        os.makedirs(os.path.join(REPO, "renders", "dev", "char"), exist_ok=True)
        with open(os.path.join(REPO, "renders", "dev", "char", "measure_%s.json" % tag), "w") as f:
            json.dump(res, f, indent=1)
        sys.exit(0)
    if "--reach-only" not in sys.argv:
        check_meshes()
        for bid in ("b1", "b4"):
            check_glb(bid, ctx)
            check_vat(bid)
    else:
        for c in cc.make_clips(cr.Skeleton(cr.BODY_TYPES["b1"]), ctx):
            pass
    rep = check_grips(ctx)
    if "--reach-only" not in sys.argv:
        # cloth: piece vertices more than 2 mm inside the posed body, over key, extreme and even frames
        # of every clip and body; reported as a count, failing above a budget per posed frame
        tot, nfr, byp, _ = check_penetration(ctx)
        rate = tot / max(1, nfr)
        print("penetration count %d over %d posed frames (%.1f per frame, budget %.0f)" % (tot, nfr, rate, PEN_BUDGET))
        if rate > PEN_BUDGET:
            FAIL.append("cloth penetration %.1f vertices per posed frame > %.0f" % (rate, PEN_BUDGET))
    if FAIL:
        print("FAIL:\n  " + "\n  ".join(FAIL))
        sys.exit(1)
    print("OK")
