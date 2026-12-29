// The sound of the guided story, directed (D495 to D497). The free walk sounds like the hall: whoever stands in it hears everybody. A story has one thing to say at a time,
// so here one quiet bed runs through all scenes, in each scene one sound is in front, and everything else is far back or left out. What is in front still comes from the
// simulation (whose hand, when), but for the jolt of the chain, whose moment the picture sets. Which it is, how loud, and what is left out are choices of the mix.
import type { StageFrame } from "../contract";
import type { ScoreOut, Sound } from "./score";
import type { Pose } from "./engine";
import type { Scene } from "../story/scene";
import { SCENES } from "../story/scenes";
import type { ShotId } from "./sounds";

export type Told = NonNullable<StageFrame["told"]>;
/** Seconds into the scene and decibels; straight between them. */
type Way = readonly (readonly [s: number, db: number])[];
interface Cue { at: number; shot: ShotId; /** dB at 1 m. */ level: number; /** 0..1: which of the recordings. */ who: number; /** Seconds after `at`. */ delay?: number }
export interface Mix {
  /** The bed against its usual level. */
  bed: Way;
  /** What is in front, and how much it is raised (dB): the hands and feet of the man who is followed, the nearest sounds of the magnet wheels' room, the chain, the motor of the car that drives out, the feet of all whose ways are drawn. */
  hands?: number; feet?: number; room?: Partial<Record<ShotId, number>>; chain?: Way; motor?: Way; many?: { from: number; to: number; level: number };
  /** Sounds set by the picture and not by the simulation. */
  cues?: readonly Cue[];
}
/** The wheel in his hands is heard when the picture shows it: taken up, set on, pushed home (dB at 1 m). The score of 1913 has no sound for it at all (the gang shares out its blows), that of 1914 gives it a moment of its own. */
const WHEEL: Record<string, readonly [level: number, shot: ShotId]> = { lift: [76, "wheel"], seat: [88, "wheel"], release: [80, "wheel"] };
const still: Way = [[0, 0]], HUSH = -16;
/** Moments that the picture sets (scenes.ts): read from there, so that the mix goes with the scenes when they are cut anew. */
const scene = (id: string): Scene | undefined => SCENES.find((q) => q.id === id), jolts = SCENES.find((q) => q.jolt !== undefined);
export const JOLT_AT = jolts?.jolt ?? 1;
const EMPTY = scene("tangle")?.empty?.at ?? 12.8, MANY = scene("tangle")?.lines?.others?.[0] ?? 6.8, FILL = scene("hall")?.fill?.at ?? 1.2, OPEN = scene("answer")?.beside?.open.at ?? 7.2, DARK = scene("last")?.dark?.at ?? 9.4;
/** The chain takes hold: slack runs out, the whole line jerks, the cars knock after it. */
const JOLT: readonly Cue[] = [
  { at: JOLT_AT - 0.04, shot: "slack", level: 95, who: 0.1 }, { at: JOLT_AT, shot: "frame", level: 90, who: 0.4 }, { at: JOLT_AT + 0.24, shot: "slack", level: 91, who: 0.5 }, { at: JOLT_AT + 0.5, shot: "linkdrop", level: 88, who: 0.8 },
];
export const MIX: Record<string, Mix> = {
  man: { bed: still, hands: 8, feet: 12 },
  carry: { bed: still, hands: 6, feet: 13 },
  /** Others at the same work, for a moment each: only the hall. */
  frame: { bed: still }, motor: { bed: still }, dash: { bed: still },
  walk: { bed: still, feet: 18 },
  /** He arrives; then the ways of all others come, and with them their feet, at the pace of life; then the floor empties, and so does the hall. */
  tangle: { bed: [[0, 0], [EMPTY - 0.2, 0], [EMPTY + 0.6, HUSH]], hands: 0, feet: 15, many: { from: MANY - 1.3, to: EMPTY - 0.1, level: 9 } },
  row: { bed: [[0, HUSH], [1.2, -5]], room: { clink: 10, light: 6, tap: 4 } },
  push: { bed: [[0, -6]], room: { medium: -5 } },
  chain: { bed: [[0, -6]], room: { link: 9 } },
  /** The empty floor of 1914: the hush before the chain. */
  hall: { bed: [[0, -10], [FILL, -10], [FILL + 1.4, -6]] },
  /** The last breath before the jolt is next to silence. */
  floor: { bed: [[0, -6], [Math.max(0.05, JOLT_AT - 0.8), HUSH], [JOLT_AT, HUSH], [JOLT_AT + 0.6, -2]], chain: [[0, -60], [JOLT_AT, -60], [JOLT_AT + 0.3, 2]], cues: JOLT },
  fit: { bed: [[0, -2]], hands: 8, feet: 2, chain: [[0, -2], [1, -5]] },
  ride: { bed: [[0, -2]], hands: 5, feet: 0, chain: [[0, 0], [5.5, -3]] },
  away: { bed: [[0, -2]], hands: 0, chain: still },
  /** The next car, and the next: the same, to a hair. */
  next: { bed: [[0, -2]], hands: 0, chain: still }, more: { bed: [[0, -2]], hands: 0, chain: still },
  pace: { bed: [[0, -4]], chain: [[0, 1]] },
  /** Both floors lie empty beside each other; the chain is heard again when 1914 opens. */
  answer: { bed: [[0, -6], [1, -9], [OPEN, -9], [OPEN + 1.4, -4]], chain: [[0, -14], [OPEN, -14], [OPEN + 1.4, -4]] },
  out: { bed: [[0, -3]], motor: [[0, 6]] },
  last: { bed: [[0, -3], [DARK - 0.2, -3], [DARK + 2.1, -40]], motor: [[0, 6], [DARK - 0.4, 6], [DARK + 2, -40]] },
};
const at = (w: Way, s: number): number => { let i = 0; while (i < w.length - 1 && w[i + 1][0] <= s) i++; const a = w[i], b = w[i + 1]; return b && s > a[0] ? a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]) : a[1]; };

/** The ear of the story sits still, in the middle of the hall, and what is in front is brought round it: so no cut and no turn of the camera moves a sound. */
export const SEAT: Pose = { x: 244, y: 1.6, z: -118, fx: 0, fy: 0, fz: -1 };
/** Off the middle of the picture a sound goes by this share of its angle, and never further than WIDE (radians); nothing is nearer or further than this (m). */
const TURN = 0.4, WIDE = 0.5, NEAR = 1.6, FAR = 7;
export function seated(q: { x: number; y: number; z: number }, p: Pose, far = FAR): { x: number; y: number; z: number } {
  const dx = q.x - p.x, dz = q.z - p.z, a = Math.atan2(dz * p.fx - dx * p.fz, dx * p.fx + dz * p.fz), front = Math.abs(a) > Math.PI / 2 ? Math.sign(a) * (Math.PI - Math.abs(a)) : a;
  const b = Math.max(-WIDE, Math.min(WIDE, front * TURN)), r = Math.max(NEAR, Math.min(far, Math.hypot(dx, q.y - p.y, dz)));
  return { x: SEAT.x + Math.sin(b) * r, y: SEAT.y - 0.3, z: SEAT.z - Math.cos(b) * r };
}
/** The beat of the chain: time may run seventy times as fast, a link is never heard sooner than this after the last (s). At the pace of life one of the three lines seats a link every 1.1 s. */
export const BEAT = 1.1;
/** Two blows of the room are never closer than this (s), nor two steps of the many. */
const APART = 0.34, STEPS = 0.21;
const FEET: ReadonlySet<ShotId> = new Set(["step", "knock", "squeak"]);

export class Directed {
  private scene = ""; private hand: string | undefined; private car: string | null = null; private s = 0; private clock = 0; private link = -9; private room = -9; private many = -9; private seed = 5;
  private rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  /** The frame's score as the story has it heard, for an ear in SEAT. */
  frame(o: ScoreOut, p: Pose, t: Told, dt: number): ScoreOut {
    const m = MIX[t.scene] ?? { bed: still }, same = t.scene === this.scene, was = same ? this.s : -1; this.scene = t.scene; this.s = t.s; this.clock += dt;
    const sounds: Sound[] = [], add = (q: Sound, gain: number, who = q.who) => void sounds.push({ ...q, ...seated(q, p), level: q.level + gain, soft: false, who });
    // the man's own hands and feet, as long as time goes as in life: faster than that nobody is heard working
    const life = !o.bed && t.rate <= 1.6 && t.rate > 0;
    if (t.hand !== this.hand) { const w = same && life && t.hand ? WHEEL[t.hand] : undefined; this.hand = t.hand; if (w && m.hands !== undefined) sounds.push({ delay: 0, shot: w[1], level: w[0] + m.hands, x: SEAT.x, y: 0.9, z: SEAT.z - 2.4, soft: false, who: 0.3 }); }
    for (const q of o.sounds) {
      if (q.by === t.hero) { if (life && q.shot !== "wheel") { const g = FEET.has(q.shot) ? m.feet : m.hands; if (g !== undefined) add(q, g); } continue; }
      if (m.room && q.by === undefined) { const g = m.room[q.shot]; if (g !== undefined && this.clock - this.room > (q.shot === "link" || q.shot === "linkdrop" ? BEAT : APART)) { this.room = this.clock; add(q, g); } continue; }
      if (m.many && q.shot === "step" && q.by && t.s > m.many.from && t.s < m.many.to && this.clock - this.many > STEPS + 0.12 * this.rnd()) { this.many = this.clock; add(q, m.many.level); }
    }
    // the chain: a link of the simulated chain, thinned to a beat one can follow
    if (m.chain && o.chains > 0) {
      const g = at(m.chain, t.s), q = o.sounds.find((x) => x.shot === "link" && x.by === undefined);
      if (g > -40 && q && this.clock - this.link >= BEAT && !(m.cues && t.s < JOLT_AT + BEAT)) { this.link = this.clock; const side = { x: SEAT.x - 0.5, y: 0.8, z: SEAT.z - 2.2 }; sounds.push({ delay: 0, shot: "link", level: 88 + g, ...side, soft: false, who: 0.1 }, { delay: 0.04, shot: "linkdrop", level: 80 + g, ...side, soft: false, who: 0.1 }); }
    }
    for (const c of m.cues ?? []) if (was < c.at && t.s >= c.at) sounds.push({ delay: c.delay ?? 0, shot: c.shot, level: c.level, x: SEAT.x + 0.2 - 0.4 * c.who, y: 0.8, z: SEAT.z - 2.5, soft: false, who: c.who });
    // one motor of the many that run: that of the car seen driving out
    const motors = m.motor ? o.steady.filter((q) => q.kind === "engine") : [], motor = m.motor ? at(m.motor, t.s) : 0; if (!m.motor) this.car = null;
    this.car ??= motors.filter((q) => q.mode === "drive").sort((a, b) => near(a, p) - near(b, p))[0]?.key ?? null;
    return { ...o, sounds, steady: motors.filter((q) => q.key === this.car).map((q) => ({ ...q, ...seated(q, p, 14), outside: false, level: q.level - 6 + motor })), chains: m.chain && o.chains > 0 ? o.chains * 10 ** ((at(m.chain, t.s) - 6) / 10) : 0, slack: undefined, empty: false, changing: false, bed: false, pace: 1, rush: 0, reach: 40, mixed: { bed: at(m.bed, t.s) } };
  }
}
const near = (q: { x: number; z: number }, p: Pose): number => Math.hypot(q.x - p.x, q.z - p.z);
