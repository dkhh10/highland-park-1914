"""Crowd r10: brace bit tip at frame 0 of fasten.brace.screw.{h27,h35} per body (character frame of
check_men_work.ts WORK_PT: x his left, y up, z forward), from the clip's prop matrix and the prop's tip socket.
blender -b --factory-startup -P build/r10/brace_tip.py"""
import os
import sys
sys.path.insert(0, os.path.join(os.getcwd(), "world", "blender"))
import char_rig as cr  # noqa: E402
import char_clips as cc  # noqa: E402

ctx = cc.build_context()
S = ctx["tools"]["prop.tool.brace"]
print("sockets tip", tuple(round(v, 4) for v in S["tip"]), "head", tuple(round(v, 4) for v in S["grip_head"]))
for bid in ("b1", "b2", "b3", "b4", "b5"):
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    for c in cc.make_clips(sk, ctx):
        if c.name in ("fasten.brace.screw.h27", "fasten.brace.screw.h35", "fasten.brace.bolt.h27"):
            sp = c.fn(0.0)
            tip = (sp["prop"] @ S["tip"].to_4d()).xyz
            head = (sp["prop"] @ S["grip_head"].to_4d()).xyz
            hands = {k: tuple(round(x, 3) for x in v["p"]) for k, v in sp["hands"].items()}
            print("TIP %s %-24s work_pt [%.3f, %.3f, %.3f] head z %.3f hands %s" % (
                bid, c.name, tip.x, tip.z, -tip.y, head.z, hands), flush=True)
