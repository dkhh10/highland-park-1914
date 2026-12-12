"""Apron cloth-simulation diagnostic: the rest sheet, the sheet posed before the simulation,
the simulated sheet in the working pose, and the un-posed result, rendered alone (workbench).

  HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/pilot_cc0/pilot_apron_diag.py
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_render as rnd  # noqa: E402
import char_rig as cr  # noqa: E402
import pilot_build as pb  # noqa: E402
import pilot_lib as pl  # noqa: E402
import pilot_mesh as pm  # noqa: E402

OUT = os.path.join(HERE, "out")


def show(G, name, col, extra=()):
    for o in [o for o in bpy.data.objects if o.type == "MESH"]:
        bpy.data.objects.remove(o)
    T = pm.tris_of(G["F"])
    rnd.mesh_object("a", G["P"], T, np.tile(col, (len(G["P"]), 1)))
    for k, (g, c) in enumerate(extra):
        rnd.mesh_object("e%d" % k, g["P"], pm.tris_of(g["F"]), np.tile(c, (len(g["P"]), 1)))
    sc = bpy.context.scene
    rnd.workbench(sc, (700, 900))
    for v, loc in (("front", (0, -3.0, 0.9)), ("side", (3.0, 0, 0.9))):
        rnd.camera(sc, loc, (0, 0, 0.85), lens=45)
        rnd.render(sc, os.path.join(OUT, "adiag_%s_%s.png" % (name, v)))


def main():
    c = pb.context()
    sk = c.sk
    items = {k: pl.load_item(k, c.fr, c.Wfull) for k in pl.ITEMS}
    boots = pm.G_new(items["boots"]["P"], items["boots"]["obj"]["F"], items["boots"]["obj"]["FT"],
                     items["boots"]["obj"]["VT"], items["boots"]["Wd"])
    trousers = pb.make_trousers(c, items["trousers"], float(boots["P"][:, 2].max()))
    c.zwb = float(trousers["P"][:, 2].max())
    shirt, bands, marks = pb.make_shirt(c, items["shirt"])
    wc, _ = pb.make_waistcoat(c, items["suit"], shirt, trousers, marks)
    ctx = cc.build_context()
    clips = {cl.name: cl for cl in cc.make_clips(sk, ctx)}
    ts, poses, _, lean = cb.sample(sk, cr.Solver(sk), clips["place.small_part.magnet.h27"], 15)
    P = poses[int(np.argsort(lean)[len(lean) // 2])]
    garments = [shirt] + bands + [trousers, wc]
    surf = pm.merge(garments)
    G, pin, info = pb.apron_rest_sheet(c, pm.bvh_of(surf["P"], surf["F"]), c.zwb, float(c.J["neck"].z), 0.40)
    G["Wd"] = pb.apron_weights(c, G["P"], info["z_tie"])
    body = pm.G_new(c.Vb, [tuple(t) for t in c.Tb], Wd=c.Wb)
    show(G, "rest_sheet", (0.9, 0.85, 0.7), [(body, (0.6, 0.5, 0.45))])
    S = cr.skin_matrices(sk, P)
    Gp = dict(G, P=pb.lbs_dense(c, G["P"], G["Wd"], S))
    bp = dict(body, P=pb.lbs_dense(c, body["P"], body["Wd"], S))
    show(Gp, "posed_sheet", (0.9, 0.85, 0.7), [(bp, (0.6, 0.5, 0.45))])
    rest = {n: sk.rest[n] for n in cr.BONE_ORDER}
    for tag, pose in (("rest", rest), ("work", P)):
        A, _ = pb.make_apron(c, garments, pose)
        print("APRON", tag, pb.LOG.get("apron_sim"))
        Sx = cr.skin_matrices(sk, pose)
        bx = dict(body, P=pb.lbs_dense(c, body["P"], body["Wd"], Sx))
        show(dict(A, P=A["XW"]), "sim_%s" % tag, (0.9, 0.85, 0.7), [(bx, (0.6, 0.5, 0.45))])
        show(dict(A, P=pb.lbs_dense(c, A["P"], A["Wd"], S)), "sim_%s_in_work" % tag, (0.9, 0.85, 0.7), [(bp, (0.6, 0.5, 0.45))])


main()
