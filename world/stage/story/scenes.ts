// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { stretches, type Mark, type Pace, type Scene } from "./scene";
import type { Stretch } from "../core/beat";
import { clocksOf } from "./story";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;
/** From here the ways are seen, in both years. */
const ABOVE = [244.6, 3.4, -118.6, 243.1, 0.3, -128.6, 60] as const;

/** 1913: his face; then he takes a wheel, carries it round to the front of a car and sets it on. Time runs on until its fellow is on as well. */
const man: Scene = {
  id: "man", year: "1913", seconds: 17.4,
  plant: { from: 706.4, pace: stretches([14.8, [2.6, 30.8]]) },
  camera: [
    [0, 245.7, 1.62, -94.5, 244.05, 1.56, -95.15, 38],
    [2.2, 245.9, 1.62, -94.4, 244.1, 1.45, -95.15, 40],
    [5.4, 246.4, 1.58, -93.0, 244.5, 1.15, -95.2, 48],
    [7.2, 246.95, 1.6, -92.6, 245.5, 1.25, -95.1, 50],
    [9.2, 247.05, 1.62, -90.8, 245.9, 1.2, -93.0, 50],
    [11.2, 247.0, 1.62, -90.4, 245.5, 1.05, -92.1, 50],
    [13.4, 246.9, 1.62, -90.2, 245.0, 0.95, -92.1, 52],
    [17.4, 246.9, 1.62, -90.2, 245.0, 0.95, -92.1, 52],
  ],
  words: { at: 0.5, big: "1913", small: "Ford factory, Highland Park, Michigan", secs: 6.5 },
};
/** The visitor goes with him to the next car, forty metres on. */
const walk: Scene = {
  id: "walk", year: "1913", seconds: 23,
  plant: { pace: [[0, 1]] }, camera: null,
  lines: { record: 0, show: [0, 1.5], dusk: 0.35 },
  words: { at: 0.3, big: "", small: "Walk with him to the next car.", secs: 6 },
};
/** The eye goes up and back from where the visitor stands. His way and the man's are there; minutes pass, and those of all others join them. */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 17.4,
  plant: { pace: stretches([4.4, [10, 440]], 0, 1) }, join: 4,
  camera: [[0, 243.6, 2.6, -124.6, 242.6, 0.6, -131, 60], [4, ...ABOVE], [17.4, ...ABOVE]] as Mark[],
  lines: { show: [-1, 1], others: [6.4, 3.5], dusk: 1 },
  empty: { at: 14.4, over: 1.1 },
  words: { at: 1.2, big: "", small: "The cars stand. These are the paths of the men who build them.", secs: 8.5 },
};
const REST: Pace[] = [[0, 0], [8, 0], [8.04, 6], [8.14, 6], [8.2, 0.4], [8.5, 1]];
/** 1914: the same floor. The line is at rest; the eye comes down to him; the chain takes hold. From then on the eye does not move. One wheel at the pace of life, then the next car, and the next, faster and faster. */
const floor: Scene = {
  id: "floor", year: "1914", seconds: 32.2,
  plant: { from: 176, pace: [...REST, ...stretches([0.7, [4.4, 33], 5, [3.4, 119], 2.4, [2.6, 124.5], 0.9, [3.8, 250]], 9).slice(0)] },
  camera: [
    [0, ...ABOVE],
    [3, ...ABOVE],
    [6.4, 247.5, 1.62, -130.1, 246.6, 1.5, -131.1, 46],
    [7.4, 247.45, 1.62, -130.0, 246.6, 1.45, -131.1, 47],
    [9.6, 245.7, 1.6, -129.6, 247.2, 0.9, -132.2, 56],
    [32.2, 245.7, 1.6, -129.6, 247.2, 0.9, -132.2, 56],
  ],
  dissolve: 1.4, linesFade: { at: 0.9, over: 1.5 }, fill: { at: 2.1, over: 1.4 }, jolt: 8,
  words: { at: 3, big: "1914", small: "After months of trying, the floor moves.", secs: 6 },
};
/** Back to where the ways of 1913 were seen from, for as long a time of the plant and by the same rule. Then down again, and the hall is the visitor's. */
const answer: Scene = {
  id: "answer", year: "1914", seconds: 15.2,
  plant: { pace: stretches([4.2, [3, 130]]) }, join: 3.6,
  camera: [[0, ...ABOVE], [11, ...ABOVE], [15.2, 245.7, 1.65, -127.2, 246.4, 1.3, -131.5, 58]],
  lines: { show: [1, 2.6], others: [1.6, 2.6], dusk: 1 }, linesFade: { at: 11, over: 1.6 },
  words: { at: 2.6, big: "", small: "The same floor, the same length of time. The cars come to the men.", secs: 8.2, aside: "Others bring the parts; they are not shown." },
};
export const SCENES: readonly Scene[] = [man, walk, tangle, floor, answer];
/** From his errand to the end of the walk everybody is moved on fixed beats, or the way chosen for the visitor (way.ts) would hold on one machine and not on the next. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (const i of [0, 1]) for (let s = 0; s < SCENES[i].seconds; s += 0.05) { const fast = c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.2, state: 0.4 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[1].at(SCENES[1].seconds).plant; return out;
})(clocksOf(SCENES));

/** The ways are taken down for the same length of the plant's time in both years: in 1913 from the first step of the walk until the hall empties, in 1914 for as long before the lines go again. */
export const SPAN = ((c) => { const from = c[1].at(0).plant; walk.lines!.record = from; return c[2].at(tangle.empty!.at).plant - from; })(clocksOf(SCENES));
floor.lines = { record: clocksOf(SCENES)[4].at(answer.linesFade!.at).plant - SPAN, show: [1e6, 1], dusk: 0 };
