"""Crowd r07 Part B (D037 item 1 b, c): ONE trial man, never shipped.

Body b1, State A's commonest outfit (dark work jacket, trousers, flat cap), built as a single outer
surface instead of layered garment shells:
  - the MakeHuman base body (CC0 assets and face targets already in build/vendor/makehuman, as the
    shipped b1) is subdivided once and its own surface becomes the clothing: jacket, trousers and
    the visible shirt collar are one welded mesh with the skin of head, neck and hands; nothing of
    the body is left under the cloth, so cloth-through-body and layer-through-layer cannot occur;
  - folds are modelled geometry (displacement along the normal): elbows, armpits, waist, knees,
    trouser bottoms, jacket hem and cuff ledges, lapels;
  - head and cap are one piece: the scalp above a band line becomes the cap crown, the peak is a
    closed wedge welded to the front of the band; hair shows only below the band; brows and lash
    lines are shaded form (a ridge and a blended colour), not black strokes; ears and nose keep
    the base mesh density (protected in the decimation);
  - decimated to the shipped near-body budget (char_mh_build.BUDGET[0]) and skinned with the base
    body's weights (top four).
Writes build/trial/b1_onepiece.npz (V, F, J, W, REG, COL) and prints counts.

  HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P world/blender/trial_onepiece.py
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import char_mh_build as mb  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = os.path.join(REPO, "build", "trial")
BID = "b1"
TARGET_TRIS = mb.BUDGET[0]          # 13500, the shipped near-body budget (all pieces)
R = cr.R
NB = len(cr.BONE_ORDER)

# regions of the trial (colours below); written into REG with the shipped region ids
JACKET, TROUSERS, COLLAR, SHIRT_V, SKIN, HANDS, HAIR, CAP, BAND, BOOTS, EYES, NECK = range(12)
TRIAL_REG_TO_SHIPPED = {JACKET: R["torso_upper"], TROUSERS: R["trousers"], COLLAR: R["apron"],
                        SHIRT_V: R["waistcoat"], SKIN: R["skin_head"], HANDS: R["skin_hands"], HAIR: R["hair"],
                        CAP: R["cap"], BAND: R["cap_band"], BOOTS: R["boots"], EYES: R["eyes"], NECK: R["neck"]}
# colours: the same palette entries the shipped b1 jacket man uses (char_style)
PAL = {JACKET: cs.JACKET[0][0], TROUSERS: cs.TROUSERS[0][0], COLLAR: cs.SHIRT_LIGHT[0][0],
       SHIRT_V: cs.WAISTCOAT[0][0], SKIN: cs.SKIN[1][0], HANDS: cs.SKIN[1][0], NECK: cs.SKIN[1][0],
       HAIR: cs.HAIR[1][0], CAP: cs.CAP[0][0], BAND: cs.CAP[0][0], BOOTS: cs.BOOTS, EYES: cs.EYES}


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def vnormals(V, F):
    N = np.zeros_like(V)
    for k in range(1, F.shape[1] - 1):
        n = np.cross(V[F[:, k]] - V[F[:, 0]], V[F[:, k + 1]] - V[F[:, 0]])
        for c in (0, k, k + 1):
            np.add.at(N, F[:, c], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def regions_base(sk, b):
    """Trial region per base vertex from the base regions and landmarks."""
    J, V, reg = b["J"], b["V"], b["reg"]
    s = sk.H / 1.7
    out = np.full(len(V), SKIN)
    m = {n: reg == R[n] for n in cr.REGIONS}
    out[m["torso_upper"] | m["sleeve_upper"] | m["forearm_lower"] | m["waistcoat"] | m["apron"] | m["overall_bib"]] = JACKET
    out[m["trousers"]] = TROUSERS
    out[m["boots"]] = BOOTS
    out[m["skin_hands"]] = HANDS
    out[m["hair"]] = HAIR
    out[m["eyes"]] = EYES
    out[m["neck"]] = NECK
    out[m["cap"] | m["cap_band"]] = HAIR
    # jacket skirt over the trousers down to the hem (above the crotch: one surface cannot hang
    # free between the legs)
    mid = np.abs(V[:, 0]) < 0.02 * s
    crotch = V[mid & m["trousers"], 2].min() if (mid & m["trousers"]).any() else 0.45 * sk.H
    hem = crotch + 0.035 * s
    out[(out == TROUSERS) & (V[:, 2] > hem)] = JACKET
    # shirt collar: the lowest 2.8 cm of the neck and the skin just above the jacket at the throat
    nz = J["neck"].z
    out[(out == NECK) & (V[:, 2] < nz - 0.005 * s)] = COLLAR
    out[(out == NECK) & (V[:, 2] < nz + 0.012 * s) & (V[:, 1] > J["neck"].y)] = COLLAR
    # the V of the jacket front: shirt-and-waistcoat showing between the lapels
    top = V[out == COLLAR, 2].min() if (out == COLLAR).any() else nz - 0.03
    depth = 0.13 * s
    half = 0.045 * s * np.clip((V[:, 2] - (top - depth)) / depth, 0, 1)
    out[(out == JACKET) & (V[:, 1] < J["neck"].y - 0.02 * s) & (np.abs(V[:, 0]) < half) & (V[:, 2] > top - depth)] = SHIRT_V
    return out, hem, crotch


def build(sk):
    b = mb._base(sk)
    J = b["J"]
    s = sk.H / 1.7
    V0 = b["V"]
    F0 = list(b["bf"]) + list(b["ef"])
    W0 = b["W"]
    reg0, hem, crotch = regions_base(sk, b)
    print("base: %d vertices, %d faces; hem z %.3f crotch z %.3f" % (len(V0), len(F0), hem, crotch))

    # ---- Blender mesh with bone weights and regions as vertex groups, subdivided once (simple)
    me = bpy.data.meshes.new("trial")
    me.from_pydata(V0.tolist(), [], [list(f) for f in F0])
    ob = bpy.data.objects.new("trial", me)
    bpy.context.scene.collection.objects.link(ob)
    for bi, bn in enumerate(cr.BONE_ORDER):
        idx = np.where(W0[:, bi] > 1e-4)[0]
        if len(idx):
            g = ob.vertex_groups.new(name="b_" + bn)
            for i in idx:
                g.add([int(i)], float(W0[i, bi]), "REPLACE")
    for r in range(12):
        idx = np.where(reg0 == r)[0]
        g = ob.vertex_groups.new(name="r_%d" % r)
        if len(idx):
            g.add([int(i) for i in idx], 1.0, "REPLACE")
    mod = ob.modifiers.new("sub", "SUBSURF")
    mod.subdivision_type = "SIMPLE"
    mod.levels = mod.render_levels = 1
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier="sub")
    V, F, G = read_mesh(ob)
    print("subdivided: %d vertices, %d faces" % (len(V), len(F)))
    F = np.array([(f[0], f[k], f[k + 1]) for f in F for k in range(1, len(f) - 1)], dtype=np.int64)
    reg = np.argmax(np.stack([G.get("r_%d" % r, np.zeros(len(V))) for r in range(12)], axis=1), axis=1)
    Wd = np.stack([G.get("b_" + bn, np.zeros(len(V))) for bn in cr.BONE_ORDER], axis=1)

    N = vnormals(V, F)
    D, extra, new_faces, new_reg, new_W, peak_ix = displace(sk, J, V, N, F, reg, Wd, hem)
    V = V + N * D[:, None]
    # cap and peak: positions replaced, peak geometry appended (welded at the band)
    V[extra[0]] = extra[1]
    V = np.concatenate([V, new_faces[0]])
    F = list(F) + new_faces[1]
    reg = np.concatenate([reg, new_reg])
    Wd = np.concatenate([Wd, new_W])
    col = colours(sk, J, V, reg)

    # ---- decimate to the budget: head, hands and ears protected
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    me = bpy.data.meshes.new("trial2")
    me.from_pydata(V.tolist(), [], [list(f) for f in F])
    ob = bpy.data.objects.new("trial2", me)
    bpy.context.scene.collection.objects.link(ob)
    for bi, bn in enumerate(cr.BONE_ORDER):
        idx = np.where(Wd[:, bi] > 1e-4)[0]
        if len(idx):
            g = ob.vertex_groups.new(name="b_" + bn)
            for i in idx:
                g.add([int(i)], float(Wd[i, bi]), "REPLACE")
    for r in range(12):
        g = ob.vertex_groups.new(name="r_%d" % r)
        idx = np.where(reg == r)[0]
        if len(idx):
            g.add([int(i) for i in idx], 1.0, "REPLACE")
    for ch in range(3):
        g = ob.vertex_groups.new(name="c_%d" % ch)
        for i in range(len(V)):
            g.add([i], float(col[i, ch]), "REPLACE")
    head = (Wd[:, cr.BONE_ORDER.index("head")] > 0.5) | np.isin(reg, [EYES, CAP, BAND])
    hand = reg == HANDS
    # the MakeHuman head is dense (a quarter of the subdivided vertices): it is decimated too, less
    ph, pa, pr = (float(x) for x in os.environ.get("TRIAL_PROT", "0.33,0.3,0.25").split(","))
    prot = np.where(head, ph, np.where(hand, pa, pr))
    prot[peak_ix] = 1.0
    print("protect: head %d, hands %d of %d vertices" % (int(head.sum()), int(hand.sum()), len(V)))
    gp =ob.vertex_groups.new(name="protect")
    for i in range(len(V)):
        gp.add([i], float(prot[i]), "REPLACE")
    bpy.context.view_layer.objects.active = ob
    tri = ob.modifiers.new("tri", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier="tri")
    n0 = len(ob.data.polygons)
    dec = ob.modifiers.new("dec", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.use_symmetry = os.environ.get("TRIAL_SYM", "1") == "1"
    dec.symmetry_axis = "X"
    dec.vertex_group = "protect"
    dec.invert_vertex_group = True
    dec.vertex_group_factor = float(os.environ.get("TRIAL_VGF", "1.0"))
    dec.ratio = TARGET_TRIS / n0
    bpy.ops.object.modifier_apply(modifier="dec")
    tri = ob.modifiers.new("tri", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier="tri")
    V, F, G = read_mesh(ob)
    F = np.array(F, dtype=np.int64)
    reg = np.argmax(np.stack([G.get("r_%d" % r, np.zeros(len(V))) for r in range(12)], axis=1), axis=1)
    Wd = np.stack([G.get("b_" + bn, np.zeros(len(V))) for bn in cr.BONE_ORDER], axis=1)
    col = np.stack([G.get("c_%d" % ch, np.zeros(len(V))) for ch in range(3)], axis=1)
    Jb, Wb = mb._top4(Wd)
    tr = reg[F[:, 0]]
    print("decimated: %d -> %d triangles (budget %d); head-weighted %d, jacket %d, trousers %d, hands %d" %
          (n0, len(F), TARGET_TRIS, int((Wd[F[:, 0], cr.BONE_ORDER.index("head")] > 0.5).sum()),
           int((tr == JACKET).sum()), int((tr == TROUSERS).sum()), int((tr == HANDS).sum())))
    return dict(V=V, F=F, J=Jb, W=Wb, REG=np.array([TRIAL_REG_TO_SHIPPED[int(r)] for r in reg]), TREG=reg, COL=col)


def read_mesh(ob):
    me = ob.data
    V = np.array([v.co[:] for v in me.vertices])
    F = [tuple(p.vertices) for p in me.polygons]
    names = {g.index: g.name for g in ob.vertex_groups}
    G = {}
    for v in me.vertices:
        for g in v.groups:
            G.setdefault(names[g.group], np.zeros(len(V)))[v.index] = g.weight
    return V, F, G


def arm_frame(J, side):
    sh, el, ha = J["%s-shoulder" % side], J["%s-elbow" % side], J["%s-hand" % side]
    return np.array(sh), np.array(el), np.array(ha)


def seg_param(P, a, b):
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return t, a + t[:, None] * ab


def displace(sk, J, V, N, F, reg, Wd, hem):
    """Offsets of the cloth over the body and the modelled folds (m, along the normal); the cap
    crown positions and the peak geometry."""
    s = sk.H / 1.7
    D = np.zeros(len(V))
    jac = reg == JACKET
    tro = reg == TROUSERS
    col = reg == COLLAR
    shv = reg == SHIRT_V
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    # base ease: jacket over shirt and waistcoat 18 mm on the body, sleeves 13 mm, trousers 8 mm
    arm_w = sum(Wd[:, cr.BONE_ORDER.index(n + sd)] for n in ("upperarm_", "forearm_") for sd in "LR")
    D[jac] = np.where(arm_w[jac] > 0.5, 0.013, 0.018)
    D[shv] = 0.012
    D[col] = 0.006
    D[tro] = 0.008 + 0.004 * smoothstep(J["l-knee"].z, J["l-ankle"].z, z[tro])
    D[reg == HAIR] = 0.002
    fold = np.zeros(len(V))
    for sd in "lr":
        sh, el, ha = arm_frame(J, sd)
        on_arm = (jac | col) & (np.sign(x) == (1 if sd == "l" else -1)) & (arm_w > 0.3)
        P = V[on_arm]
        # distance along the arm from the elbow, signed (+ towards the hand)
        tu, cu = seg_param(P, sh, el)
        tf, cf = seg_param(P, el, ha)
        du = -np.linalg.norm(cu - el, axis=1)
        df = np.linalg.norm(cf - el, axis=1)
        de = np.where(tf > 0.0, df, du)
        c = np.where((tf > 0.0)[:, None], cf, cu)
        rv = P - c
        rv /= np.maximum(np.linalg.norm(rv, axis=1, keepdims=True), 1e-9)
        inner = np.clip(-rv[:, 1], 0, 1)          # front of the arm: the inside of the elbow at rest
        phi = np.arctan2(rv[:, 0], rv[:, 2])
        env = np.exp(-(de / (0.075 * s)) ** 2)
        f = 0.0042 * env * (0.35 + 0.65 * inner) * np.sin(2 * np.pi * de / (0.030 * s) + 0.8 * np.sin(3 * phi))
        # cuff ledge: the last 2 cm before the hand stand out 3 mm
        dh = np.linalg.norm(P - ha, axis=1)
        f += 0.003 * smoothstep(0.075 * s, 0.065 * s, dh)
        # sleeve drag: soft spiral folds on the forearm
        f += 0.0018 * (tf > 0.15) * np.sin(2 * np.pi * df / (0.055 * s) + 2 * phi)
        fold[on_arm] += f
        # armpit: radial folds from the axilla over the chest side and the upper sleeve
        ax = sh + np.array([0.0, 0.0, -0.075 * s]) - np.array([np.sign(sh[0]) * 0.02 * s, 0, 0])
        near = (jac) & (np.sign(x) == np.sign(sh[0]))
        Q = V[near] - ax
        d = np.linalg.norm(Q, axis=1)
        th = np.arctan2(Q[:, 2], Q[:, 1])
        envp = smoothstep(0.02 * s, 0.05 * s, d) * smoothstep(0.16 * s, 0.08 * s, d)
        fold[near] += 0.0035 * envp * np.sin(5 * th + 6.0 * d)
    # waist: the jacket gathers over the belt line, horizontal and slightly wavy round the body
    wz = cr.WAIST_Z_H * sk.H
    th = np.arctan2(x, -y)
    m = jac & (arm_w < 0.3)
    fold[m] += 0.0026 * np.exp(-((z[m] - wz) / (0.05 * s)) ** 2) * np.sin(2 * np.pi * (z[m] - wz) / (0.04 * s) + 1.4 * np.sin(2 * th[m]))
    # back: two long vertical drape folds below the shoulder blades
    mb_ = m & (y > J["spine-1"].y)
    fold[mb_] += 0.002 * smoothstep(wz + 0.25 * s, wz + 0.05 * s, z[mb_]) * np.cos(2 * np.pi * x[mb_] / (0.09 * s))
    # jacket hem: a ledge 8 mm proud over the last 1.5 cm, so the jacket reads as a separate garment
    hm = jac & (z < hem + 0.015 * s) & (arm_w < 0.3)
    fold[hm] += 0.008 * smoothstep(hem + 0.015 * s, hem + 0.002 * s, z[hm])
    # lapels: a raised edge along the V of the jacket front
    fold[jac & (np.abs(x) < 0.07 * s) & (y < J["neck"].y - 0.02 * s) & (z > J["neck"].z - 0.18 * s)] += 0.003
    # knees: deep horizontal creases behind, shallow V folds in front; bunching above the boots
    for sd in "lr":
        kn = np.array(J["%s-knee" % sd])
        mk = tro & (np.sign(x) == np.sign(kn[0]))
        dz = z[mk] - kn[2]
        back = y[mk] > kn[1]
        env = np.exp(-(dz / (0.09 * s)) ** 2)
        fold[mk] += np.where(back, 0.0045 * env * np.sin(2 * np.pi * dz / (0.026 * s)),
                             0.0022 * env * np.sin(2 * np.pi * (dz + 0.6 * np.abs(x[mk] - kn[0])) / (0.05 * s)))
        an = np.array(J["%s-ankle" % sd])
        da = z[mk] - (an[2] + 0.06 * s)
        tha = np.arctan2(x[mk] - an[0], y[mk] - an[1])
        fold[mk] += 0.003 * smoothstep(0.10 * s, 0.0, da) * (da > -0.02 * s) * np.sin(2 * np.pi * da / (0.032 * s) + 1.5 * np.sin(tha))
        # seat and thigh: long diagonal pull folds
        mt = mk & (z > kn[2] + 0.1 * s)
        fold[mt] += 0.0015 * np.sin(2 * np.pi * (z[mt] + 0.5 * y[mt]) / (0.08 * s))
    # cloth noise: low-amplitude irregularity so the cloth is not a smooth CG shell
    cloth = jac | tro | shv
    fold[cloth] += 0.0009 * np.sin(37 * x[cloth] + 23 * z[cloth]) * np.sin(29 * y[cloth] - 17 * z[cloth])
    D += fold
    cap_pos, new_geo, peak_ix = head_cap(sk, J, V, N, F, reg, D)
    return D, cap_pos, new_geo, new_geo[2], new_geo[3], peak_ix


def head_cap(sk, J, V, N, F, reg, D):
    """The cap crown from the scalp above the band line (one surface with the head) and the peak,
    a closed wedge welded to the band's front edge. Hair keeps only the band's underside."""
    s = sk.H / 1.7
    hi = cr.BONE_ORDER.index("head")
    eye_z = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    hc = np.array(J["head"])
    headv = np.isin(reg, [SKIN, HAIR]) & (V[:, 2] > eye_z - 0.02 * s)
    hy0, hy1 = V[headv, 1].min(), V[headv, 1].max()   # front (min y), back
    top = V[headv, 2].max()
    yc = 0.5 * (hy0 + hy1)
    # band line: 4.2 cm above the eyes at the front, 0.6 cm below eye level at the back, lifted
    # over the ears
    u = (V[:, 1] - hy0) / (hy1 - hy0)
    zb = eye_z + (0.042 - 0.048 * u) * s
    ear = np.exp(-((V[:, 1] - (yc + 0.008 * s)) / (0.035 * s)) ** 2) * (np.abs(V[:, 0]) > 0.045 * s)
    zb = zb + 0.016 * s * ear
    capm = headv & (V[:, 2] > zb) & ~np.isin(reg, [EYES])
    reg[capm] = CAP
    reg[capm & (V[:, 2] < zb + 0.012 * s)] = BAND
    # crown: out along the normal, more towards the top; forward over the peak; top flattened and
    # sloping down to the front (the eight-piece flat cap of R001)
    P = V[capm].copy()
    Nn = N[capm]
    t = np.clip((P[:, 2] - zb[capm]) / max(1e-6, top - eye_z), 0, 1)
    P += Nn * (0.005 + 0.013 * smoothstep(0.0, 0.7, t))[:, None]
    front = np.clip((yc - P[:, 1]) / (yc - hy0), 0, 1)
    P[:, 1] -= 0.020 * s * front ** 1.3 * smoothstep(0.1, 0.8, t)
    P[:, 0] *= 1.0 + 0.07 * smoothstep(0.2, 0.9, t)
    zt = top + 0.010 * s + 0.020 * s * (P[:, 1] - yc) / (hy1 - yc) * 0.5 - 0.012 * s * front
    P[:, 2] = np.where(P[:, 2] > zt - 0.01 * s, zt - 0.01 * s + 0.01 * s * np.tanh((P[:, 2] - (zt - 0.01 * s)) / (0.01 * s)), P[:, 2])
    # band boundary: cap vertices next to non-cap ones are put on the band line
    nb = [set() for _ in range(len(V))]
    for f in F:
        for a in f:
            nb[a].update(f)
    ci = np.where(capm)[0]
    pos = {int(i): k for k, i in enumerate(ci)}
    bnd = [int(i) for i in ci if any(not capm[j] for j in nb[i])]
    for i in bnd:
        P[pos[i], 2] = zb[i] + 0.001
        P[pos[i], :2] = V[i, :2] + N[i, :2] * 0.006
    D[capm] = 0.0
    # peak: the front arc of the band edge, ordered by angle round the head axis
    ang = {i: math.degrees(math.atan2(V[i, 0] - hc[0], -(V[i, 1] - hc[1]))) for i in bnd}
    arc = sorted([i for i in bnd if abs(ang[i]) < 68.0], key=lambda i: ang[i])
    ded, last = [], -999.0
    for i in arc:
        if ang[i] - last > 2.0:
            ded.append(i)
            last = ang[i]
    arc = ded
    K = 6
    newV, newF, newR, newW = [], [], [], []
    base = len(V)
    rows_top, rows_bot = [], []
    for i in arc:
        a = math.radians(ang[i])
        root = P[pos[i]].copy()
        radial = np.array([math.sin(a), -math.cos(a), 0.0])
        L = 0.050 * s * max(0.0, math.cos(min(1.0, abs(ang[i]) / 68.0) * math.pi / 2)) ** 0.55 + 0.004
        drop = math.radians(14.0 + 10.0 * (abs(ang[i]) / 68.0) ** 2)
        d = radial * math.cos(drop) + np.array([0, 0, -math.sin(drop)])
        top_row, bot_row = [i], [i]
        for k in range(1, K + 1):
            f = k / K
            p = root + d * L * f + np.array([0, 0, -0.004 * s * f * f])   # bends down to the edge
            th = 0.0045 * s * math.sin(math.pi * min(1.0, f * 1.15)) if k < K else 0.0
            newV.append(p + np.array([0, 0, 0.0008]))
            top_row.append(base + len(newV) - 1)
            if k < K:
                newV.append(p - np.array([0, 0, th]))
                bot_row.append(base + len(newV) - 1)
            else:
                bot_row.append(top_row[-1])          # the lip is shared: one closed wedge
        rows_top.append(top_row)
        rows_bot.append(bot_row)
    for r0, r1, b0, b1 in zip(rows_top[:-1], rows_top[1:], rows_bot[:-1], rows_bot[1:]):
        for k in range(K):
            newF.append((r0[k], r1[k], r1[k + 1], r0[k + 1]))
            newF.append((b0[k], b0[k + 1], b1[k + 1], b1[k]))
    # side ends of the wedge
    for rt, rb, flip in ((rows_top[0], rows_bot[0], False), (rows_top[-1], rows_bot[-1], True)):
        for k in range(K):
            q = (rt[k], rt[k + 1], rb[k + 1], rb[k])
            if len(set(q)) >= 3:
                newF.append(q[::-1] if flip else q)
    nv = len(newV)
    W = np.zeros((nv, NB))
    W[:, hi] = 1.0
    newR = np.full(nv, CAP)
    peak_ix = np.arange(base, base + nv)
    newF = [tuple(dict.fromkeys(f)) for f in newF]
    newF = [f for f in newF if len(f) >= 3]
    print("cap: %d crown vertices, band edge %d, peak arc %d, peak vertices %d, faces %d" %
          (len(ci), len(bnd), len(arc), nv, len(newF)))
    return (ci, P), (np.array(newV), newF, newR, W), peak_ix


def colours(sk, J, V, reg):
    s = sk.H / 1.7
    col = np.array([cs.hex_to_linear(PAL[int(r)]) for r in reg])
    hair = np.array(cs.hex_to_linear(PAL[HAIR]))
    # brows: shaded form, the skin blended towards the hair colour over a soft band, and lashes a
    # darker blend along the upper lids (no black strokes)
    eye_z = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    for sd in "lr":
        e = np.array(J["%s-eye" % sd])
        rel = V - e
        skin = reg == SKIN
        brow = np.exp(-((rel[:, 2] - 0.020 * s) / (0.0055 * s)) ** 2) * np.exp(-((rel[:, 0]) / (0.024 * s)) ** 4) * (rel[:, 1] < 0.0)
        col[skin] = col[skin] * (1 - 0.55 * brow[skin, None]) + hair * 0.55 * brow[skin, None]
        lid = np.exp(-((rel[:, 2] - 0.0075 * s) / (0.0025 * s)) ** 2) * np.exp(-((rel[:, 0]) / (0.017 * s)) ** 4) * (rel[:, 1] < -0.004 * s)
        col[skin] = col[skin] * (1 - 0.45 * lid[skin, None]) + hair * 0.3 * lid[skin, None]
    band = reg == BAND
    col[band] *= 0.82
    _ = eye_z
    return col


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sk = cr.Skeleton(cr.BODY_TYPES[BID])
    arr = build(sk)
    os.makedirs(OUT, exist_ok=True)
    np.savez_compressed(os.path.join(OUT, "b1_onepiece.npz"), **arr)
    print("wrote build/trial/b1_onepiece.npz: %d vertices, %d triangles" % (len(arr["V"]), len(arr["F"])))
