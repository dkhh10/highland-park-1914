// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { stretches, type Mark, type Pace, type Scene } from "./scene";
import type { Stretch } from "../core/beat";
import { clocksOf } from "./story";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;
/** Where the visitor looks when he finds himself behind the man in the aisle (yaw, pitch). */
export const HEADING: readonly [number, number] = [0.12, -0.1];
/** From here the ways are seen, in both years. */
const ABOVE = [244.6, 3.4, -118.6, 243.1, 0.3, -128.6, 60] as const;

/** 1913: hands and a wheel; he rises with it, and it is he; he carries it to the front of a car and sets it on. */
const man: Scene = {
  id: "man", year: "1913", seconds: 13.2,
  plant: { from: 708.2, pace: [[0, 1]] },
  camera: [
    [0, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 32],
    [1.6, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 33],
    [3.6, 246.2, 1.4, -94.3, 244.6, 1.15, -95.2, 46],
    [5.1, 245.5, 1.6, -93.4, 245.4, 1.1, -95.2, 52],
    [6.5, 244.5, 1.6, -93.2, 246.5, 1.1, -94.2, 52],
    [8, 244.3, 1.6, -93.5, 246.3, 1.05, -92.3, 52],
    [9.6, 244.3, 1.55, -93.8, 245.4, 0.85, -92.2, 50],
    [11.4, 244.4, 1.4, -93.7, 245.4, 0.7, -92.3, 48],
    [13.2, 244.4, 1.4, -93.7, 245.4, 0.7, -92.3, 48],
  ],
  words: [{ at: 0.5, big: "1913", small: "Ford factory, Highland Park, Michigan", secs: 5.5 }],
};
/** So long a held picture hides the plant's time that is passed over (s). */
const HID = 0.4;
const passed = (on: number): Pace[] => stretches([[HID, on]], 0, 0.1);
/** The other wheel is on as well, and he is on his way: the visitor goes with him down the aisle. His line begins where he left the car. */
const walk: Scene = {
  id: "walk", year: "1913", seconds: 6.4,
  plant: { pace: passed(43.1) }, camera: null, unseen: HID, dissolve: 0.8,
  lines: { record: 751.4, show: [0, 0.1], dusk: 0.35 },
  words: [{ at: 0.9, big: "", small: "Walk with him to the next car.", secs: 5 }],
};
/** He comes to the next car. The eye goes up and back; minutes pass, and the ways of all others join his. */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 18.4,
  plant: { pace: [...passed(3), ...stretches([5, [10, 440]], HID, 1).slice(1)] }, unseen: HID, dissolve: 0.8,
  camera: [[0, 242.8, 2.6, -127.8, 242.8, 1.0, -131.9, 54], [1.4, 242.8, 2.6, -127.8, 243.4, 1.0, -131.9, 54], [5.2, ...ABOVE], [18.4, ...ABOVE]],
  lines: { show: [-1, 1], others: [7.4, 3.5], dusk: 1 },
  empty: { at: 15.4, over: 1.1 },
  words: [{ at: 2.6, big: "", small: "The cars stand, the men walk. Only the men who build the cars are drawn.", secs: 9, own: "Blue is your own way." }],
};
/** 1914: the same floor. Its line is at rest. */
const hall: Scene = {
  id: "hall", year: "1914", seconds: 4.8, plant: { from: 204.6, pace: [[0, 0]] },
  camera: [[0, ...ABOVE]],
  dissolve: 1.4, linesFade: { at: 0.9, over: 1.5 }, fill: { at: 2.1, over: 1.4 },
  words: [{ at: 2.6, big: "1914", small: "After months of trying, a chain draws the cars.", secs: 6 }],
};
/** When the chains take hold (s into the scene), with a jolt. */
const JOLT = 1.6, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 6], [JOLT + 0.14, 6], [JOLT + 0.2, 0.4], [JOLT + 0.5, 1]];
/** He has a wheel at his hand; the chain takes hold and draws the car to him. The wheel goes on at the pace of life, and the car goes on with it; so does the next; then once, for a short while, faster. The eye looks along the line from ahead of him: from there the wheel goes on across the picture, not away from the eye (D379). */
const floor: Scene = {
  id: "floor", year: "1914", seconds: 19.3,
  plant: { pace: [...REST, ...stretches([[2.2, 4.7], 4.4, [2, 10], [2.8, 109.7], 2.8, [2.6, 160], 0.3], JOLT + 0.5)] },
  camera: [[0, 245.9, 1.38, -133.6, 247.0, 0.82, -131.85, 48]],
  dissolve: 0.8, jolt: JOLT,
};
/** Back to where the ways of 1913 were seen from, for as long a time of the plant and by the same rule. The hall empties here too, and for a moment the ways of 1913 come back over the same floor. Then down again, and the hall is the visitor's. */
const answer: Scene = {
  id: "answer", year: "1914", seconds: 15.8,
  plant: { pace: stretches([1, [3.2, 185]]) }, dissolve: 0.9,
  camera: [[0, ...ABOVE], [11.6, ...ABOVE], [15.8, 245.7, 1.65, -127.2, 246.4, 1.3, -131.5, 58]],
  lines: { show: [0.4, 1.6], others: [0.6, 1.6], dusk: 1 }, linesFade: { at: 11, over: 1.4 },
  empty: { at: 4.4, over: 1 }, back: { at: 6.4, until: 9.4, over: 0.8 }, fill: { at: 11, over: 1.2 },
  words: [
    { at: 0.6, big: "1914", small: "The same floor, for just as long as in 1913. Again only the men who build the cars are drawn.", secs: 5.8 },
    { at: 6.5, big: "1913", small: "The men go to the cars.", secs: 3.2 },
    { at: 9.8, big: "1914", small: "The cars come to the men.", secs: 4.6 },
  ],
};
export const SCENES: readonly Scene[] = [man, walk, tangle, hall, floor, answer];
/** From his errand until he stands at the next car everybody is moved on fixed beats, or the way chosen for the visitor (way.ts) would hold on one machine and not on the next. What passes unseen goes in longer steps. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (const i of [0, 1, 2]) for (let s = 0; s < (i === 2 ? 5 : SCENES[i].seconds); s += 0.05) { const fast = c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.5, state: 0.5 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[2].at(5).plant; return out;
})(clocksOf(SCENES));

/** The ways are taken down for the same length of the plant's time in both years: in 1913 from when he leaves his car, in 1914 for as long, and in both until the hall empties. */
export const SPAN = ((c) => c[2].at(tangle.empty!.at).plant - walk.lines!.record!)(clocksOf(SCENES));
floor.lines = { record: clocksOf(SCENES)[5].at(answer.empty!.at).plant - SPAN, show: [1e6, 1], dusk: 0 };
