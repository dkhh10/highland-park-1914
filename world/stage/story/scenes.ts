// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { stretches, type Mark, type Pace, type Scene } from "./scene";
import type { Stretch } from "../core/beat";
import { clocksOf } from "./story";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;
/** Where the visitor looks when he finds himself behind the man, who squats at the wheel (yaw, pitch). */
export const HEADING: readonly [number, number] = [-0.37, -0.28];
/** From here the hall is seen from above, in both years. */
const ABOVE = [244.6, 3.4, -118.6, 243.1, 0.3, -128.6, 60] as const;

/** So long a held picture hides the plant's time that is passed over (s); at a hard cut only a moment. */
const HID = 0.25, CUT = 0.1;
const passed = (on: number, hid = HID): Pace[] => stretches([[hid, on]], 0, 0.05);
/** Seconds of the plant that are to be passed over: the scenes of this year before end somewhere: `to` is where the next begins. */
const upTo = (to: number, ...before: readonly Scene[]): number => to - clocksOf(before).at(-1)!.at(before.at(-1)!.seconds).plant;

/** Rows 1 to 13 of the script (docs/showpiece/script.md, second version). In 1913 the car waits for the man; in 1914 nothing waits.
 *  Row 1. The supper table (aside.ts); as long as it is not there, the dark. */
const table: Scene = {
  id: "table", aside: "table", year: "1913", seconds: 8.4, plant: { from: 705.6, pace: [[0, 0]] }, camera: [[0, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 32]], dark: { at: -1, over: 0.5 },
  words: [{ at: 0.6, big: "", small: "\u201cMy husband has come home, and thrown himself down, and won\u2019t eat his supper. So done out!\u201d", secs: 7.6, as: "quote" }],
};
/** Row 2. A hard cut: hands and a wheel, 1913. */
const hands: Scene = {
  id: "hands", year: "1913", seconds: 6.2, plant: { pace: [[0, 1]] },
  camera: [[0, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 32], [3.9, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 33], [6.2, 245.55, 1.25, -93.75, 244.5, 1.1, -95.1, 37]],
  words: [{ at: 0.5, big: "", small: "A wife to Henry\u00a0Ford, January\u00a01914", secs: 5 }],
};
/** The eye of rows 3 and 8 (D531): the same place from the man when he stands at the car, over the frame before him and to his left, the same height, the same lens. In 1913 it turns, for he walks; in 1914 it does not. */
const MATCH = { ahead: 1.76, left: 2.17, up: 2.35, to: [0.36, -0.68, 1.12], fov: 40 } as const;
/** `m`: where he stands; `f`: which way he looks there, as a step of 1 m (x, z). */
const seen = (m: readonly [number, number], f: readonly [number, number]): [number, number, number, number, number, number, number] => { const at = (a: number, l: number): [number, number] => [m[0] + f[0] * a + f[1] * l, m[1] + f[1] * a - f[0] * l], e = at(MATCH.ahead, MATCH.left), t = at(MATCH.to[0], MATCH.to[1]); return [e[0], MATCH.up, e[1], t[0], MATCH.to[2], t[1], MATCH.fov]; };
/** Where he puts the wheel on, 1913 and 1914. */
export const STANDS = { "1913": [[245.49, -92.06], [0, -1]], "1914": [[246.59, -131.78], [1, 0]] } as const;
const THEN = seen(...STANDS["1913"]), NOW = seen(...STANDS["1914"]);
/** Row 3. He carries the wheel round the car and sets it on, in one picture and at the pace of life: he walks, and the eye must turn after him. */
const carry: Scene = {
  id: "carry", year: "1913", seconds: 9.8, plant: { pace: [[0, 1]] },
  camera: ([[0, 244.6, 1.15, -95.3], [1.2, 245.4, 1.15, -95.3], [2.2, 246.4, 1.15, -95], [3.4, 246.5, 1.1, -93.6], [5, 246.4, 1.1, -92.1], [6.6, THEN[3], THEN[4], THEN[5]], [9.8, THEN[3], THEN[4], THEN[5]]] as const).map(([s, x, y, z]) => [s, THEN[0], THEN[1], THEN[2], x, y, z, MATCH.fov] as const),
  words: [{ at: 0.3, big: "1913", small: "", secs: 7 }],
};
/** One look at others at the same work in the same minute: four men and a motor (D503). */
const motor: Scene = { id: "motor", year: "1913", seconds: 2.3, unseen: CUT, plant: { pace: passed(upTo(745.2, table, hands, carry), CUT) }, camera: [[0, 240.6, 1.9, -90.6, 237.5, 0.95, -88.6, 40]] };
/** The other wheel is on. He gets up and goes to the next car, and his gang with him. */
const walk: Scene = {
  id: "walk", year: "1913", seconds: 5.8, unseen: CUT, plant: { pace: passed(upTo(750.6, table, hands, carry, motor), CUT) },
  camera: [[0, 244.6, 1.65, -90.6, 242.9, 1.0, -92.2, 46], [1.3, 244.6, 1.65, -90.6, 242.6, 1.2, -92, 46], [3.2, 243.6, 1.75, -90.9, 240.9, 1.2, -93, 48], [5.8, 242.4, 2.0, -94.2, 240.8, 1.2, -99.5, 50]],
  lines: { record: 751.3, show: [1e6, 1], dusk: 0 },
};
/** For so long it goes on at the pace of life (s); from here on time runs fast, and no longer on beats. */
const SLOW = 3.2;
/** Row 4. Without a cut the eye goes up behind him; then minutes pass, and the ways of all others join his. The small clock says that time runs. */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 8, wide: true, clock: true,
  plant: { pace: stretches([SLOW, [4.4, 200], 0.4], 0, 0.8) },
  camera: [[0, 242.4, 2.0, -94.2, 240.8, 1.2, -99.5, 50], [1.6, 242.6, 2.6, -99, 241.2, 1.0, -106, 54], [4.2, ...ABOVE], [8, ...ABOVE]],
  lines: { show: [0.6, 1.4], others: [2.6, 1.4], dusk: 0.9 },
};
/** Row 5. The door by which finished cars leave, in 1913: this wall, this door and these moments are the simulation's, at the pace of life. The last car went out half a minute ago; now one comes; the next stands behind it. Nothing is helped along and no clock runs (D533). */
const DOOR = [[0, 240.75, 1.5, -181.25, 249.5, 1.4, -185, 48], [9.4, 241.1, 1.55, -181.3, 249.5, 1.4, -185.1, 48]] as const;
const door: Scene = {
  id: "door", year: "1913", seconds: 9.4, unseen: HID, dissolve: 0.5, plant: { pace: passed(upTo(973.4, table, hands, carry, motor, walk, tangle)) }, camera: DOOR,
  lines: { show: [1e6, 1], dusk: 0 },
};
/** Row 6. The question, over the hall without men and with all their ways; then the same hall in 1914, empty, the chain at rest, and nobody speaks. */
const question: Scene = {
  id: "question", year: "1913", seconds: 6.6, wide: true, dissolve: 0.6, plant: { pace: [[0, 0]] }, camera: [[0, ...ABOVE]], fill: { at: 1e6, over: 1 },
  lines: { bold: 1.6, show: [-1, 0.5], others: [-1, 0.5], dusk: 1 },
};
const rest: Scene = { id: "rest", year: "1914", seconds: 5, wide: true, dissolve: 1.2, plant: { from: 827, pace: [[0, 0]] }, camera: [[0, ...ABOVE]], fill: { at: 1e6, over: 1 } };
/** When the chains take hold (s into the scene), with a jolt. */
const JOLT = 0.02, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 6], [JOLT + 0.14, 6], [JOLT + 0.2, 0.4], [JOLT + 0.5, 1]];
/** Row 7. The jolt, and with it, by a hard cut from the same eye, the hall is full and the line runs (D532). */
const jolt: Scene = { id: "jolt", year: "1914", seconds: 3.4, wide: true, plant: { pace: REST }, jolt: JOLT, camera: [[0, ...ABOVE], [3.4, 244.7, 3.3, -120.4, 243.6, 0.4, -129.6, 58]], words: [{ at: 0.1, big: "1914", small: "", secs: 3 }] };
/** Row 8. He again, in the frame of row 3. He stands with the wheel, the car comes, the wheel goes on. One picture, at the pace of life, and neither he nor the eye takes a step. */
const stands: Scene = { id: "stands", year: "1914", seconds: 11, plant: { pace: [[0, 1]] }, camera: [[0, ...NOW]] };
/** Row 9. Without a cut the eye goes up and back from him: the next man, the whole line, the lines beside it, the plant. At the pace of life all the way, for nothing here may say how fast it goes (D534). */
export const RISE: readonly Mark[] = [[0, ...NOW], [2.4, 247.7, 3.7, -135.6, 246.6, 0.9, -131, 46], [5, 246.4, 6.8, -141, 245.4, 0.4, -129.5, 52], [9, 244.4, 9.6, -153, 243.6, 0, -129, 54], [16, 242.8, 11.8, -166, 242.6, 0, -130, 56]];
const wide: Scene = { id: "wide", year: "1914", seconds: 16, plant: { pace: [[0, 1]] }, camera: RISE, even: true };
/** Row 10. A hard cut to him, near, and the eye is locked: he runs the nut down on the back wheel, and when he has done the next car is there. Six seconds of the plant are passed over in the cut. */
export const NEAR: readonly Mark[] = [[0, 248.55, 1.52, -131.75, 246.75, 1.13, -130.35, 43]];
const caught: Scene = { id: "caught", year: "1914", seconds: 14.4, unseen: CUT, plant: { pace: passed(upTo(863.2, rest, jolt, stands, wide), CUT) }, camera: NEAR, low: true, words: [{ at: 5, big: "", small: "\u201cThe chain system you have is a slave driver!\u201d", secs: 3.4, as: "quote" }] };
/** Row 11. The gate (aside.ts). The plant rests from here on. */
const gate: Scene = { id: "gate", aside: "gate", year: "1914", seconds: 14, plant: { pace: [[0, 0]] }, camera: NEAR, dark: { at: -1, over: 0.5 } };
/** Row 12. The table again (aside.ts), or the dark; then where her words are from. */
const cold: Scene = {
  id: "cold", aside: "table_end", year: "1914", seconds: 12, plant: { pace: [[0, 0]] }, camera: NEAR, dark: { at: -1, over: 0.5 },
  words: [
    { at: 0.8, big: "", small: "\u201cThat $5 a day is a blessing, a bigger one than you know.", secs: 4.6, as: "quote" },
    { at: 5.4, big: "", small: "But oh, they earn it.\u201d", secs: 3.6, as: "quote" },
  ],
};
/** Row 13. */
const source: Scene = { id: "source", year: "1914", seconds: 5, plant: { pace: [[0, 1]] }, camera: NEAR, dark: { at: -1, over: 0.5 }, words: [{ at: 0.2, big: "", small: "From a letter to Henry Ford by the wife of a final assembler, 23 January 1914. The Henry Ford.", secs: 4.4, as: "credit" }] };
export const SCENES: readonly Scene[] = [table, hands, carry, motor, walk, tangle, door, question, rest, jolt, stands, wide, caught, gate, cold, source];
const no = (id: string): number => SCENES.findIndex((q) => q.id === id);
/** The last scene that is moved on fixed beats: until he stands at the next car. */
export const LAST = no("tangle");
/** From his errand until he stands at the next car everybody is moved on fixed beats, or the way chosen for the visitor (way.ts) would hold on one machine and not on the next. What passes unseen goes in longer steps. They end where time begins to run fast: beats for life would be far too many there, and the picture stood for half a second. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (let i = 0; i <= LAST; i++) for (let s = 0; s < (i === LAST ? SLOW : SCENES[i].seconds); s += 0.05) { const fast = c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.5, state: 0.5 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[LAST].at(SLOW).plant; return out;
})(clocksOf(SCENES));

