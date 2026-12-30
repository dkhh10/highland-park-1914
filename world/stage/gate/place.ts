// The street before the employment door on Manchester Avenue, 6 January 1914, a little before seven: where everything stands, how bright, and the way of the eye.
// Facts (docs/sources.md S444 to S447): the line formed at 3 and the gates were to open at 7; about ten thousand men, from the employment window for many blocks; "bitter cold";
// 22 to 30 F, about 9 in of snow fallen from the 2nd to the 5th, a trace on the 6th. Sunrise was about 7:01 by Detroit's clock (estimate), so it is dawn. The street runs east, into the dawn; the works are on its north side.
// Everything else here is an estimate: form of gate, lamps and fence, height and windows of this wall, width of the street, how close the men stand, colours.
// Axes: x east along the street, y up, z south; the wall of the works is z = 0.
import type { Mark } from "../story/scene";

/** Everything lies so far east of the hall that neither its haze nor its reflections reach it (core/pipeline.ts asks for x < HALL.maxX). */
export const FAR_EAST = 1000;
/** "Ten thousand" (S436, S444: a press estimate): as many men stand here. */
export const COUNT = 10000;
/** Row 11 of the script has 14 s; the way of the eye is long enough for 16, and the men go on after it. */
export const SECONDS = 16;
/** The crowd (m): from the gate east, between the wall and the houses. 2.4 men to the square metre in front, thinner to the end (estimates). */
export const CROWD = { x0: .42, x1: 262, z0: 1.0, z1: 19.2 } as const;
/** Bay of the wall 20 ft as in the shops; storeys, sill and head of the windows (m, estimates after S001 p. 386). */
export const WALL = { bay: 6.096, storey: 4.1, storeys: 4, sill: 1.0, head: 3.45, pier: 0.75, long: 300 } as const;
export const LAMP = { every: 24.384, first: 7, z: 1.5, y: 4.9 } as const;
export const POLE = { every: 30, first: 14, z: 20.4, y: 9.5 } as const;
export const GATE = { x: 0, z0: 0.6, z1: 19.8, high: 1.24, posts: [0.6, 7.0, 13.4, 19.8], post: 3.0 } as const;

/** The mist thins while the eye rises, from a street seen for about a hundred metres to its end: he goes on finding more men. How much light it takes in a metre, at first and from second `by` on (estimates; so fast only in a film). */
export const MIST = [0.0185, 0.0062] as const, LIFT = { from: 1.5, by: 13 } as const;

export type View = "rail" | "among";
/** Two ways to see them. The eye goes no faster than 6 cm a second: beyond 2 mm a picture the smoothing over time forgets the edges (core/pipeline.ts, `walks`) and ten thousand hats turn into squares. faces: from inside the gate, over its bars, into their faces, and rising. backs: from an upper window of the wall, along the street, as the photographers of the time stood. */
export const EYES: Record<View, readonly Mark[]> = {
  rail: [[0, -2.35, 1.60, 10.9, 30, 1.35, 10.6, 34], [3, -2.45, 1.62, 10.9, 30, 1.35, 10.6, 34], [10.2, -7.4, 3.7, 10.2, 30, .4, 10.3, 36], [SECONDS, -7.5, 3.75, 10.2, 30, .4, 10.3, 36]],
  among: [[0, 3.6, 1.64, 9.6, 30, 1.2, 10.2, 40], [3, 3.55, 1.66, 9.6, 30, 1.2, 10.2, 40], [10.2, 2.4, 4.3, 9.6, 30, -.4, 10.3, 40], [SECONDS, 2.4, 4.35, 9.6, 30, -.4, 10.3, 40]],
};

/** The men before the eye at the beginning: who (tools/gate/near.json), place (m), turn from the gate (radians), size. 0, 5: both hands on the rail; 2, 11: one hand; 3, 7: hands before the mouth; 4: arms folded; the others have theirs in their pockets. Whoever holds the rail stands 36 cm from it and straight. */
export const FIRST: readonly (readonly [who: number, x: number, z: number, turn: number, size: number])[] = [
  [5, .36, 9.42, .04, 1], [2, .36, 10.08, -.03, 1], [0, .36, 10.76, .02, 1], [3, .44, 11.40, -.12, 1.03], [11, .36, 12.05, .03, 1], [4, .46, 8.75, .22, 1.02], [0, .36, 8.10, 0, 1], [7, .45, 12.72, -.2, .97], [5, .36, 13.35, -.03, 1],
  [8, 1.00, 9.78, .10, 1.04], [1, .98, 10.44, -.16, 1.05], [10, 1.05, 11.10, .06, .99], [6, 1.02, 11.74, -.10, 1.05], [9, 1.02, 9.12, .25, .98], [1, 1.0, 12.42, -.3, 1.0], [6, 1.06, 8.42, .2, .97],
  [4, 1.62, 10.12, .05, 1.06], [7, 1.66, 10.80, .1, 1.05], [9, 1.60, 11.44, -.2, 1.06], [3, 1.62, 9.46, .1, .96], [8, 1.7, 12.10, -.1, .99],
  [6, 2.25, 9.80, .1, 1.05], [10, 2.3, 10.46, -.1, 1.07], [1, 2.25, 11.12, .15, 1.03], [4, 2.3, 11.78, 0, 1.0],
];
