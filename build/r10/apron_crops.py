"""Crowd r10 item 1: close crops of the apron outfits as built (Workbench, colour, no Cycles; the plate grade
is not applied: these are colour crops only, photo-mode comparisons are made in the plant scene).

Outfits: shirt_apron (long bib apron over the rolled shirt), stripe_bib_apron (bib apron over the long
shirt), waistcoat_apron (waist apron over the waistcoat), jacket_apron; bodies b1, b3, b5; clips wait.h27
and place.small_part.magnet.h27 at their deepest-lean frame and at two spread frames; front view at the
apron, 1.6 m, 50 mm lens. Poses and skinning as the shipped assets (char_rig.lbs, lod0).

    HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/r10/apron_crops.py -- <out.png>
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))

import numpy as np  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_render as rr  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUTP = argv[0] if argv else os.path.join(REPO, "renders", "dev", "crowd", "r10", "apron_crops.png")
TMP = os.path.join(HERE, "_tile.png")
OUTFITS = {o["id"]: o for o in cs.OUTFITS}
SHOW = ("shirt_apron", "stripe_bib_apron", "waistcoat_apron", "jacket_apron")
CLIPS = ("wait.h27", "place.small_part.magnet.h27")


def style_for(oid, bid):
    st = dict(cs.decode("magneto.A.w7", "A"))
    o = OUTFITS[oid]
    st["body"] = bid
    st["outfit"] = oid
    st["pieces"] = ["body", "face_detail"] + list(o["pieces"]) + ["cap_flat"]
    col = dict(st["colours"])
    col["apron"] = cs.APRON[0][0]
    col["trousers"] = cs.TROUSERS[0][0]
    col["waistcoat"] = cs.WAISTCOAT[0][0]
    if o["shirt"] == "jacket":
        col["torso_upper"] = col["sleeve_upper"] = cs.JACKET[0][0]
    else:
        col["torso_upper"] = col["sleeve_upper"] = (cs.SHIRT_STRIPE if o["shirt"] == "stripe" else cs.SHIRT_LIGHT)[6][0]
    st["colours"] = col
    return st


def main():
    import bpy
    ctx = cc.build_context()
    tiles = []
    for bid in ("b1", "b3", "b5"):
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        arr = cr.body_arrays(sk, 0)
        clips = {c.name: c for c in cc.make_clips(sk, ctx)}
        for nm in CLIPS:
            ts, poses, _, lean = cb.sample(sk, sol, clips[nm], 10)
            idx = sorted({int(np.argmax(lean)), len(ts) // 3, (2 * len(ts)) // 3})
            for oid in SHOW:
                st = style_for(oid, bid)
                for i in idx:
                    rr.reset()
                    rr.add_worker("w", arr, sk, poses[i], st)
                    sc = bpy.context.scene
                    rr.workbench(sc, (300, 360))
                    hz = poses[i]["hips"].translation
                    tgt = (float(hz.x), float(hz.y) - 0.05, float(hz.z) + 0.05)
                    rr.camera(sc, (tgt[0] + 0.35, tgt[1] - 1.55, tgt[2] + 0.25), tgt, lens=50)
                    rr.render(sc, TMP)
                    img = rr.load_rgb(TMP)
                    tiles.append(rr.label(img, "%s %s %s %.1f" % (bid, oid.replace("_apron", ""), nm.split(".")[0] + ("M" if "magnet" in nm else ""), ts[i]), scale=1))
        print("crops %s done" % bid, flush=True)
    os.makedirs(os.path.dirname(OUTP), exist_ok=True)
    rr.save_rgb(rr.sheet(tiles, 12), OUTP)
    print("wrote", OUTP)


main()
