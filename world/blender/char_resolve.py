"""Cloth clearance pass (crowd pass 7, 2026-12-10): garments are pushed out of the visible skin
and outer garments out of the garments they are worn over, in the rest pose AND in a set of
working poses, so collars, cuffs, waistbands, waistcoat armholes and aprons stay outside what is
under them while the man works. QA round 06: check_workers.py counted 429 piece vertices per
posed frame more than 2 mm inside (budget 32).

Method (per LOD, after the garments are merged and skinned):
1. Poses: the rest pose plus the extreme frames (deepest lean, key times, spread frames) of one
   clip per family and line height, the same frames check_workers.py samples.
2. For every garment vertex, in every pose: its height over what it must cover, measured as
   check_workers.py measures it: over the visible skin along the skin normal (nearest point
   within 3 cm), and over the garment it is worn over along the hidden body's normal (nearest
   point within 6 cm, laterally within 1 cm). The deficit to the clearance CLEAR is the push.
3. The push is the maximum over the poses, smoothed over the garment's own surface (a dilated,
   blurred field, so a collar flares evenly rather than in spikes), capped at MAX_PUSH, and
   applied in the rest pose along the hidden body's rest normal (inner garments first, so an
   outer garment is tested against the moved inner one). Two rounds.
The skin itself is never moved here (it is shared by every outfit: a dent at a wrist would show
on the rolled-sleeve outfits); the neck skin under every collar is sunk in char_mh_build._skin.
"""

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import char_rig as cr

CLEAR_SKIN = 0.0035      # m over the visible skin
CLEAR_LAYER = 0.0040     # m over the garment beneath
NECK_PUSH = 0.006        # m, skin need against the head and neck (collars)
MAX_PUSH = 0.022         # m (a need beyond it is a pose or weight problem, not ease)
GARMENTS = ("shirt_long", "shirt_rolled", "trousers", "overalls", "waistcoat", "jacket", "apron_long",
            "apron_half", "braces")
# crowd r38 (D217 ruling 4): the belt (worn over the trousers and the shirt's tail, under the long apron) and the long
# apron worn over the jacket (char_mh_build.py _belt, _apron_over_jacket)
GARMENTS = GARMENTS + ("belt", "apron_long_coat")
# outer -> the garments it is worn over (check_workers.py LAYERS)
# crowd r13: braces are also worn over the long-sleeved shirt and under the long apron (char_style
# shirt_apron, stripe_bib_apron, stripe_rolled), so they are held over both shirts and the apron over them
UNDER = {"waistcoat": ("shirt_long", "shirt_rolled"), "apron_long": ("shirt_long", "shirt_rolled", "trousers", "braces"),
         "apron_half": ("waistcoat", "jacket", "trousers"), "braces": ("shirt_rolled", "shirt_long"),
         "overalls": ("shirt_rolled",), "jacket": ("trousers",),
         # crowd r38
         "belt": ("trousers", "shirt_long", "shirt_rolled"), "apron_long_coat": ("jacket", "trousers")}
UNDER["apron_long"] = UNDER["apron_long"] + ("belt",)
# crowd r10 (item 1, the apron holes of wait.h27 and the magnet clip): the waist apron hangs below the
# waistcoat's and the jacket's hem over the trouser thighs, so it is also held over the trousers (before,
# nothing kept it out of them: the measure has no apron_half/trousers pair, build/r10/apron_pen.py counts it).
# The aprons' push may go to APRON_MAX_PUSH (canvas stands off the body; the 22 mm cap of the other garments
# left the leaning and stepping frames inside). Estimates, set with build/r10/apron_pen.py on b1 (all 9 apron
# pairs, every clip): apron total 18,656 -> 8,065 vertex-frames at 0.040 m (0.030 m: 10,880). APRON_ALL_CLIPS
# resolves the apron phase over the extreme frames of every clip instead of one clip per family: 7,983, not
# worth the time (off). Tried and dropped: holding the apron push short of a hand or forearm next to it in
# any frame (to keep the canvas out of the hands): 40,811, the hands hang beside the waist apron at rest.
# The long apron keeps the common cap: at 0.040 m it gained over the trousers (1,952 -> 1,213) but went
# further into the hands and the shirt on 28 (pair, clip) cells (b1; wait.h27 apron/skin 189 -> 230).
# Crowd r12: the long apron at 0.030 m (estimate; check_workers --measure on b1,b4, 534 posed frames):
# total 37,801 -> 36,230 vertex-frames (apron_long/trousers 4,087 -> 3,106, apron_long 4,153 -> 3,880);
# 85 (pair, clip) cells better, 29 worse, none by more than 27 (apron_long/shirt_* in heavy_part.load).
# Tried and dropped in r12: the jacket share at every height with a 0.10 m reach (37,397; 45 cells worse,
# 37 better).
# Crowd r19 (jacket skirt through by the trouser thigh of the bent men, the largest share of measure_r19_base:
# jacket/trousers 14.6k vertex-frames): the jacket's push may go to 0.040 m and the waist apron's, worn over it, to
# 0.060 m. Estimates, check_workers --measure on the place.small_part clips (5 bodies, 193 posed frames, same drape):
# total 16,141 -> 15,263 (jacket/trousers 2,981 -> 2,524, jacket 630 -> 440, apron_half/jacket 766 -> 576). The
# jacket alone at 0.040 m (apron_half at 0.040) moved the share onto the apron: apron_half/jacket 684 -> 1,933.
APRON_MAX_PUSH = {"apron_half": 0.060, "apron_long": 0.030, "jacket": 0.040, "apron_long_coat": 0.060}   # crowd r38: + the apron over the jacket, at the cap of the other apron worn over the jacket (apron_half); 0.030 left apron_long_coat/jacket at 20,672 vertex-frames (14.3 per frame, check_workers 21 Dec)
APRON_ALL_CLIPS = False
_A = __import__("os").environ.get("HP_APRON_EXP")       # "<half m>,<all clips 0|1>[,<long m>]": diagnostic scans only
if _A:
    _a = _A.split(",")
    APRON_MAX_PUSH = {"apron_half": float(_a[0]), "apron_long": float(_a[2]) if len(_a) > 2 else MAX_PUSH}
    APRON_ALL_CLIPS = _a[1] == "1"
_P = __import__("os").environ.get("HP_PUSH_EXP")       # "<garment>:<m>;...": per-garment caps, diagnostic scans only
if _P:
    for _it in _P.split(";"):
        APRON_MAX_PUSH[_it.split(":")[0]] = float(_it.split(":")[1])
ORDER = ("shirt_long", "shirt_rolled", "trousers", "jacket", "overalls", "waistcoat", "braces", "belt", "apron_half",
         "apron_long", "apron_long_coat")
# crowd r26: + fasten.brace.screw.h27 (the State A brace runs both clips; with the r25/r26 gaze the bolt clip alone left
# the measure at 65.98 per frame against the 65.9 limit)
FAMILIES = ("idle.stand", "wait.h27", "wait.h35", "fasten.brace.bolt.h27", "fasten.brace.screw.h27", "fasten.brace.screw.h35",
            "fasten.geared_driver.bolt.h35", "fasten.geared_driver.screw.h27", "fasten.wrench.h27",
            "place.small_part.h27", "place.small_part.h35", "place.small_part.magnet.h27",
            "place.small_part.magnet.h35", "place.heavy_part.load.h27", "place.heavy_part.unload.h35",
            "push.slide.h27", "work.generic.h35", "carry.loop", "walk.loop")


def _bvh(X, F):
    return BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in F])


def poses(sk, families=FAMILIES):
    """Rest plus the extreme frames of one clip per family (as check_workers._pose_frames); families=None:
    every clip of the body (crowd r10, the apron phase)."""
    import char_bake as cb
    import char_clips as cc
    sol = cr.Solver(sk)
    ctx = cc.build_context()
    out = [None]
    # crowd r26: the brace is sampled with the gaze it is baked with (r25's BRACE_CLOTH_LOOK, the r24 gaze, removed)
    for c in cc.make_clips(sk, ctx):
        if families is not None and c.name not in families:
            continue
        ts, P, _, lean = cb.sample(sk, sol, c, 15)
        idx = {int(round(i * (len(ts) - 1) / 2)) for i in range(3)}
        idx.add(int(np.argmax(lean)))
        for k in c.key_times:
            idx.add(min(range(len(ts)), key=lambda i: abs(ts[i] - k)))
        out += [P[i] for i in sorted(idx)]
    return out


def _smooth_field(p, F, nv, iters=3):
    """A light blur that never lowers a vertex's own need: max(p, blur(p))."""
    nb = [[] for _ in range(nv)]
    for a, b, c in F:
        nb[a] += [b, c]
        nb[b] += [a, c]
        nb[c] += [a, b]
    q = p.copy()
    for _ in range(iters):
        q = np.array([0.5 * q[i] + 0.5 * np.mean([q[j] for j in nb[i]]) if nb[i] else q[i] for i in range(nv)])
    return np.maximum(p, q)


def _skin_parts(V, F, H):
    """Skin faces split into head and neck, each forearm and hand, each boot (by centroid)."""
    C = V[F].mean(axis=1)
    part = np.where(C[:, 2] > 0.78 * H, 0, np.where(C[:, 2] < 0.25 * H, np.where(C[:, 0] >= 0, 3, 4),
                                                       np.where(C[:, 0] >= 0, 1, 2)))
    return part


def _dense(J, W, n):
    D = np.zeros((len(J), n))
    for k in range(J.shape[1]):
        np.add.at(D, (np.arange(len(J)), J[:, k]), W[:, k])
    return D


# per garment, below the hip line (12 cm under the trouser top): blend share (estimate, crowd pass 10)
# (0.90 with the 3.5 cm reach took jacket/trousers only from 23.5k to 20.3k; the skirt hangs up to
# 6 cm off the thigh)
SHARE_ALPHA = {"jacket": 1.0}
SHARE_REACH = {"jacket": 0.065}
# crowd r16 (jacket/trousers at thigh, 10.9k vertex-frames, the largest cell): below the hip line the skirt took the
# trousers' weights with a linear fall-off from contact to the reach, so a skirt hanging 3 cm off the thigh followed
# it only half and the thigh came through it in the bent h27 clips. SHARE_FALLOFF 0 = the full share over the whole
# reach (1 = the old linear fall-off). Estimate, checked with check_workers --measure.
SHARE_FALLOFF = {"jacket": 0.0}
_JF = __import__("os").environ.get("HP_JACKET_FALLOFF")    # diagnostic scans only
if _JF:
    SHARE_FALLOFF = {"jacket": float(_JF)}
# crowd r13 (item 3, jacket/trousers 12.8k vertex-frames at thigh and hip in the bent h27 clips): the
# low share fades in from this far under the trouser top (m) down to the hip line (0.12 m), instead of
# starting at the line. Estimate, checked with check_workers --measure.
JACKET_HIP_BLEND = {"jacket": 0.05}
_J = __import__("os").environ.get("HP_JACKET_HIP")
if _J:
    JACKET_HIP_BLEND = {"jacket": float(_J)} if _J != "off" else {}
_JR = __import__("os").environ.get("HP_JACKET_REACH")    # diagnostic scans only
if _JR:
    SHARE_REACH = {"jacket": float(_JR)}
# crowd pass 11: at every height (not only below the hip line), (blend at contact, reach m, fall-off
# 0 = the full blend over the whole reach, 1 = linear to 0 at the reach). Estimates, set with the
# penetration check (waistcoat over the shirts was the largest share left after pass 10, 31.9k).
# Measured (check_workers --measure, all five bodies, 1339 posed frames): waistcoat 1.0/0.06/0 took
# waistcoat/shirt_long + waistcoat/shirt_rolled from 31.8k to 4.6k vertex-frames (total 128.5k ->
# 105.2k with the waist share below), and moved 4.1k onto apron_half/waistcoat (9.0k -> 13.1k).
# Tried and dropped (with the garment changes of this pass, total 136.9k): the waist apron taking
# the waistcoat's/jacket's weights above the hip line (apron_half/* 23.3k -> 25.6k), the jacket at
# every height (jacket/trousers 12.4k -> 11.0k, with the rest unclear), and leaving the waistcoat's
# arm-weighted armhole vertices out of the share (waistcoat/shirt 4.6k -> 36.0k: keep them in).
SHARE_ALL = {"waistcoat": (1.0, 0.06, 0.0)}
SLEEVED = ("jacket", "overalls")
_X = __import__("os").environ.get("HP_SHARE_EXP")
if _X:
    SHARE_ALL = {}
    for _it in _X.split(";"):
        _g, _a, _r, _f = _it.split(",")
        SHARE_ALL[_g] = (float(_a), float(_r), float(_f))


# Crowd pass 11 (coordinator, pass-10 close views: "trousers show through the shirt at the waist on
# some men", jagged dark patches across the back of a white shirt): the shirt blouses over the
# waistband, but its weights follow the spine while the waistband follows the hips and thighs, so in
# a bend the two cross. The shirt's lower part takes the trousers' weights (nearest point on the
# trousers, arm bones left out): fully from the tuck up to WAIST_SHARE[0] m above the trouser top,
# fading to its own weights WAIST_SHARE[1] m higher. Estimates, set with diag_waist.py.
# diag_waist.py (trouser vertices out through the shirt, 2 mm, per posed frame, five bodies, both
# shirts): 3.0 -> 1.4. Tried and dropped: also holding the shirt over the waistband in the working
# poses in the clearance pass (4.3: it pushed more of the shirt over the band at rest).
WAIST_SHARE = (0.02, 0.06)
_W = __import__("os").environ.get("HP_WAIST_EXP")
if _W:
    WAIST_SHARE = tuple(float(x) for x in _W.split(",")) if _W != "off" else None


def _waist_share(V, P_, F, skin_v, a_arm, arm_all, D, Dn, log):
    import char_garments as cg
    tv = P_ == cr.PC["trousers"]
    top = float(V[tv, 2].max())
    tf = F[(P_[F] == cr.PC["trousers"]).all(axis=1)]
    t = _bvh(V, tf)
    full, fade = WAIST_SHARE
    for g in ("shirt_long", "shirt_rolled"):
        idx = np.where((P_ == cr.PC[g]) & ~skin_v & (a_arm < 0.3) & (V[:, 2] < top + full + fade))[0]
        n = 0
        for i in idx:
            al = 1.0 - min(1.0, max(0.0, (V[i, 2] - top - full) / fade))
            if al <= 0:
                continue
            q, _, fi, _ = t.find_nearest(Vector(V[i]), 0.08)
            if q is None:
                continue
            a, b, c = tf[fi]
            w = cg._bary(np.array(q), V[a], V[b], V[c])
            wi = w[0] * D[a] + w[1] * D[b] + w[2] * D[c]
            wi = wi.copy()
            wi[arm_all] = 0.0
            if wi.sum() < 1e-6:
                continue
            wi /= wi.sum()
            Dn[i] = (1 - al) * D[i] + al * wi
            n += 1
        log("waist share %s: %d of %d shirt vertices near the waistband take the trousers' weights" % (g, n, len(idx)))


# crowd r39 (S382; D235 ruling 5): the brace ends tucked behind the waistband take the trousers' weights (nearest point
# on the trousers' faces), fully below the trousers' top edge and fading out BRACE_WAIST_FADE above it, so the end
# moves with the band and cannot float off it in a bent pose (w2). Estimate. HP_CHAR_BRACE_WAIST_R39=0: off.
BRACE_WAIST_FADE = 0.03
# crowd r39: under the trousers' top edge the brace end keeps only this much over the shirt (CLEAR_LAYER 4 mm elsewhere):
# measured at rest on the shipped lod0 bodies the shirt-to-trousers gap 15 mm under the edge is 5.0-13.5 mm
# (world/tools/brace_tuck_check.ts), so at 4 mm the end would cross the trousers' 4 mm cloth on 11 of 20 ends. Estimate.
BRACE_TUCK_CLEAR = 0.0015
BRACE_TUCK_LEAD = 0.02     # r39b (D239 2d): m above the trousers' top where the strap already keeps BRACE_TUCK_CLEAR
BRACE_WAIST_R39 = __import__("os").environ.get("HP_CHAR_BRACE_WAIST_R39") != "0"


def _brace_waist(V, P_, F, D, Dn, arm_all, log):
    import char_garments as cg
    top = float(V[P_ == cr.PC["trousers"], 2].max())
    tf = F[(P_[F] == cr.PC["trousers"]).all(axis=1)]
    t = _bvh(V, tf)
    idx = np.where((P_ == cr.PC["braces"]) & (V[:, 2] < top + BRACE_WAIST_FADE))[0]
    n = 0
    for i in idx:
        al = 1.0 - min(1.0, max(0.0, (V[i, 2] - top) / BRACE_WAIST_FADE))
        q, _, fi, _ = t.find_nearest(Vector(V[i]), 0.08)
        if q is None or al <= 0:
            continue
        a, b, c = tf[fi]
        w = cg._bary(np.array(q), V[a], V[b], V[c])
        wi = (w[0] * D[a] + w[1] * D[b] + w[2] * D[c]).copy()
        wi[arm_all] = 0.0
        if wi.sum() < 1e-6:
            continue
        Dn[i] = (1 - al) * Dn[i] + al * wi / wi.sum()
        n += 1
    log("brace waist: %d of %d brace vertices at the band take the trousers' weights" % (n, len(idx)))


def share_weights(arr, alpha=0.65, reach=0.035, log=print):
    """Outer garments take on part of the skin weights of the garment beneath (nearest point on its
    body faces, barycentric), where they lie within `reach` of it in the rest pose: the two layers
    then bend together (a jacket skirt over the trouser thigh, an apron over the shirt and the
    thigh, a waistcoat over the shirt), instead of sliding through each other in a working pose.
    The blend fades from alpha at contact to 0 at `reach`."""
    import char_garments as cg
    V, P_, F, REG = arr["V"], arr["PIECE"], arr["F"], arr["REG"]
    nb = len(cr.BONE_ORDER)
    D = _dense(arr["J"], arr["W"], nb)
    skin_v = (P_ == cr.PC["body"]) | ((P_ == cr.PC["shirt_rolled"]) & (REG == cr.R["forearm_lower"]))
    arm_ids = [cr.BONE_ORDER.index(n + s_) for n in ("upperarm_", "forearm_", "hand_") for s_ in "LR"]
    a_arm = D[:, arm_ids].sum(axis=1)
    arm_all = [i for i, n in enumerate(cr.BONE_ORDER)
               if any(n.startswith(k) for k in ("upperarm_", "forearm_", "hand_", "thumb", "finger"))]
    Dn = D.copy()
    if WAIST_SHARE and (P_ == cr.PC["trousers"]).any():
        _waist_share(V, P_, F, skin_v, a_arm, arm_all, D, Dn, log)
        # the garments over the shirts follow the shirts' new weights
        D = Dn.copy()
    # not the aprons: an apron hangs free of the legs; with the thigh weights of the trousers its
    # hem stretched between the legs into a sheet up to the chest when he turned to the magnet
    # board (place.small_part.magnet, R001 foreground man, pass 7 dev sheet)
    for g in ("jacket", "overalls", "waistcoat", "braces"):
        idx = np.where((P_ == cr.PC[g]) & ~skin_v)[0]
        faces = []
        for u in UNDER.get(g, ()):
            f = F[(P_[F] == cr.PC[u]).all(axis=1) & ~skin_v[F].any(axis=1)]
            faces.append(f[(a_arm[f] < 0.5).all(axis=1)])
        faces = np.concatenate(faces) if faces else np.zeros((0, 3), dtype=np.int64)
        if not len(idx) or not len(faces):
            continue
        t = _bvh(V, faces)
        n = 0
        cr_top = float(V[P_ == cr.PC["trousers"], 2].max()) if (P_ == cr.PC["trousers"]).any() else 1.0
        cr_hip_z = cr_top - 0.12 if (P_ == cr.PC["trousers"]).any() else -1.0
        for i in idx:
            low = V[i, 2] < cr_hip_z
            rch = SHARE_REACH.get(g, reach) if low else reach
            s_hip = 0.0
            if g in JACKET_HIP_BLEND and not low and (P_ == cr.PC["trousers"]).any():
                # crowd r13: the skirt between the hip line and JACKET_HIP_BLEND[0] under the trouser
                # top takes the low share in part (smoothstep up to the line), so it follows the hips
                # and thighs in the bent clips instead of meeting them at the line
                z0, z1 = cr_top - JACKET_HIP_BLEND[g], cr_hip_z
                u_ = min(1.0, max(0.0, (z0 - V[i, 2]) / max(z0 - z1, 1e-6)))
                s_hip = u_ * u_ * (3 - 2 * u_)
                rch = reach + s_hip * (SHARE_REACH.get(g, reach) - reach)
            if g in SHARE_ALL:
                if g in SLEEVED and a_arm[i] > 0.5:
                    # a sleeve never takes the torso garment's weights (it would leave the arm)
                    continue
                rch = SHARE_ALL[g][1]
            q, _, fi, d = t.find_nearest(Vector(V[i]), rch)
            if q is None:
                continue
            a, b, c = faces[fi]
            w = cg._bary(np.array(q), V[a], V[b], V[c])
            wi = w[0] * D[a] + w[1] * D[b] + w[2] * D[c]
            # never the arm bones: a waistcoat armhole or an apron bib that took the shirt's upper-arm
            # weight stretched up to 6.7x in the brace and idle clips (pass 7 probe, R001 spike)
            wi = wi.copy()
            wi[arm_all] = 0.0
            if wi.sum() < 1e-6:
                continue
            wi /= wi.sum()
            # crowd pass 10: the jacket skirt over the trouser thigh takes more of the trousers'
            # weights (jacket/trousers was the third penetration share, 23.5k, thigh 17.6k)
            a_g = SHARE_ALPHA.get(g, alpha) if low else alpha + s_hip * (SHARE_ALPHA.get(g, alpha) - alpha)
            fo_low = SHARE_FALLOFF.get(g, 1.0) if low else 1.0 + s_hip * (SHARE_FALLOFF.get(g, 1.0) - 1.0)
            al = a_g * (1.0 - fo_low * d / rch)
            if g in SHARE_ALL:
                a_g, _, fo = SHARE_ALL[g]
                al = a_g * (1.0 - fo * d / rch)
            Dn[i] = (1 - al) * D[i] + al * wi
            n += 1
        log("share weights %s: %d of %d vertices blended towards the garment beneath" % (g, n, len(idx)))
    if BRACE_WAIST_R39 and (P_ == cr.PC["trousers"]).any() and (P_ == cr.PC["braces"]).any():
        _brace_waist(V, P_, F, D, Dn, arm_all, log)
    J4, W4 = cg.top4(Dn)
    out = dict(arr)
    out["J"], out["W"] = J4, W4
    return out


def resolve(arr, sk, rounds=3, pose_list=None, log=print):
    arr = share_weights(arr, log=log)
    V = arr["V"].copy()
    P_, F, REG = arr["PIECE"], arr["F"], arr["REG"]
    ref = arr["REF"]
    skin_v = (P_ == cr.PC["body"]) | ((P_ == cr.PC["shirt_rolled"]) & (REG == cr.R["forearm_lower"]))
    skin_f = F[skin_v[F].all(axis=1)]
    body_f = F[(P_[F] == cr.PC["body"]).all(axis=1)]
    gv = {g: np.where((P_ == cr.PC[g]) & ~skin_v)[0] for g in GARMENTS}
    gf = {g: F[(P_[F] == cr.PC[g]).all(axis=1) & ~skin_v[F].any(axis=1)] for g in GARMENTS}
    # the inner garment a torso garment is worn over, without its sleeves (an arm in front of an
    # apron is not the apron under the shirt)
    a_arm = np.zeros(len(V))
    arm_ids = [cr.BONE_ORDER.index(n + s_) for n in ("upperarm_", "forearm_", "hand_") for s_ in "LR"]
    for k in range(arr["J"].shape[1]):
        a_arm += np.where(np.isin(arr["J"][:, k], arm_ids), arr["W"][:, k], 0.0)
    gf_body = {g: f[(a_arm[f] < 0.5).all(axis=1)] for g, f in gf.items()}
    # the skin a garment vertex can meet is the part (head and neck, forearm and hand, boot) it lies
    # next to in the rest pose: in a working pose a hand passing over the shirt is the hand in front
    # of the shirt, not the shirt inside the skin
    sp_all = _skin_parts(V, skin_f, sk.H)
    sp_body = _skin_parts(V, body_f, sk.H)
    near = {}
    for g in GARMENTS:
        sf, sp = (body_f, sp_body) if g in ("shirt_long", "jacket") else (skin_f, sp_all)
        part = -np.ones(len(gv[g]), dtype=np.int64)
        if len(sf):
            t = _bvh(V, sf)
            for k, i in enumerate(gv[g]):
                q, _, fi, _ = t.find_nearest(Vector(V[i]), 0.04)
                if q is not None:
                    part[k] = sp[fi]
        near[g] = part
    pl = pose_list if pose_list is not None else poses(sk)
    mats = [None if p is None else cr.skin_matrices(sk, p) for p in pl]
    mats_apron = mats
    if APRON_ALL_CLIPS and pose_list is None:
        mats_apron = [None if p is None else cr.skin_matrices(sk, p) for p in poses(sk, None)]
    rest_ref = _bvh(ref["V"], ref["F"])
    # copies of one point (label borders, opening rings meeting the surface) move together
    groups = {}
    for g in GARMENTS:
        for i in gv[g]:
            groups.setdefault((g,) + tuple(np.round(V[i] * 2e4).astype(np.int64)), []).append(i)
    tot = np.zeros(len(V))
    lim = np.full(len(V), MAX_PUSH)
    for g, cap in APRON_MAX_PUSH.items():
        lim[gv[g]] = cap
    layer = {"shirt_long": 0, "shirt_rolled": 0, "trousers": 0, "jacket": 1, "overalls": 1, "waistcoat": 1,
             "braces": 1, "apron_half": 2, "apron_long": 2, "belt": 1, "apron_long_coat": 3}
    for g in GARMENTS:
        # garment vertices next to the head and neck (collars): NECK_PUSH for the shirt, one more
        # layer of ease for each garment over it (an outer collar capped like the shirt's let the
        # shirt collar through the jacket, pass 7 dev sheet)
        lim[gv[g][near[g] == 0]] = NECK_PUSH + 2 * CLEAR_LAYER * layer.get(g, 0)
    for g in ("apron_half", "apron_long", "apron_long_coat"):
        # an apron is not pushed by the hands working in front of it (it billowed round them)
        near[g] = np.where(np.isin(near[g], (1, 2)), -1, near[g])
    PHASES = (("shirt_long", "shirt_rolled", "trousers"), ("jacket", "overalls", "waistcoat", "braces", "belt"),
              ("apron_half", "apron_long", "apron_long_coat"))
    # crowd r39: the brace vertices tucked under the trousers' top edge (rest pose) keep BRACE_TUCK_CLEAR over the shirt
    tv_ = arr["PIECE"] == cr.PC["trousers"]
    t_top = float(arr["V"][tv_, 2].max()) if (BRACE_WAIST_R39 and tv_.any()) else None
    for rnd, phase in [(r, ph) for r in range(rounds) for ph in PHASES]:
        inners = sorted({u for g in phase for u in UNDER.get(g, ())})
        need = {g: np.zeros(len(gv[g])) for g in GARMENTS}
        work = dict(arr, V=V)
        for S in (mats_apron if "apron_long" in phase else mats):
            if S is None:
                X, Xr = V, ref["V"]
            else:
                X, _ = cr.lbs(work, S)
                Xr, _ = cr.lbs(ref, S)
            t_skin = {p: _bvh(X, skin_f[sp_all == p]) for p in range(5) if (sp_all == p).any()}
            t_body_only = {p: _bvh(X, body_f[sp_body == p]) for p in range(5) if (sp_body == p).any()}
            t_body = _bvh(Xr, ref["F"])
            t_in = {u: _bvh(X, gf_body[u]) for u in inners if len(gf_body[u])}
            for g in phase:
                idx = gv[g]
                ts = t_body_only if g in ("shirt_long", "jacket") else t_skin
                under = [t_in[u] for u in UNDER.get(g, ()) if u in t_in]
                nd = need[g]
                nr = near[g]
                for k, i in enumerate(idx):
                    v = Vector(X[i])
                    q = None
                    if nr[k] >= 0 and nr[k] in ts:
                        q, n, _, _ = ts[nr[k]].find_nearest(v, 0.03)
                    if q is not None:
                        d = CLEAR_SKIN - (v - q).dot(n)
                        if nr[k] == 0:
                            # chin and jaw into the collar when he bends his head: pushing the
                            # collar out by up to 22 mm flared it into a ruff over the jaw (pass 7
                            # heads sheet); at most 6 mm here, the rest is left to the check
                            d = min(d, NECK_PUSH)
                        if d > nd[k]:
                            nd[k] = d
                    if not under:
                        continue
                    qb, nb_, _, _ = t_body.find_nearest(v)
                    if qb is None:
                        continue
                    hv = (v - qb).dot(nb_)
                    for t in under:
                        qw, _, _, _ = t.find_nearest(v, 0.06)
                        if qw is None:
                            continue
                        dv = qw - v
                        if (dv - nb_ * dv.dot(nb_)).length > 0.012:
                            continue
                        # r39b: also BRACE_TUCK_LEAD above the top, where the strap goes in behind the rim
                        cl = BRACE_TUCK_CLEAR if (t_top is not None and g == "braces" and arr["V"][i, 2] < t_top + BRACE_TUCK_LEAD) else CLEAR_LAYER
                        d = (qw - qb).dot(nb_) + cl - hv
                        if d > nd[k]:
                            nd[k] = d
        moved = 0
        for g in phase:
            idx = gv[g]
            nd = need[g]
            if not len(idx) or not nd.any():
                continue
            loc = -np.ones(len(V), dtype=np.int64)
            loc[idx] = np.arange(len(idx))
            Fl = loc[gf[g]]
            Fl = Fl[(Fl >= 0).all(axis=1)]
            push = np.minimum(_smooth_field(nd, Fl, len(idx)), APRON_MAX_PUSH.get(g, MAX_PUSH))
            pv = np.zeros(len(V))
            pv[idx] = push
            for key, members in groups.items():
                if key[0] == g and len(members) > 1:
                    pv[members] = pv[members].max()
            # the caps hold for the whole pass, not per round (three rounds of 22 mm bloated aprons
            # and waistcoats by up to 66 mm and flared collars, pass 7 probe)
            pv = np.minimum(pv, np.maximum(lim - tot, 0.0))
            sel = idx[pv[idx] > 1e-5]
            for i in sel:
                q, n, _, _ = rest_ref.find_nearest(Vector(V[i]))
                if q is not None:
                    V[i] = V[i] + np.array(n) * pv[i]
                    tot[i] += pv[i]
            moved += len(sel)
            log("resolve %s round %d: %d of %d vertices pushed, max %.1f mm, mean %.2f mm (%d poses)"
                % (g, rnd, len(sel), len(idx), 1000 * pv[idx].max(), 1000 * pv[sel].mean() if len(sel) else 0,
                   len(mats_apron if g.startswith("apron") else mats)))
    out = dict(arr)
    out["V"] = V
    return out


def resolve_cached(arr, sk, lod, log=print):
    """resolve() with its result (V, J, W) cached under build/ by a key of the inputs and of the
    scripts that shape them, so the build and check_workers do not each spend minutes on it."""
    import hashlib
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    h = hashlib.sha1()
    for f in ("char_resolve.py", "char_clips.py", "char_rig.py", "char_garment_lod.py", "char_garments.py", "char_boots.py",
              "char_mh_build.py", "char_mh.py", "char_loose.py"):
        h.update(open(os.path.join(here, f), "rb").read())
    for k in ("V", "F", "J", "W", "PIECE", "REG"):
        h.update(np.ascontiguousarray(arr[k]).tobytes())
    h.update(repr(sorted(SHARE_ALL.items())).encode())
    h.update(repr(WAIST_SHARE).encode())
    h.update(repr(sorted(JACKET_HIP_BLEND.items())).encode())
    h.update(repr(sorted(SHARE_FALLOFF.items())).encode())
    h.update(repr((sorted(SHARE_REACH.items()), sorted(SHARE_ALPHA.items()))).encode())
    h.update(repr((sorted(APRON_MAX_PUSH.items()), APRON_ALL_CLIPS)).encode())
    import build_paths
    d = os.path.join(os.path.dirname(os.path.dirname(here)), build_paths.CHAR_BUILD, "resolve")
    os.makedirs(d, exist_ok=True)
    f = os.path.join(d, "%s_lod%d_%s.npz" % (sk.bt["id"], lod, h.hexdigest()[:12]))
    if os.path.exists(f):
        z = np.load(f)
        log("resolve %s lod%d: cached %s" % (sk.bt["id"], lod, os.path.basename(f)))
        return dict(arr, V=z["V"], J=z["J"], W=z["W"])
    out = resolve(arr, sk, log=log)
    np.savez(f, V=out["V"], J=out["J"], W=out["W"])
    return out
