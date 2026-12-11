"""Crowd pass 11 diagnostic: where is the ear, relative to the hair field's frame?

Prints, per body, a map of the dense MakeHuman head side (left side, x > 0): rows are heights above
the eye line (zr, fractions of H/1.7), columns are y offsets from the hair field's skull centre yc
(metres at H 1.7, + = back), cells the largest |x| (mm) of the vertices there; the ear shows as a
lobe that stands out from the skull. Also the extent of the vertices more than EAR_OUT outside the
skull's local width, i.e. the ear itself.
Usage: blender -b --factory-startup -P world/blender/diag_ear.py -- [--bodies b1,b2]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import char_mh_build as mb  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
BODIES = (argv[argv.index("--bodies") + 1] if "--bodies" in argv else "b1,b2,b3,b4,b5").split(",")
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    b = mb._base(sk)
    V, J = b["V"], b["J"]
    s = sk.H / 1.7
    E = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    yc = J["l-eye"].y + 0.068 * s
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    zr = (z - E) / s
    yr = (y - yc) / s
    sel = (x > 0.03 * s) & (zr > -0.08) & (zr < 0.08) & (yr > -0.06) & (yr < 0.08)
    zs = np.arange(-0.07, 0.071, 0.01)
    ys = np.arange(-0.05, 0.071, 0.01)
    print("%s map: max x (mm) by zr (rows) and y - yc (cols, %s)" % (bid, " ".join("%+.2f" % v for v in ys)))
    for zz in zs[::-1]:
        row = []
        for yy in ys:
            m = sel & (np.abs(zr - zz) < 0.005) & (np.abs(yr - yy) < 0.005)
            row.append("%4d" % (1000 * x[m].max() / s) if m.any() else "   .")
        print("  %+.2f %s" % (zz, " ".join(row)))
    # the ear: vertices standing out more than 6 mm past the skull width at their height
    # (skull width: the 70th percentile of x over the same zr band, behind the eye)
    ear = np.zeros(len(V), dtype=bool)
    for zz in zs:
        band = sel & (np.abs(zr - zz) < 0.006)
        if band.sum() < 10:
            continue
        w = np.percentile(x[band], 70)
        ear |= band & (x > w + 0.006 * s) & (yr > -0.02)
    if ear.any():
        print("%s ear: zr %.3f .. %.3f, y-yc %.3f .. %.3f, x %.3f .. %.3f (n %d)" % (
            bid, zr[ear].min(), zr[ear].max(), yr[ear].min(), yr[ear].max(), x[ear].min() / s, x[ear].max() / s,
            int(ear.sum())))
