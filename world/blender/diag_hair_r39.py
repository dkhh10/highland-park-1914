"""Crowd r39 (D233 item 3, option (a)): the clipped back and sides on a stand-in head, without Blender.

Runs under any Python with numpy (Blender's bundled python3 is enough): bpy and mathutils are stubbed, since the hair
fields (char_mh_build.hair_field, _hair_cut_field, _hair_clip_field) are numpy only. The head is an ellipsoid stand-in
(the r38 check's method), at the build's joint layout (eyes, neck, head joint) for H 1.70 and 1.80. Reports, per
azimuth band: the cut's lowest height over the eye line before (r38) and after (r39), the clipped band's width, and
the count of scalp points that would show hair colour outside the shell (region rule) for the r38 and r39 rules.

    /Applications/Blender.app/Contents/Resources/<ver>/python/bin/python3.13 world/blender/diag_hair_r39.py
"""
import math
import os
import sys
import types

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


class _Any(types.ModuleType):
    def __getattr__(self, k):
        return _Stub()


class _Stub:
    def __call__(self, *a, **k):
        return _Stub()

    def __getattr__(self, k):
        return _Stub()

    def __mro_entries__(self, bases):
        return (object,)


for m in ["bpy", "bmesh", "mathutils", "mathutils.bvhtree", "mathutils.kdtree", "mathutils.geometry"]:
    sys.modules[m] = _Any(m)
import char_mh_build as cmb  # noqa: E402


class V3(np.ndarray):
    def __new__(cls, x, y, z):
        return np.asarray([x, y, z], dtype=float).view(cls)

    x = property(lambda s: float(s[0]))
    y = property(lambda s: float(s[1]))
    z = property(lambda s: float(s[2]))


def head(H):
    s = H / 1.7
    E = 1.58 * s
    eye_y = -0.085 * s
    yc = eye_y + 0.068 * s
    J = {"l-eye": V3(0.032 * s, eye_y, E), "r-eye": V3(-0.032 * s, eye_y, E), "neck": V3(0, yc + 0.01 * s, E - 0.11 * s),
         "head": V3(0, yc, E + 0.01 * s)}
    u, v = np.meshgrid(np.linspace(0, 2 * math.pi, 720), np.linspace(-0.5 * math.pi, 0.5 * math.pi, 361))
    a, b, c = 0.076 * s, 0.098 * s, 0.118 * s
    P = np.stack([a * np.cos(v) * np.sin(u), yc + b * np.cos(v) * np.cos(u), E + 0.012 * s + c * np.sin(v)], -1).reshape(-1, 3)
    return P, J, s


def main():
    for bid, H in (("b1", 1.70), ("b3", 1.80)):
        P, J, s = head(H)
        hf = cmb.hair_field(P, J, bid, H)
        c38 = cmb._hair_clip_field(P, J, bid, H)
        c39 = cmb._hair_cut_field(P, J, bid, H)
        zr, th, _ = cmb._hair_coords(P, J, s)
        print("%s H %.2f" % (bid, H))
        for a0, a1, name in ((0.0, 0.5, "front"), (0.9, 1.2, "temple"), (1.3, 1.9, "side"), (2.0, 2.6, "back-side"), (2.7, math.pi, "back")):
            m = (th >= a0) & (th < a1) & (zr > -0.12)
            lo38 = zr[m & (c38 > 0)].min() if (m & (c38 > 0)).any() else float("nan")
            lo39 = zr[m & (c39 > 0)].min() if (m & (c39 > 0)).any() else float("nan")
            print("  %-9s cut low edge over the eye line: r38 %+6.1f mm  r39 %+6.1f mm  clipped band %5.1f mm" % (name, lo38 * 1000, lo39 * 1000, (lo39 - lo38) * 1000))
        old_rule = (hf > cmb.HAIR_DEEP * H / 1.7)
        new_rule = old_rule & (c39 > cmb.HAIR_DEEP_CUT * H / 1.7)
        print("  scalp points coloured as hair outside the shell: r38 rule with r38 cut %d, r38 rule with r39 cut %d, r39 rule %d"
              % (int((old_rule & (c38 < 0)).sum()), int((old_rule & (c39 < 0)).sum()), int((new_rule & (c39 < 0)).sum())))


if __name__ == "__main__":
    main()
