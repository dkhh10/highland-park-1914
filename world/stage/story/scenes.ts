// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { along, stretches, towards, Clock, type Mark, type Pace, type Scene } from "./scene";
import type { Stretch } from "../core/beat";
import { clocksOf } from "./story";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;
/** Where the visitor looks when he finds himself behind the man, who squats at the wheel (yaw, pitch). */
export const HEADING: readonly [number, number] = [-0.37, -0.28];
/** From here the hall is seen from above, in both years: through the open roof, over the free aisle behind the first row of columns, where the men of 1913 walk from car to car. From below the ceiling the head of column A21 stood before the lines (chosen among six eyes, D574; before: D544). */
const ABOVE = [240.0, 7.2, -116.5, 240.9, 0.3, -127, 54] as const;

/** So long a held picture hides the plant's time that is passed over (s); at a hard cut only a moment. */
const HID = 0.25, CUT = 0.1;
const passed = (on: number, hid = HID): Pace[] => stretches([[hid, on]], 0, 0.05);
/** Seconds of the plant that are to be passed over: the scenes of this year before end somewhere: `to` is where the next begins. */
const upTo = (to: number, ...before: readonly Scene[]): number => to - clocksOf(before).at(-1)!.at(before.at(-1)!.seconds).plant;

/** Rows 1 to 13 of the script (docs/showpiece/script.md, third version). In 1913 the car waits for the man; in 1914 nothing waits. The change is seen by setting like beside like, and the pressure by repetition that gets shorter.
 *  Row 1. The supper table (aside.ts); as long as it is not there, the dark. "Her husband built his cars" is said over his hands (D576). The date of the letter stands here, not over 1913. */
const table: Scene = {
  id: "table", aside: "table", year: "1913", seconds: 10.7, plant: { from: 804.4, pace: [[0, 0]] }, camera: [[0, 245.7, 1.0, -130.5, 244.4, 0.75, -131.65, 34]], dark: { at: -1, over: 0.5 },
  words: [ // in two, or they lay over the supper of which they speak
    { at: 0.3, big: "", small: "\u201cMy husband has come home, and thrown himself down,", secs: 2.8, as: "quote", place: "foot" },
    { at: 3.1, big: "", small: "and won\u2019t eat his supper. So done out!\u201d", secs: 3.2, as: "quote", place: "foot" },
    { at: 6.4, big: "", small: "A wife to Henry\u00a0Ford, January\u00a01914", secs: 4.2 },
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
  id: "tangle", year: "1913", seconds: 9.6, wide: true, clock: true,
  plant: { pace: stretches([SLOW, [4.1, 213.9], 1], 0, 0.8) },
  camera: [[0, 240.95, 2.8, -111.3, 240.8, 0.9, -116.2, 50], [3.8, ...ABOVE], [9.6, ...ABOVE]],
  lines: { show: [-1, 1], others: [1.7, 1.4], dusk: 0.9 }, empty: { at: 8.6, over: 0.35 },
};
/** Row 5 (D574). The men have gone and their lines stay, bright, the whole window full of them; the next sentence lies on that. Nothing moves and no clock runs. This is the floor that is kept for row 8b. */
const enough: Scene = { id: "enough", year: "1913", seconds: 6.9, wide: true, keep: true, plant: { pace: [[0, 0]] }, camera: [[0, ...ABOVE]], fill: { at: 1e6, over: 1 }, lines: { bold: 2.2, show: [-1, 0.5], others: [-1, 0.5], dusk: 0.35 } };
/** Row 6. The rope (aside.ts, id "rope"): a staged picture like the table and the gate: first the turning drum, over which the question is asked; then a cut, past the leg of the windlass, to the car that comes up (D546). If it is not there: the hall without men and with all their ways, over which the question was asked before. */
const rope: Scene = {
  id: "rope", aside: "rope", pieces: [[0, 0], [2.4, 5]], year: "1913", seconds: 8.6, wide: true, plant: { pace: [[0, 0]] }, camera: [[0, ...ABOVE]], fill: { at: 1e6, over: 1 },
  lines: { bold: 1.6, show: [-1, 0.5], others: [-1, 0.5], dusk: 1 },
};
/** Row 7 (D575). The turn in one picture: the floor with the lines of 1913 once more, from the same eye. */
const floor: Scene = { ...enough, id: "floor", keep: undefined, seconds: 1.1 };
/** In silence the lines go out, and in their place stands 1914, at rest: men, cars and chains as they are at that second. */
const FIRST14 = 823.4;
const rest: Scene = { id: "rest", year: "1914", seconds: 1.9, wide: true, dissolve: 0.9, plant: { from: FIRST14, pace: [[0, 0]] }, camera: [[0, ...ABOVE]], lines: { show: [1e6, 1], dusk: 0.45 }, linesFade: { at: 0, over: 0.8 }, words: [{ at: 0.4, big: "1914", small: "", secs: 3.6 }] };
/** When the chains take hold (s into the scene), with a jolt. */
const JOLT = 0.8, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 6], [JOLT + 0.14, 6], [JOLT + 0.2, 0.4], [JOLT + 0.5, 1]];
/** The blow of the jolt goes through the floor and the eye: a third of a degree, gone in a third of a second. A choice of the picture. */
const blow = (s: number): number => (s < 0 ? 0 : 0.006 * Math.exp(-s / 0.11) * Math.sin(s * 2 * Math.PI * 8));
/** Then near, and still at rest: the chain in its trough between the rails, and over it the front axle of the car it draws. On the jolt both start, in this picture (chosen among twelve eyes). Half a metre before the eye lies the chain, or its 72 inches a minute would not be seen. */
export const CHAIN = [248.0, 0.95, -132.5, 247.79, 0.53, -131.72, 37] as const;
const jolt: Scene = { id: "jolt", year: "1914", seconds: 3.6, plant: { pace: REST }, jolt: JOLT, camera: (s) => { const at = towards(CHAIN.slice(0, 3), CHAIN.slice(3, 6)); at[4] -= blow(s - JOLT); return { at, fov: CHAIN[6] }; }, lines: { record: FIRST14 + 0.05, show: [1e6, 1], dusk: 0 } };
/** Row 8 begins near (D548): the wheel he waits with, his hand on it, and the end of the axle, which comes to them at the pace of the chain, 72 inches a minute: seen from two metres and more that is a standing car. Half a metre of the world is in the picture; the eye is locked. */
export const COMES = { secs: 3.55, eye: [0, 246.1, 0.95, -131.15, 247.1, 0.7, -131.74, 16] } as const;
/** Row 8 (D569). Then, at the same moment, from the side of the axle, over the rail of the line, which stands: he with the wheel before us, the car closes on him from the left until its axle is before the wheel, and he sets it on. One locked picture, at the pace of life. */
export const AXLE = [248, 1.6, -133.7, 246.9, 0.92, -131.6, 40] as const;
/** Seconds of the plant: the near picture begins; the wheel is on. The three seconds before, in which he only stands, are passed over in the cut from the chain: so he bends a second after the cut to him and does not look like a picture that hangs (D569). */
const NEAR8 = 829.4, DONE = 838.3;
const stands: Scene = { id: "stands", year: "1914", seconds: CUT + DONE - NEAR8, unseen: CUT, dissolve: 0.02, first: COMES, plant: { pace: passed(NEAR8 - (FIRST14 + new Clock(0, REST).at(jolt.seconds).plant), CUT) }, camera: [[0, ...AXLE]], lines: { show: [1e6, 1], dusk: 0 } };
/** Row 8b. Both years in one picture (D476, D545): the empty floor of 1913 as it was kept at the end of row 4 and the floor of 1914 from the same eye. The ways of the men grow on both, by one rule; they stand for ways walked and for nothing else. The two figures are history and not the model's: the work of all men on one chassis (D564), each on its word. Then 1914 opens over the whole window. */
const both: Scene = {
  id: "both", year: "1914", seconds: 8.3, wide: true, low: true, plant: { pace: stretches([0.1, [4.0, 213]]) }, camera: [[0, ...ABOVE]],
  lines: { bold: 2.8, show: [0, 0.2], others: [0, 0.1], dusk: 0 }, linesFade: { at: 7.7, over: 0.5 }, fill: { at: 1e6, over: 1 },
  beside: { grow: [0.2, 3.7], span: 0, same: { at: 3.4, text: "work per chassis, all men added together" }, says: [{ at: 0.9, text: "12\u00bd hours", under: "August 1913" }, { at: 3.2, text: "1\u00bd hours", under: "April 1914" }], open: { at: 7.4, over: 0.7 } },
};
/** Row 9. From the same eye, now with men and cars again, first straight up, for the nearest column stands 1.3 m to the right, then through the open roof over the three lines, and no higher; from there on along them, against the run of the cars, so that car after car comes from under us and the rows go to the horizon (D549). Shorter since D570: up in four seconds, and only the ride over the open lines. At the pace of life all the way, for nothing here may say how fast it goes (D534). */
export const RISE: readonly Mark[] = [[0, ...ABOVE], [3, 243.6, 7.25, -111.4, 244.0, 0.5, -122.6, 52], [11, 244.9, 7.3, -95.5, 245.1, 0.5, -106.8, 50], [18, 244.9, 7.35, -82, 245.1, 0.5, -93, 50]];
const wide: Scene = { id: "wide", year: "1914", seconds: 10.6, plant: { pace: [[0, 1]] }, camera: RISE, even: true, words: [ // history, as it is said (D564, D570)
  { at: 0.4, big: "168,220|248,307", small: "cars a year", secs: 7.5, as: "figures", come: [0, 2.6], under: ["1912\u201313", "1913\u201314"], also: [5.9, "with about as many men"] },
  { at: 7.95, big: "$550|$490", small: "touring car, list price", secs: 2.6, as: "figures", come: [0, 0.4], under: ["August 1913", "August 1914"] },
] };
/** Row 10. The gate (aside.ts), right after the figures. Behind it the plant goes on to the moment at which he is seen next, so that nothing of the way there shows after the cut. */
export const DAYEYE = [245.75, 2.3, -134.1, 247.1, 0.9, -130.5, 45] as const;
const ASKED = 1084.5;
const gate: Scene = { id: "gate", aside: "gate", year: "1914", seconds: 11.1, plant: { pace: stretches([0.1, [10.5, upTo(ASKED, rest, jolt, stands, both, wide) - 0.6]]) }, camera: [[0, ...DAYEYE]], dark: { at: -1, over: 0.5 } };
/** Row 11 (D590 to D594). Out of the ten thousand one: near, his face bent over the wheel, in the first minutes of his shift, and the question is asked over it. */
const FACE = [248.0, 1.5, -132.9, 246.65, 1.36, -131.75, 24] as const;
const before11 = (...more: readonly Scene[]): readonly Scene[] => [rest, jolt, stands, both, wide, gate, ...more];
/** The evening shift of the car assemblers, 3:30 to 11:40 (S001 p. 60; docs/research/chassis_open.md): it begins with this second of the plant, and from then on its clock is the hall's. */
export const SHIFT = { from: 1083, starts: 15.5, ends: 23 + 40 / 60 } as const;
export const hourOf = (plant: number): number => SHIFT.starts + (plant - SHIFT.from) / 3600;
const caught: Scene = { id: "caught", year: "1914", seconds: 3, plant: { pace: [[0, 1]] }, camera: [[0, ...FACE]], low: true, hour: () => hourOf(ASKED) };
/** In this picture of the day her sentence begins. */
const SAID = 7;
/** Then one day, from one locked eye up the line: he, his few feet of floor, the next car. Pictures of the plant from the whole shift, each at the hour at which it is so in the simulation: at every one he sets a front wheel on, at the same place, but for one, at dusk, in which he stands and waits as the lamps are lit: he waits two thirds of his time (D565). In every picture time goes as in life; what lies between two is left out, as the note behind "?" says. The clock and the light run through all of them without a stop, right in the middle of each.
 *  The second of the plant to which a picture runs from the moment that counts (the wheel is on its axle), its length, how long it goes on after that moment, and how long it comes through the one before (s). The short ones end before that moment, in the middle of the lift: so in each he heaves up another wheel. */
export const DAY: readonly (readonly [on: number, seconds: number, after: number, through: number])[] = [
  [1210.5, 4.5, 1.0, 0.02], [6335.5, 2.5, 0.7, 0.4], [8584.5, 1.9, 0.5, 0.36], [9904, 2.2, 1.0, 0.4], [12337.5, 1.5, 0.1, 0.24], [15460, 1.2, 0, 0.16], [18710.5, 1.0, -0.1, 0.1], [21961, 0.85, -0.2, 0.02], [24459.5, 0.7, -0.25, 0.02], [26711, 0.6, -0.3, 0.02], [28085.5, 0.5, -0.35, 0.02], [29209.5, 0.45, -0.35, 0.02], [29836.5, 0.4, -0.4, 0.02], [30336, 1.9, 0.12, 0.02],
];
/** Hour by the clock at second s of the day. */
const RUNS = ((): readonly (readonly [number, number])[] => { let s = 0; const K: [number, number][] = [[0, hourOf(ASKED) + 0.02]]; for (const [on, seconds, after] of DAY) { K.push([s + seconds - after, hourOf(on)]); s += seconds; } K.push([s, SHIFT.ends]); return K; })();
export const dayHour = (s: number): number => along(RUNS, s)[0];
const day: Scene[] = []; { let from = 0; DAY.forEach(([on, seconds, after, dissolve], i) => { const at = from; from += seconds; day.push({ id: `day${i + 1}`, year: "1914", seconds, unseen: CUT, dissolve, clock: true, hour: (s) => dayHour(at + s), plant: { pace: passed(upTo(on + after - seconds + CUT, ...before11(caught, ...day)), CUT) }, camera: [[0, ...DAYEYE]], low: true, words: i === SAID ? [{ at: 0, big: "", small: "\u201cThe chain system you have is a slave driver!\u201d", secs: 3.3, as: "quote", place: "right" }] : undefined }); }); }
/** Row 12. The table again (aside.ts), or the dark; then where her words are from. */
const cold: Scene = {
  id: "cold", aside: "table_end", year: "1914", seconds: 10.2, plant: { pace: [[0, 0]] }, camera: [[0, ...DAYEYE]], dark: { at: -1, over: 0.5 },
  words: [
    { at: 0.8, big: "", small: "\u201cThat $5 a day is a blessing, a bigger one than you know.", secs: 4.6, as: "quote", place: "foot" },
    { at: 5.4, big: "", small: "But oh, they earn it.\u201d", secs: 3.6, as: "quote", place: "foot" },
  ],
};
/** Row 13. In the dark the eye goes to where he stood, one step behind him, for from here the visitor walks. */
const source: Scene = { id: "source", year: "1914", seconds: 4.3, plant: { pace: [[0, 1]] }, camera: [[0, 245.5, 1.66, -132.6, 247.4, 0.9, -130.6, 58]], dark: { at: -1, over: 0.5 }, words: [{ at: 0.2, big: "", small: "From a letter to Henry Ford by the wife of a final assembler, 23 January 1914. The Henry Ford.", secs: 4, as: "credit" }] };
export const SCENES: readonly Scene[] = [table, hands, carry, walk, tangle, enough, rope, floor, rest, jolt, stands, both, wide, gate, caught, ...day, cold, source];
const no = (id: string): number => SCENES.findIndex((q) => q.id === id);
/** The last scene that is moved on fixed beats: until the hall of 1913 is empty. */
export const LAST = no("tangle");
/** Up to there everybody is moved on fixed beats, on every machine the same: which finished car comes to the door, and when, hung on how many pictures a second were made (at 30 another than at 60). What passes unseen or fast goes in longer steps, or the picture stood for half a second. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (let i = 0; i <= LAST; i++) for (let s = 0; s < SCENES[i].seconds; s += 0.05) { const fast = c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.5, state: 0.5 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[LAST].at(SCENES[LAST].seconds).plant; return out;
})(clocksOf(SCENES));

/** The ways are taken down for the same length of the plant's time in both years: in 1913 from when he walks off until the hall empties, in 1914 for as long. */
export const SPAN = ((c) => c[no("tangle")].at(tangle.empty!.at).plant - walk.lines!.record!)(clocksOf(SCENES));
both.beside!.span = SPAN;
