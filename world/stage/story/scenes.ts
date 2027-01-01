// The scenes of the story, in their order. What a scene may hold: scene.ts. Second of the plant, men and cars were found by looking through both years of the simulation
// (seed 1); story.test.ts holds that they are still there. All ways of the eye are choices. Within a year no second is left out: where nothing is to be seen, time runs faster.
import { along, stretches, towards, Clock, type Mark, type Pace, type Scene } from "./scene";
import type { Stretch } from "../core/beat";
import { clocksOf } from "./story";
import stream from "./stream.json";
import { DAY, hourOf, sweep } from "./day";
export { DAY, hourOf, SHIFT } from "./day";

/** One man for both years: his number in the plant of 1913 and in that of 1914, and whose looks (number and year) he has, chosen so that he is known again from the ceiling: light shirt, light braces, dark trousers, cap. Both numbers put wheels on, within three metres of the same spot. That they are one man is told, not known. */
export const HERO = { "1913": "w38", "1914": "w66", looks: [157, "1914"] } as const;
/** Where the visitor looks when he finds himself behind the man, who squats at the wheel (yaw, pitch). */
export const HEADING: readonly [number, number] = [-0.37, -0.28];
/** From here the hall is seen from above, in both years (D671): high over the free aisle behind the first row of columns and steeply down, through the open roof. So the ways on the floor lie in the picture as on a plan; from the eye before (7.2 m up, looking along the hall; D574) those of 1914 were hidden behind cars, men and rails. The heads of the columns stay far below it. Chosen among fifteen eyes. */
const ABOVE = [241.2, 12.5, -114.5, 242.1, 0, -125, 48] as const;
/** One way of the eye up to there, over rows 3 and 4 without a stop (D673); seconds since he goes. It begins over the heads of the columns already, behind him: from under the ceiling three of them went through the picture, whatever the way. */
const RISE: readonly Mark[] = [[0, 238.9, 6.2, -103.2, 240.6, 0.6, -110.6, 45], [7.4, ...ABOVE]];

/** The end of his day (D642, D663): first near him in the aisle between the two lines, so that one sees his feet draw the line; then up and back, above all heads, his few metres of floor across the picture before the line and the windows. */
const BESIDE = [243.9, 4.4, -130.8, 246.0, 0.3, -131.5, 46] as const, STAYS = [242.1, 5.5, -130.1, 246.2, 0.4, -131.7, 42] as const;

/** So long a held picture hides the plant's time that is passed over (s); at a hard cut only a moment. */
const HID = 0.25, CUT = 0.1, /** And at one into the other year, where the picture before cannot go on over it: one or two pictures. */ LEAP = 0.04;
const passed = (on: number, hid = HID): Pace[] => stretches([[hid, on]], 0, hid / 2);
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
/** A truck that stands in the way of a car and is pushed through it while the eye looks down on them (D676). */
const STUCK = ["truck.27", "w579", "w580"];
const walk: Scene = {
  id: "walk", year: "1913", seconds: 4.3, unseen: CUT, dissolve: 0.02, plant: { pace: passed(upTo(LEAVES, table, hands, carry), CUT) },
  camera: RISE,
  lines: { record: LEAVES + 0.2, show: [0.1, 0.3], dusk: 0 }, light: [[0, 1.35], [3, 1.2], [4.3, 1]], without: { ids: STUCK, till: 99 },
};
/** For so long it goes on at the pace of life (s); from here on time runs fast, and no longer on beats. */
const SLOW = 3.3;
/** Row 4 (D601). Without a cut the eye goes up behind him and comes to rest; he goes on alone down the aisle and draws his line; then minutes pass, and the ways of all others join his. The small clock says that time runs. Then it runs as in life again, and the men walk and work among all their lines. They do not go any more: the next row goes on in this picture (D650). */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 10.2, wide: true, clock: true,
  plant: { pace: stretches([SLOW, [6, 214.7], 0.9], 0, 0.8) },
  camera: RISE.map(([t, ...v]) => [t - walk.seconds, ...v] as unknown as Mark),
  lines: { bold: 3, glow: 2.4, show: [-1, 1], others: [1.7, 1.4], dusk: 0.6 }, empty: { at: 1e6, over: 0.35 }, without: { ids: STUCK, till: SLOW + 0.9 },
};
/** Row 5 (D673, before: D650). The eye rests. While the dealers hear "no more orders" the web has gone on growing; now time runs as in life again, and the men walk on among all their ways. */
const late: Scene = { id: "late", year: "1913", seconds: 3, wide: true, plant: { pace: [[0, 1]] }, camera: [[0, ...ABOVE]], lines: { bold: 3, glow: 2.4, show: [-1, 1], others: [-1, 1], dusk: 0.6 } };
/** Row 6. The rope (aside.ts, id "rope"): a staged picture like the table and the gate, in one locked view from the side: windlass, rope, and the car that crawls along while the men who go with it put on what they have taken from beside the way (D672). If it is not there: the hall without men and with all their ways. */
const rope: Scene = {
  id: "rope", aside: "rope", year: "1913", seconds: 6.8, wide: true, plant: { pace: [[0, 0]] }, camera: [[0, ...ABOVE]], fill: { at: 1e6, over: 1 }, light: [[0, 1.5]],
  lines: { bold: 1.6, show: [-1, 0.5], others: [-1, 0.5], dusk: 1 },
};
/** Row 7 (D611, D670): the turn, held, from one eye. From the rope to the floor with the ways of 1913, a little darker, so that they burn; the men are gone from it, as the web is to be seen. */
const floor: Scene = { id: "floor", year: "1913", seconds: 2.2, wide: true, plant: { pace: [[0, 0]] }, camera: [[0, ...ABOVE]], fill: { at: 1e6, over: 1 }, light: [[0, 0.9]], lines: { bold: 3, glow: 2.6, show: [-1, 0.5], others: [-1, 0.5], dusk: 0.7 } };
/** Then, from one picture to the next, 1914 stands where the lines were, at rest: men, cars and chains as they are at that second. And over it the ways these men have walked until then are drawn, in the same colour, width and light and over as long a time of the plant as those of 1913 (`WEB`): short strokes beside the chain, his among them, and the aisle free. No figure, no clock. */
export const FIRST14 = 823.4;
const rest: Scene = { id: "rest", year: "1914", seconds: 5.2, wide: true, plant: { from: FIRST14, pace: [[0, 0]] }, camera: [[0, ...ABOVE]], light: [[0, 1.2], [1, 1.2], [2.2, 0.9]], lines: { bold: 3, glow: 2.6, show: [1e6, 1], dusk: 0.7 }, words: [{ at: 0, big: "1914", small: "", secs: 6.2 }], walked: [1, 1.5] };
/** So long a time of the plant the web of 1913 was drawn when it is seen last (s): the ways of 1914 are those of as long a time (tools/stage_ways14.ts). */
export const WEB = ((c) => c.at(-1)!.at(late.seconds).plant - LEAVES - 0.2)(clocksOf([table, hands, carry, walk, tangle, late]));
/** When the chains take hold (s into the scene): from rest to their pace at a stroke, and never faster than they go (D604). */
const JOLT = 0.4, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 1]];
/** The blow of the jolt goes through the floor and the eye: a third of a degree, gone in a third of a second. A choice of the picture. */
const blow = (s: number): number => (s < 0 ? 0 : 0.006 * Math.exp(-s / 0.11) * Math.sin(s * 2 * Math.PI * 8));
/** Then near, and still at rest (D651): the chain in its wooden trough, a hand's breadth of it. On the jolt its rollers start past the grain and the bolts of the trough, which stand: so its true pace, 72 inches a minute, is seen. The eye rests on it, so that nothing moves but the chain; then it looks up, once and shortly, and rests again (D674): on the dog that sits on the chain, the axle it pushes, the car. */
export const CHAIN: readonly Mark[] = [[0, 247.6, 0.7, -135.36, 247.83, 0.42, -135.71, 27], [2.1, 247.6, 0.7, -135.36, 247.83, 0.42, -135.71, 27], [3.4, 247.5, 0.86, -135.62, 247.86, 0.56, -136.72, 50], [4.5, 247.5, 0.86, -135.62, 247.86, 0.56, -136.72, 50]];
const jolt: Scene = { id: "jolt", year: "1914", seconds: 4.5, plant: { pace: REST }, jolt: JOLT, camera: (s) => { const v = along(CHAIN, s), at = towards(v.slice(0, 3), v.slice(3, 6)); at[4] -= blow(s - JOLT); return { at, fov: v[6] }; }, light: [[0, 1.3]] };
/** Row 8 (D569, D651). From the side of the axle, over the rail of the line, which stands: he with the wheel before us, the car closes on him from the left until its axle is before the wheel, and he sets it on. One locked picture, at the pace of life. */
export const AXLE = [248, 1.6, -133.7, 246.9, 0.92, -131.6, 40] as const;
/** Seconds of the plant: the picture begins as he bends; the wheel is on. The time before, in which he only stands, is passed over in the cut from the chain. */
const BENDS = 833.1, DONE = 838.3;
const stands: Scene = { id: "stands", year: "1914", seconds: CUT + DONE - BENDS, unseen: CUT, dissolve: 0.02, plant: { pace: passed(upTo(BENDS, rest, jolt), CUT) }, camera: [[0, ...AXLE]] };
/** Rows 8b and 9 (D652). The figures, each alone, large, in the middle of a whole picture full of life, at the pace of life, each year's over its own year as far as it can be (1912\u201313 over the autumn of 1913). They are history and not the model's (D564): the work of all men on one chassis, cars a year, the list price. What is seen is a moment of the plant and not that figure; one car goes out of the door for each, so that no pace is shown (D533). First the crowded floor of 1913 and the line of 1914, from the same place at the windows, the eye going slowly along. */
const ALONG = (z: number, secs: number): readonly Mark[] => [[-2, 246.3, 2.75, z + 1, 244.7, 2.35, z - 13, 48], [secs + 2, 246.3, 2.75, z - 1.5, 244.7, 2.35, z - 15.5, 48]];
const then13: Scene = { id: "then13", year: "1913", seconds: 3.2, plant: { pace: [[0, 1]] }, camera: ALONG(-130, 3.2), even: true, light: [[0, 1.4]], words: [{ at: 0, big: "12\u00bd|hours", small: "work per chassis, all men added together", secs: 9, as: "figure", under: ["August 1913"] }] };
const now14: Scene = { id: "now14", year: "1914", seconds: 3.4, plant: { pace: [[0, 1]] }, camera: ALONG(-109, 3.4), even: true, light: [[0, 1.4]], words: [{ at: 0, big: "1\u00bd|hours", small: "work per chassis, all men added together", secs: 9, as: "figure", under: ["April 1914"] }] };
/** Then the door by which finished cars leave, from the yard: one of 1913, pushed; then those of 1914, driven. The price is said small, in the last picture of the cars (D675). */
const YARD = [261, 1.7, -182.2, 250.5, 2.6, -187.3, 42] as const;
const OUT13 = 1457.9, OUT14 = 874.9;
const out13: Scene = { id: "out13", year: "1913", seconds: 3.2, unseen: LEAP, dissolve: 0.02, plant: { pace: passed(upTo(OUT13, table, hands, carry, walk, tangle, late, rope, floor, then13), LEAP) }, camera: [[0, ...YARD]], words: [{ at: LEAP + 0.02, big: "168,220", small: "cars a year", secs: 9, as: "figure", under: ["1912\u201313"] }] };
const out14: Scene = { id: "out14", year: "1914", seconds: 7.3, unseen: LEAP, dissolve: 0.02, plant: { pace: passed(upTo(OUT14, rest, jolt, stands, now14), LEAP) }, camera: [[0, ...YARD]], words: [{ at: LEAP + 0.02, big: "248,307", small: "cars a year", secs: 9, as: "figure", under: ["1913\u201314"], also: [2.6, "with about as many men"], foot: [4.6, "Touring car: $550 in August 1913, $490 in August 1914"] }] };
/** Row 10. The gate (aside.ts), right after the figures. Behind it the plant goes on to the moment at which he is seen next, so that nothing of the way there shows after the cut. */
export const DAYEYE = [246.6, 4.6, -135.8, 246.3, 0.9, -129.8, 42] as const;
const ASKED = 1078.5;
const gate: Scene = { id: "gate", aside: "gate", year: "1914", seconds: 12.9, plant: { pace: stretches([0.1, [12.3, upTo(ASKED, rest, jolt, stands, now14, out14) - 0.6]]) }, camera: [[0, ...DAYEYE]], dark: { at: -1, over: 0.5 } };
/** Row 11 (D590 to D594). Out of the ten thousand one: near, in the first minutes of his shift, with the first wheel in his hands; he looks down at it, and the question is asked over his face (D614: the eye of the third cut, nearer). */
const FACE = [247.5, 1.44, -130.9, 246.5, 1.58, -132.3, 23.5] as const;
const before11 = (...more: readonly Scene[]): readonly Scene[] => [rest, jolt, stands, now14, out14, gate, ...more];
const caught: Scene = { id: "caught", year: "1914", seconds: 3, plant: { pace: [[0, 1]] }, camera: [[0, ...FACE]], low: true, hour: () => hourOf(ASKED) };
/** Row 11, at his station (D660 to D662), near him. At the pace of life he tightens the last nut of a wheel; the eye is behind his shoulder. */
export const NEAR = [245.7, 1.2, -131.5, 246.95, 0.75, -129.9, 40] as const;
const TIGHT = 1242.6, UP = 1244.3, hourNow = (): number => hourOf(TIGHT); // the light does not change in these two minutes
const station: Scene = { id: "station", year: "1914", seconds: CUT + UP - TIGHT, unseen: CUT, dissolve: 0.02, hour: hourNow, plant: { pace: passed(TIGHT - ASKED - 3, CUT) }, camera: [[0, ...NEAR]], low: true };
/** Then he stands at his place and has nowhere to go: his back, the chain, and up the line the next car. First at the pace of life. */
export const BEHIND = [246.0, 1.25, -133.2, 247.0, 1.04, -130.2, 43] as const;
const STANDS14 = 1246.0, IDLE = 1247.9, GOES = 1319.2;
const idles: Scene = { id: "idles", year: "1914", seconds: CUT + IDLE - STANDS14, unseen: CUT, dissolve: 0.02, hour: hourNow, plant: { pace: passed(STANDS14 - UP, CUT) }, camera: [[0, ...BEHIND]], low: true };
/** In the same picture seventy seconds in which he stands and the car creeps up to him, with the small clock: photographs, thirty in a second, none left out. Nothing of it is made up: so he waits at every car. Time gathers speed and keeps it. */
const WAITS = 2.6, run = (s: number): number => { const R = 0.6, v = (GOES - IDLE - R / 2) / (WAITS - R / 2), u = Math.min(s, R); return IDLE + s + ((v - 1) * u * u) / (2 * R) + (v - 1) * Math.max(0, s - R); };
const waits: Scene = { id: "waits", year: "1914", seconds: WAITS, hour: hourNow, watch: true, plant: { pace: [], shots: { each: DAY.each, at: Array.from({ length: Math.round(WAITS / DAY.each) }, (_, k) => +run(k * DAY.each).toFixed(3)) } }, camera: [[0, ...BEHIND]], low: true };
/** Again at the pace of life: he holds the next wheel and still waits. When the axle is there he bends again, and the wife has the word. */
export const WITH = [245.5, 1.25, -133.9, 246.85, 0.92, -131.2, 43] as const;
const HOLDS = 1330.2, ON = 1337.0;
const comes: Scene = {
  id: "comes", year: "1914", seconds: CUT + ON - HOLDS, unseen: CUT, dissolve: 0.02, hour: hourNow, plant: { pace: passed(HOLDS - run(WAITS - DAY.each), CUT) }, camera: [[0, ...WITH]], low: true,
  words: [{ at: 3.9, big: "", small: "\u201cThe chain system you have is a slave driver!\u201d", secs: 3.1, as: "quote", place: "right" }],
};
/** The end of it (D641, D663): he goes for the next wheel, and his way is drawn into the floor as he walks it. Then the eye goes up and the hours run away: the windows go blue, the lamps come on, it is night; his way is scored over and over, to the end of the shift, and nobody else's. Then the men fade, and it is there alone. Nothing is said and nothing is set beside it. */
const scored: Scene = {
  id: "scored", year: "1914", seconds: DAY.alone, wide: true, clock: true, light: [[0, 1.15], [2.4, 1.1], [DAY.men, 1.1], [DAY.men + 1.1, 0.55]], plant: { pace: [], shots: { each: DAY.each, at: stream.scored } }, hour: (s) => hourOf(sweep(s)),
  camera: [[0, ...BESIDE], [1.2, ...BESIDE], [3.4, ...STAYS], [DAY.alone, ...STAYS]], knot: { bold: [2.6, 1.5], over: 2.6 }, empty: { at: DAY.men, over: 0.7 },
};
const day: readonly Scene[] = [station, idles, waits, comes, scored];
/** Row 12. The table again (aside.ts), or the dark; then where her words are from. */
const cold: Scene = {
  id: "cold", aside: "table_end", year: "1914", seconds: 10.2, plant: { pace: [[0, 0]] }, camera: [[0, ...STAYS]], dark: { at: -1, over: 0.5 },
  words: [
    { at: 0.8, big: "", small: "\u201cThat $5 a day is a blessing, a bigger one than you know.", secs: 4.6, as: "quote", place: "foot" },
    { at: 5.4, big: "", small: "But oh, they earn it.\u201d", secs: 3.6, as: "quote", place: "foot" },
  ],
};
/** Row 13. In the dark the eye goes to where he stood, one step behind him, for from here the visitor walks. */
const source: Scene = { id: "source", year: "1914", seconds: 4.3, plant: { pace: [[0, 1]] }, camera: [[0, 245.5, 1.66, -132.6, 247.4, 0.9, -130.6, 58]], dark: { at: -1, over: 0.5 }, words: [{ at: 0.2, big: "", small: "From a letter to Henry Ford by the wife of a final assembler, 23 January 1914. The Henry Ford.", secs: 4, as: "credit" }] };
export const SCENES: readonly Scene[] = [table, hands, carry, walk, tangle, late, rope, floor, rest, jolt, stands, then13, now14, out13, out14, gate, caught, ...day, cold, source];
const no = (id: string): number => SCENES.findIndex((q) => q.id === id);
/** The last scene that is moved on fixed beats: the web and the way down into it. */
export const LAST = no("late");
/** Up to there everybody is moved on fixed beats, on every machine the same. What passes unseen or fast goes in longer steps, or the picture stood for half a second. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (let i = 0; i <= LAST; i++) for (let s = 0; s < SCENES[i].seconds; s += 0.05) { const fast = c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.5, state: 0.5 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[LAST].at(SCENES[LAST].seconds).plant; return out;
})(clocksOf(SCENES));

