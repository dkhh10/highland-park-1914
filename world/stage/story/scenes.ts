// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { along, stretches, towards, type Mark, type Pace, type Scene } from "./scene";
import type { Stretch } from "../core/beat";
import { clocksOf } from "./story";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;
/** Where the visitor looks when he finds himself behind the man, who squats at the wheel (yaw, pitch). */
export const HEADING: readonly [number, number] = [-0.37, -0.28];
/** From here the hall is seen from above, in both years: down the free aisle behind the first row of columns, where the men of 1913 walk from car to car (chosen among three eyes, D544). */
const ABOVE = [240.4, 3.4, -117.5, 241.0, 0.3, -127.5, 60] as const;

/** So long a held picture hides the plant's time that is passed over (s); at a hard cut only a moment. */
const HID = 0.25, CUT = 0.1;
const passed = (on: number, hid = HID): Pace[] => stretches([[hid, on]], 0, 0.05);
/** Seconds of the plant that are to be passed over: the scenes of this year before end somewhere: `to` is where the next begins. */
const upTo = (to: number, ...before: readonly Scene[]): number => to - clocksOf(before).at(-1)!.at(before.at(-1)!.seconds).plant;

/** Rows 1 to 13 of the script (docs/showpiece/script.md, third version). In 1913 the car waits for the man; in 1914 nothing waits. The change is seen by setting like beside like, and the pressure by repetition that gets shorter.
 *  Row 1. The supper table (aside.ts); as long as it is not there, the dark. The date of the letter stands here, not over 1913. */
const table: Scene = {
  id: "table", aside: "table", year: "1913", seconds: 13.6, plant: { from: 804.4, pace: [[0, 0]] }, camera: [[0, 245.7, 1.0, -130.5, 244.4, 0.75, -131.65, 34]], dark: { at: -1, over: 0.5 },
  words: [ // in two, or they lay over the supper of which they speak
    { at: 0.6, big: "", small: "\u201cMy husband has come home, and thrown himself down,", secs: 2.8, as: "quote", place: "foot" },
    { at: 3.4, big: "", small: "and won\u2019t eat his supper. So done out!\u201d", secs: 3.2, as: "quote", place: "foot" },
    { at: 7, big: "", small: "A wife to Henry\u00a0Ford, January\u00a01914", secs: 5.6 },
  ],
};
/** Row 2. A hard cut: hands and a wheel. He takes it from the stack. */
const hands: Scene = {
  id: "hands", year: "1913", seconds: 5.1, plant: { pace: [[0, 1]] },
  camera: [[0, 245.7, 1.05, -130.5, 244.4, 0.75, -131.65, 34], [1.4, 245.7, 1.05, -130.5, 244.4, 0.8, -131.65, 34], [3.9, 245.7, 1.15, -130.4, 244.5, 1.1, -131.7, 38]],
  words: [{ at: 0, big: "1913", small: "", secs: 7 }],
};
/** The shot of row 3 (D542): from the middle of the hall against the windows, the eye locked. He crosses the picture with the wheel and the car stands. */
const SHOT = { up: 2.2, down: 1.25, far: 3.32, fov: 38 } as const;
const shot = (x: number, z: number, turn: number): readonly [number, number, number, number, number, number, number] => [x, SHOT.up, z, x + SHOT.far * Math.cos(turn), SHOT.up - SHOT.down, z + SHOT.far * Math.sin(turn), SHOT.fov];
/** Where he puts the wheel on, 1913 and 1914. */
export const STANDS = { "1913": [245.49, -128.63], "1914": [246.59, -131.78] } as const;
const THEN = shot(243.0, -130.4, 0.25);
/** Row 3. He carries the wheel round the car and sets it on, in one picture and at the pace of life. */
const carry: Scene = { id: "carry", year: "1913", seconds: 9, plant: { pace: [[0, 1]] }, camera: [[0, ...THEN]] };
/** Then on foot to the next car. The time between, in which the second wheel goes on and other cars get theirs, is passed over in the cut. His line on the floor begins here. */
const LEAVES = 1203;
const walk: Scene = {
  id: "walk", year: "1913", seconds: 4.3, unseen: CUT, dissolve: 0.02, plant: { pace: passed(upTo(LEAVES, table, hands, carry), CUT) },
  camera: [[0, 240.95, 2.8, -103.5, 240.85, 0.95, -108.4, 46], [4.3, 240.95, 2.8, -111.3, 240.8, 0.9, -116.2, 50]],
  lines: { record: LEAVES + 0.2, show: [1.4, 1.2], dusk: 0 },
};
/** For so long it goes on at the pace of life (s); from here on time runs fast, and no longer on beats. */
const SLOW = 4.4;
/** Row 4. Without a cut the eye goes up behind him and comes to rest; he goes on alone down the aisle and draws his line; then minutes pass, and the ways of all others join his. The small clock says that time runs. Then the men go and the lines stay. */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 9.6, wide: true, clock: true, keep: true,
  plant: { pace: stretches([SLOW, [4.1, 213.9], 1], 0, 0.8) },
  camera: [[0, 240.95, 2.8, -111.3, 240.8, 0.9, -116.2, 50], [3.8, ...ABOVE], [9.6, ...ABOVE]],
  lines: { show: [-1, 1], others: [1.7, 1.4], dusk: 0.9 }, empty: { at: 8.6, over: 0.35 },
};
/** Row 5. The door by which finished cars leave, in 1913: this wall, this door and these moments are the simulation's, at the pace of life. The eye stands in an empty stand opposite. Nothing is helped along and no clock runs (D533). Then the sentence to the dealers stands over it, and the hall goes soft behind it (D571). */
const DOOR = [[0, 242.6, 1.6, -188.5, 250.5, 1.2, -188.3, 45], [11, 243.0, 1.6, -188.4, 250.5, 1.2, -187.5, 44]] as const;
const door: Scene = { id: "door", year: "1913", seconds: 9.4, plant: { pace: [[0, 1]] }, camera: DOOR, lines: { show: [1e6, 1], dusk: 0 }, words: [{ at: 3.8, big: "", small: "\u201cUnder no circumstances will we accept any more orders \u2026\u201d", secs: 5.55, as: "notice", under: ["Ford to its dealers, May\u00a01913"] }] };
/** Row 6. The rope (aside.ts, id "rope"): a staged picture like the table and the gate: first the turning drum, over which the question is asked; then a cut, past the leg of the windlass, to the car that comes up (D546). If it is not there: the hall without men and with all their ways, over which the question was asked before. */
const rope: Scene = {
  id: "rope", aside: "rope", pieces: [[0, 0], [2.4, 5]], year: "1913", seconds: 8.6, wide: true, plant: { pace: [[0, 0]] }, camera: [[0, ...ABOVE]], fill: { at: 1e6, over: 1 },
  lines: { bold: 1.6, show: [-1, 0.5], others: [-1, 0.5], dusk: 1 },
};
/** Row 7 (D568). 1914: men and cars stand as they are, like a photograph, and nothing is heard; only the eye goes on, slowly, so that it is a held breath and no picture that hangs. */
const HELD = 1.1;
/** When the chains take hold (s into the scene), with a jolt. */
const JOLT = 0.02, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 6], [JOLT + 0.14, 6], [JOLT + 0.2, 0.4], [JOLT + 0.5, 1]];
export const PUSH: readonly Mark[] = [[-1.5, 245.9, 2.75, -125.3, 247.0, 0.8, -131.6, 52], [6.8, 246.2, 2.4, -127.4, 247.0, 0.8, -132.4, 52]];
/** The blow of the jolt goes through the floor and the eye: a third of a degree, gone in a third of a second. A choice of the picture. */
const blow = (s: number): number => (s < 0 ? 0 : 0.006 * Math.exp(-s / 0.11) * Math.sin(s * 2 * Math.PI * 8));
const pushed = (from: number): Scene["camera"] => (s) => { const v = along(PUSH, from + s), at = towards(v.slice(0, 3), v.slice(3, 6)); at[4] -= blow(from + s - HELD - JOLT); return { at, fov: v[6] }; };
const rest: Scene = { id: "rest", year: "1914", seconds: HELD, plant: { from: 823.4, pace: [[0, 0]] }, camera: pushed(0), words: [{ at: 0, big: "1914", small: "", secs: 5 }] };
/** The jolt: the same picture, and everything in it begins. */
const jolt: Scene = { id: "jolt", year: "1914", seconds: 4.2, plant: { pace: REST }, jolt: JOLT, camera: pushed(HELD) };
/** Row 8 begins near (D548): the wheel he waits with, his hand on it, and the end of the axle, which comes to them at the pace of the chain, 72 inches a minute: seen from two metres and more that is a standing car. Half a metre of the world is in the picture; the eye is locked. */
export const COMES = { secs: 3.25, eye: [0, 246.1, 0.95, -131.15, 247.1, 0.7, -131.74, 16] } as const;
/** Row 8 (D569). Then, at the same moment, from the side of the axle, over the rail of the line, which stands: he with the wheel before us, the car closes on him from the left until its axle is before the wheel, and he sets it on. One locked picture, at the pace of life. */
export const AXLE = [248.6, 1.4, -132.9, 246.9, 0.94, -131.6, 39] as const;
const stands: Scene = { id: "stands", year: "1914", seconds: 10.1, first: COMES, plant: { pace: [[0, 1]] }, camera: [[0, ...AXLE]], lines: { record: 828.1, show: [1e6, 1], dusk: 0 } };
/** Row 8b. Both years in one picture (D476, D545): the empty floor of 1913 as it was kept at the end of row 4 and the floor of 1914 from the same eye. The ways of the men grow on both, by one rule; they stand for ways walked and for nothing else. The two figures are history and not the model's: the work of all men on one chassis (D564), each on its word. Then 1914 opens over the whole window. */
const both: Scene = {
  id: "both", year: "1914", seconds: 8.8, wide: true, low: true, plant: { pace: stretches([0.2, [4.6, 212.7]]) }, camera: [[0, ...ABOVE]],
  lines: { bold: 2.4, show: [0.1, 0.2], others: [0, 0.1], dusk: 1 }, linesFade: { at: 8.3, over: 0.5 }, fill: { at: 1e6, over: 1 },
  beside: { grow: [0.7, 4.0], span: 0, same: { at: 4.4, text: "work per chassis, all men added together" }, says: [{ at: 3.2, text: "12\u00bd hours", under: "August 1913" }, { at: 5.4, text: "1\u00bd hours", under: "April 1914" }], open: { at: 8, over: 0.7 } },
};
/** Row 9. From the same eye, now with men and cars again, first straight up, for the nearest column stands 1.3 m to the right, then through the open roof over the three lines, and no higher; from there on along them, against the run of the cars, so that car after car comes from under us and the rows go to the horizon (D549). Shorter since D570: up in four seconds, and only the ride over the open lines. At the pace of life all the way, for nothing here may say how fast it goes (D534). */
export const RISE: readonly Mark[] = [[0, ...ABOVE], [2.2, 240.7, 6.1, -117.0, 242.4, 0.4, -128.5, 57], [4.4, 244.2, 6.1, -111.8, 244.7, 0.5, -123.3, 51], [12.6, 244.9, 6.25, -95.5, 245.1, 0.5, -106.5, 50], [18, 244.9, 6.3, -85, 245.1, 0.5, -96, 50]];
const wide: Scene = { id: "wide", year: "1914", seconds: 12.6, plant: { pace: [[0, 1]] }, camera: RISE, even: true, words: [ // history, as it is said (D564, D570)
  { at: 1.5, big: "168,220|248,307", small: "cars a year", secs: 8.0, as: "figures", come: [0, 2.6], under: ["1912\u201313", "1913\u201314"], also: [6.1, "with about as many men"] },
  { at: 9.6, big: "$550|$490", small: "touring car, list price", secs: 2.95, as: "figures", come: [0, 0.7], under: ["August 1913", "August 1914"] },
] };
/** Row 10 (D567). The music is dead. From behind his shoulder, no face: he stands with the wheel and looks down the line, to where the cars come from. */
const WAITS = 1078.4;
const caught: Scene = { id: "caught", year: "1914", seconds: 2.8, unseen: CUT, dissolve: 0.02, plant: { pace: passed(Math.max(0.1, upTo(WAITS, rest, jolt, stands, both, wide)), CUT) }, camera: [[0, 246.75, 1.8, -133.3, 247.6, 0.9, -129.2, 46]], low: true };
/** Then one locked frame without a cut, over the line and against its run: the cars come up from the far end, one after another, past him and through under the eye. He sets the front wheel of one car on; then the small clock runs faster by steps, each twice the one before, and he bends, gets up, waits, bends; three cars later, at the front wheel again, it falls back to the pace of life.
 *  He is shown as he is at that second, sharp, and the cars glide (`even`): neither the melting photographs nor a long exposure, in which he was a ghost. Where he waits he is seen waiting (D253). */
export const CARS = [247.9, 2.35, -133.9, 246.8, 0.88, -131.0, 41] as const;
/** Seconds of the plant: where the frame begins and at which it is back at the pace of life; how long life goes at both ends; the steps, seconds and how many times as fast as life (the last follows from the rest). */
export const RUN = { from: 1084.2, back: 1458.6, before: 1.7, after: 4.9, steps: [[2.4, 15], [2.6, 30], [4.4, 60]], turn: 0.3 } as const;
const cars: Scene = ((): Scene => {
  const { from, back, before, after, steps, turn } = RUN, on = from - WAITS - caught.seconds + CUT, first = passed(on, CUT), pace: Pace[] = [...first, [before, 1]]; let s = before, was = 1, sum = 0;
  steps.forEach(([secs, rate], i) => { const last = i === steps.length - 1, left = back - from - (before - CUT) - sum, r = last ? (left - (turn * (was + 1)) / 2) / secs : rate; pace.push([s + turn, r], [s + secs, r]); sum += (turn * (was + r)) / 2 + (secs - turn) * r; s += secs; was = r; });
  pace.push([s + turn, 1]); return { id: "cars", year: "1914", seconds: s + after, unseen: CUT, dissolve: 0.02, even: true, clock: true, plant: { pace }, camera: [[0, ...CARS]], low: true, words: [{ at: s + 0.7, big: "", small: "\u201cThe chain system you have is a slave driver!\u201d", secs: after - 0.8, as: "quote", place: "right" }] };
})();
/** Row 11. The gate (aside.ts). The plant rests from here on. */
const gate: Scene = { id: "gate", aside: "gate", year: "1914", seconds: 11.1, plant: { pace: [[0, 0]] }, camera: [[0, ...CARS]], dark: { at: -1, over: 0.5 } };
/** Row 12. The table again (aside.ts), or the dark; then where her words are from. */
const cold: Scene = {
  id: "cold", aside: "table_end", year: "1914", seconds: 10.2, plant: { pace: [[0, 0]] }, camera: [[0, ...CARS]], dark: { at: -1, over: 0.5 },
  words: [
    { at: 0.8, big: "", small: "\u201cThat $5 a day is a blessing, a bigger one than you know.", secs: 4.6, as: "quote", place: "foot" },
    { at: 5.4, big: "", small: "But oh, they earn it.\u201d", secs: 3.6, as: "quote", place: "foot" },
  ],
};
/** Row 13. In the dark the eye goes to where he stood, one step behind him, for from here the visitor walks. */
const source: Scene = { id: "source", year: "1914", seconds: 4.3, plant: { pace: [[0, 1]] }, camera: [[0, 245.5, 1.66, -132.6, 247.4, 0.9, -130.6, 58]], dark: { at: -1, over: 0.5 }, words: [{ at: 0.2, big: "", small: "From a letter to Henry Ford by the wife of a final assembler, 23 January 1914. The Henry Ford.", secs: 4, as: "credit" }] };
export const SCENES: readonly Scene[] = [table, hands, carry, walk, tangle, door, rope, rest, jolt, stands, both, wide, caught, cars, gate, cold, source];
const no = (id: string): number => SCENES.findIndex((q) => q.id === id);
/** The last scene that is moved on fixed beats: until the finished car is out of the door. */
export const LAST = no("door");
/** Up to there everybody is moved on fixed beats, on every machine the same: which finished car comes to the door, and when, hung on how many pictures a second were made (at 30 another than at 60). What passes unseen or fast goes in longer steps, or the picture stood for half a second. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (let i = 0; i <= LAST; i++) for (let s = 0; s < SCENES[i].seconds; s += 0.05) { const fast = c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.5, state: 0.5 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[LAST].at(SCENES[LAST].seconds).plant; return out;
})(clocksOf(SCENES));

/** The ways are taken down for the same length of the plant's time in both years: in 1913 from when he walks off until the hall empties, in 1914 for as long. */
export const SPAN = ((c) => c[no("tangle")].at(tangle.empty!.at).plant - walk.lines!.record!)(clocksOf(SCENES));
both.beside!.span = SPAN;
