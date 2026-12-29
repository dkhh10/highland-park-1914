// The street before the employment door on Manchester Avenue, 6 January 1914, a little before seven: where everything stands, how bright, and the way of the eye.
// Facts (docs/sources.md S444 to S447): the line formed at 3 and the gates were to open at 7; about ten thousand men, from the employment window for many blocks; "bitter cold";
// 22 to 30 F, about 8 in of snow fallen from the 2nd to the 5th, a trace on the 6th. Sunrise was about 7:01 by Detroit's clock, so it is dawn. The street runs east, into the dawn; the works are on its north side.
// Everything else here is an estimate: form of gate, lamps and fence, height and windows of this wall, width of the street, how close the men stand, colours.
// Axes: x east along the street, y up, z south; the wall of the works is z = 0.
import type { Mark } from "../story/scene";

/** Everything lies so far east of the hall that neither its haze nor its reflections reach it (core/pipeline.ts asks for x < HALL.maxX). */
export const FAR_EAST = 1000;
/** "Ten thousand" (S434, S436, S447: a press estimate): as many men stand here. */
export const COUNT = 10000;
export const SECONDS = 5.4;
/** The crowd (m): from the gate east, between the wall and the houses. 2.4 men to the square metre in front, thinner to the end (estimates). */
export const CROWD = { x0: 1.1, x1: 262, z0: 1.0, z1: 19.2 } as const;
/** Bay of the wall 20 ft as in the shops; storeys, sill and head of the windows (m, estimates after S001 p. 386). */
export const WALL = { bay: 6.096, storey: 4.1, storeys: 4, sill: 1.0, head: 3.45, pier: 0.75, long: 300 } as const;
export const LAMP = { every: 24.384, first: 7, z: 1.5, y: 4.9 } as const;
export const POLE = { every: 30, first: 14, z: 20.4, y: 9.5 } as const;
export const GATE = { x: 0, z0: 0.6, z1: 19.8, high: 2.15, posts: [0.6, 7.0, 13.4, 19.8], post: 3.0 } as const;

export type View = "faces" | "backs";
/** Two ways to see them. faces: from inside the gate, over its bars, into their faces. backs: from an upper window of the wall, along the street, as the photographers of the time stood. */
export const EYES: Record<View, readonly Mark[]> = {
  faces: [[0, -3.3, 2.45, 9.4, 30, 0.9, 10.2, 40], [SECONDS, -2.9, 4.6, 9.4, 30, 0.6, 10.2, 40]],
  backs: [[0, -8, 7.2, 5.2, 30, 0.4, 10.4, 44], [SECONDS, -6.5, 7.9, 5.2, 30, 0.4, 10.4, 44]],
};
