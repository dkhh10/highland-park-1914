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
/** The legs: joints, and the two points of the bare sole that bear a man (on the floor of the rest pose; the boot's sole is 26 mm under them). */
export interface Leg { hip: V3; knee: V3; ankle: V3; heel: V3; ball: V3 }
/** Neck, from below: the joints that turn the head to what a man looks at. */
export const NECK_BONES = [5, 6, 7] as const;
export const NECK: Record<string, readonly V3[]> = {
  A: [[0.0000, 1.4932, 0.0149], [-0.0000, 1.5516, 0.0290], [0.0000, 1.5888, 0.0466]],
  B: [[0.0000, 1.4655, 0.0125], [-0.0000, 1.5193, 0.0251], [0.0000, 1.5550, 0.0418]],
  C: [[0.0000, 1.4495, 0.0110], [-0.0000, 1.5004, 0.0228], [0.0000, 1.5353, 0.0389]],
  D: [[0.0000, 1.5276, 0.0153], [-0.0000, 1.5871, 0.0297], [0.0000, 1.6255, 0.0477]],
};
export const LEG_BONES = { L: { thigh: 13, shin: 14, foot: 15, toe: 16 }, R: { thigh: 37, shin: 38, foot: 39, toe: 40 } } as const;
export const LEGS: Record<string, { L: Leg; R: Leg }> = {
  A: { L: { hip: [0.1089, 0.9263, -0.0038], knee: [0.1514, 0.5034, 0.0305], ankle: [0.1949, 0.0718, 0.0188], heel: [0.1949, 0.0000, -0.0312], ball: [0.1910, 0.0000, 0.1634] }, R: { hip: [-0.1089, 0.9263, -0.0038], knee: [-0.1514, 0.5034, 0.0305], ankle: [-0.1949, 0.0718, 0.0188], heel: [-0.1949, 0.0000, -0.0312], ball: [-0.1910, 0.0000, 0.1634] } },
  B: { L: { hip: [0.1109, 0.9045, -0.0038], knee: [0.1501, 0.5054, 0.0287], ankle: [0.1833, 0.0690, 0.0098], heel: [0.1833, 0.0000, -0.0402], ball: [0.1794, 0.0000, 0.1527] }, R: { hip: [-0.1109, 0.9045, -0.0038], knee: [-0.1501, 0.5054, 0.0287], ankle: [-0.1833, 0.0690, 0.0098], heel: [-0.1833, 0.0000, -0.0402], ball: [-0.1794, 0.0000, 0.1527] } },
  C: { L: { hip: [0.1122, 0.8917, -0.0038], knee: [0.1493, 0.5071, 0.0276], ankle: [0.1763, 0.0675, 0.0043], heel: [0.1763, 0.0000, -0.0457], ball: [0.1724, 0.0000, 0.1462] }, R: { hip: [-0.1122, 0.8917, -0.0038], knee: [-0.1493, 0.5071, 0.0276], ankle: [-0.1763, 0.0675, 0.0043], heel: [-0.1763, 0.0000, -0.0457], ball: [-0.1724, 0.0000, 0.1462] } },
  D: { L: { hip: [0.1115, 0.9477, -0.0039], knee: [0.1549, 0.5150, 0.0312], ankle: [0.1994, 0.0734, 0.0192], heel: [0.1994, 0.0000, -0.0308], ball: [0.1954, 0.0000, 0.1672] }, R: { hip: [-0.1115, 0.9477, -0.0039], knee: [-0.1549, 0.5150, 0.0312], ankle: [-0.1994, 0.0734, 0.0192], heel: [-0.1994, 0.0000, -0.0308], ball: [-0.1954, 0.0000, 0.1672] } },
};
