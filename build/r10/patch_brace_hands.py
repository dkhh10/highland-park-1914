"""Crowd r10 item 5: brace hands per the R001 reading (right hand on the head, left hand on the sweep handle).
Applies the edit to world/blender/char_clips.py (run once, from the worktree root)."""
p = "world/blender/char_clips.py"
s = open(p).read()

old_def = 'BRACE_R08 = {"h27": dict(_BRACE_BASE)}\n'
new_def = old_def + '''# Crowd r10 (item 5): the R001 reading (D046; docs/research/hist_r09.md; sources.md S107 addition: "right hand on
# the head, left hand on the sweep handle") is the mirror of the r08/r09 clip (left palm on the head, right hand on
# the crank). With BRACE_HEAD_HAND "R" the whole brace set-up is mirrored across his sagittal plane: the brace
# runs down the pair on his RIGHT of the wheel (part-frame angles a -> 540 - a about the 270 deg point nearest
# him: bolt heads 244.1 / 221.6 = 266.6 - 22.5 k, clamp screws 259.0 / 236.5, the measured screw at 258.8),
# the axis in front of his right shoulder, the right palm on the head from above, the left hand on the crank,
# the trunk leaning and turned to his LEFT, the gaze offset to his left of the fastener; dx, side, twist, the
# look x and the hand aim and pole vectors change sign (brace_params). Length 0.36 m, 8 in sweep, h35 never
# plays (make_clip_exclusions.mts source rule): unchanged. "L" restores the r09 clip (diagnostics only).
BRACE_HEAD_HAND = os.environ.get("HP_BRACE_HEAD_HAND", "R")
'''
assert old_def in s
s = s.replace(old_def, new_def, 1)

old_bp = '''    P.update(B.get("body", {}).get(sk.bt.get("id"), {}))
    return P
'''
new_bp = '''    P.update(B.get("body", {}).get(sk.bt.get("id"), {}))
    if BRACE_HEAD_HAND == "R":
        # crowd r10: mirrored set-up (see BRACE_HEAD_HAND)
        mx = lambda v: (-v[0],) + tuple(v[1:])
        P["bolts"] = tuple(round(540.0 - a, 1) for a in P["bolts"])
        P["screws"] = tuple(round(540.0 - a, 1) for a in P["screws"])
        for k in ("dx", "side", "twist"):
            P[k] = -P.get(k, 0.0)
        P["look"] = mx(P["look"])
        P["ly"] = mx(P.get("ly", (-0.25, -1.0, -0.35)))
        P["lpole"] = mx(P.get("lpole", (1.0, 0.4, 0.1)))
        P["head_hand"] = "R"
    return P
'''
assert old_bp in s
s = s.replace(old_bp, new_bp, 1)

old_h = '''                hands = {"L": lh,
                         "R": {"p": crank, "y": tup(V(0.25, -1, 0) - (crank - at).normalized() * 0.3), "z": (0, 0, 1),
                               "grip": "power", "pole": (-0.9, 0.5, -0.3)}}
            else:'''
new_h = '''                hands = {"L": lh,
                         "R": {"p": crank, "y": tup(V(0.25, -1, 0) - (crank - at).normalized() * 0.3), "z": (0, 0, 1),
                               "grip": "power", "pole": (-0.9, 0.5, -0.3)}}
                if is_brace and BP.get("head_hand") == "R":
                    # crowd r10: right palm on the head, left hand on the crank (BRACE_HEAD_HAND)
                    hands = {"R": lh,
                             "L": {"p": crank, "y": tup(V(-0.25, -1, 0) - (crank - at).normalized() * 0.3), "z": (0, 0, 1),
                                   "grip": "power", "pole": (0.9, 0.5, -0.3)}}
            else:'''
assert old_h in s
s = s.replace(old_h, new_h, 1)

old_c = '''            contacts = {"L": C("tool head grip", head), "R": C("tool crank grip", crank)}
            if seated:'''
new_c = '''            contacts = {"L": C("tool head grip", head), "R": C("tool crank grip", crank)}
            if is_brace and BP.get("head_hand") == "R":
                contacts = {"R": C("tool head grip", head), "L": C("tool crank grip", crank)}
            if seated:'''
assert old_c in s
s = s.replace(old_c, new_c, 1)
open(p, "w").write(s)
print("patched")
