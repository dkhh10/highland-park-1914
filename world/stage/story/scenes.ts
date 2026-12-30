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
/** Seconds of the plant that are to be passed over: the scenes of this year before end somewhere: `to` is where the next begins. */
const upTo = (to: number, ...before: readonly Scene[]): number => to - clocksOf(before).at(-1)!.at(before.at(-1)!.seconds).plant;
/** Row 1 and 2 of the script (docs/showpiece/script.md). Dark, and the wife speaks. Then hands and a wheel, 1913; he rises with it, and it is he. He lifts it whole and turns with it. His mate waits a step back until he goes (D420). */
const DAWN = 2.9;
const man: Scene = {
  id: "man", year: "1913", seconds: DAWN + 4.2,
  plant: { from: 708.2, pace: [[0, 0], [DAWN - 0.1, 0], [DAWN, 1]] }, dawn: { at: DAWN - 0.2, over: 1.1 },
  camera: [
    [0, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 32],
    [DAWN + 1.3, 245.7, 1.0, -93.9, 244.4, 0.72, -95.05, 33],
    [DAWN + 3.1, 246.0, 1.28, -94.25, 244.5, 1.1, -95.1, 36],
    [DAWN + 4.2, 246.15, 1.4, -94.05, 244.6, 1.24, -95.0, 43],
  ],
  words: [{ at: 0.6, big: "", small: "\u201cMy husband has come home, and thrown himself down, and won\u2019t eat his supper.\u201d", secs: 5, as: "quote" }],
};
/** He carries it to the front of a car and sets it on. */
const carry: Scene = {
  id: "carry", year: "1913", seconds: 5.2,
  plant: { pace: passed(3, 0.25) }, unseen: 0.25, dissolve: 0.5,
  camera: [
    [0, 246.95, 1.55, -95.7, 246.45, 1.15, -93.2, 50],
    [2, 246.8, 1.4, -94.5, 245.55, 0.95, -92.2, 48],
    [3.6, 246.65, 1.3, -94.1, 245.45, 0.75, -92.4, 46],
    [5.2, 246.65, 1.3, -94.1, 245.45, 0.75, -92.4, 46],
  ],
  words: [{ at: 0.4, big: "", small: "A wife to Henry\u00a0Ford, January\u00a01914", secs: 4.6 }],
};
/** Row 3. "Every part is carried to it by hand": three short pictures of others at the same work in the same half minute, each at the pace of life: two men and a frame, one and a dash, four and a motor (D503). Who carries what and when is the simulation's; the eye stands clear of cars and columns. */
const haul = (id: string, from: number, seconds: number, eye: readonly [number, number, number, number, number, number, number], words: Scene["words"], ...before: readonly Scene[]): Scene => ({
  id, year: "1913", seconds, unseen: 0.25, dissolve: 0.25, plant: { pace: passed(upTo(from, ...before), 0.25) }, camera: [[0, ...eye]], words,
});
const frame = haul("frame", 720.7, 2.7, [247.6, 2.4, -87, 244.9, 0.85, -83.1, 39], [{ at: 0.5, big: "1913", small: "The car stands still.", secs: 5.2 }], man, carry);
const dash = haul("dash", 736.2, 2.8, [242.6, 1.5, -98.1, 245.1, 1.05, -99.3, 44], [], man, carry, frame);
const motor = haul("motor", 745.2, 2.8, [240.6, 1.9, -90.6, 237.5, 0.95, -88.6, 40], [], man, carry, frame, dash);
/** Row 4. The other wheel is nearly on. He gets up and leaves the car: one picture shows who it is and that he walks (D403). The visitor goes a few steps and looks after him; nearer, the backs of the gang hide him. His line begins where he leaves the car. */
const walk: Scene = {
  id: "walk", year: "1913", seconds: 2.1,
  plant: { pace: passed(upTo(750.9, man, carry, frame, dash, motor), 0.25) }, camera: null, unseen: 0.25, dissolve: 0.3,
  lines: { record: 751.3, show: [0.7, 0.5], dusk: 0.35 },
};
/** For so long it goes at the pace of life (s); from here on time runs fast, and no longer on beats. */
const SLOW = 3.4;
/** He comes to the next car. The eye goes up and back; minutes pass, and the ways of all others join his. The eye gets there late and leaves soon (F219): what is to be seen is that every line is a man, and that takes four seconds. */
const tangle: Scene = {
  id: "tangle", year: "1913", seconds: 10.4, keep: true, wide: true,
  plant: { pace: [...passed(21.65), ...stretches([SLOW, [4.2, 200]], HID, 1).slice(1)] }, unseen: HID, dissolve: 0.6,
  camera: [[0, 245.3, 1.9, -132.35, 241.9, 1.0, -131.8, 50], [1.2, 245.3, 1.9, -132.35, 241.9, 1.0, -131.8, 50], [3.8, ...ABOVE], [10.4, ...ABOVE]],
  lines: { show: [-1, 1], others: [2.6, 1.6], dusk: 1 },
  empty: { at: 7.8, over: 0.6 },
  words: [{ at: 1.4, big: "", small: "Every line is a man, walking.", secs: 5.8, own: "Blue is your own way." }, { at: 7.9, big: "", small: "What if the work came to the men?", secs: 2.8 }],
};
/** Row 6. The small beginning (D450): the line for the magnet wheels, in three short pictures from above and near. First 1913, where hands push the wheels on; then 1914, where a chain does. Pictures, moments and eye: magneto/wheel.ts. The first sliding line for these wheels came in spring 1913, before anything of the kind for cars (S001 pp. 111 f.); its chain came after that of the cars, so the words do not say "then". */
const part = (id: string, room: ShotId, seconds: number, dissolve: number, words: Scene["words"]): Scene => { const q = SHOTS[room]; return { id, room, year: q.year, seconds, plant: { from: q.from, pace: [[0, q.pace]] }, dissolve, words }; };
const row = part("row", "row", 2.3, 0.7, [{ at: 0.4, big: "1913", small: "First, one small part.", secs: 4.6 }]);
const push = part("push", "push", 2.9, 0.4, []);
const chain: Scene = { ...part("chain", "chain", 3, 0.5, [{ at: 0.2, big: "1914", small: "A chain moves it.", secs: 3 }]), low: true };
/** Row 7. 1914: back over the floor where the ways of 1913 were seen, and it is another floor: no line of light on it, only the new rails. Then the men and cars come. The ways of 1913 no longer lie over the new rails: three of five viewers did not know which year that was (D455). The line is at rest, and nobody speaks. */
const hall: Scene = {
  id: "hall", year: "1914", seconds: 4, wide: true, plant: { from: 255, pace: [[0, 0]] },
  camera: [[0, ...ABOVE], [2.2, ...ABOVE], [6.2, 245.6, 2.4, -122.4, 245.2, 0.6, -130.6, 56]],
  dissolve: 0.7, fill: { at: 0.9, over: 1 },
  words: [{ at: 0.3, big: "1914", small: "Then, with the whole car.", secs: 3.6, alone: "Then a chain pulls the cars." }],
};
/** When the chains take hold (s into the scene), with a jolt. */
const JOLT = 1, REST: Pace[] = [[0, 0], [JOLT, 0], [JOLT + 0.04, 6], [JOLT + 0.14, 6], [JOLT + 0.2, 0.4], [JOLT + 0.5, 1]];
/** The eye rides on a car: its place from the middle of the car on (m, along the line and across it from the middle of the hall), what it looks at stands in the hall. */
const aboard = (car: number, K: readonly Mark[]) => { let z = 0; return (s: number, f: StageFrame) => { z = f.cars.find((c) => c.id === car)?.z ?? z; const v = along(K, s); return { at: towards([v[0], v[1], v[2] + z], v.slice(3, 6)), fov: v[6] }; }; };
/** Before him and above: man, whole car and rails in one picture, as in D454; from low behind him the wheel hid its axle and the car (D477). */
const BEFORE = [248.35, 2.35, -133.95, 246.95, 1.12, -131.1, 39] as const;
/** Row 8. His work on one car is done, and he stands. The chain takes hold: the next car comes to him, faster than life, for this is slower than the eye sees. He does not go a step (D404). It ends before the man at the left wheel walks past the eye. */
const floor: Scene = {
  id: "floor", year: "1914", seconds: 4.6, even: true,
  plant: { pace: [...REST, ...stretches([[2.9, 53.5], 0.2], JOLT + 0.5).slice(1)] },
  camera: [[0, ...BEFORE]],
  dissolve: 0.5, jolt: JOLT,
  lines: { record: 255, show: [1e6, 1], dusk: 0 }, // from the first second of 1914 on, not seen before both years are compared
  words: [{ at: 1.5, big: "", small: "Now the car comes to him.", secs: 4.4 }],
};
/** The wheel goes on, once, as fast as in life. It ends as he lets go of it: for the next half second the clips show a hand behind his back (D405). */
const fit: Scene = {
  id: "fit", year: "1914", seconds: 3.8,
  plant: { pace: passed(22.9) }, unseen: HID, dissolve: 0.5,
  camera: [[0, 247.75, 0.85, -132.75, 246.8, 0.98, -131.7, 54]],
};
/** Row 9. The answer to "What if the work came to the men?", in one picture (D476): the empty floor of 1913 as it was kept when that was asked, and the floor of 1914 from the same eye, beside each other. On both the ways of the men grow at one clock, over the same length of the plant's time and by one rule. Then 1914 opens over the whole window, and the next picture is in that year again. The empty line R of the script stays empty. */
const answer: Scene = {
  id: "answer", year: "1914", seconds: 7.4, wide: true,
  plant: { pace: stretches([0.2, [3.9, 240]]) }, dissolve: 0.7,
  camera: [[0, ...ABOVE]],
  lines: { bold: 2.4, show: [0.8, 0.2], others: [0, 0.1], dusk: 1 }, linesFade: { at: 6.9, over: 0.5 }, fill: { at: 1e6, over: 1 },
  beside: { grow: [0.9, 3.2], span: 0, same: "The same floor, the same length of time.", says: ["The men walk.", "The cars come."], say: 3.5, open: { at: 6.7, over: 0.6 } },
  words: [{ at: 0.6, big: "1914", small: "The cars come to the men.", secs: 5.6 }],
};
/** Row 10. The next car, and the visitor stands on it: the chain carries him to the man, who fetches a wheel, lifts it on, runs its nut down and goes: the whole job, to its end (D478). He comes to him from behind the steering wheel, as one who sits in the car, and the eye stays steady (D482). */
const ride: Scene = {
  id: "ride", year: "1914", seconds: 10.2, even: true, low: true,
  plant: { pace: [...passed(upTo(657.6, hall, floor, fit, answer)), ...stretches([[2.1, 38.4], [1.5, 11.6], 3.7, [0.6, 2.8], 1.9], HID, 0.3).slice(1)] }, unseen: HID, dissolve: 0.6,
  camera: aboard(657, [[0, 247.15, 1.7, 0.7, 246.75, 1.0, -131.4, 50], [3.2, 247.15, 1.7, 0.7, 246.75, 1.0, -131.4, 50], [4.6, 247.15, 1.7, 0.4, 246.8, 0.98, -131.8, 50], [5.8, 247.15, 1.7, 0.4, 246.8, 0.98, -131.8, 50], [6.8, 247.15, 1.7, 0.4, 246.85, 0.86, -131.8, 40], [9.4, 247.15, 1.7, 0.4, 246.85, 0.86, -131.85, 40], [10.2, 247.15, 1.7, 0.4, 246.65, 1.2, -131.9, 50]]),
  words: [{ at: 0.5, big: "", small: "So why won\u2019t he eat his supper?", secs: 4.2 }],
};
/** Row 11. The visitor has gone; the next car comes, and the next, and the next. One eye that does not move, the same man, the same move, each picture of exactly the same length and begun at the same moment of his work: that is the beat (D502). Seconds of the plant at which he lifts the front wheel on the next three cars of his line. */
const LIFTS = [835.5, 960, 1084.5] as const, BEAT = 2.8;
const beat = (id: string, lift: number, ...before: readonly Scene[]): Scene => ({
  id, year: "1914", seconds: BEAT, even: true, unseen: 0.2, dissolve: 0.2,
  plant: { pace: [...passed(upTo(lift - 10.2, ...before) - 0.1, 0.2), ...stretches([[0.75, 10], 1.85], 0.2, 0.2).slice(1)] },
  camera: [[0, ...BEFORE]],
});
const away = beat("away", LIFTS[0], hall, floor, fit, answer, ride), next = beat("next", LIFTS[1], hall, floor, fit, answer, ride, away), more = beat("more", LIFTS[2], hall, floor, fit, answer, ride, away, next);
/** Row 12. What it meant for the men, in one picture: near, one waits until his car has come; behind him another fits a radiator while his car moves on, and must go along with it, and then goes back to the next. After S001 p.95. */
const pace: Scene = {
  id: "pace", year: "1914", seconds: 7.8, even: true,
  plant: { pace: [...passed(upTo(1184, hall, floor, fit, answer, ride, away, next, more)), ...stretches([[7.4, 56]], HID, 0.4).slice(1)] }, unseen: HID, dissolve: 0.5,
  camera: [[0, 248.6, 1.8, -145.4, 246.75, 1.2, -142.6, 46]],
  words: [{ at: 0.4, big: "", small: "Now the chain sets the pace.", secs: 3.7 }, { at: 4.3, big: "", small: "\u201cThe chain system you have is a slave driver.\u201d", secs: 3.6, as: "quote" }],
};
/** Row 13. One finished car turns before the eye and is driven out into the light. From the side of the door and not from the line on which all of them drive, or each goes into the one before it for the eye (D491, D507). The man who walks a car off the chain is not shown (D456). */
const LINE = [hall, floor, fit, answer, ride, away, next, more] as const;
const out: Scene = {
  id: "out", year: "1914", seconds: 10.2,
  plant: { pace: passed(upTo(1255.2, ...LINE, pace)) }, unseen: HID, dissolve: 0.7,
  camera: [[0, 240.75, 1.5, -181.25, 249.5, 1.4, -185, 46], [10.2, 241.4, 1.6, -181.3, 249.5, 1.4, -185.2, 48]],
  words: [{ at: 0.5, big: "$5 a day", small: "More than double the lowest pay. January 1914.", secs: 5.2 }, { at: 5.8, big: "", small: "Next morning: ten thousand men at the gate.", secs: 4 }],
};
/** Rows 14 and 15. And another, two minutes of the plant later, the same way from nearer. The last 18 s that pass unseen go slower, or a page with ten pictures a second finds the door empty (D491). It goes out into the light, and the picture goes dark while the wife has the last word; then where her words are from. */
const last: Scene = {
  id: "last", year: "1914", seconds: 12.4,
  plant: { pace: stretches([[0.3, upTo(1380.4, ...LINE, pace, out) - 18], [0.5, 18]], 0, 0.1) }, unseen: 0.8, dissolve: 0.5, dark: { at: 4.9, over: 2 },
  camera: [[0, 241.6, 1.25, -182, 250.5, 1.2, -185.6, 40], [7, 242, 1.3, -182.1, 250.5, 1.2, -185.6, 40]],
  words: [
    { at: 1.3, big: "", small: "\u201cThat $5 a day is a blessing, a bigger one than you know.", secs: 4.3, as: "quote" },
    { at: 5.6, big: "", small: "But oh, they earn it.\u201d", secs: 2.6, as: "quote" },
    { at: 8.3, big: "", small: "From a letter to Henry Ford by the wife of a final assembler, 23 January 1914. The Henry Ford.", secs: 4, as: "credit" },
  ],
};
export const SCENES: readonly Scene[] = [man, carry, frame, dash, motor, walk, tangle, row, push, chain, hall, floor, fit, answer, ride, away, next, more, pace, out, last];
const no = (id: string): number => SCENES.findIndex((q) => q.id === id);
/** The last scene that is moved on fixed beats: until he stands at the next car. */
export const LAST = no("tangle");
/** From his errand until he stands at the next car everybody is moved on fixed beats, or the way chosen for the visitor (way.ts) would hold on one machine and not on the next. What passes unseen goes in longer steps. They end where time begins to run fast: beats for life would be far too many there, and the picture stood for half a second. */
export const BEATS: readonly Stretch[] = ((c) => {
  const out: Stretch[] = []; for (let i = 0; i <= LAST; i++) for (let s = 0; s < (i === LAST ? SLOW : SCENES[i].seconds); s += 0.05) { const fast = i > no("carry") && c[i].at(s).rate > 3, l = out[out.length - 1]; if (!l || (l.step > 0.1) !== fast) { const from = +c[i].at(s).plant.toFixed(2); if (l) l.to = from; out.push({ from, to: Infinity, ...(fast ? { step: 0.5, state: 0.5 } : { step: 1 / 30, state: 0.1 }) }); } }
  out[out.length - 1].to = c[LAST].at(SLOW).plant; return out;
})(clocksOf(SCENES));

/** The ways are taken down for the same length of the plant's time in both years: in 1913 from when he leaves his car, in 1914 for as long, and in both until the hall empties. */
export const SPAN = ((c) => c[no("tangle")].at(tangle.empty!.at).plant - walk.lines!.record!)(clocksOf(SCENES));
answer.beside!.span = SPAN;
