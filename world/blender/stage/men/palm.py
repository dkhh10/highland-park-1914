"""Writes world/stage/men/palm.ts: where arms and palms are in the rest pose of the four bodies, for hands that are set on a part at run time."""
import os
from clips import *
from figure import figure
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../stage/men/palm.ts"); SKIN = .0105   # the grip centre lies this far inside the skin of the palm (crowdclips.py, close_on)
v = lambda a: "[%s]" % ", ".join("%.4f" % (x + 0.) for x in a); L = []
for m in "ABCD":
    J = figure(m)["J"]; q = []
    for s in "LR": H, gc = hand_frame(J, s); q.append("    %s: { shoulder: %s, elbow: %s, wrist: %s, palm: %s, across: %s, fingers: %s, out: %s }," % (s, v(J[BI["uparm." + s]]), v(J[BI["forea." + s]]), v(J[BI["hand." + s]]), v(gc + H[:, 2] * SKIN), v(H[:, 0]), v(H[:, 1]), v(H[:, 2])))
    L.append("  %s: {\n%s\n  }," % (m, "\n".join(q)))
b = lambda s: "{ clav: %d, upper: %d, fore: %d, foreb: %d, hand: %d, fingers: [%d, %d] }" % (tuple(BI[x + "." + s] for x in ("clav", "uparm", "forea", "foreb", "hand")) + (min(BI["f%d%d.%s" % (i, j, s)] for i in range(1, 6) for j in range(1, 4)), max(BI["f%d%d.%s" % (i, j, s)] for i in range(1, 6) for j in range(1, 4))))
open(OUT, "w").write("""// Written by world/blender/stage/men/palm.py. Rest pose of the arms (m, at the figure's own size; left = +x, up, ahead = +z), per body.
// A bone's rows in the palette take a rest point straight to its place, so `palm` times the rows of the hand bone is the skin in the
// middle of the palm. `across`: from index to little finger, the axis a fist closes round; `fingers`: along the straight fingers; `out`: the way the palm faces.
export type V3 = readonly [number, number, number];
export interface Arm { shoulder: V3; elbow: V3; wrist: V3; palm: V3; across: V3; fingers: V3; out: V3 }
/** Bone numbers; `foreb` is the half of the forearm next to the wrist, it takes 0.75 of the wrist's turn, `fore` 0.3. `fingers`: first and last of the 15 finger bones. */
export const ARM_BONES = { L: %s, R: %s } as const;
export const ARMS: Record<string, { L: Arm; R: Arm }> = {
%s
};
""" % (b("L"), b("R"), "\n".join(L)))
