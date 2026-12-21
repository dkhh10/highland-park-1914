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
import re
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
# crowd r17: HP_RIG_EXPT='{"LINE_TURN": {"h27": 0}, "VARIANTS": {"v1": {"back": 0.0}}}' merges into char_rig's tables
# for a diagnostic sweep (the garment drape cache is keyed on the source files, not on this, so a sweep does not
# re-drape); never set for a recorded measure
if os.environ.get("HP_RIG_EXPT"):
    for _name, _val in json.loads(os.environ["HP_RIG_EXPT"]).items():
        # "cc:NAME" names a table of char_clips (e.g. "cc:BRACE_R08": {"h27": {"side": 12.0}})
        _tab = getattr(cc, _name[3:]) if _name.startswith("cc:") else getattr(cr, _name)
        for _k, _v in _val.items():
            if isinstance(_v, dict):
                _tab[_k].update(_v)
            else:
                _tab[_k] = _v
    print("HP_RIG_EXPT applied: %s" % os.environ["HP_RIG_EXPT"])
if os.environ.get("HP_EXPT_FLOWTURN") == "1":
    # diagnostic: a flow-dependent clip (mirrored by the runtime where the flow runs to the man's left) takes the
    # opposite line turn, so that played mirrored it stands turned the same way as his unmirrored neighbours
    _apply = cr.apply_variant

    def _apply_flow(spec, sk, clip, t=None):
        if clip is not None and getattr(clip, "flow", False):
            old = dict(cr.LINE_TURN)
            try:
                for _k in cr.LINE_TURN:
                    cr.LINE_TURN[_k] = -old[_k]
                return _apply(spec, sk, clip, t)
            finally:
                cr.LINE_TURN.update(old)
        return _apply(spec, sk, clip, t)
    cr.apply_variant = _apply_flow
    print("HP_EXPT_FLOWTURN applied")
FAIL = []
# cloth penetration budget, vertices more than 2 mm inside per posed frame (all clips, five bodies):
# 2026-12-09 measured 27.3 (35,806 over 1,312 frames; before the cloth pass 125); a regression guard
PEN_BUDGET = 32.0
# crowd r11: counted vertex-frames per (clip, piece, body), filled by check_penetration (the breakdown of
# the measure by body; the measure itself is unchanged)
PEN_CELLS = {}
# crowd r13: layer pairs added to the measure (braces over the long shirt, the long apron over the braces)
NEW_PAIRS = (("braces", "shirt_long"), ("apron_long", "braces"),
             # crowd r38: the belt and the long apron over the jacket
             ("belt", "trousers"), ("belt", "shirt_long"), ("belt", "shirt_rolled"), ("apron_long", "belt"),
             ("apron_long_coat", "jacket"), ("apron_long_coat", "trousers"))
# crowd r15 (Part B): the same measure on visible surfaces only: an inner surface's triangles that the outer
# piece hides (char_cover.py COVER masks, AND over the triangle, the runtime's rule in world/src/coverMask.ts)
# are left out of the surface a vertex is tested against. Thresholds, pairs and frames unchanged.
PEN_CELLS_VIS = {}
# crowd r37: the measure's counted vertex-frames by opening region ("collar": a garment vertex within 6 cm of the neck
# joint's height and 11 cm of its axis, rest pose; "cuff": a sleeved garment's arm vertex within 5 cm of that
# sleeve's end along the arm; else "other"), per (region, piece name). The measure is unchanged; a breakdown of it.
PEN_REGION = {}
PEN_REGION_BODY = {}
PEN_REGION_CLIP = {}


def opening_regions(sk, arr):
    """Per vertex of arr: 'collar', 'cuff' or '' (rest pose; see PEN_REGION)."""
    V = arr["V"]
    s = sk.H / 1.7
    reg = np.array([""] * len(V), dtype=object)
    neck = np.array(sk.bones["neck"][0])
    reg[(np.abs(V[:, 2] - neck[2]) < 0.06 * s) & (np.linalg.norm(V[:, :2] - neck[:2], axis=1) < 0.11 * s)] = "collar"
    P_ = arr["PIECE"]
    for side in "LR":
        sh = np.array(sk.bones["upperarm_" + side][0])
        el = np.array(sk.bones["forearm_" + side][0])
        wr = np.array(sk.bones["forearm_" + side][1])
        ids = [cr.BONE_ORDER.index(n + side) for n in ("upperarm_", "forearm_", "hand_")]
        a = np.zeros(len(V))
        for k in range(arr["J"].shape[1]):
            a += np.where(np.isin(arr["J"][:, k], ids), arr["W"][:, k], 0.0)
        ua, fa = el - sh, wr - el
        lu = np.linalg.norm(ua)
        u_up = (V - sh) @ (ua / lu)
        u_fo = lu + (V - el) @ (fa / np.linalg.norm(fa))
        u = np.where(u_up < lu, u_up, u_fo)
        for p in ("shirt_long", "shirt_rolled", "jacket"):
            m = (P_ == cr.PC[p]) & (a > 0.5)
            if not m.any():
                continue
            umax = u[m].max()
            reg[m & (u > umax - 0.05 * s)] = "cuff"
    return reg
PEN_VIS = {"total": 0, "byPiece": {}}
# crowd r19 (D099 ruling 3): a second figure beside the measure, not a change of it. Of the vertices the measure
# counts (garment vertex under the visible skin or under the garment it is worn over), those on the man's visible
# outer surface: in at least one outfit that wears the piece (and the piece beneath, for a layer pair;
# char_style.OUTFITS) the vertex is (a) drawn, i.e. on a triangle the runtime's cover rule keeps (char_cover COVER
# masks, AND over the triangle, world/src/coverMask.ts), and (b) not hidden in that frame by a garment of that outfit
# worn over the piece (char_cover.CANDIDATES): hidden when every ray of the char_cover cone (the outward normal and
# 8 rays 50 deg off it) hits one of those garments, posed, within char_cover.REACH. 'drawn' counts (a) alone. The
# shipped build carries no COVER masks (char_mh_build: only with HP_CHAR_COVER=1), so there every vertex is drawn
# and (b) alone decides. Outward normal: the normal of the surface the vertex was found under.
PEN_OUT = {"total": 0, "drawn": 0, "byPiece": {}, "drawnByPiece": {}}
PEN_CELLS_OUT = {}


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
    # crowd r23 (D119 ruling 4): the committed table is written only when asked (--write-hand-targets [path]);
    # otherwise the check reads and prints, and writes nothing under renders/
    if "--write-hand-targets" in sys.argv:
        i = sys.argv.index("--write-hand-targets")
        out_p = sys.argv[i + 1] if len(sys.argv) > i + 1 and not sys.argv[i + 1].startswith("--") else \
            os.path.join(REPO, "renders", "dev", "char", "hand_targets.json")
        os.makedirs(os.path.dirname(os.path.abspath(out_p)), exist_ok=True)
        with open(out_p, "w") as f:
            json.dump(meta, f, indent=1)
        print("hand-to-target table written to %s" % out_p)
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
        oreg = opening_regions(sk, arr)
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
        # crowd r19 (PEN_OUT): per outfit, the vertices on a triangle the runtime draws for that outfit
        import char_cover as ccov
        import char_style as cst
        outfits = [set(o["pieces"]) for o in cst.outfit_variants()]     # crowd r34 follow-up: with the sleeves-down forms
        drawn_v = []
        for W in outfits:
            wb = (1 << cr.PC["body"]) | sum(1 << cr.PC[p] for p in W)
            dv = np.zeros(len(arr["V"]), dtype=bool)
            if cover is None:
                dv[:] = True
            else:
                cf = cover[F[:, 0]] & cover[F[:, 1]] & cover[F[:, 2]]
                dv[F[(cf.astype(np.int64) & wb) == 0].ravel()] = True
            drawn_v.append(dv)
        piece_f = {}

        def shown(fs, piece):
            """Rows of face set fs a man wearing `piece` still draws (all of them without a cover mask)."""
            if cover is None or not len(fs):
                return fs
            c = cover[fs[:, 0]] & cover[fs[:, 1]] & cover[fs[:, 2]]
            return fs[((c.astype(np.int64) >> cr.PC[piece]) & 1) == 0]
        test = {}
        for name in (skin_pieces or ("shirt_long", "shirt_rolled", "trousers", "overalls", "waistcoat", "jacket",
                                     "apron_long", "apron_half", "braces", "belt", "apron_long_coat")):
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
        SLEEVELESS = ("waistcoat", "apron_long", "apron_half", "braces", "overalls", "belt", "apron_long_coat")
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
            # crowd r37: PEN_MATCH may list several texts, comma-separated (any of them)
            if os.environ.get("PEN_MATCH") and not any(m_ in c.name for m_ in os.environ["PEN_MATCH"].split(",")):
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
                frame_trees = {}

                def piece_tree(p):
                    if p not in frame_trees:
                        if p not in piece_f:
                            piece_f[p] = F[(P_[F] == cr.PC[p]).all(axis=1)]
                        frame_trees[p] = tree_of(piece_f[p])
                    return frame_trees[p]

                def outer_visible(i, nd, o, inn):
                    """(drawn in some outfit, visible in some outfit) for counted vertex i of piece o (PEN_OUT)."""
                    v = Vector(X[i])
                    drawn_any = False
                    dirs = None
                    for k, W in enumerate(outfits):
                        if o not in W or (inn is not None and inn not in W) or not drawn_v[k][i]:
                            continue
                        drawn_any = True
                        covering = [p for p in ccov.CANDIDATES.get(o, []) if p in W and p != inn]
                        if not covering:
                            return True, True
                        if dirs is None:
                            dirs = [Vector(tuple(d)) for d in ccov._dirs(np.array(tuple(nd), dtype=float))]
                        trees = [t_ for t_ in (piece_tree(p) for p in covering) if t_ is not None]
                        hidden = True
                        for d in dirs:
                            if not any(t_.ray_cast(v + d * ccov.EPS, d, ccov.REACH)[0] is not None for t_ in trees):
                                hidden = False
                                break
                        if not hidden:
                            return True, True
                    return drawn_any, False

                for name, idx, tree, tree_v, same in checks:
                    bad = 0
                    bad_v = 0
                    hits = []
                    for i in idx:
                        v = Vector(X[i])
                        if tree in ("skin", "skin_body"):
                            q, n, _, d = (bvh_s if tree == "skin" else bvh_b).find_nearest(v, 0.03)
                            if q is not None and (v - q).dot(n) < -inside:
                                bad += 1
                                hits.append((i, n))
                                parts[(name, _part(arr, i))] = parts.get((name, _part(arr, i)), 0) + 1
                                _rk = (oreg[i] or "other", name)
                                PEN_REGION[_rk] = PEN_REGION.get(_rk, 0) + 1
                                PEN_REGION_BODY[(bid,) + _rk] = PEN_REGION_BODY.get((bid,) + _rk, 0) + 1
                                PEN_REGION_CLIP[(c.name,) + _rk] = PEN_REGION_CLIP.get((c.name,) + _rk, 0) + 1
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
                                hits.append((i, n))
                                _rk = (oreg[i] or "other", name)
                                PEN_REGION[_rk] = PEN_REGION.get(_rk, 0) + 1
                                PEN_REGION_BODY[(bid,) + _rk] = PEN_REGION_BODY.get((bid,) + _rk, 0) + 1
                                PEN_REGION_CLIP[(c.name,) + _rk] = PEN_REGION_CLIP.get((c.name,) + _rk, 0) + 1
                                if same:
                                    bad_v += 1
                                pk = (name, _part(ref, int(body_f[fb][0])))
                                parts[pk] = parts.get(pk, 0) + 1
                    if hits and not name.startswith("hidden"):
                        o_, inn_ = (name.split("/") + [None])[:2]
                        n_dr = n_vis = 0
                        for i, nd in hits:
                            dr, vis_ = outer_visible(i, nd, o_, inn_)
                            n_dr += dr
                            n_vis += vis_
                        PEN_OUT["drawn"] += n_dr
                        PEN_OUT["total"] += n_vis
                        PEN_OUT["drawnByPiece"][name] = PEN_OUT["drawnByPiece"].get(name, 0) + n_dr
                        PEN_OUT["byPiece"][name] = PEN_OUT["byPiece"].get(name, 0) + n_vis
                        if n_vis:
                            ck = (c.name, name, bid)
                            PEN_CELLS_OUT[ck] = PEN_CELLS_OUT.get(ck, 0) + n_vis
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
    PEN_OUT["frames"] = frames_checked
    print("penetration on the visible outer surface (crowd r19, PEN_OUT): %d, %.1f per frame; drawn (cover rule only) %d, "
          "%.1f per frame; of the measure's %d, %.1f per frame (%s)"
          % (PEN_OUT["total"], PEN_OUT["total"] / max(1, frames_checked), PEN_OUT["drawn"],
             PEN_OUT["drawn"] / max(1, frames_checked), total, total / max(1, frames_checked),
             ", ".join("%s %d" % kv for kv in sorted(PEN_OUT["byPiece"].items(), key=lambda kv: -kv[1]))))
    for (cn, pn, bn), k in sorted(PEN_CELLS_OUT.items(), key=lambda kv: -kv[1])[:20]:
        print("  visible-outer %-36s %-22s %-3s %6d" % (cn, pn, bn, k))
    for r in [r for r in out if not r["piece"].startswith("hidden")][:25]:
        print("  %-36s %-22s %6d over %3d frames, worst %d at %s" % (r["clip"], r["piece"], r["count"], r["frames"], r["worst"], r["at"]))
    for rg in ("collar", "cuff"):
        tot_r = sum(n for (r_, _), n in PEN_REGION.items() if r_ == rg)
        print("penetration region %s: %d vertex-frames, %.2f per frame (%s)" % (
            rg, tot_r, tot_r / max(1, frames_checked),
            ", ".join("%s %d" % (p_, n) for (r_, p_), n in sorted(PEN_REGION.items(), key=lambda kv: -kv[1]) if r_ == rg)))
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


# crowd r17 (QA round 11, D090 ruling 5): man against man. The pieces a man of the commonest State A outfit
# wears (jacket outfit, char_style OUTFITS 'jacket': 59 % of State A men) plus his shipped skin; a vertex of
# one man counted when it lies inside the other man's whole bare body (REF) by more than CROWD_INSIDE_M,
# confirmed by ray parity along two axes (the decimated REF is not watertight everywhere). Cloth stands off
# the skin by 1 to 3 cm, so cloth touching cloth is not counted: what is counted is cloth or skin inside
# the neighbour's body, which is what QA round 11 saw at R108 and W02.
CROWD_PIECES = ("body", "jacket", "trousers", "cap_flat")
CROWD_INSIDE_M = 0.0
CROWD_BUDGET = 0.0   # men may touch, never pass through each other (stated aim, D090 item 4)
# the station pitch of each line: the layout's parameter for the men's spacing (State A), the follower gap of
# the runtime for State B (world/src/world.ts FOLLOW_GAP_M: men who follow units come no closer)
CROWD_LINES = {"h27": ("param", "magneto.A.station.spacing"), "h35": ("m", 0.55)}


def _crowd_arrays(sk, lod):
    """(vertex index of the worn pieces, REF arrays) of a body at a LOD."""
    arr = cr.body_arrays(sk, lod)
    keep = np.where(np.isin(arr["PIECE"], [cr.PC[p] for p in CROWD_PIECES if p in cr.PC]))[0]
    return arr, keep


def _near_count(Xa, fa, Xb, margin):
    """Points Xb within margin outside the surface (Xa, fa) or inside it by the nearest-point sign: the cloth
    layer of the other man (jacket, sleeves stand up to a few cm off the skin), no parity test."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([tuple(v) for v in Xa], [tuple(int(i) for i in f) for f in fa])
    n = 0
    for v in Xb:
        q, nrm, _, _ = tree.find_nearest(Vector(v), margin + 0.15)
        if q is not None and (Vector(v) - q).dot(nrm) < margin:
            n += 1
    return n


def _inside_count(Xa, fa, Xb, inside=CROWD_INSIDE_M, idx_out=None):
    """(count, deepest m) of the points Xb inside the closed-ish surface (Xa, fa); idx_out (a list), when given,
    receives the indices of those points (crowd r19)."""
    from mathutils.bvhtree import BVHTree
    lo = np.maximum(Xa.min(0), Xb.min(0)) - 0.01
    hi = np.minimum(Xa.max(0), Xb.max(0)) + 0.01
    if (hi < lo).any():
        return 0, 0.0
    sel = np.where(((Xb >= lo) & (Xb <= hi)).all(axis=1))[0]
    if not len(sel):
        return 0, 0.0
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

    n, d = 0, 0.0
    for i in sel:
        v = Vector(Xb[i])
        q, nrm, _, dist = tree.find_nearest(v, 0.40)
        if q is None or (v - q).dot(nrm) >= -inside:
            continue
        if parity(v, Vector((0, 0, 1))) and parity(v, Vector((1, 0, 0))):
            n += 1
            d = max(d, dist)
            if idx_out is not None:
                idx_out.append(int(i))
    return n, d


def check_crowding(ctx, bodies=("b1", "b2", "b3", "b4", "b5"), lod=2, lines=("h27", "h35")):
    """Man against man at the station pitch, over the frames of the penetration measure (_pose_frames: key
    times, the deepest lean, six even frames; 15 fps grid). Body pairs b1|b2, b2|b3, b3|b4, b4|b5, b5|b1 (each
    body in its own posture variant, as State A plays them), the second man one pitch to the first man's right
    (character -X), on the same clip at the same clip time and at half a clip later. Counted per posed pair:
    vertices of either man inside the other (CROWD_PIECES, CROWD_INSIDE_M); a pair 'overlaps' when the count
    is above zero. Returns the summary and the cells (clip, pair)."""
    P = cc.params()
    cells = {}
    tot = {"pairs": 0, "overlapping": 0, "vertices": 0, "deepest_m": 0.0}
    per_line = {}
    cache = {}

    # crowd r22: HP_R22_STANCE=1 poses each man with the runtime's per-man stance variation (world/src/stanceVary.ts,
    # its Python twin char_stance.py), the two men of each posed pair taking consecutive ids w1, w2, ... (cycling
    # through 64): the same pairs, frames and inside test as without it
    stance_on = os.environ.get("HP_R22_STANCE") == "1"
    if stance_on:
        import char_stance
    wid_n = [0]

    def next_id():
        wid_n[0] += 1
        return "w%d" % ((wid_n[0] - 1) % 64 + 1)

    def posed(bid, cname, t, wid=None):
        key = (bid, cname, round(t, 4), wid)
        if key in cache:
            return cache[key]
        if (bid, "_") not in cache:
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
            arr, keep = _crowd_arrays(sk, lod)
            cache[(bid, "_")] = (sk, cr.Solver(sk), arr, keep, {c.name: c for c in cc.make_clips(sk, ctx)})
        sk, sol, arr, keep, clips = cache[(bid, "_")]
        c = clips[cname]
        if (bid, cname) not in cache:
            cache[(bid, cname)] = cb.sample(sk, sol, c, 15)[:2]   # the 15 fps grid of _pose_frames
        ts, poses = cache[(bid, cname)]
        tt = t % c.duration if c.duration > 0 else 0.0
        P_ = poses[min(range(len(ts)), key=lambda i: abs(ts[i] - tt))]
        if wid is not None:
            P_ = char_stance.apply(P_, char_stance.params(wid))
        S = cr.skin_matrices(sk, P_)
        X, _ = cr.lbs(arr, S)
        Xr, _ = cr.lbs(arr["REF"], S)
        if (bid, "arm") not in cache:
            cache[(bid, "arm")] = np.isin(_dominant(arr)[keep], ARM_BONES)
        out = (np.asarray(X, dtype=float)[keep], np.asarray(Xr, dtype=float), arr["REF"]["F"])
        cache[key] = out
        return out

    for hk in lines:
        kind, val = CROWD_LINES[hk]
        pitch = cc.length_m(val, P) if kind == "param" else float(val)
        pl = per_line.setdefault(hk, {"pitch_m": round(pitch, 4), "pairs": 0, "overlapping": 0, "vertices": 0, "deepest_m": 0.0})
        for i, ba in enumerate(bodies):
            bb = bodies[(i + 1) % len(bodies)]
            if ba == bb:
                continue
            ska = cr.Skeleton(cr.BODY_TYPES[ba])
            sola = cr.Solver(ska)
            for c in cc.make_clips(ska, ctx):
                if not c.name.endswith("." + hk):
                    continue
                if os.environ.get("PEN_MATCH") and os.environ["PEN_MATCH"] not in c.name:
                    continue
                for t, _ in _pose_frames(ska, sola, c):
                    for ph in (0.0, 0.5):
                        tb = t + ph * c.duration
                        wa, wb = (next_id(), next_id()) if stance_on else (None, None)
                        Xa, Ra, fa = posed(ba, c.name, t, wa)
                        Xb, Rb, fb = posed(bb, c.name, tb, wb)
                        sh = np.array([-pitch, 0.0, 0.0])
                        i1, i2 = [], []
                        n1, d1 = _inside_count(Ra, fa, Xb + sh, idx_out=i1)
                        n2, d2 = _inside_count(Rb + sh, fb, Xa, idx_out=i2)
                        n, d = n1 + n2, max(d1, d2)
                        # crowd r19: of those, forearm and hand vertices (dominant joint), an extra tally
                        na = int(cache[(bb, "arm")][i1].sum() + cache[(ba, "arm")][i2].sum())
                        for acc in (pl, tot):
                            acc["armVertices"] = acc.get("armVertices", 0) + na
                            acc["armPairs"] = acc.get("armPairs", 0) + (1 if na else 0)
                        r = cells.setdefault((c.name, "%s|%s" % (ba, bb)), {"clip": c.name, "pair": "%s|%s" % (ba, bb), "line": hk,
                                                                          "pairs": 0, "overlapping": 0, "vertices": 0, "deepest_m": 0.0, "at": None})
                        for acc in (r, pl, tot):
                            acc["pairs"] += 1
                            acc["vertices"] += n
                            if n:
                                acc["overlapping"] += 1
                            if d > acc["deepest_m"]:
                                acc["deepest_m"] = d
                                if acc is r:
                                    r["at"] = "t=%.2f phase=%.1f" % (t, ph)
    rows = sorted(cells.values(), key=lambda r: (-r["vertices"], r["clip"]))
    for r in rows:
        r["deepest_m"] = round(r["deepest_m"], 3)
    for acc in list(per_line.values()) + [tot]:
        acc["deepest_m"] = round(acc["deepest_m"], 3)
        acc["perPair"] = round(acc["vertices"] / max(1, acc["pairs"]), 2)
        acc["shareOverlapping"] = round(acc["overlapping"] / max(1, acc["pairs"]), 3)
    print("man against man (crowd r17): %d posed pairs, %d overlapping (%.1f %%), %d vertices inside the neighbour "
          "(%.2f per pair), deepest %.3f m" % (tot["pairs"], tot["overlapping"], 100 * tot["shareOverlapping"],
                                               tot["vertices"], tot["perPair"], tot["deepest_m"]))
    for hk, pl in per_line.items():
        print("  %s at %.3f m: %d pairs, %d overlapping, %d vertices (%.2f per pair), deepest %.3f m; forearm/hand vertices %d in %d pairs" % (
            hk, pl["pitch_m"], pl["pairs"], pl["overlapping"], pl["vertices"], pl["perPair"], pl["deepest_m"],
            pl.get("armVertices", 0), pl.get("armPairs", 0)))
    for r in rows[:20]:
        print("  %-36s %-6s %4d of %4d pairs overlapping, %6d vertices, deepest %.3f m at %s" % (
            r["clip"], r["pair"], r["overlapping"], r["pairs"], r["vertices"], r["deepest_m"], r["at"]))
    return {"note": check_crowding.__doc__.strip(), "pieces": list(CROWD_PIECES), "lod": lod, "inside_m": CROWD_INSIDE_M,
            "total": tot, "lines": per_line, "cells": rows}


ARM_BONES = tuple(n + s for n in ("forearm_", "hand_", "fingers_", "fingers2_", "thumb_") for s in "LR")
TRUNK_BONES = ("hips", "spine", "spine1", "chest")
ARM_INSIDE_M = 0.005


def _dominant(arr):
    """Dominant joint name per vertex of a skinned array."""
    k = np.argmax(arr["W"], axis=1)
    return np.array([cr.BONE_ORDER[j] for j in arr["J"][np.arange(len(k)), k]])


TRUNK_CLOSE_BONES = TRUNK_BONES + ("clavicle_L", "clavicle_R", "neck")
ARM_WINDING = 0.6


def _winding(P, T, chunk=128):
    """Generalized winding number of the triangles T (m, 3, 3) about the points P (n, 3) (van Oosterom and
    Strackee solid angles / 4 pi, absolute): about 1 inside a closed surface, about 0 outside; an open surface
    with small holes (neck, armpits, hips) stays near 1 well inside it."""
    out = np.zeros(len(P))
    for s0 in range(0, len(P), chunk):
        p = P[s0:s0 + chunk, None, None, :]
        R = T[None, :, :, :] - p                       # (c, m, 3, 3)
        a, b, c = R[..., 0, :], R[..., 1, :], R[..., 2, :]
        la, lb, lc = (np.linalg.norm(x, axis=-1) for x in (a, b, c))
        det = np.einsum("...i,...i->...", a, np.cross(b, c))
        den = la * lb * lc + np.einsum("...i,...i->...", a, b) * lc + np.einsum("...i,...i->...", a, c) * lb \
            + np.einsum("...i,...i->...", b, c) * la
        out[s0:s0 + chunk] = np.abs((2.0 * np.arctan2(det, den)).sum(axis=1) / (4 * np.pi))
    return out


def arm_setup(ref):
    """Indices for check_arms on one bare reference body: forearm/hand vertices and the trunk triangles."""
    dom = _dominant(ref)
    arm_v = np.where(np.isin(dom, ARM_BONES))[0]
    ok_v = np.isin(dom, TRUNK_CLOSE_BONES)
    return arm_v, ref["F"][ok_v[ref["F"]].all(axis=1)]


def arm_inside(Xr, setup):
    """(count, deepest m) of the forearm/hand vertices inside the man's own trunk in the posed REF positions Xr:
    winding number of the trunk triangles above ARM_WINDING and more than ARM_INSIDE_M from their surface."""
    from mathutils.bvhtree import BVHTree
    arm_v, tf = setup
    Xr = np.asarray(Xr, float)
    lo, hi = Xr[np.unique(tf)].min(0) - 0.01, Xr[np.unique(tf)].max(0) + 0.01
    cand = arm_v[((Xr[arm_v] >= lo) & (Xr[arm_v] <= hi)).all(axis=1)]
    if not len(cand):
        return 0, 0.0
    w = _winding(Xr[cand], Xr[tf])
    ins = cand[w > ARM_WINDING]
    if not len(ins):
        return 0, 0.0
    tree = BVHTree.FromPolygons([tuple(v) for v in Xr], [tuple(int(i) for i in f) for f in tf])
    n, deep = 0, 0.0
    for i in ins:
        q, _, _, d = tree.find_nearest(Vector(Xr[i]))
        if q is not None and d > ARM_INSIDE_M:
            n += 1
            deep = max(deep, d)
    return n, deep


def check_arms(ctx, bodies=("b1", "b2", "b3", "b4", "b5"), lod=0, variants=True):
    """Crowd r19 (D094/D099 'forearm in torso'): forearm and hand vertices (dominant joint) of the bare reference
    body (REF) inside the man's own trunk (arm_inside: generalized winding number of the REF triangles that follow
    hips, spine, spine1, chest, the clavicles or the neck above ARM_WINDING, and more than ARM_INSIDE_M from that
    surface), over the frames of the penetration measure (_pose_frames), every clip, and with variants=True every
    posture variant of the at-line clips (as the runtime plays them). Returns rows per (clip, variant)."""
    rows = {}
    for bid in bodies:
        for var in ((None, "v0", "v1", "v2") if variants else (None,)):
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
            sk.variant = var
            if var is not None and var == cr.BODY_VARIANT.get(bid):
                continue
            sol = cr.Solver(sk)
            ref = cr.body_arrays(sk, lod)["REF"]
            setup = arm_setup(ref)
            for c in cc.make_clips(sk, ctx):
                if var is not None and (not c.name.startswith(cr.STAGGER_CLIPS) or c.posture is None):
                    continue
                name = c.name if var is None else "%s.%s" % (c.name, var)
                r = rows.setdefault(name, {"clip": name, "frames": 0, "framesHit": 0, "vertices": 0, "deepest_m": 0.0, "at": None})
                for t, P in _pose_frames(sk, sol, c):
                    Xr, _ = cr.lbs(ref, cr.skin_matrices(sk, P))
                    n, deep = arm_inside(Xr, setup)
                    r["frames"] += 1
                    r["vertices"] += n
                    if n:
                        r["framesHit"] += 1
                    if deep > r["deepest_m"]:
                        r["deepest_m"], r["at"] = round(deep, 3), "%s t=%.2f" % (bid, t)
    out = sorted(rows.values(), key=lambda r: -r["vertices"])
    tot = {"frames": sum(r["frames"] for r in out), "framesHit": sum(r["framesHit"] for r in out),
           "vertices": sum(r["vertices"] for r in out)}
    tot["perFrame"] = round(tot["vertices"] / max(1, tot["frames"]), 2)
    print("forearm in own torso (crowd r19): %d posed frames, %d with a forearm or hand inside the trunk, %d vertices (%.2f per frame)"
          % (tot["frames"], tot["framesHit"], tot["vertices"], tot["perFrame"]))
    for r in out[:25]:
        if r["vertices"]:
            print("  %-40s %4d of %4d frames, %6d vertices, deepest %.3f m at %s" % (
                r["clip"], r["framesHit"], r["frames"], r["vertices"], r["deepest_m"], r["at"]))
    return {"note": check_arms.__doc__.strip(), "total": tot, "rows": out}


def _fnv1a32(s):
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def _fmix32(h):
    h ^= h >> 16
    h = (h * 0x85EBCA6B) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 0xC2B2AE35) & 0xFFFFFFFF
    h ^= h >> 16
    return h


# world/src/crowd.ts STANCE_YAW_DEG, STANCE_PIVOT_M, stanceYaw / stanceRoot (kept in step by hand)
STANCE_YAW_DEG, STANCE_PIVOT_M = 4.0, 0.42


def _stance_root(pos, yaw, wid, clip):
    if clip.startswith(("walk.", "carry.")):
        return pos, yaw
    u = _fmix32((_fnv1a32(wid) ^ 0x5BD1E995) & 0xFFFFFFFF) / 4294967296.0
    d = math.radians((2 * u - 1) * STANCE_YAW_DEG)
    px, pz = pos[0] + math.sin(yaw) * STANCE_PIVOT_M, pos[2] + math.cos(yaw) * STANCE_PIVOT_M
    y2 = yaw + d
    return (px - math.sin(y2) * STANCE_PIVOT_M, pos[1], pz - math.cos(y2) * STANCE_PIVOT_M), y2


SCENE_CLOTH_M = 0.03
_SCENE_ARRAYS = {}   # crowd r25: body meshes of check_scene, shared by every who record of a run (lod fixed per run)
# crowd r29 (QA round 16 W02, "a head buried in his neighbour's back"): the inside test is against the neighbour's BARE
# body, so a head inside his coat (which stands 1 to 8 cm off the back) is at most "within 30 mm" there. Also counted
# now, as its own figure (the figures above are unchanged): head vertices (body vertices whose dominant joint is head or
# neck, and the flat cap) behind the outer surface of the neighbour's worn pieces, up to SCENE_HEAD_DEPTH_M deep, and
# not inside his bare body (world/blender/diag_head_in_back.py measures the same per pair, with the gap and a camera).
SCENE_HEAD_DEPTH_M = 0.10


def _scene_head_mask(arr):
    j = np.asarray(arr["J"])
    dom = j[np.arange(len(j)), np.argmax(np.asarray(arr["W"]), axis=1)]
    hj = [cr.BONE_ORDER.index("head"), cr.BONE_ORDER.index("neck")]
    return (np.isin(dom, hj) & (np.asarray(arr["PIECE"]) == cr.PC["body"])) | (np.asarray(arr["PIECE"]) == cr.PC["cap_flat"])


def _head_in_clothes(head, Xb, Fb, Rb, FRb):
    """(count, deepest m) of head points behind the worn outer surface (Xb, Fb) within SCENE_HEAD_DEPTH_M, not inside
    the bare body (Rb, FRb)."""
    from mathutils.bvhtree import BVHTree
    lo, hi = Xb.min(0) - 0.01, Xb.max(0) + 0.01
    sel = np.where(((head >= lo) & (head <= hi)).all(axis=1))[0]
    if not len(sel):
        return 0, 0.0
    bare = []
    _inside_count(Rb, FRb, head[sel], idx_out=bare)
    bare = set(bare)
    tree = BVHTree.FromPolygons([tuple(v) for v in Xb], [tuple(int(i) for i in f) for f in Fb])
    n, d = 0, 0.0
    for k, i in enumerate(sel):
        if k in bare:
            continue
        v = Vector(head[i])
        q, nrm, _, dist = tree.find_nearest(v, SCENE_HEAD_DEPTH_M)
        if q is not None and (v - q).dot(nrm) < 0:
            n += 1
            d = max(d, dist)
    return n, d


def check_scene(ctx, who_path, max_d=9.0, lod=0, dump=None):
    """Man against man in one rendered frame (crowd r17): the simulated men of a tools/who.ts record (body,
    clip with its posture variant, clip time, mirror, root and facing; the runtime's stance turn of crowd.ts
    applied here) within max_d of the camera, posed with the build's solver, in the world frame of the viewer
    (three.js: y up; the asset faces +z). For every pair of men whose roots are within 1.5 m: vertices of
    either man (CROWD_PIECES) inside the other's whole bare body (REF). Returns the pairs."""
    who = json.load(open(who_path))
    men = [m for m in who["men"] if not m["bg"] and m["d"] <= max_d]
    cache = {}
    posed = []
    # crowd r24: the runtime's per-man stance (stanceVary.ts) by the man's id, as the viewer draws him; without this
    # the scene check stopped on an undefined name since crowd r22. HP_R22_STANCE=0 leaves it out.
    stance_on = os.environ.get("HP_R22_STANCE", "1") != "0"
    if stance_on:
        import char_stance
    for m in men:
        wid = m["id"] if stance_on and not re.match(r"(walk|carry)\.", m["clip"]) else None   # STANCE_SKIP
        bid = m["body"]
        name = m["clip"]
        var = None
        if name[-3:] in tuple(".%s" % v for v in cr.VARIANTS):
            name, var = name[:-3], name[-2:]
        key = (bid, var)
        if key not in cache:
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
            sk.variant = var
            # crowd r25: the mesh does not depend on the posture variant; built once per body
            if (bid, "arrays") not in _SCENE_ARRAYS:
                _SCENE_ARRAYS[(bid, "arrays")] = _crowd_arrays(sk, lod)
            arr, keep = _SCENE_ARRAYS[(bid, "arrays")]
            cache[key] = (sk, cr.Solver(sk), arr, keep, {c.name: c for c in cc.make_clips(sk, ctx)}, {})
        sk, sol, arr, keep, clips, samp = cache[key]
        c = clips[name]
        if name not in samp:
            sk.variant = var
            samp[name] = cb.sample(sk, sol, c, 30)[:2]
        ts, poses = samp[name]
        tt = m["t"] % c.duration if c.duration > 0 else 0.0
        P_ = poses[min(range(len(ts)), key=lambda i: abs(ts[i] - tt))]
        if wid is not None:
            P_ = char_stance.apply(P_, char_stance.params(wid))
        S = cr.skin_matrices(sk, P_)
        X = np.asarray(cr.lbs(arr, S)[0], dtype=float)[keep]
        Xr = np.asarray(cr.lbs(arr["REF"], S)[0], dtype=float)
        root, yaw = _stance_root(m["pos"], m["yaw"], m["id"], m["clip"])
        sx = -1.0 if m["mirror"] else 1.0
        cy, sy = math.cos(yaw), math.sin(yaw)

        def to_world(A):
            g = np.stack([A[:, 0] * sx, A[:, 2], -A[:, 1]], axis=1)          # Blender char frame -> glTF, mirror
            return np.stack([cy * g[:, 0] + sy * g[:, 2] + root[0], g[:, 1] + root[1],
                             -sy * g[:, 0] + cy * g[:, 2] + root[2]], axis=1)  # about +y, then the root
        F = np.asarray(arr["REF"]["F"])
        if sx < 0:
            F = F[:, ::-1]
        FA = np.asarray(arr["F"])[:, ::-1] if sx < 0 else np.asarray(arr["F"])
        XA = to_world(np.asarray(cr.lbs(arr, S)[0], dtype=float)) if dump else None
        # crowd r29: the worn faces (re-indexed into keep) and the head points, for the head-in-clothes figure
        if (bid, "worn") not in _SCENE_ARRAYS:
            Fall = np.asarray(arr["F"])
            ink = np.zeros(len(arr["V"]), bool)
            ink[keep] = True
            remap = -np.ones(len(arr["V"]), int)
            remap[keep] = np.arange(len(keep))
            _SCENE_ARRAYS[(bid, "worn")] = (remap[Fall[ink[Fall].all(axis=1)]], np.where(_scene_head_mask(arr))[0])
        FW, hidx = _SCENE_ARRAYS[(bid, "worn")]
        if sx < 0:
            FW = FW[:, ::-1]
        XH = to_world(np.asarray(cr.lbs(arr, S)[0], dtype=float)[hidx])
        posed.append(dict(m=m, X=to_world(X), R=to_world(Xr), F=F, root=root, XA=XA, FA=FA, FW=FW, XH=XH))
    pairs = []
    for i in range(len(posed)):
        for j in range(i + 1, len(posed)):
            a, b = posed[i], posed[j]
            if math.hypot(a["root"][0] - b["root"][0], a["root"][2] - b["root"][2]) > 1.5:
                continue
            n1, d1 = _inside_count(a["R"], a["F"], b["X"])
            n2, d2 = _inside_count(b["R"], b["F"], a["X"])
            c1 = _near_count(a["R"], a["F"], b["X"], SCENE_CLOTH_M)
            c2 = _near_count(b["R"], b["F"], a["X"], SCENE_CLOTH_M)
            w1 = _near_count(a["R"], a["F"], b["X"], 2 * SCENE_CLOTH_M)
            w2 = _near_count(b["R"], b["F"], a["X"], 2 * SCENE_CLOTH_M)
            h1, e1 = _head_in_clothes(a["XH"], b["X"], b["FW"], b["R"], b["F"])
            h2, e2 = _head_in_clothes(b["XH"], a["X"], a["FW"], a["R"], a["F"])
            pairs.append({"a": a["m"]["id"], "b": b["m"]["id"], "clipA": a["m"]["clip"], "clipB": b["m"]["clip"],
                          "mirror": [a["m"]["mirror"], b["m"]["mirror"]], "vertices": n1 + n2, "cloth": c1 + c2, "cloth2": w1 + w2,
                          "deepest_m": round(max(d1, d2), 3), "headInClothes": h1 + h2, "headInClothesDeepest_m": round(max(e1, e2), 3)})
    if dump:
        with open(dump, "w") as f:
            o = 1
            for k, q in enumerate(posed):
                f.write("o %s\n" % q["m"]["id"])
                for v in q["XA"]:
                    f.write("v %.4f %.4f %.4f\n" % tuple(v))
                for t in q["FA"]:
                    f.write("f %d %d %d\n" % (t[0] + o, t[1] + o, t[2] + o))
                o += len(q["XA"])
    bad = [p for p in pairs if p["vertices"]]
    print("scene %s: %d men within %.0f m, %d neighbour pairs, %d overlapping, %d vertices inside a neighbour, deepest %.3f m"
          % (who.get("name"), len(posed), max_d, len(pairs), len(bad), sum(p["vertices"] for p in pairs),
             max([p["deepest_m"] for p in pairs] or [0])))
    print("  within %.0f mm of a neighbour's skin (his cloth layer): %d vertices, %d pairs; within %.0f mm: %d vertices, %d pairs" % (
        SCENE_CLOTH_M * 1000, sum(p["cloth"] for p in pairs), sum(1 for p in pairs if p["cloth"]),
        SCENE_CLOTH_M * 2000, sum(p["cloth2"] for p in pairs), sum(1 for p in pairs if p["cloth2"])))
    print("  heads in a neighbour's clothes (crowd r29): %d vertices, %d pairs, deepest %.3f m" % (
        sum(p["headInClothes"] for p in pairs), sum(1 for p in pairs if p["headInClothes"]),
        max([p["headInClothesDeepest_m"] for p in pairs] or [0])))
    for p in sorted(pairs, key=lambda p: -p["cloth"])[:12]:
        print("  %-5s %-5s %-32s %-32s mirror %s  %5d inside, %5d in the cloth layer, deepest %.3f m" % (
            p["a"], p["b"], p["clipA"], p["clipB"], p["mirror"], p["vertices"], p["cloth"], p["deepest_m"]))
    return {"who": os.path.relpath(who_path, REPO), "men": len(posed), "pairs": pairs,
            "overlapping": len(bad), "vertices": sum(p["vertices"] for p in pairs),
            "cloth_m": SCENE_CLOTH_M, "cloth": sum(p["cloth"] for p in pairs),
            "cloth2": sum(p["cloth2"] for p in pairs),
            "headInClothes": sum(p["headInClothes"] for p in pairs), "headInClothesPairs": sum(1 for p in pairs if p["headInClothes"])}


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
    if "--scene" in sys.argv:
        # crowd r17: --scene <tag> <who.json> [<who.json> ...]: man against man in rendered frames (check_scene);
        # writes renders/dev/char/scene_<tag>.json
        i = sys.argv.index("--scene")
        tag, paths = sys.argv[i + 1], [p for p in sys.argv[i + 2:] if p.endswith(".json")]
        dd = os.environ.get("HP_SCENE_DUMP")
        out = {os.path.basename(p): check_scene(ctx, os.path.join(REPO, p),
                                                dump=(os.path.join(dd, os.path.basename(p).replace(".who.json", ".obj")) if dd else None))
               for p in paths}
        os.makedirs(os.path.join(REPO, "renders", "dev", "char"), exist_ok=True)
        with open(os.path.join(REPO, "renders", "dev", "char", "scene_%s.json" % tag), "w") as f:
            json.dump(out, f, indent=1)
        sys.exit(0)
    if "--arms" in sys.argv:
        # crowd r19: forearm in own torso (check_arms); writes renders/dev/char/arms_<tag>.json
        tag = sys.argv[sys.argv.index("--arms") + 1] if len(sys.argv) > sys.argv.index("--arms") + 1 else "now"
        out = check_arms(ctx, variants="--no-variants" not in sys.argv)
        os.makedirs(os.path.join(REPO, "renders", "dev", "char"), exist_ok=True)
        with open(os.path.join(REPO, "renders", "dev", "char", "arms_%s.json" % tag), "w") as f:
            json.dump(out, f, indent=1)
        sys.exit(0)
    if "--crowding" in sys.argv:
        # crowd r17: the man-against-man measure alone; writes renders/dev/char/crowding_<tag>.json
        tag = sys.argv[sys.argv.index("--crowding") + 1] if len(sys.argv) > sys.argv.index("--crowding") + 1 else "now"
        lines = tuple(sys.argv[sys.argv.index("--lines") + 1].split(",")) if "--lines" in sys.argv else ("h27", "h35")
        out = check_crowding(ctx, lines=lines)
        os.makedirs(os.path.join(REPO, "renders", "dev", "char"), exist_ok=True)
        with open(os.path.join(REPO, "renders", "dev", "char", "crowding_%s.json" % tag), "w") as f:
            json.dump(out, f, indent=1)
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
                                  "regions": [dict(region=k[0], piece=k[1], count=n) for k, n in sorted(PEN_REGION.items(), key=lambda kv: -kv[1])],
                                  "regionsByClip": [dict(clip=k[0], region=k[1], piece=k[2], count=n)
                                                    for k, n in sorted(PEN_REGION_CLIP.items(), key=lambda kv: -kv[1])],
                                  "regionsByBody": [dict(body=k[0], region=k[1], piece=k[2], count=n)
                                                    for k, n in sorted(PEN_REGION_BODY.items(), key=lambda kv: -kv[1])],
                                  "visible": {"total": PEN_VIS["total"], "byPiece": PEN_VIS["byPiece"],
                                              "cells": [dict(clip=k[0], piece=k[1], body=k[2], count=n)
                                                        for k, n in sorted(PEN_CELLS_VIS.items(), key=lambda kv: -kv[1])]},
                                  "visibleOuter": {"note": "crowd r19, see PEN_OUT in check_workers.py", "total": PEN_OUT["total"],
                                                   "perFrame": round(PEN_OUT["total"] / max(1, nfr), 2),
                                                   "drawn": PEN_OUT["drawn"], "drawnPerFrame": round(PEN_OUT["drawn"] / max(1, nfr), 2),
                                                   "byPiece": PEN_OUT["byPiece"], "drawnByPiece": PEN_OUT["drawnByPiece"],
                                                   "cells": [dict(clip=k[0], piece=k[1], body=k[2], count=n)
                                                             for k, n in sorted(PEN_CELLS_OUT.items(), key=lambda kv: -kv[1])]}}
        if "--no-foot" not in sys.argv:
            fp, sh = check_footprint(ctx, bodies)
            res["footprint"] = {"clips": fp, "shoulders_m": sh}
        if "--no-crowd" not in sys.argv:
            # crowd r17: man against man at the station pitch, same frame sample (check_crowding)
            res["crowding"] = check_crowding(ctx, bodies)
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
