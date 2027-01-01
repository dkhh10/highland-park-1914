// The sound of the guided story, directed (D495 to D497). The free walk sounds like the hall: whoever stands in it hears everybody. A story has one thing to say at a time,
// so here one quiet bed runs through all scenes, in each scene one sound is in front, and everything else is far back or left out. What is in front still comes from the
// simulation (whose hand, when), but for the jolt of the chain, whose moment the picture sets. Which it is, how loud, and what is left out are choices of the mix.
import type { StageFrame } from "../contract";
import type { ScoreOut, Sound } from "./score";
import type { Pose } from "./engine";
import type { Scene } from "../story/scene";
import { DAY, line, onward, ROUND as CAR, TURNS } from "../story/day";
import { SCENES } from "../story/scenes";
import { heard } from "./acoustics";
import type { RoomId } from "./rooms";
import type { ShotId } from "./sounds";

export type Told = NonNullable<StageFrame["told"]>;
/** Share of the scene that has passed (0..1) and decibels; straight between them: so a scene may be cut to any length. */
export type Way = readonly (readonly [share: number, db: number])[];
interface Cue { at: number; shot: ShotId; /** dB at 1 m. */ level: number; /** 0..1: which of the recordings. */ who: number; /** Seconds after `at`. */ delay?: number }
export interface Mix {
  /** The bed against its usual level, and the men's talk in it against the shop next door. */
  bed: Way; talk?: number;
  /** All other blows and steps of the simulated hall, each at its moment and where it is, held behind what is in front (dB). */
  floor?: Way;
  /** The drive of the chains. */
  hum?: number;
  /** The place itself (rooms.ts). */
  rooms?: Partial<Record<RoomId, Way>>;
  /** How much of the hall answers the tick of the chain (0..1); `chain`: how loud the tick is. Where it is written the tick runs (beat.ts). */
  wet?: number;
  /** What is in front, and how much it is raised (dB): the hands and feet of the man who is followed, the nearest sounds of the magnet wheels' room, the chain, the motor of the car that drives out, the feet of all whose ways are drawn. */
  hands?: number; feet?: number; room?: Partial<Record<ShotId, number>>; chain?: number; motor?: Way; many?: { from: number; level: number };
  /** Sounds set by the picture and not by the simulation. */
  cues?: readonly Cue[];
}
/** The wheel in his hands is heard when the picture shows it: taken up, set on, pushed home (dB at 1 m). The score of 1913 has no sound for it at all (the gang shares out its blows), that of 1914 gives it a moment of its own. */
const WHEEL: Record<string, readonly [level: number, shot: ShotId]> = { lift: [76, "wheel"], seat: [88, "wheel"], release: [80, "wheel"] };
const still: Way = [[0, 0]], GONE: Way = [[0, -60]], HUSH = -16;
/** Set by the picture (scenes.ts). */
const jolts = SCENES.find((q) => q.jolt !== undefined);
export const JOLT_AT = jolts?.jolt ?? 1;
/** The chain takes hold: slack runs out, the whole line jerks, the cars knock after it. */
const JOLT: readonly Cue[] = [
  { at: JOLT_AT - 0.04, shot: "slack", level: 95, who: 0.1 }, { at: JOLT_AT, shot: "frame", level: 90, who: 0.4 }, { at: JOLT_AT + 0.24, shot: "slack", level: 91, who: 0.5 }, { at: JOLT_AT + 0.5, shot: "linkdrop", level: 88, who: 0.8 },
];
/** 1913: a floor of men. 1914: fewer steps, less talk, and all of it behind one beat (D557, D559). */
const THEN = { bed: [[0, 0]] as Way, talk: 9, floor: [[0, 5]] as Way }, NOW = { talk: -14, hum: 0 };
const ROPE: readonly Cue[] = ([[0.3, "squeak", 80, 0.2], [0.9, "knock", 82, 0.6], [1.25, "brace", 78, 0.4], [2.2, "squeak", 82, 0.7], [2.5, "knock", 80, 0.1], [3.35, "brace", 78, 0.4], [3.9, "knock", 83, 0.8], [4.9, "squeak", 81, 0.4], [5.15, "brace", 79, 0.4], [6.2, "knock", 81, 0.3], [6.6, "squeak", 82, 0.9], [7.4, "brace", 78, 0.4], [8.3, "knock", 82, 0.6], [8.7, "squeak", 80, 0.2]] as const).map(([at, shot, level, who]) => ({ at, shot, level, who }));
/** His day in photographs (D620, D681): in which the line comes to where he sets a wheel on its axle, twice for every car, that is heard; louder towards the night. `on`: seconds of the line since the first photograph; `marks`: seconds after it at which he sets a front and a back wheel on, in one round. */
const wheels = (on: (s: number) => number, till: number, marks: readonly number[], loud: number, more: number): readonly Cue[] => { const out: Cue[] = [], q = (s: number, w: number): number => Math.floor((on(s) - w) / CAR); for (let s = DAY.each; s < till; s += DAY.each) marks.forEach((w, i) => { if (q(s, w) > q(s - DAY.each, w)) out.push({ at: s + 0.01, shot: "wheel", level: loud + (more * s) / till, who: (s * 0.37 + 0.5 * i) % 1 }); }); return out; };
const SCORED = wheels(line, DAY.men, [10.5, 108.3], 84, 0), SHIFT = wheels(onward, TURNS.runs, [1.2, 22.3], 84, 4);
/** So quiet that it is not there. */
const NONE = -80, YARD: Mix = { bed: [[0, -14]], ...NOW, rooms: { yard: [[0, 0]], wind: [[0, -8]] }, chain: -4, wet: 0.3 };
/** The two years in one picture, time running fast. */
const BOTH: Mix = { bed: [[0, -8]], ...NOW, chain: -1, wet: 0.25 };
export const MIX: Record<string, Mix> = {
  /** The table and the gate are not the hall: nothing of it is heard there, but each is a room. */
  table: { bed: GONE, rooms: { lamp: still } }, gate: { bed: GONE, rooms: { crowd: [[0, -4], [0.7, 2]], wind: [[0, 0]] } }, cold: { bed: GONE, rooms: { lamp: still } },
  hands: { ...THEN, hands: 8, feet: 12 },
  /** 1913: his steps, near. */
  carry: { ...THEN, hands: 6, feet: 17 },
  /** Others at the same work, for a moment: only the hall. */
  motor: { ...THEN, floor: [[0, 6]] },
  walk: { ...THEN, hands: 0, feet: 18 },
  /** The ways of all others come, and with them their feet, at the pace of life, more and more until they are one murmur. */
  tangle: { ...THEN, bed: [[0, 0], [0.86, 6]], feet: 15, many: { from: 0.22, level: 9 } },
  /** The eye rests: the murmur of feet goes on and makes room for the voice; nothing breaks off before the cut (D650). */
  late: { ...THEN, bed: [[0, 6], [0.25, 0], [1, 0]], many: { from: 0, level: 6 } },
  /** The light goes, nobody is there: the still air of the hall, before the turn. */
  floor: { bed: GONE, rooms: { air: still } },
  /** The rope (S001 p. 136): it creaks, wood knocks, one windlass turns, by hand and so without a beat. */
  rope: { bed: [[0, -6]], rooms: { air: still }, cues: ROPE },
  /** Everything dies away, until only the still air of the hall is left. */
  question: { bed: [[0, -2], [0.4, HUSH], [1, -40]], rooms: { air: [[0, -10], [0.4, 0]] } }, rest: { bed: [[0, -40], [0.3, -60]], rooms: { air: still } },
  /** The first tick, and the men begin. */
  jolt: { bed: [[0, -8]], talk: -20, hum: 0, floor: [[0, -14]], rooms: { air: still }, chain: 0, wet: 0.5, cues: JOLT },
  /** Him again: tick and music lead, the hall of 1914 steps back behind them until the music is cut. */
  stands: { bed: [[0, -8]], ...NOW, floor: [[0, -12]], hands: 5, feet: 0, chain: 0, wet: 0.25 },
  nears: { bed: [[0, -8]], ...NOW, floor: [[0, -12]], chain: 0, wet: 0.25 },
  split: BOTH,
  /** The figures (D652): music and its beat go on through the pictures of both years; the tick of the chain itself is heard only over 1914. */
  then13: { ...THEN, bed: [[0, -6]], talk: 0, chain: NONE, wet: 0 }, now14: { bed: [[0, -6]], ...NOW, floor: [[0, -11]], chain: -1, wet: 0.3 },
  /** The yard before the door, and the motor of the car that is driven out. */
  out13: { bed: [[0, -14]], rooms: { yard: [[0, 0]], wind: [[0, -8]] }, chain: NONE, wet: 0 }, out14: { ...YARD, motor: [[0, 4]] }, price: { ...YARD, motor: [[0, 4]] },
  /** After the gate: only the tick, dry and near, and his hands. */
  caught: { bed: [[0, -9]], talk: -30, hum: -8, floor: [[0, -16]], rooms: { air: [[0, 3]] }, hands: 4, chain: 3, wet: 0.04 },
  /** At his station (D662), in true time: the tick of the chain on its own beat and nearest of all, then his hands and steps; the hall behind is held down but never gone, and the still air of the place under it, so that his waiting is heard and is no hole. */
  sets: { bed: [[0, -6], [1, 0]], talk: -30, hum: -3, floor: [[0, -12], [1, -7]], rooms: { air: [[0, 3], [1, 6]] }, hands: 7, feet: 8, chain: 3, wet: 0.06 },
  /** The hours run: the same tick on the same beat, and every wheel he sets on (D681). */
  shift: { bed: [[0, 0]], talk: -24, hum: 5, floor: [[0, -7]], rooms: { air: [[0, 6]] }, chain: 3, wet: 0.1, cues: SHIFT },
  still: { bed: [[0, 0]], talk: -24, hum: 3, floor: [[0, -7]], rooms: { air: [[0, 6]] }, hands: 8, feet: 10, chain: 1, wet: 0.06 },
  /** From above the hall is further off; when the men have gone only its still air is left. */
  scored: { bed: [[0, -14], [0.53, -14], [0.59, -60]], talk: -30, hum: -3, floor: [[0, -18], [0.53, -20], [0.59, -60]], rooms: { air: [[0, 3]] }, hands: 5, chain: 5, wet: 0.16, cues: SCORED },
  /** After the last word there is nothing at all, the one time in the film. */
  source: { bed: GONE },
};
/** The scenes a new cut brings, until somebody writes them down here: a place of its own sounds like the table or the gate, everything else like the scene before it, without what the picture set there. */
export function mixOf(id: string, scenes: readonly Scene[] = SCENES): Mix {
  const own = MIX[id]; if (own) return own; const i = scenes.findIndex((q) => q.id === id), a = scenes[i]?.aside; if (a) return MIX[a === "table_end" ? "cold" : a] ?? { bed: GONE, rooms: { air: still } };
  let k = i - 1; while (k >= 0 && (scenes[k].aside || !MIX[scenes[k].id])) k--; return k < 0 || scenes[k].year !== scenes[i].year ? { bed: still, rooms: { air: still } } : { ...MIX[scenes[k].id], cues: undefined };
}
export const at = (w: Way, s: number): number => { let i = 0; while (i < w.length - 1 && w[i + 1][0] <= s) i++; const a = w[i], b = w[i + 1]; return b && s > a[0] ? a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]) : a[1]; };

/** The ear of the story sits still, in the middle of the hall, and what is in front is brought round it: so no cut and no turn of the camera moves a sound. */
export const SEAT: Pose = { x: 244, y: 1.6, z: -118, fx: 0, fy: 0, fz: -1 };
/** Off the middle of the picture a sound goes by this share of its angle, and never further than WIDE (radians); nothing is nearer or further than this (m). */
const TURN = 0.4, WIDE = 0.5, NEAR = 1.6, FAR = 7;
export function seated(q: { x: number; y: number; z: number }, p: Pose, far = FAR): { x: number; y: number; z: number } {
  const dx = q.x - p.x, dz = q.z - p.z, a = Math.atan2(dz * p.fx - dx * p.fz, dx * p.fx + dz * p.fz), front = Math.abs(a) > Math.PI / 2 ? Math.sign(a) * (Math.PI - Math.abs(a)) : a;
  const b = Math.max(-WIDE, Math.min(WIDE, front * TURN)), r = Math.max(NEAR, Math.min(far, Math.hypot(dx, q.y - p.y, dz)));
  return { x: SEAT.x + Math.sin(b) * r, y: SEAT.y - 0.3, z: SEAT.z - Math.cos(b) * r };
}
/** The floor: a sound of it is never nearer than FRONT nor further than BACK (m), up to so far off the middle (radians), and what would be louder at the ear than KNEE (dB) is held to four tenths of what it is over: nobody hammers louder than he works.
 *  The hall of 1913 has two hundred sounds a second; all of them together are a rushing and no work (measured). So of the blows that ring one is taken at a time, SPARE to SPARE + MORE seconds apart as they happen to fall, RING dB up, and of all that is only rustle the share FEW, quieter. */
const FRONT = 4.5, BACK = 24, ROUND = 0.95, KNEE = 68, RING = 6, RUSTLE = -4, SPARE = 0.12, MORE = 0.4, FEW = 0.15, RINGS: ReadonlySet<ShotId> = new Set(["hammer", "tap", "tool", "medium", "heavy", "axle", "frame", "bin", "sheet", "light", "clink", "press"]);
const LONG: ReadonlyMap<string, number> = new Map(SCENES.map((q) => [q.id, q.seconds]));
/** Two blows of the room are never closer than this (s), nor two steps of the many. */
const APART = 0.34, ONE_LINK = 1.1, STEPS = 0.21;
const FEET: ReadonlySet<ShotId> = new Set(["step", "knock", "squeak"]);

export class Directed {
  private scene = ""; private hand: string | undefined; private car: string | null = null; private s = 0; private clock = 0; private room = -9; private many = -9; private seed = 5;
  private rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  private blow = 0;
  private let(shot: ShotId): boolean { if (!RINGS.has(shot)) return this.rnd() < FEW; if (this.clock < this.blow) return false; this.blow = this.clock + SPARE + MORE * this.rnd(); return true; }
  /** The frame's score as the story has it heard, for an ear in SEAT. */
  frame(o: ScoreOut, p: Pose, t: Told, dt: number, over = false): ScoreOut {
    const m = mixOf(t.scene), same = t.scene === this.scene, was = same ? this.s : -1; this.scene = t.scene; this.s = t.s; this.clock += dt;
    const u = t.s / (LONG.get(t.scene) ?? Math.max(1, t.s)), sounds: Sound[] = [], add = (q: Sound, gain: number, who = q.who) => void sounds.push({ ...q, ...seated(q, p), level: q.level + gain, soft: false, who });
    // the man's own hands and feet, as long as time goes as in life: faster than that nobody is heard working
    const life = !o.bed && t.rate <= 1.6 && t.rate > 0;
    if (t.hand !== this.hand) { const w = same && life && t.hand ? WHEEL[t.hand] : undefined; this.hand = t.hand; if (w && m.hands !== undefined) sounds.push({ delay: 0, shot: w[1], level: w[0] + m.hands, x: SEAT.x, y: 0.9, z: SEAT.z - 2.4, soft: false, who: 0.3 }); }
    for (const q of o.sounds) {
      if (q.by === t.hero) { if (life && q.shot !== "wheel") { const g = FEET.has(q.shot) ? m.feet : m.hands; if (g !== undefined) add(q, g); } continue; }
      if (m.room && q.by === undefined) { const g = m.room[q.shot]; if (g !== undefined && this.clock - this.room > (q.shot === "link" || q.shot === "linkdrop" ? ONE_LINK : APART)) { this.room = this.clock; add(q, g); } continue; }
      if (m.many && q.shot === "step" && q.by && u > m.many.from && this.clock - this.many > (STEPS + 0.12 * this.rnd()) * (1 - 0.75 * Math.min(1, (u - m.many.from) * 2))) { this.many = this.clock; add(q, m.many.level); continue; }
      if (life && m.floor && q.shot !== "link" && q.shot !== "linkdrop" && this.let(q.shot)) sounds.push(behind(q, p, at(m.floor, u)));
    }
    for (const c of m.cues ?? []) if (was < c.at && t.s >= c.at) sounds.push({ delay: c.delay ?? 0, shot: c.shot, level: c.level, x: SEAT.x + 0.2 - 0.4 * c.who, y: 0.8, z: SEAT.z - 2.5, soft: false, who: c.who });
    // one motor of the many that run: that of the car seen driving out
    const motors = m.motor ? o.steady.filter((q) => q.kind === "engine") : [], motor = m.motor ? at(m.motor, u) : 0; if (!m.motor) this.car = null;
    this.car ??= motors.filter((q) => q.mode === "drive").sort((a, b) => near(a, p) - near(b, p))[0]?.key ?? null;
    return { ...o, sounds, steady: motors.filter((q) => q.key === this.car).map((q) => ({ ...q, ...seated(q, p, 14), outside: false, level: q.level - 6 + motor })), chains: m.chain !== undefined && o.chains > 0 ? o.chains * 10 ** (((m.hum ?? 0) - 6) / 10) : 0, slack: undefined, empty: false, changing: false, bed: false, pace: 1, rush: 0, reach: 40, mixed: { bed: at(m.bed, u), talk: m.talk ?? 0, rooms: over ? {} : Object.fromEntries(Object.entries(m.rooms ?? {}).map(([k, w]) => [k, at(w, u)])) } };
  }
}
function behind(q: Sound, p: Pose, gain: number): Sound {
  const dx = q.x - p.x, dz = q.z - p.z, a = Math.atan2(dz * p.fx - dx * p.fz, dx * p.fx + dz * p.fz), b = Math.max(-ROUND, Math.min(ROUND, Math.sin(a) * 1.1)), r = Math.max(FRONT, Math.min(BACK, Math.hypot(dx, q.y - p.y, dz)));
  const level = q.level + (RINGS.has(q.shot) ? RING : RUSTLE) + gain, over = Math.max(0, heard(level, r) - KNEE); return { ...q, x: SEAT.x + Math.sin(b) * r, y: SEAT.y - 0.3, z: SEAT.z - Math.cos(b) * r, level: level - over * 0.6, soft: false };
}
const near = (q: { x: number; z: number }, p: Pose): number => Math.hypot(q.x - p.x, q.z - p.z);
