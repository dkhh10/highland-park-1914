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
LG = ["  %s: { %s }," % (m, ", ".join("%s: { hip: %s, knee: %s, ankle: %s, heel: %s, ball: %s }" % ((s,) + tuple(v(a) for a in (J[BI["thigh." + s]], J[BI["shin." + s]], J[BI["foot." + s]], J[BI["foot." + s]] * [1, 0, 1] - [0, 0, .05], J[BI["toe." + s]] * [1, 0, 1]))) for s in "LR")) for m in "ABCD" for J in [figure(m)["J"]]]
lb = lambda s: "{ thigh: %d, shin: %d, foot: %d, toe: %d }" % tuple(BI[x + "." + s] for x in ("thigh", "shin", "foot", "toe"))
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
/** The legs: joints, and the two points of the bare sole that bear a man (on the floor of the rest pose; the boot's sole is 26 mm under them). */
export interface Leg { hip: V3; knee: V3; ankle: V3; heel: V3; ball: V3 }
/** Neck, from below: the joints that turn the head to what a man looks at. */
export const NECK_BONES = %s as const;
export const NECK: Record<string, readonly V3[]> = {
%s
};
export const LEG_BONES = { L: %s, R: %s } as const;
export const LEGS: Record<string, { L: Leg; R: Leg }> = {
%s
};
""" % (b("L"), b("R"), "\n".join(L), "[%d, %d, %d]" % tuple(BI[x] for x in ("neck", "neck2", "head")), "\n".join("  %s: [%s]," % (m, ", ".join(v(figure(m)["J"][BI[x]]) for x in ("neck", "neck2", "head"))) for m in "ABCD"), lb("L"), lb("R"), "\n".join(LG)))
