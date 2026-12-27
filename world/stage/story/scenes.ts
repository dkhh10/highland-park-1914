// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices.
import type { Scene } from "./scene";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;

/** 1913: he brings a wheel to this car, and will go on to the next. The eye goes up and back, minutes pass, and all ways are drawn. The car is the same all the time: it is taken out later. */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 20,
  plant: { from: 808.5, pace: [[0, 1], [7, 1], [10, 48], [15.6, 56], [17, 1]] },
  camera: [
    [0, 247.9, 1.6, -126.5, 245.5, 1.0, -129.9, 48],
    [4.5, 247.9, 1.6, -126.5, 245.5, 1.0, -129.6, 48],
    [11.5, 244.5, 3.4, -120.6, 243.2, 0.3, -129.5, 60],
    [20, 244.5, 3.4, -120.6, 243.2, 0.3, -129.5, 60],
  ],
  lines: { from: 5.5, one: HERO["1913"], all: 8 },
  empty: { at: 17, over: 1.1 },
  words: { at: 0.6, big: "1913", small: "The cars stand. The men walk.", secs: 5.5 },
};
/** 1914: the same floor. The line is at rest; the eye comes down to him; the chain takes hold. From then on the eye does not move. */
const floor: Scene = {
  id: "floor", year: "1914", seconds: 35.5,
  plant: { from: 176, pace: [[0, 0], [8, 0], [8.04, 6], [8.14, 6], [8.2, 0.4], [8.5, 1], [9.2, 1], [10, 8], [11.6, 8], [13, 3.5], [14.4, 3], [15.4, 1], [22, 1], [23.6, 27], [26.4, 27], [27.9, 1]] },
  camera: [
    [0, 244.5, 3.4, -120.6, 243.2, 0.3, -129.5, 60],
    [3.4, 244.5, 3.4, -120.6, 243.2, 0.3, -129.5, 60],
    [7.4, 245.7, 1.6, -129.6, 247.2, 0.9, -132.2, 56],
    [35.5, 245.7, 1.6, -129.6, 247.2, 0.9, -132.2, 56],
  ],
  dissolve: 1.4, linesFade: { at: 0.9, over: 1.5 }, fill: { at: 2.1, over: 1.4 }, jolt: 8,
  words: { at: 3, big: "1914", small: "After months of trying, the car comes to the man.", secs: 6 },
};
export const SCENES: readonly Scene[] = [tangle, floor];
