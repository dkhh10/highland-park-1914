// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { stretches, type Mark, type Pace, type Scene } from "./scene";
import type { Stretch } from "../core/beat";
import { clocksOf } from "./story";
import { SHOTS, type ShotId } from "../magneto/wheel";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;
/** Where the visitor looks when he finds himself behind the man, who squats at the wheel (yaw, pitch). */
export const HEADING: readonly [number, number] = [-0.37, -0.28];
/** From here the ways are seen, in both years. */
const ABOVE = [244.6, 3.4, -118.6, 243.1, 0.3, -128.6, 60] as const;

/** So long a held picture hides the plant's time that is passed over (s). */
const HID = 0.4;
const passed = (on: number, hid = HID): Pace[] => stretches([[hid, on]], 0, 0.1);
/** 1913: hands and a wheel; he rises with it, and it is he. He lifts it whole and turns with it. His mate waits a step back until he goes (D420), so the picture need no longer end in the middle of the lift (D402). */
const man: Scene = {
  id: "man", year: "1913", seconds: 4.2,
  plant: { from: 708.2, pace: [[0, 1]] },
  camera: [
    [0, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 32],
    [1.3, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 33],
    [3.1, 246.0, 1.28, -94.25, 244.5, 1.1, -95.1, 36],
    [4.2, 246.15, 1.4, -94.05, 244.6, 1.24, -95.0, 43],
  ],
  words: [{ at: 0.5, big: "1913", small: "Ford factory, Highland Park, Michigan", secs: 5.5 }],
};
/** He carries it to the front of a car and sets it on. */
const carry: Scene = {
  id: "carry", year: "1913", seconds: 6.25,
  plant: { pace: passed(3, 0.25) }, unseen: 0.25, dissolve: 0.5,
  camera: [
    [0, 246.95, 1.55, -95.7, 246.45, 1.15, -93.2, 50],
    [2, 246.8, 1.4, -94.5, 245.55, 0.95, -92.2, 48],
    [3.6, 246.65, 1.3, -94.1, 245.45, 0.75, -92.4, 46],
    [6.25, 246.65, 1.3, -94.1, 245.45, 0.75, -92.4, 46],
  ],
};
/** The other wheel is nearly on. He gets up and leaves the car: one picture shows who it is and that he walks (D403). The visitor goes a few steps and looks after him; nearer, the backs of the gang hide him. His line begins where he leaves the car. */
const walk: Scene = {
  id: "walk", year: "1913", seconds: 5.6,
  plant: { pace: passed(28.6) }, camera: null, unseen: HID, dissolve: 0.8,
  lines: { record: 751.4, show: [1.8, 0.6], dusk: 0.35 },
  words: [{ at: 1.1, big: "", small: "He walks to the next car.", secs: 4.6 }],
};
/** He comes to the next car. The eye goes up and back; minutes pass, and the ways of all others join his. */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 15.6,
  plant: { pace: [...passed(19.2), ...stretches([5, [7.4, 439.1]], HID, 1).slice(1)] }, unseen: HID, dissolve: 0.8,
  camera: [[0, 245.4, 1.85, -129.5, 243.0, 1.1, -131.6, 48], [1.7, 245.4, 1.9, -129.4, 243.5, 1.1, -131.7, 48], [5.2, ...ABOVE], [15.6, ...ABOVE]],
  lines: { show: [-1, 1], others: [6.8, 3], dusk: 1 },
  empty: { at: 12.8, over: 1 },
  words: [{ at: 2.6, big: "", small: "The cars stand, the men walk. Every line is a man who builds the cars.", secs: 9, own: "Blue is your own way." }, { at: 12.5, big: "", small: "What if the work came to the men?", secs: 3.4 }],
};
/** The small beginning (D450): the line for the magnet wheels, in three pictures from above and near. First 1913, where hands push the wheels on; then 1914, where a chain does. Pictures, moments and eye: magneto/wheel.ts. The first sliding line for these wheels came in spring 1913, before anything of the kind for cars (S001 pp. 111 f.); its chain came after that of the cars, so the words do not say "then". */
const part = (id: string, room: ShotId, dissolve: number, words: Scene["words"]): Scene => { const q = SHOTS[room]; return { id, room, year: q.year, seconds: q.seconds, plant: { from: q.from, pace: [[0, q.pace]] }, dissolve, words }; };
const row = part("row", "row", 0.9, [{ at: 0.5, big: "1913", small: "They try it first with one small part: the wheel that makes the engine\u2019s spark.", secs: 5.6 }]);
const push = part("push", "push", 0.7, []);
const chain = part("chain", "chain", 0.8, [{ at: 0.4, big: "1914", small: "Look between the wheels.", secs: 4.2 }, { at: 5.3, big: "1914", small: "The work comes to the men.", secs: 5 }]);
/** 1914: back where the ways of 1913 were seen, and they still lie there; then the same floor in 1914. Its line is at rest. */
const hall: Scene = {
  id: "hall", year: "1914", seconds: 5.6, plant: { from: 255, pace: [[0, 0]] },
  camera: [[0, ...ABOVE], [4.1, ...ABOVE], [7.8, 245.6, 2.4, -122.4, 245.2, 0.6, -130.6, 56]],
  dissolve: 1.2, linesFade: { at: 1.7, over: 1.5 }, fill: { at: 2.9, over: 1.4 },
  words: [{ at: 2.3, big: "1914", small: "The whole car, too: after months of trying, a chain pulls it.", secs: 6.6, alone: "After months of trying, a chain pulls the cars." }],
};
/** When the chains take hold (s into the scene), with a jolt. */
const JOLT = 1.2, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 6], [JOLT + 0.14, 6], [JOLT + 0.2, 0.4], [JOLT + 0.5, 1]];
/** His work on one car is done, and he stands. The chain takes hold: that car leaves him and the next one comes to him, faster than life, for this is slower than the eye sees. He does not go a step (D404). */
const floor: Scene = {
  id: "floor", year: "1914", seconds: 7.6,
  plant: { pace: [...REST, ...stretches([0.3, [5.2, 62.2], 0.4], JOLT + 0.5).slice(1)] },
  camera: [[0, 245.9, 1.38, -133.6, 247.0, 0.82, -131.85, 48]],
  dissolve: 0.8, jolt: JOLT, open: 0.14,
  words: [{ at: 3.2, big: "", small: "He stays. The next car comes to him.", secs: 5.5 }],
};
/** The wheel goes on, once, seen from before him. It ends as he lets go of it: for the next half second the clips show a hand behind his back (D405). */
const fit: Scene = {
  id: "fit", year: "1914", seconds: 4.4,
  plant: { pace: passed(13.2) }, unseen: HID, dissolve: 0.7,
  camera: [[0, 248.3, 1.6, -133.8, 246.7, 1.05, -131.5, 38], [4.4, 248.2, 1.55, -133.6, 246.8, 0.95, -131.6, 34]],
};
/** Back to where the ways of 1913 were seen from, for as long a time of the plant and by the same rule. The hall empties here too, and for a moment the ways of 1913 come back over the same floor. Then down again, and the hall is the visitor's. */
const answer: Scene = {
  id: "answer", year: "1914", seconds: 13,
  plant: { pace: stretches([1, [3.2, 396]]) }, dissolve: 0.9,
  camera: [[0, ...ABOVE], [10.8, ...ABOVE], [14.6, 245.7, 1.65, -127.2, 246.4, 1.3, -131.5, 58]],
  lines: { show: [0.4, 1.6], others: [0.6, 1.6], dusk: 1 }, linesFade: { at: 10.2, over: 1.4 },
  empty: { at: 4.4, over: 1 }, back: { at: 6, until: 9, over: 0.8 }, fill: { at: 10.2, over: 1.2 },
  words: [
    { at: 0.6, big: "1914", small: "The same floor, over the same length of time. Every line is a man who builds the cars.", secs: 5.8 },
    { at: 6.1, big: "1913", small: "The men go to the cars.", secs: 3.2 },
    { at: 9.4, big: "1914", small: "The cars come to the men.", secs: 3.8 },
  ],
};
/** What it meant for the men, in one picture: beside him one works on a car that does not stop for him; he himself is done and must wait until it has come. The sentence after S001 p.95. */
const pace: Scene = {
  id: "pace", year: "1914", seconds: 7,
  plant: { pace: [...passed(33.5), ...stretches([[6.6, 21]], HID, 0.6).slice(1)] }, unseen: HID, dissolve: 0.9,
  camera: [[0, 248.5, 1.75, -131.9, 246.85, 1.25, -130.2, 46]],
  words: [{ at: 0.7, big: "", small: "Now the chain sets the pace. It hurries the slow men and holds back the quick ones.", secs: 6.4 }],
};
/** The end of the line: a man walks a finished car off the chain. He takes hold of it at 852 to 854 s of the plant; before that he only stands beside it. */
const off: Scene = {
  id: "off", year: "1914", seconds: 5.2,
  plant: { pace: passed(58.4) }, unseen: HID, dissolve: 0.9,
  camera: [[0, 245.7, 1.4, -174.4, 247.35, 0.98, -170.2, 42], [5.2, 245.5, 1.4, -174.0, 247.35, 1.0, -171.6, 44]],
};
/** He drives it out into the light. As the next one reaches the light it goes dark: the end (D406). */
const out: Scene = {
  id: "out", year: "1914", seconds: 10.4,
  plant: { pace: passed(12.8) }, unseen: HID, dissolve: 0.9, dark: { at: 8, over: 2.1 },
  camera: [[0, 236.8, 1.5, -187.4, 249.5, 1.5, -186.9, 42], [3.6, 236.8, 1.5, -187.4, 249.5, 1.5, -186.9, 42], [10.4, 238.6, 1.62, -187.2, 249.5, 1.5, -186.9, 50]],
};
export const SCENES: readonly Scene[] = [man, carry, walk, tangle, row, push, chain, hall, floor, fit, answer, pace, off, out];
const no = (id: string): number => SCENES.findIndex((q) => q.id === id);
/** The last scene that is moved on fixed beats: until he stands at the next car. */
export const LAST = no("tangle");
/** From his errand until he stands at the next car everybody is moved on fixed beats, or the way chosen for the visitor (way.ts) would hold on one machine and not on the next. What passes unseen goes in longer steps. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (let i = 0; i <= LAST; i++) for (let s = 0; s < (i === LAST ? 5 : SCENES[i].seconds); s += 0.05) { const fast = i > no("carry") && c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.5, state: 0.5 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[LAST].at(5).plant; return out;
})(clocksOf(SCENES));

/** The ways are taken down for the same length of the plant's time in both years: in 1913 from when he leaves his car, in 1914 for as long, and in both until the hall empties. */
export const SPAN = ((c) => c[no("tangle")].at(tangle.empty!.at).plant - walk.lines!.record!)(clocksOf(SCENES));
floor.lines = { record: clocksOf(SCENES)[no("answer")].at(answer.empty!.at).plant - SPAN, show: [1e6, 1], dusk: 0 };
