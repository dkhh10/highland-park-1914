// Written by world/blender/stage/men/palm.py. Rest pose of the arms (m, at the figure's own size; left = +x, up, ahead = +z), per body.
// A bone's rows in the palette take a rest point straight to its place, so `palm` times the rows of the hand bone is the skin in the
// middle of the palm. `across`: from index to little finger, the axis a fist closes round; `fingers`: along the straight fingers; `out`: the way the palm faces.
export type V3 = readonly [number, number, number];
export interface Arm { shoulder: V3; elbow: V3; wrist: V3; palm: V3; across: V3; fingers: V3; out: V3 }
/** Bone numbers; `foreb` is the half of the forearm next to the wrist, it takes 0.75 of the wrist's turn, `fore` 0.3. `fingers`: first and last of the 15 finger bones. */
export const ARM_BONES = { L: { clav: 8, upper: 9, fore: 10, foreb: 11, hand: 12, fingers: [17, 31] }, R: { clav: 32, upper: 33, fore: 34, foreb: 35, hand: 36, fingers: [41, 55] } } as const;
export const ARMS: Record<string, { L: Arm; R: Arm }> = {
  A: {
    L: { shoulder: [0.1868, 1.3891, 0.0213], elbow: [0.3526, 1.1989, 0.0191], wrist: [0.4846, 1.0734, 0.2053], palm: [0.5277, 1.0116, 0.2874], across: [0.5035, -0.5826, -0.6381], fingers: [0.4348, -0.4673, 0.7698], out: [-0.7466, -0.6650, 0.0180] },
    R: { shoulder: [-0.1868, 1.3891, 0.0213], elbow: [-0.3526, 1.1989, 0.0191], wrist: [-0.4846, 1.0734, 0.2053], palm: [-0.5277, 1.0116, 0.2874], across: [-0.5035, -0.5826, -0.6381], fingers: [-0.4348, -0.4673, 0.7698], out: [0.7466, -0.6650, 0.0180] },
  },
  B: {
    L: { shoulder: [0.1807, 1.3634, 0.0157], elbow: [0.3420, 1.1832, 0.0202], wrist: [0.4651, 1.0665, 0.1937], palm: [0.5046, 1.0083, 0.2702], across: [0.5002, -0.5852, -0.6382], fingers: [0.4349, -0.4676, 0.7696], out: [-0.7488, -0.6625, 0.0206] },
    R: { shoulder: [-0.1807, 1.3634, 0.0157], elbow: [-0.3420, 1.1832, 0.0202], wrist: [-0.4651, 1.0665, 0.1937], palm: [-0.5046, 1.0083, 0.2702], across: [-0.5002, -0.5852, -0.6382], fingers: [-0.4349, -0.4676, 0.7696], out: [0.7488, -0.6625, 0.0206] },
  },
  C: {
    L: { shoulder: [0.1770, 1.3486, 0.0123], elbow: [0.3356, 1.1743, 0.0209], wrist: [0.4534, 1.0629, 0.1867], palm: [0.4907, 1.0070, 0.2598], across: [0.4979, -0.5870, -0.6384], fingers: [0.4350, -0.4678, 0.7694], out: [-0.7503, -0.6607, 0.0224] },
    R: { shoulder: [-0.1770, 1.3486, 0.0123], elbow: [-0.3356, 1.1743, 0.0209], wrist: [-0.4534, 1.0629, 0.1867], palm: [-0.4907, 1.0070, 0.2598], across: [-0.4979, -0.5870, -0.6384], fingers: [-0.4350, -0.4678, 0.7694], out: [0.7503, -0.6607, 0.0224] },
  },
  D: {
    L: { shoulder: [0.1911, 1.4211, 0.0217], elbow: [0.3607, 1.2266, 0.0195], wrist: [0.4958, 1.0982, 0.2100], palm: [0.5401, 1.0351, 0.2940], across: [0.5035, -0.5826, -0.6381], fingers: [0.4348, -0.4673, 0.7698], out: [-0.7466, -0.6650, 0.0180] },
    R: { shoulder: [-0.1911, 1.4211, 0.0217], elbow: [-0.3607, 1.2266, 0.0195], wrist: [-0.4958, 1.0982, 0.2100], palm: [-0.5401, 1.0351, 0.2940], across: [-0.5035, -0.5826, -0.6381], fingers: [-0.4348, -0.4673, 0.7698], out: [0.7466, -0.6650, 0.0180] },
  },
};
