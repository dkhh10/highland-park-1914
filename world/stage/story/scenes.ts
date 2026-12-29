// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { along, stretches, towards, type Mark, type Pace, type Scene } from "./scene";
import type { StageFrame } from "../contract";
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
  id: "tangle", year: "1913", seconds: 15.2, keep: true, wide: true,
  plant: { pace: [...passed(19.2), ...stretches([5, [7.4, 439.1]], HID, 1).slice(1)] }, unseen: HID, dissolve: 0.8,
  camera: [[0, 245.3, 1.9, -132.35, 241.9, 1.0, -131.8, 50], [1.7, 245.3, 1.9, -132.35, 241.9, 1.0, -131.8, 50], [5.2, ...ABOVE], [15.2, ...ABOVE]],
  lines: { show: [-1, 1], others: [6.8, 3], dusk: 1 },
  empty: { at: 12.8, over: 0.7 },
  words: [{ at: 2.6, big: "", small: "The cars stand, the men walk. Every line is a man who builds the cars.", secs: 9, own: "Blue is your own way." }, { at: 12.5, big: "", small: "What if the work came to the men?", secs: 3 }],
};
/** The small beginning (D450): the line for the magnet wheels, in three pictures from above and near. First 1913, where hands push the wheels on; then 1914, where a chain does. Pictures, moments and eye: magneto/wheel.ts. The first sliding line for these wheels came in spring 1913, before anything of the kind for cars (S001 pp. 111 f.); its chain came after that of the cars, so the words do not say "then". */
const part = (id: string, room: ShotId, dissolve: number, words: Scene["words"]): Scene => { const q = SHOTS[room]; return { id, room, year: q.year, seconds: q.seconds, plant: { from: q.from, pace: [[0, q.pace]] }, dissolve, words }; };
const row = part("row", "row", 0.9, [{ at: 0.5, big: "1913", small: "They try it first with one small part: the wheel that makes the engine\u2019s spark.", secs: 5.6 }]);
const push = part("push", "push", 0.7, []);
const chain: Scene = { ...part("chain", "chain", 0.8, [{ at: 0.3, big: "1914", small: "A chain moves it. The men stay.", secs: 4 }]), low: true };
/** 1914: back over the floor where the ways of 1913 were seen, and it is another floor: no line of light on it, only the new rails. Then the men and cars come. The ways of 1913 no longer lie over the new rails: three of five viewers did not know which year that was (D455). The line is at rest. */
const hall: Scene = {
  id: "hall", year: "1914", seconds: 4.4, wide: true, plant: { from: 255, pace: [[0, 0]] },
  camera: [[0, ...ABOVE], [2.6, ...ABOVE], [6.6, 245.6, 2.4, -122.4, 245.2, 0.6, -130.6, 56]],
  dissolve: 0.9, fill: { at: 1.2, over: 1.2 },
  words: [{ at: 0.4, big: "1914", small: "The whole car, too: after months of trying, a chain pulls it.", secs: 5.6, alone: "After months of trying, a chain pulls the cars." }],
};
/** When the chains take hold (s into the scene), with a jolt. */
const JOLT = 1, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 6], [JOLT + 0.14, 6], [JOLT + 0.2, 0.4], [JOLT + 0.5, 1]];
/** The eye rides on a car: its place from the middle of the car on (m, along the line and across it from the middle of the hall), what it looks at stands in the hall. */
const aboard = (car: number, K: readonly Mark[]) => { let z = 0; return (s: number, f: StageFrame) => { z = f.cars.find((c) => c.id === car)?.z ?? z; const v = along(K, s); return { at: towards([v[0], v[1], v[2] + z], v.slice(3, 6)), fov: v[6] }; }; };
/** His work on one car is done, and he stands. The chain takes hold: the next car comes to him, faster than life, for this is slower than the eye sees. He does not go a step (D404). From before him and above: man, whole car and rails in one picture, as in D454; from low behind him the wheel hid its axle and the car (D477). It ends before the man at the left wheel walks past the eye. */
const floor: Scene = {
  id: "floor", year: "1914", seconds: 4.6, even: true,
  plant: { pace: [...REST, ...stretches([[2.9, 53.5], 0.2], JOLT + 0.5).slice(1)] },
  camera: [[0, 248.35, 2.35, -133.95, 246.95, 1.12, -131.1, 39]],
  dissolve: 0.8, jolt: JOLT,
  lines: { record: 255, show: [1e6, 1], dusk: 0 }, // from the first second of 1914 on, not seen before both years are compared
  words: [{ at: 0.4, big: "1914", small: "The same man. Now he stays, and the car comes to him.", secs: 5 }],
};
/** The wheel goes on, once, as fast as in life. It ends as he lets go of it: for the next half second the clips show a hand behind his back (D405). */
const fit: Scene = {
  id: "fit", year: "1914", seconds: 3.8,
  plant: { pace: passed(22.9) }, unseen: HID, dissolve: 0.6,
  camera: [[0, 247.75, 0.85, -132.75, 246.8, 0.98, -131.7, 54]],
};
/** The next car, and the visitor stands on it: the chain carries him to the man, who fetches a wheel, lifts it on, runs its nut down and goes: the whole job, to its end (D478). He comes to him from behind the steering wheel, as one who sits in the car, and then leans over the dash, down on the wheel (D482). */
const ride: Scene = {
  id: "ride", year: "1914", seconds: 10.6, even: true, low: true,
  plant: { pace: [...passed(70), ...stretches([[2.1, 38.2], [1.7, 16.2], 3.4, [1.4, 10.4], 1.6], HID, 0.4).slice(1)] }, unseen: HID, dissolve: 0.7,
  camera: aboard(651, [[0, 247.15, 1.7, 0.7, 246.75, 1.0, -131.4, 50], [3.4, 247.15, 1.7, 0.7, 246.75, 1.0, -131.4, 50], [5.4, 247.15, 1.7, 0.4, 246.8, 0.98, -131.8, 50], [8.8, 247.15, 1.7, 0.4, 246.8, 0.98, -131.85, 50], [9.8, 247.15, 1.7, 0.4, 246.65, 1.25, -131.9, 52], [10.6, 247.15, 1.7, 0.4, 246.6, 1.3, -131.9, 52]]),
  words: [{ at: 0.6, big: "", small: "Now ride on the next car. The chain brings you to him.", secs: 4.6 }],
};
/** Both wheels are on. The visitor's car carries him on; the man stays behind, and behind him the next car comes. */
const away: Scene = {
  id: "away", year: "1914", seconds: 3.9, even: true,
  plant: { pace: [...passed(34.2), ...stretches([[3.2, 54]], HID, 0.4).slice(1), [3.9, 1]] }, unseen: HID, dissolve: 0.7,
  camera: aboard(651, [[0, 247.95, 1.7, 0.65, 246.6, 1.25, -131.0, 54]]),
  words: [{ at: 0.6, big: "", small: "You go on. He stays, and the next car comes.", secs: 3.6 }],
};
/** What it meant for the men, in one picture: near, one waits until his car has come; behind him another fits a radiator while his car moves on, and must go along with it. The sentence after S001 p.95. */
const pace: Scene = {
  id: "pace", year: "1914", seconds: 5, even: true,
  plant: { pace: [] }, unseen: HID, dissolve: 0.8,
  camera: [[0, 248.6, 1.8, -145.4, 246.75, 1.2, -142.6, 46]],
  words: [{ at: 0.4, big: "", small: "Now the chain sets the pace. This man can only wait for his car.", secs: 4.7 }],
};
/** Until this second of the plant (s) he is seen; from there on it is as before (D454). */
const DONE = 639.2;
((from: number) => { const seen = 58; pace.plant = { pace: [...passed(DONE - seen - from - 0.4), ...stretches([[4.6, seen]], HID, 0.4).slice(1)] }; })(clocksOf([hall, floor, fit, ride, away].map((q, i) => (i ? q : { ...q, plant: hall.plant }))).at(-1)!.at(away.seconds).plant);
/** The answer to "What if the work came to the men?", in one picture (D476): the empty floor of 1913 as it was kept when that was asked, and the floor of 1914 from the same eye, beside each other. On both the ways of the men grow at one clock, over the same length of the plant's time and by one rule; the pale way is that of the man we know. Then 1914 opens over the whole window, its men and cars are there again, and the story goes on in that year. */
const answer: Scene = {
  id: "answer", year: "1914", seconds: 9.8, wide: true,
  plant: { pace: stretches([0.2, [6.6, 396]]) }, dissolve: 0.9,
  camera: [[0, ...ABOVE]],
  lines: { bold: 2.4, show: [0.8, 0.2], others: [0, 0.1], dusk: 1 }, linesFade: { at: 8, over: 0.9 }, fill: { at: 8.2, over: 0.9 },
  beside: { grow: [1.1, 3.4], span: 0, same: "The same floor, the same length of time.\nThe yellow line is the man we know.", says: ["The men go to the cars.", "The cars come to the men."], say: 4.2, open: { at: 7.2, over: 0.9 } },
  words: [{ at: 0.6, big: "1914", small: "The cars come to the men.", secs: 5.6 }],
};
/** A finished car is driven out into the light. As the next one reaches the light it goes dark: the end (D406). The man who walks a car off the chain is no longer shown first: he took hold of it before the picture came, and it left the picture at once (D456). The two prices are Ford's own for the touring car, f.o.b. Detroit, as printed in his advertisements: 1913 S429, 1914 S430. Two facts, and no word that ties them (D457).
 *  One car, seen from the side of the door: from behind, on the line on which all of them drive out, each went into the one before it for the eye, though none came nearer than 1.4 m to another (F223, D491). The last seconds that pass unseen go slower: in steps of more than 20 s, which a page with ten pictures a second took, every car near the door was gone. */
const out: Scene = {
  id: "out", year: "1914", seconds: 11.7,
  plant: { pace: stretches([[0.3, 74], [0.5, 18]], 0, 0.1) }, unseen: 0.8, dissolve: 0.9, dark: { at: 9.4, over: 2.1 },
  camera: [[0, 240.75, 1.5, -181.25, 249.5, 1.4, -185, 46], [3.6, 240.75, 1.5, -181.25, 249.5, 1.4, -185, 46], [11.7, 241.4, 1.6, -181.3, 249.5, 1.4, -185.2, 48]],
  words: [{ at: 1.4, big: "August 1913: the car costs $550.", small: "", secs: 4.2 }, { at: 5.8, big: "August 1914: $490.", small: "", secs: 6 }],
};
export const SCENES: readonly Scene[] = [man, carry, walk, tangle, row, push, chain, hall, floor, fit, ride, away, pace, answer, out];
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
answer.beside!.span = SPAN;
