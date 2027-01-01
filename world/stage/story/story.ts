// Plays the scenes of the guided story one after the other (scene.ts, scenes.ts). It moves with the time of whoever looks, before each picture is made; the page
// (main.ts) asks it where the plant's clock stands, where the eye is and what of the picture is shown.
import type { ShotId } from "../magneto/wheel";
import type { ManPose, StageFrame, Year } from "../contract";
import { overlay } from "../core/overlay";
import { FINEST } from "../core/ride";
import { Beats, type Stretch } from "../core/beat";
import type { Takes } from "../core/reel";
import { wayFrom } from "./knot";
import { span as walkedFor, ways14 } from "./ways14";
import { Clock, Shots, along, towards, type Pose, type Scene } from "./scene";

export interface StoryHand {
  /** Keeps the picture shown last; then the share of the new one; then done with it. */
  hold(): void; reveal(amount: number): void; release(): void;
  /** Shows the year of this scene, with its plant at this second. No picture is made until it is there. */
  place(s: Scene, plant: number): void;
  /** Into the room of the magnet wheels, to the year of this scene, or (null) back to the hall, to be followed by place(). At once. */
  room(s: Scene | null): void; /** The room is there, with everything its first pictures need. */ ready(): boolean;
  words(big: string, small: string, seconds: number, own?: string, as?: string, come?: readonly [number, number], under?: readonly string[], also?: readonly [number, string], foot?: readonly [number, string]): void;
  /** Keeps the empty floor as it is shown now. */ keep(): void; /** It is kept. */ kept(): boolean;
  /** Both years beside each other: how far the present one is open (0: half the window), how clearly the years, what is said of both and what is said of each are read; null: over. */
  beside(b: { open: number; years: number; same: number; one: number; two: number; text: readonly [same: string, one: string, when1: string, two: string, when2: string] } | null): void;
  /** The eye is somewhere else from one picture to the next. */
  cut(): void;
  /** The plant's time runs faster than life, or no longer. */
  fast(on: boolean): void;
  /** How dark the picture is, 0 to 1. */
  dark(amount: number): void;
  /** `inside`: it ends in the room, and he stays there. */
  over(finished: boolean, inside: boolean, shot?: ShotId): void;
}
/** Faster than this the sign is shown. From LAPSE on men and cars are shown as in a film made of single photographs: each picture of them is clear and stands for STEP seconds, while the ways on the floor go on growing (D453). Choices. */
const FAST = 1.6, LAPSE = 14, STEP = 0.5;
/** Of the men, cars and trucks in photograph `k` only those that are in at least two running at the same place (within SAME m: he goes round his car), that is for a second or more. The photographs lie half a minute of the plant apart: who only walks
 *  through stood in one of them and nowhere in the next, he and his shadow on the sunlit floor, on and off (F222). A long exposure keeps no trace of him either; his way is the line on the floor. At the first ones, where nothing is known yet of what follows: those who do not walk. */
const SAME = 2.5, SOFT = 0.17;
export function stays(P: readonly StageFrame[], k: number): StageFrame {
  const keep = <T extends { id: string | number; x: number; z: number }>(of: (f: StageFrame) => readonly T[], rests: (q: T) => boolean): T[] => {
    const at = P.map((f) => new Map(of(f).map((q) => [q.id, q]))); return of(P[k]).filter((q) => { let n = 1; for (const d of [-1, 1]) for (let i = k + d; i >= 0 && i < P.length; i += d) { const w = at[i].get(q.id); if (!w || Math.hypot(w.x - q.x, w.z - q.z) > SAME) break; n++; } return P.length < 2 ? rests(q) : n > 1; });
  };
  return { ...P[k], men: keep((f) => f.men, (m) => m.speed < 0.2), cars: keep((f) => f.cars, (c) => c.rolled === 0), trucks: keep((f) => f.trucks, (q) => q.rolled === 0) };
}
/** Between two places of one year that are less than BRIEF seconds of the plant apart the picture changes in CUT seconds (D525): a cut, just long enough for the light to settle unseen. The dissolves of a quarter to half a second laid a picture that stood still over men who moved, at every one of them. Longer leaps of time keep their dissolve: it says that time passes. Choices. */
const BRIEF = 60, CUT = 0.08; // and it is a cut: what was seen stands for one or two pictures more, until the new one has settled behind it, and the two are never mixed (D610)
export const seamOf = (scenes: readonly Scene[], clocks: readonly Clock[], i: number): number => { const q = scenes[i], d = q.dissolve ?? CUT; return lasts(scenes, i) && clocks[i].at(q.unseen!).plant - clocks[i].at(0).plant < BRIEF ? Math.min(CUT, d) : d; };
/** Whoever passes the resting eye nearer than this (m) while time runs fast is left out: for half a second he would be a wall of cloth. */
const NEAR = 1.15;
/** So far below the floor (m) lies the man who keeps the crowd ready on the graphics chip. */
const DEEP = 4;
/** So much of the floor is seen across at least, as a share of the height of the picture in a window of 16:9: what the ways need (`wide`). */
const ACROSS = 0.77;
/** So many times as wide as in the free walk are the lines of the story. */
const BOLD = 1.6;
/** How bright the lines of all others are beside the hero's. The same in both years. */
export const OTHERS = 0.5;
/** And where both years stand side by side: there it is the many that count. */
export const MANY = 0.85;
/** Slow at the beginning only: the lines are seen to begin. */
const soft2 = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * (0.35 + 0.65 * q) ; };
const soft = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); };

/** The clocks of all scenes: one that names no second of the plant goes on where the one before it of the same year ends (D652: 1913 and 1914 by turns); the room has a plant of its own. */
export function clocksOf(scenes: readonly Scene[]): Clock[] {
  const end: Partial<Record<Year, number>> = {}; return scenes.map((q) => { const c = q.plant.shots ? new Shots(q.plant.shots.each, q.plant.shots.at) : new Clock(q.plant.from ?? end[q.year] ?? 0, q.plant.pace); if (!q.room) end[q.year] = c.at(q.seconds).plant; return c; });
}

/** Does the scene before go on over the unseen beginning of this one (D523)? The picture used to stand still there for a quarter to half a second at every cut, which was seen as a hitch. Not where the floor before was empty, or another year. */
export function lasts(scenes: readonly Scene[], i: number): boolean { const q = scenes[i], w = scenes[i - 1]; return !!q?.unseen && !!w && !w.room && !w.aside && !q.aside && w.year === q.year && !w.empty && !w.fill; }
/** Pictures of even length may add up to a hair less than the cut: that is the cut, or one picture lay between two hours, with the cars of the one and the men of the other (s). */
const HAIR = 1e-6;
/** What is shown of the plant at second s of scene i: its own clock; but while the scene before goes on, that one's, as fast as it ended. */
export function shownAt(scenes: readonly Scene[], clocks: readonly Clock[], i: number, s: number): { plant: number; rate: number } {
  const q = scenes[i]; if (!lasts(scenes, i) || s >= q.unseen! - HAIR) return clocks[i].at(s);
  const e = clocks[i - 1].at(scenes[i - 1].seconds); return { plant: Math.min(e.plant + e.rate * s, clocks[i].at(q.unseen!).plant), rate: e.rate };
}
/** Over a gap of so many ms no ways are taken down any more. */
const LONG = 600_000;
/** Before a photograph everybody goes in steps of SHORT for the last LEAD seconds of the plant, so that he stands in it as he would if nothing had been passed over; the photograph itself is two plates HAIR2 apart, for the page blends between two. */
const LEAD = 8, SHORT = 0.5, HAIR2 = 0.02;
/** What of a year's plant is to be filmed for the story (core/reel.ts), thirty plates for each of its seconds. As long as there are fixed beats every one of them is a step, and nothing else: the ways of the men stay as they were. */
export function takesOf(scenes: readonly Scene[], year: Year, origin: number, beats: readonly Stretch[] | null): Takes {
  const C = clocksOf(scenes), FPS = 30, T: number[] = [], out = { t: [] as number[], rate: [] as number[], finest: [] as number[], seen: [] as number[], told: [] as number[] }; let sum = 0; for (const q of scenes) { T.push(sum); sum += q.seconds; }
  const B = beats && new Beats(beats, origin), end = B ? B.end : -Infinity, shown: { p: number; rate: number; told: number; cut: boolean; long: boolean; photo?: boolean }[] = [];
  scenes.forEach((q, i) => {
    if (q.year !== year || q.room) return; const P = q.plant.shots; if (P) { P.at.forEach((p, k) => { for (const h of [0, HAIR2]) shown.push({ p: origin + (p + h) * 1000, rate: 1, told: T[i] + k * P.each, cut: h === 0, long: true, photo: true }); }); return; }
    const u = lasts(scenes, i) ? q.unseen! : 0, S = [0, ...(u ? [u - 2 * HAIR, u] : []), q.seconds]; for (let k = 1; k < q.seconds * FPS; k++) S.push(k / FPS); S.sort((a, b) => a - b);
    for (const s of S) { const p = shownAt(scenes, C, i, s); shown.push({ p: origin + p.plant * 1000, rate: Math.max(0.02, p.rate), told: T[i] + s, cut: (u > 0 && s === u) || (!u && !!q.unseen && s > 0 && s <= q.unseen), long: !!q.hour }); }
  });
  const put = (t: number, rate: number, told: number, seen: boolean, long = false): void => { const n = out.t.length; if (n && t <= out.t[n - 1] + 0.05) { if (seen) out.seen[n - 1] = 1; return; } out.t.push(t); out.rate.push(rate); out.finest.push(Math.max(FINEST, rate * 0.02)); out.told.push(told); out.seen.push(seen ? 1 : long ? 2 : 0); };
  put(shown[0].p, shown[0].rate, shown[0].told, true);
  if (B) for (let t = B.after(shown[0].p, "step"), k = 0; ; t = B.after(t, "step")) { while (k < shown.length - 1 && shown[k].p < t) k++; const before = B.after(t, "step") - t; put(t, shown[k].rate, shown[k].told, !shown[k].cut || t > shown[k].p - before || t - (shown[k - 1]?.p ?? t) < before * 1.01); if (t >= end - 0.01) break; }
  // passed over: on the way there everybody goes in steps of half a second, seen by nobody
  let was = Math.max(end, shown[0].p); for (const q of shown) { if (q.p <= was) continue; if (q.cut && q.photo) { for (let t = was; ; ) { const left = q.p - t; t += left > LEAD * 1000 + 2000 ? 2000 : SHORT * 1000; if (t >= q.p - 50) break; put(t, t < q.p - LEAD * 1000 ? 60 : 4, q.told, false, true); } } else if (q.cut) for (let t = was + 2000, long = q.long && q.p - was > LONG; t < q.p - 50; t += 2000) put(t, 60, q.told, false, long); put(q.p, q.rate, q.told, true); was = q.p; }
  return { t: Float64Array.from(out.t), rate: Float32Array.from(out.rate), finest: Float32Array.from(out.finest), seen: Uint8Array.from(out.seen), told: Float32Array.from(out.told), beats: beats && { stretches: beats, origin } };
}

/** So much of the plant (s) lies between two photographs of other minutes: then nothing of the picture before is carried over. */
const LEAPT = 20;
export class Story {
  /** Scene, seconds in it, seconds since the beginning. */
  i = -1; s = 0; t = 0;
  readonly clocks: Clock[];
  private gone = false; private said = 0; private through: { from: number; over: number } | null = null; private filled = false; private emptied = false; private recorded = false; private nearer = false;
  /** Where the eye was in the picture before, and when this scene began; the plant's second at which this year began, and how long it has been seen since. */
  private last: { at: Pose; fov: number } | null = null; private entry: { at: Pose; fov: number } | null = null; private seen = { from: 0, s: 0 };
  constructor(readonly scenes: readonly Scene[], private readonly hand: StoryHand) { this.clocks = clocksOf(scenes); }
  get running(): boolean { return this.i >= 0; }
  get scene(): Scene { return this.scenes[this.i]; }
  /** Number of the scene that comes next: the room is passed over while it is not ready, or nobody could go on. */
  private get after(): number { let n = this.i + 1; if (!this.scene.room) while (this.scenes[n]?.room && !this.hand.ready()) n++; return n; }
  get next(): Scene | null { return this.scenes[this.after] ?? null; }
  /** Seconds for which the picture goes on standing still: the hall is empty, nothing moves in it, and the room comes next. There what takes long can be done unseen. */
  get standing(): number { const q = this.running ? this.scene : null, e = q?.empty; return q && e && this.gone && this.scenes[this.i + 1]?.room && this.s > e.at + e.over + 0.05 ? q.seconds - this.s : 0; }
  /** The room is shown, not the hall. */
  get inRoom(): boolean { return this.running && this.scene.room !== undefined; }
  /** The picture is that of this scene, no longer of the one before. */ private turned = true;
  /** Both years are in the picture. */
  private two = false; private kept = false;
  /** Shape of the window. */
  aspect = 16 / 9;
  /** Year in which the hall was shown last; the scene before was in the room; the room has been shown. */
  private hall: Year | null = null; private back = false; private told = false;
  get plant(): number { return shownAt(this.scenes, this.clocks, this.i, this.s).plant; }
  get rate(): number { return shownAt(this.scenes, this.clocks, this.i, this.s).rate; }
  /** The scene before, while it goes on over the beginning of this one (D523); second of it. */
  private get tail(): Scene | null { return this.running && lasts(this.scenes, this.i) && this.s < this.scene.unseen! - HAIR ? this.scenes[this.i - 1] : null; }
  private get at(): { q: Scene; s: number } { const t = this.tail; return t ? { q: t, s: t.seconds + this.s } : { q: this.scene, s: this.s }; }
  /** Whose picture is shown, and which second of it: the scene before, while it goes on over the beginning of this one. His drawn face (D630) ended with its own scene, and the man of the hall stood there for three pictures (D660). */
  get showing(): { id: string; s: number } { const { q, s } = this.at; return { id: q.id, s }; }
  /** Year and second of the plant that the next picture wants, so many seconds from now; null: the room, or the end. */
  soon(dt: number): { year: Year; plant: number } | null { if (!this.running) return null; let i = this.i, s = this.s + dt; if (s >= this.scene.seconds) { i = this.after; s = 0; } const q = this.scenes[i]; return !q || q.room ? null : { year: q.year, plant: shownAt(this.scenes, this.clocks, i, s).plant }; }
  /** The visitor walks. */
  get walks(): boolean { return this.running && this.at.q.camera === null; }
  /** The plant goes on behind the picture that stands. */
  get unseen(): boolean { return this.running && this.s < (this.scene.unseen ?? 0) && !this.tail; }
  /** The visitor has walked with his own keys: only then his way is drawn and named (D378). */
  own = false;
  /** Longest step of the choreography (s of the plant): the faster time runs, the longer, so that a picture takes one or two of them and never ten. */
  get finest(): number { return Math.max(FINEST, this.rate * 0.02); }
  /** Seconds by which hands, which always keep the pace of life, are behind the plant's clock; below nought while the plant is at rest. */
  get behind(): number { return this.plant - this.seen.from - this.seen.s; }
  /** For the sound: seconds until the chains take hold, nought from then on (contract.ts). */
  get slack(): number | undefined {
    if (this.scene.jolt !== undefined) return Math.max(0, this.scene.jolt - this.s); let wait = this.scene.seconds - this.s;
    if (this.scenes.slice(0, this.i).some((q) => q.year === this.scene.year && q.jolt !== undefined)) return 0;
    for (const q of this.scenes.slice(this.i + 1)) { if (q.year !== this.scene.year) break; if (q.jolt !== undefined) return wait + q.jolt; wait += q.seconds; } return undefined;
  }

  start(at = 0): void { this.t = 0; this.idle = null; this.own = false; overlay.window = 3600; overlay.shown = overlay.uDusk.value = 0; overlay.on = false; overlay.kept = overlay.till = null; overlay.cars = false; overlay.builders = true; this.two = false; this.last = this.hall = null; this.told = false; this.go(at); }
  stop(finished = false): void {
    if (!this.running) return;
    const inside = this.inRoom, shot = this.running ? this.scene.room : undefined; this.i = -1; Object.assign(overlay, { on: false, shown: 0, window: 600, cars: true, builders: false, kept: null, till: null, you: null }); if (this.two) this.hand.beside(null); this.two = false; overlay.uShown.value = overlay.uDusk.value = overlay.uOne.value = overlay.uKnotOn.value = 0; overlay.uWays.value = -1; overlay.uBold.value = overlay.uLight.value = 1;
    this.hand.release(); this.hand.dark(0); this.hand.fast(false); this.hand.over(finished, inside, shot);
  }
  private go(i: number): void {
    const was = this.running ? this.scene : null; this.i = i; this.s = 0; this.said = 0; this.emptied = this.filled = this.recorded = this.kept = this.nearer = false; const q = this.scene, from = this.plant; this.gone = !!q.fill && !q.empty; this.entry = this.last;
    this.turned = !this.tail; if (!this.turned) { this.through = null; this.hand.release(); } else if (was && q.dissolve) { this.hand.hold(); this.through = { from: q.unseen ?? 0, over: q.dissolve }; if (!q.join && was.year === q.year) this.hand.cut(); } else { this.through = null; this.hand.release(); }
    if (was?.dark && !q.dark) this.hand.dark(0); if (was?.aside) this.hand.cut(); // the hall is seen again: nothing of the picture it had before
    this.back = !!was?.room; if (q.room) { this.told = true; return this.hand.room(q); } if (was?.room) this.hand.room(null);
    if (this.two) this.hand.beside(null); this.two = !!q.beside && this.hand.kept();
    const y = this.hall; this.hall = q.year; if (y !== q.year) { overlay.kept = y && overlay.on && q.linesFade ? y : null; overlay.on = false; this.seen = { from, s: 0 }; }
    if (y !== q.year || q.plant.from !== undefined) this.hand.place(q, from);
  }
  /** Moves on; before the picture is made. */
  advance(dt: number): void {
    if (!this.running) return;
    this.t += dt; this.s += dt; this.seen.s += dt;
    if (this.s >= this.scene.seconds) { if (!this.next) return this.stop(true); this.go(this.after); }
    const q = this.scene;
    if (!this.turned && !this.tail) { this.turned = true; this.hand.hold(); this.hand.cut(); this.through = { from: q.unseen!, over: seamOf(this.scenes, this.clocks, this.i) }; }
    if (q.first && !this.nearer && this.s >= q.first.secs) { this.nearer = true; this.hand.hold(); this.hand.cut(); this.through = { from: this.s, over: 0.02 }; }
    if (q.empty && !this.emptied && this.s >= q.empty.at) { this.emptied = this.gone = true; this.hand.hold(); this.hand.cut(); this.through = { from: this.s, over: q.empty.over }; }
    if (q.fill && !this.filled && this.s >= q.fill.at) { this.filled = true; this.gone = false; this.hand.hold(); this.hand.cut(); this.through = { from: this.s, over: q.fill.over }; }
    // time runs as in life again while the men are still there: the last photograph goes over into them (D600)
    if (this.taken && q.empty && !this.emptied && this.rate <= 1.001 && !this.through) { this.taken = null; this.plates.length = 0; this.hand.hold(); this.hand.cut(); this.through = { from: this.s, over: 0.35 }; }
    if (this.through) { const a = (this.s - this.through.from) / this.through.over; if (a >= 1) { this.through = null; this.hand.release(); } else this.hand.reveal(this.through.over <= CUT ? +(a > 0.5) : soft(a)); }
    if (q.keep && !this.kept && this.gone && !this.through && this.s > (q.empty ? q.empty.at + q.empty.over + 0.2 : q.seconds - 0.5) /* the light has settled */) { this.kept = true; this.hand.keep(); }
    const w = this.two ? undefined : q.words?.[this.said]; if (w && this.s >= w.at) { this.said++; this.hand.words(w.big, (!this.told && w.alone) || w.small, w.secs, this.own ? w.own : undefined, w.place ? `${w.as} ${w.place}` : w.as, w.come, w.under, w.also, w.foot); }
    { const L = q.light, k = L ? L.filter((x) => x[0] <= this.s).length - 1 : -1, a = L?.[Math.max(0, k)], b = L?.[k + 1]; overlay.uLight.value = !a ? 1 : !b || k < 0 ? a[1] : a[1] + (b[1] - a[1]) * soft((this.s - a[0]) / (b[0] - a[0])); }
    if (this.two) this.both(q.beside!); this.light(dt); if (q.dark) this.hand.dark(soft((this.s - q.dark.at) / q.dark.over)); else if (q.dawn) this.hand.dark(1 - soft((this.s - q.dawn.at) / q.dawn.over));
    this.hand.fast(!!q.clock && !this.emptied || this.rate > FAST && q.jolt === undefined && !this.unseen && !q.beside /* its words say so */ && !q.aside && !(this.inRoom && this.s < (this.scene.dissolve ?? 1) / 2)); // not over the last picture of a slow scene (F198)
  }
  private both(b: NonNullable<Scene["beside"]>): void {
    const s = this.s, up = (at: number) => soft((s - at) / 0.6), gone = 1 - soft((s - (b.open.at - 0.5)) / 0.5);
    this.hand.beside({ open: soft((s - b.open.at) / b.open.over), years: up(0.4) * gone, same: up(b.same.at) * gone, one: up(b.says[0].at) * gone, two: up(b.says[1].at) * gone, text: [b.same.text, b.says[0].text, b.says[0].under, b.says[1].text, b.says[1].under] });
  }
  private light(dt: number): void {
    const K = this.running ? this.scene.knot : undefined; if (K) { overlay.knot ??= wayFrom(this.clocks[this.i].at(0).plant); overlay.uKnot.value = this.plant; overlay.uBold.value = K.bold[0] + (K.bold[1] - K.bold[0]) * Math.min(1, this.s / K.over); } overlay.uKnotOn.value = K ? 1 : 0;
    const two = this.running ? this.scene.beside : undefined; overlay.till = two ? two.span * soft2((this.s - two.grow[0]) / two.grow[1]) : null;
    if (this.inRoom) { overlay.shown = overlay.uShown.value = 0; overlay.uDusk.value *= Math.exp(-dt * 4); return; } // the ways wait in the hall
    const flows = !!this.scene.empty && !this.scene.unseen; // one picture with the scene before, without a cut: the lines grow wider in it, not at a stroke
    const l = this.scene.lines, f = this.scene.linesFade, O = overlay, left = f ? 1 - soft((this.s - f.at) / f.over) : 1;
    if (l?.record !== undefined && !this.recorded && this.plant >= l.record) { this.recorded = true; O.begin({ one: this.hero, gang: [] }); O.uOne.value = 1; O.uBold.value = BOLD; O.uPart[0].value = 1; O.shown = 0; }
    if (O.kept) O.shown = left;
    else if (O.on && l) O.shown = Math.min(soft((this.s - l.show[0]) / l.show[1]), left);
    else if (!O.on) O.shown = 0; // the ways of the year before have gone with it
    if (O.kept && left === 0) O.kept = null;
    if (O.on) O.uPart[1].value = O.uPart[2].value = l?.others ? (two ? MANY : OTHERS) * soft((this.s - l.others[0]) / l.others[1]) : 0;
    if (O.on) { const to = l?.bold ?? BOLD; O.uBold.value += (to - O.uBold.value) * (flows ? 1 - Math.exp(-dt * 1.5) : 1); O.uGlow.value += ((l?.glow ?? 1) - O.uGlow.value) * (flows ? 1 - Math.exp(-dt * 1.5) : 1); } const n = this.next;
    // lines lie over a held picture, not in it: they go before a jump of the eye and come with the new place
    const seam = this.scene.unseen ? soft((this.s - this.scene.unseen) / (this.scene.dissolve ?? 1)) : this.back ? soft(this.s / (this.scene.dissolve ?? 1)) : 1, last = n?.unseen || n?.room ? soft((this.scene.seconds - this.s) / 0.4) : 1;
    O.uShown.value = O.shown * Math.min(seam, last); const d = O.kept ? left * (l?.dusk ?? 1) : O.shown * (l?.dusk ?? 0); O.uDusk.value += (d - O.uDusk.value) * (1 - Math.exp(-dt * 3));
    const w = this.scene.walked, grown = w ? (this.s - w[0]) / w[1] : -1; if (w && grown >= 0) { O.ways ??= ways14(); O.uWays.value = walkedFor * Math.min(1, grown); O.uShown.value = O.uOne.value = O.uPart[0].value = 1; O.uPart[1].value = O.uPart[2].value = OTHERS; O.uBold.value = l?.bold ?? BOLD; O.uGlow.value = l?.glow ?? 1; O.uDusk.value = (l?.dusk ?? 0) * soft(grown); } else { O.uWays.value = -1; if (!O.on) O.uGlow.value = 1; /* the knot of his day has its own light (D641) */ }
  }
  /** Number of the man of this year; set by the page's scenes (scenes.ts). */
  heroes: Partial<Record<Year, string>> = {};
  get hero(): string { return this.heroes[this.scene.year] ?? ""; }
  private broad(v: { at: Pose; fov: number }): { at: Pose; fov: number } { return this.at.q.wide && this.aspect < ACROSS ? { at: v.at, fov: (Math.atan((Math.tan((v.fov * Math.PI) / 360) * ACROSS) / this.aspect) * 360) / Math.PI } : v; }
  /** The men for the lines on the floor: everybody, seen or not, for the ways are taken down in the hall and not in the picture (D476). Over the emptied hall of 1913 nobody walks on. */
  ways(f: StageFrame, seen: StageFrame): StageFrame { return this.gone && !this.scene.beside ? seen : f; }
  /** The eye, for the picture that is about to be made; null: the visitor walks. `now`: where it is. */
  pose(f: StageFrame, now?: { at: Pose; fov: number }): { at: Pose; fov: number } | null {
    const { q, s } = this.at, c = q.first && s < q.first.secs ? [q.first.eye] : q.camera; if (!c) { if (now) this.last = now; return null; }
    const v = typeof c === "function" ? null : along(c, s), to = v ? { at: towards(v.slice(0, 3), v.slice(3, 6)), fov: v[6] } : (c as (s: number, f: StageFrame) => { at: Pose; fov: number })(s, f), j = this.scene.join, e = this.entry;
    if (j && e && this.s < j) { const k = soft(this.s / j), m = (a: number, b: number) => a + (b - a) * k, turn = (a: number, b: number) => a + (((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) * k; return (this.last = { at: [m(e.at[0], to.at[0]), m(e.at[1], to.at[1]), m(e.at[2], to.at[2]), turn(e.at[3], to.at[3]), m(e.at[4], to.at[4])], fov: m(e.fov, to.fov) }); }
    return (this.last = this.broad(to));
  }
  /** While the hall is empty one man lies far below its floor, in the middle of the picture, where nobody can see him: for the men only. When nothing of theirs had been drawn for five seconds the picture in
   *  which all of them came back stood for 80 ms and more in 16 of 42 cases, with him in 1 of 26 (D429). `f`: before view(). */
  below(f: StageFrame): ManPose | null {
    const e = this.last?.at, m = f.men[0]; if (!this.running || !this.gone || !e || !m || e[4] > -0.05) return null;
    const far = (e[1] + DEEP) / Math.tan(-e[4]); return { id: "w9999", x: e[0] - Math.sin(e[3]) * far, y: -DEEP, z: e[2] - Math.cos(e[3]) * far, heading: 0, speed: 0, action: "wait", reach: "waist", op: null, progress: -1, target: null, carrying: null };
  }
  private photo = -1; private still_ = 0; /** The picture made now is the first of another photograph (D620). */ turns = false;
  /** Those who wait do it on a clock of their own once there are photographs: how a man waits is no fact of the simulation (men/waits.ts), and by the plant's clock he would stand otherwise in every one of them (ms, added to the story's). */
  private idle: number | null = null;
  private taken: { f: StageFrame; at: number; n: number } | null = null; private plates: StageFrame[] = [];
  /** The light goes over from one single photograph to the next in about three times so long (s, a time constant; pipeline, `shutter`); 0: no photographs are shown. */
  get soft(): number { return this.taken ? SOFT : 0; }
  /** The picture of men and cars that stands now, while time runs very fast; null: they go with the clock. `done`: they were drawn twice as they are, so nothing of them moves any more and there is nothing to do. `f`: from view().
   *  Once begun it goes on until the hall is emptied, or whoever was left out would come back for a moment. */
  still(f: StageFrame): { f: StageFrame; done: boolean } | null {
    const shots = this.running && !this.tail ? this.clocks[this.i] : null; this.turns = false;
    if (shots instanceof Shots && !this.gone) { const no = shots.no(this.s), n = this.photo === no ? ++this.still_ : (this.still_ = 0); this.turns = n === 0 && (this.photo < 0 || Math.abs(shots.shots[no] - shots.shots[this.photo]) > LEAPT); this.photo = no; return { f: { ...f, speed: 1, dt: n ? 1e-3 : 2.5, anew: n === 0 }, done: n > 1 }; } this.photo = -1;
    if (!this.running || this.gone || this.inRoom || this.unseen || this.at.q.even || !this.at.q.camera || (this.rate < LAPSE && !(this.taken && this.scene.empty))) { this.taken = null; this.plates.length = 0; return null; }
    if (!this.taken || this.t - this.taken.at >= STEP - 1e-6) {
      this.plates.push({ ...f, men: f.men.map((m) => ({ ...m, handling: m.handling && { ...m.handling }, target: m.target && [...m.target] })), cars: f.cars.map((c) => ({ ...c })), trucks: f.trucks.map((q) => ({ ...q })), piles: f.piles.map((q) => ({ ...q })) }); if (this.plates.length > 3) this.plates.shift();
      const p = stays(this.plates, Math.max(0, this.plates.length - 2)); this.taken = { f: { ...p, dt: 2.5 / f.speed }, at: this.taken && this.t - this.taken.at < 2 * STEP ? this.taken.at + STEP : this.t, n: 0 };
    } else if (this.taken.n === 1) this.taken.f = { ...this.taken.f, dt: 1e-3 };
    return { f: this.taken.f, done: this.taken.n++ > 1 };
  }
  /** Hour by the clock in the picture (Scene.hour); null: the morning of the hall. */
  get hour(): number | null { if (!this.running) return null; const { q, s } = this.at; return q.hour ? q.hour(s) : null; }
  /** What the small clock shows; null: seconds and minutes of the plant. */
  get dial(): number | null { return this.running && this.at.q.watch ? null : this.hour; }
  /** Hours that pass in this second of the picture. */
  get hurry(): number { if (!this.running) return 0; const { q, s } = this.at; return q.hour ? (q.hour(s + 0.05) - q.hour(s)) / 0.05 : 0; }
  /** For the sound: where the story is. */
  get telling(): StageFrame["told"] { return this.running ? { scene: this.scene.id, s: this.s, rate: this.s < (this.scene.unseen ?? 0) ? 0 : this.rate, hero: this.hero } : undefined; }
  /** What of the plant is shown. */
  view(f: StageFrame): StageFrame {
    if (this.scene.aside) this.idle = null; else if (this.scene.plant.shots) this.idle ??= f.t - this.t * 1000; if (this.idle !== null) f = { ...f, idle: this.idle + this.t * 1000 };
    const W = this.scene.without; if (W && this.s < W.till) f = { ...f, men: f.men.filter((m) => !W.ids.includes(m.id)), trucks: f.trucks.filter((t) => !W.ids.includes(t.id)) };
    const slack = this.slack, h = f.men.find((m) => m.id === this.hero)?.handling, told = { ...this.telling!, hand: h ? h.phase : undefined }, g = slack === undefined ? { ...f, told } : { ...f, slack, told }, e = this.last?.at; if (!this.gone) return e && this.at.q.camera && this.rate > FAST && !this.unseen ? { ...g, men: g.men.filter((m) => Math.hypot(m.x - e[0], m.z - e[2]) > NEAR || e[1] > 2.2) } : g;
    return { ...g, men: [], cars: [], trucks: [], piles: [], events: [], bare: true };
  }
}
export const yearsOf = (scenes: readonly Scene[]): Year[] => [...new Set(scenes.map((s) => s.year))];
