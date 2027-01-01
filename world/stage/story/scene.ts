// What a scene of the guided story is (D360, D361). A scene is data: where the eye goes, which moment of the plant is seen and how fast its clock runs,
// where paths of light grow, what little is said, and what the visitor may do. The player (story.ts) puts scenes one after the other. The plant is the
// simulation's: a scene chooses a moment and a pace, never a time, a crew, an order or a place.
import type { StageFrame, Year } from "../contract";
import type { ShotId } from "../magneto/wheel";
import type { AsideId } from "./aside";

export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
/** Seconds into the scene; where the eye is and what it looks at (m, in the room); height of the picture (degrees). Between marks it goes without a jump in speed, and rests where two are the same. */
export type Mark = readonly [s: number, x: number, y: number, z: number, toX: number, toY: number, toZ: number, fov: number];
/** Seconds into the scene, and how many times as fast as life the plant runs there; in between it gathers and loses speed evenly. 0: the plant is at rest. */
export type Pace = readonly [s: number, rate: number];

export interface Words { at: number; big: string; small: string; secs: number; own?: string; /** Said instead when the room before it could not be shown. */ alone?: string; /** The words of the worker's wife: always shown, set apart as a quotation at the foot of the picture. Or the source at the end, small, in the middle of the dark (D501). */ as?: "quote" | "credit" | /** a sentence of another letter, large, in the middle over a picture that goes soft behind it; `under[0]`: whose it is (D571) */ "notice" | /** two figures, "one|other", the way from one to the other; `come`: seconds after `at` at which each is there (D564) */ "figures" | /** one figure, "number|unit", very large in the middle of the picture, which goes darker behind it; `under[0]`: its year, above it; `small`: what it is (D652) */ "figure"; come?: readonly [one: number, other: number]; /** Small under each figure: its year. Or under a notice. */ under?: readonly string[]; /** Said under both figures, so many seconds after `at` (D570). */ also?: readonly [after: number, text: string]; /** Said small at the foot of a picture with a figure, so many seconds after `at` (D675). */ foot?: readonly [after: number, text: string]; /** Where a quotation stands, when the foot of the picture is wanted otherwise: quite at the edge, or to the right. */ place?: "foot" | "right" | /** over the ceiling */ "head" }
/** A figure of one year, and small under it when; from this second on. */
export interface Said { at: number; text: string; under: string }
export interface Scene {
  id: string;
  year: Year;
  /** Length (s). */
  seconds: number;
  /** From which second of the plant on (after its opening state; without: from where the scene before has left it, so that nothing is left out), and how fast. `lead`: how the choreography gets there (simhost.ts, seek). */
  plant: { from?: number; pace: readonly Pace[]; lead?: [secs: number, step: number]; /** Instead of a pace: single photographs of the plant, each for `each` seconds, at these seconds of it (D620). Whoever is in one stands as he does at that second. */ shots?: { each: number; at: readonly number[] } };
  /** The way of the eye; or a function of the picture, to go along with somebody; or null: the visitor walks, from where he is, by himself or led along with the hero (walk.ts). He may always turn his head. Left out: `room`. */
  camera?: readonly Mark[] | ((s: number, f: StageFrame) => { at: Pose; fov: number }) | null;
  /** Another eye for the first `secs` seconds, locked; then a hard cut to `camera`, at the same moment: the plant goes on without a gap (D548). */
  first?: { secs: number; eye: Mark };
  /** This scene is not in the hall but in the room of the flywheel magneto line: picture, eye and clock are those of magneto/wheel.ts. The hall stays as it was left; what is written about lines, men and cars does not apply. Left out when the room is not ready (D449). */
  room?: ShotId;
  /** This scene is in a place of its own that makes its whole picture itself (aside.ts). While that is not there the scene is shown as the rest of it says. */
  aside?: AsideId;
  /** Pieces of the aside: from which second of the scene on, which second of the aside is shown. One piece without a cut if left out. */
  pieces?: readonly (readonly [at: number, from: number])[];
  /** The first so many seconds the eye goes over from where it was into its way. */
  join?: number;
  /** Seconds in which this scene comes through the one before; without: a cut. */
  dissolve?: number;
  /** So long (s) at its beginning the picture before stands still while the plant goes on unseen: a way is cut short, but nobody jumps and every line on the floor is walked. Then the dissolve begins (D377). */
  unseen?: number;
  /** Men, cars and parts go, and only the hall and the paths of light stay: when, and in how long. */
  empty?: { at: number; over: number };
  /** Men, cars and parts come: when, and in how long. Until then the hall is empty, from the beginning of the scene or from `empty` on. */
  fill?: { at: number; over: number };
  /** Paths of light, always of everybody. `record`: from this second of the plant on they are taken down, seen or not. When they come (from `show[0]` on, in `show[1]` seconds); when those of the others join the hero's and the visitor's own; how dim the hall goes (0..1). `bold`: so many times as wide as in the free walk. */
  lines?: { bold?: number; /** So many times as bright. */ glow?: number; record?: number; show: readonly [at: number, over: number]; others?: readonly [at: number, over: number]; dusk: number };
  /** The way of our man alone, scored into the floor over and over, from the beginning of this scene to the second of the plant that is shown (D641); how wide (as `lines.bold`), at first and after `over` seconds. */
  knot?: { bold: readonly [number, number]; over: number };
  /** The ways of the men of 1914 up to this moment, drawn over the picture, from `at` on in `over` seconds: over as long a time of the plant as those of 1913 before (ways14.ts, D670). Width, light and dusk: as `lines`. */
  /** Left out of the picture until this second of the scene: a hand truck of 1913 and the men at it, where the timetable of the trucks leads it through a car (D676). */ without?: { ids: readonly string[]; till: number }; walked?: readonly [at: number, over: number];
  /** When they go again. Those of the year before stay until then on the floor of the next. */
  linesFade?: { at: number; over: number };
  /** Both years side by side (D476): the empty floor of 1913 as it was kept at the end of the scene that says `keep`, and the present one, from the same eye. The lines of both grow at one clock, from their first second to `span` seconds of the plant later, from `grow[0]` on, in `grow[1]` seconds. `says`: the figure of each half, `same`: what both mean, once under them; from `open` on 1914 takes the whole window. Where no picture could be kept: the lines of this year only, with `words`. */
  beside?: { grow: readonly [at: number, over: number]; span: number; same: { at: number; text: string }; says: readonly [Said, Said]; open: { at: number; over: number } };
  /** The empty hall of this scene is kept for `beside`. */
  keep?: boolean;
  /** In a window higher than wide the picture is made wider, so that as much of the floor is seen across as is needed. */
  wide?: boolean;
  /** One short sentence at a time. `own`: added when the visitor has walked by himself, in the colour of his line. */
  words?: readonly Words[];
  /** The words stand at the foot of the picture: above, they would lie over a face. */
  low?: boolean;
  /** The picture goes dark, and the story ends in the dark: from when, and in how long (D406). */
  dark?: { at: number; over: number };
  /** How bright the picture is at these seconds (1: as the eye has it), smoothly from one to the next; the lines on the floor keep their own light. For a hall in which the light goes out and comes up again on another year: so nobody is seen through anybody (D600). Also in a place of its own. */
  light?: readonly (readonly [s: number, much: number])[];
  /** It begins in the dark; the picture comes: from when, and in how long. */
  dawn?: { at: number; over: number };
  /** However fast time runs, men and cars go evenly and are not shown as single photographs (D453): for a picture in which one car is followed. */
  even?: boolean;
  /** The small clock is in the picture as long as this scene, and shows how time runs. */
  clock?: boolean;
  /** Another hour than the hall's morning: the hour by the clock at second s of the scene (hall/hours.ts). The small clock then shows it as a clock does. */
  hour?: (s: number) => number;
  /** And yet the small clock is a stopwatch, as over 1913: its long hand goes round once in a minute of the plant (D661). */
  watch?: boolean;
  /** 1914: when the chains take hold (s); until then the line is at rest, and so is its sound. */
  jolt?: number;
}

/** The plant's time as a function of the scene's. */
export class Clock {
  private readonly at0: number[] = [];
  constructor(private readonly from: number, private readonly keys: readonly Pace[]) { let p = from; keys.forEach(([s, r], i) => { this.at0.push(p); const n = keys[i + 1]; if (n) p += (n[0] - s) * (r + n[1]) / 2; }); }
  at(s: number): { plant: number; rate: number } {
    const K = this.keys; let i = 0; while (i < K.length - 1 && K[i + 1][0] <= s) i++;
    const [a, r] = K[i], n = K[i + 1], t = Math.max(0, s - a); if (!n) return { plant: this.at0[i] + r * t, rate: r };
    const now = r + ((n[1] - r) * t) / (n[0] - a); return { plant: this.at0[i] + (t * (r + now)) / 2, rate: now };
  }
}

/** The clock of single photographs: it stands while one is shown. Its pace is the mean of the scene. */
export class Shots extends Clock {
  constructor(readonly each: number, readonly shots: readonly number[]) { super(shots[0], [[0, 0]]); }
  /** Number of the photograph that is shown at second s. */
  no(s: number): number { return Math.max(0, Math.min(this.shots.length - 1, Math.floor(s / this.each + 1e-6))); }
  override at(s: number): { plant: number; rate: number } { const A = this.shots; return { plant: A[this.no(s)], rate: (A[A.length - 1] - A[0]) / (A.length * this.each) }; }
}

/** Values at `s` between marks, without a jump in speed and never past a mark (Fritsch and Carlson). */
export function along(K: readonly (readonly number[])[], s: number): number[] {
  if (K.length === 1) return K[0].slice(1);
  const t = Math.max(K[0][0], Math.min(K[K.length - 1][0], s)); let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, d = (m: number, c: number) => (K[m + 1][c] - K[m][c]) / (K[m + 1][0] - K[m][0]);
  const slope = (j: number, c: number) => { if (j === 0 || j === K.length - 1) return 0; const a = d(j - 1, c), b = d(j, c); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  return K[i].slice(1).map((p, n) => { const c = n + 1; return (2 * u ** 3 - 3 * u * u + 1) * p + (u ** 3 - 2 * u * u + u) * h * slope(i, c) + (3 * u * u - 2 * u ** 3) * K[i + 1][c] + (u ** 3 - u * u) * h * slope(i + 1, c); });
}
export const towards = (e: readonly number[], a: readonly number[]): Pose => [e[0], e[1], e[2], Math.atan2(-(a[0] - e[0]), -(a[2] - e[2])), Math.atan2(a[1] - e[1], Math.hypot(a[0] - e[0], a[2] - e[2]))];
/** A pace made of stretches: so many seconds as in life, or so many seconds in which the plant goes on by so much (s), gathering and losing speed at both ends. `at`: seconds into the scene and pace at which it begins. */
export function stretches(list: readonly (number | readonly [seconds: number, on: number])[], at = 0, ramp = 0.5): Pace[] {
  const out: Pace[] = [[at, 1]]; let s = at;
  for (const q of list) { if (typeof q === "number") { s += q; out.push([s, 1]); continue; } const [T, D] = q, R = (D - ramp) / (T - ramp); out.push([s + ramp, R], [s + T - ramp, R], [s + T, 1]); s += T; }
  return out;
}
