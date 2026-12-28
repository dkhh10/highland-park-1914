// "What moves the wheel?" The scene of the flywheel magneto line, in three pictures (D447, D448; before them D442 to D444). The eye stands still whenever a wheel is to be seen moving.
//   row    1913, from above: the wheels lie, all men push at once, the row goes on by one place. At the pace of life.
//   push   1913, near: a man's hand pushes the wheel with the light. At the pace of life.
//   chain  1914, near, the wheel with the light in the corner of the picture where the hand has just left it: a bare piece of the chain, the dog on it pushes the wheel before it, no hand is near. Then up to the place from which
//          the row of 1913 was seen: the men stay, all wheels go on, and the one with the light arrives at the next man. All of it at one pace, faster than life, and the sign says so.
// Men, wheels and times are the simulation's; chosen are the place, the moments, the eye and the pace.
//
// For the story: `followWheel(room, shot, s)`, s from 0 to SHOTS[shot].seconds; then `lead(room, v)`, room.update(dt, 0), `mark(room, true)`, and the camera to v.at and v.fov. The room must stand in the year of the shot (room.turn);
// before the first picture of a shot `await ready(room, v, rest)`, at any time before it, for each year keeps what it has worked out. `v.fast`: show the sign that time runs faster. `v.shutter`: seconds for Pipeline.shutter.
// When it is over: `lead(room, null)`, `mark(room, false)`. dt should be even from picture to picture (Steady).
import * as THREE from "three/webgpu";
import type { Year } from "../contract";
import type { Visitor } from "../core/controls";
import { along, towards, type Mark, type Pose } from "../story/scene";
import type { Crowd } from "../men/crowd";
import { Crew, toWorld } from "./crew";
import { WHEEL } from "./hand";
import type { Line, Room } from "./index";
import type { Shop } from "./jobs";
import { PLAN } from "./plan";

export type ShotId = "row" | "push" | "chain";
export interface Shot { year: Year; seconds: number; /** Second of the plant at which it begins, and how many times as fast as life it runs. */ from: number; pace: number; eye: readonly Mark[]; /** While the eye goes up, seconds; from the end of it on the row is seen from above. */ up?: readonly [number, number]; words: readonly [big: string, small: string]; said: number }
/** The wheel with the light, in each year. The lines of the two years are not equally long; the row of 1913 is seen just one bay of the building (20 ft) further back, so that columns, windows and floor lie the same in both pictures. */
export const UNIT: Record<Year, number> = { "1913": 1500, "1914": 1086 }, BAYS: Record<Year, number> = { "1913": 1, "1914": 0 };
/** Middle of the picture from above on the line of 1914 (m), and a bay of the building. */
const MIDDLE = 15.7, BAY = 6.096, FULL = 60 * 0.3048;
/** The eye: along the building from the middle of the picture from above, height over the floor, across from the line to the side of the windows; then what it looks at; height of the picture (degrees). */
const ROW = [0, 3.12, 0.95, 0, 0.8, 0.02, 49] as const;
/** Near: where it looks along the line, from the middle of the picture from above (m), chosen so that the wheel lies in the same corner of the frame when the hand leaves it and when the chain has it; the eye along from there, over the rails (those of 1914 are eight inches higher), across; height of the picture. In 1914 the eye is closer, or the back of the man behind the wheel would fill the edge of the picture. */
const NEAR: Record<Year, readonly [look: number, along: number, over: number, across: number, fov: number]> = { "1913": [1.075, 0.06, 0.8, 1.02, 42], "1914": [-1.04, 0, 0.9, 0.78, 40] };
const near = (y: Year): [number, number, number, number, number, number, number] => { const r = PLAN[y === "1913" ? "A" : "B"].rail, [x, d, h, z, fov] = NEAR[y]; return [x + d, r + h, z, x, r + 0.03, -0.03, fov]; };
/** How many times as fast as life 1914 runs, near and from above alike: at the pace of life the chain goes 7 cm in 4 s, and nobody saw it. Choice. */
export const PACE = 5;
export const SHOTS: Record<ShotId, Shot> = {
  row: { year: "1913", seconds: 3.6, from: 361.2, pace: 1, eye: [[0, ...ROW]], words: ["1913", "Flywheels with magnets: they make the spark for the engine."], said: 5.4 },
  push: { year: "1913", seconds: 3.1, from: 385.5, pace: 1, eye: [[0, ...near("1913")]], words: ["", ""], said: 0 },
  chain: { year: "1914", seconds: 10, from: 309, pace: PACE, up: [3.5, 5.2], eye: [[0, ...near("1914")], [3.5, ...near("1914")], [5.2, ...ROW], [10, ...ROW]], words: ["1914", "Look between the wheels."], said: 4.4 },
};
export const ORDER: readonly ShotId[] = ["row", "push", "chain"], WHEEL_SECONDS = ORDER.reduce((a, k) => a + SHOTS[k].seconds, 0);
/** Middle of the line of this year: the same place of the building in both (index.ts puts the middle of both lines there). */
const mid = (l: { from: number; to: number }): number => (l.from + l.to) / 2;
/** The shutter while time runs fast and the eye rests above (s): whoever moves quickly leaves a short trail. Never while a hand pushes: 0.4 s of the plant lay in one picture then, and the row was ghosts just when it went on (F197, D447). */
const OPEN = 0.05;
/** While time runs fast, men seen from above are taken as so much further away (m), so that postures come a few times a second and the picture goes evenly between them; and all the time in steps for one pace (s a picture), or every change of pace would work out all men anew in one picture (crew.ts, step). At the pace of life every man near is worked out for every picture. */
const FURTHER = 3.4, STEADY = 0.15, LIFE = 0.03;

export interface View { /** Second of the plant, and how many times as fast as life it runs. */ plant: number; rate: number; fast: boolean; /** Eye and look on the line itself: along, up, to the visitor's side (m). */ eye: [number, number, number]; look: [number, number, number]; fov: number; shutter: number; /** Added to the distance of the men (m). */ further: number }
/** The picture at second s of a shot on the line itself, without a room: for tests. `line`: where it begins and ends (m). After its end it goes on as it was. */
export function viewOf(line: { from: number; to: number }, k: ShotId, s: number): View {
  const q = SHOTS[k], e = along(q.eye, s), x = MIDDLE - FULL / 2 + mid(line) - BAYS[q.year] * BAY, up = q.up ? Math.max(0, Math.min(1, (s - q.up[0]) / (q.up[1] - q.up[0]))) : 0, fast = q.pace > 1.5; return { plant: q.from + s * q.pace, rate: q.pace, fast, eye: [x + e[0], e[1], e[2]], look: [x + e[3], e[4], e[5]], fov: e[6], shutter: fast && up >= 1 ? OPEN : 0, further: FURTHER * up };
}
export interface Followed { plant: number; rate: number; fast: boolean; at: Pose; fov: number; shutter: number; /** Where the men take the eye to be. */ seen: { x: number; z: number } }
/** The scene in the room: place and look of the eye in the world. */
export function followWheel(room: Room, k: ShotId, s: number, l: Pick<Line, "from" | "to" | "place"> = room.line_): Followed {
  const v = viewOf(l, k, s), w = (p: [number, number, number]): number[] => { const [x, z] = toWorld(l.place, p[0], p[2]); return [x, p[1], z]; }, f = w([v.eye[0], 0, v.eye[2] + v.further]); return { plant: v.plant, rate: v.rate, fast: v.fast, at: towards(w(v.eye), w(v.look)), fov: v.fov, shutter: v.shutter, seen: { x: f[0], z: f[2] } };
}
/** The room at this moment of the scene; null: the room is the visitor's again. Before room.update(). */
export function lead(room: Room, v: Followed | null, crew?: Crew): void { if (v) room.t[room.year] = v.plant; room.led = v && { crew, eye: v.seen, pace: v.fast ? STEADY : LIFE, fast: v.fast }; }
/** Works out what the first picture needs of the men, in pieces with `rest` between them. */
export async function ready(room: Room, v: Followed, rest: () => Promise<void>, c: Crew = room.line_.crew): Promise<void> { c.fast = v.fast; c.pose(v.plant - (v.fast ? STEADY : LIFE), v.seen, NOBODY); await c.prepare(v.plant, v.seen, rest); }
/** The crowd as it is, for men who are only worked out: until `live` nothing of theirs comes into its buffers, which belong to the hall that is being shown. */
function unseen(crowd: Crowd): Crowd & { live: boolean } {
  let live = false, n = 0; const data = new Float32Array(crowd.stride * 4 * 2), own = Object.create(crowd, { data: { value: data }, at: { value: 0, writable: true }, n: { value: 0, writable: true } }) as any;
  return Object.create(crowd, {
    live: { get: () => live, set: (v: boolean) => { live = v; } }, data: { get: () => (live ? crowd.data : data) }, begin: { value: () => { n = 0; if (live) crowd.begin(); } }, end: { value: () => { if (live) crowd.end(); } },
    put: { value: (...a: Parameters<Crowd["put"]>) => { if (live) return crowd.put(...a); own.n = n++ % 2; return own.put(...a); } }, draw: { value: (...a: Parameters<Crowd["draw"]>) => { if (live) crowd.draw(...a); } },
  }) as Crowd & { live: boolean };
}
/** For the story: the same men once more for each of the three pictures, worked out for its first moment long before it is shown. So no picture waits for them, and the hall that is shown meanwhile notices nothing (D449). */
export class Cast {
  private readonly crews = new Map<ShotId, Crew>(); done = false;
  async prepare(room: Room, rest: () => Promise<void>): Promise<void> {
    for (const k of ORDER) { const l = room.lineOf(SHOTS[k].year), men = unseen(room.men), c = new Crew(men, l.shop, l.shop.state, l.place); await rest(); await ready(room, followWheel(room, k, 0, l), rest, c); men.live = true; c.anew(); this.crews.set(k, c); } this.done = true;
  }
  enter(k: ShotId): void { this.crews.get(k)?.anew(); }
  /** He stays in the room: the men of this picture are those of the line from now on, for they stand where they are; new ones would have to be worked out all at once. */
  stay(room: Room, k: ShotId): void { const c = this.crews.get(k); if (c) room.line_.crew = c; }
  /** The room at second s of a picture, before room.update(); `was`: second of the picture before. Gives how many times as fast as life the plant runs from there. */
  lead(room: Room, k: ShotId, was: number, s: number, dt: number): { v: Followed; rate: number } { const a = followWheel(room, k, Math.min(was, s)), v = followWheel(room, k, s); lead(room, v, this.crews.get(k)); room.t[room.year] = a.plant; return { v, rate: dt > 0 ? (v.plant - a.plant) / dt : 0 }; }
}
/** Number of no man: only the clock of the crew is set. */
export const NOBODY = 1e6;
/** Even steps out of uneven pictures: a mean of the last ones, and what is left over is caught up with slowly. A picture that comes late then does not make the row jump. */
export class Steady { private mean = 1 / 60; private owed = 0; step(dt: number): number { const d = Math.min(dt, 0.25); this.mean += (d - this.mean) * 0.08; this.owed += d; const s = Math.max(0, Math.min(this.mean + (this.owed - this.mean) * 0.06, this.owed)); this.owed -= s; return s; } reset(): void { this.owed = 0; } }

/** The light that lies round the wheel so that it is known again: a mark for the visitor, not a part of it. Height over the rails and thickness (m), brightness; estimates by eye. */
const RING = { up: 0.014, thick: 0.0045, light: 0.8 };
export function halo(): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ name: "magneto.mark", fog: false }); m.color.setRGB(RING.light, RING.light * 0.86, RING.light * 0.62);
  const o = new THREE.Mesh(new THREE.TorusGeometry(WHEEL.r + 0.007, RING.thick, 6, 96).rotateX(Math.PI / 2), m); o.name = "mark"; o.visible = false; return o;
}
let lit: THREE.Object3D | null = null;
/** Lays the light round the wheel of this year where the wheel is now, or takes it away. After room.update. */
export function mark(room: Room, on: boolean): void { const l = room.line_, m = l.mark; if (lit) lit.visible = false; lit = on ? m : null; if (on) m.visible = true; if (on) m.position.set(l.shop.wheelX(UNIT[room.year], room.t[room.year]), PLAN[l.shop.state].rail + RING.up, 0); }

export interface WheelHand {
  visitor: Visitor; camera: THREE.PerspectiveCamera; room(): Room | null; /** Keeps the picture shown last, and its share of the new one. */ hold(): void; reveal(a: number): void; sign(text: string): void; /** Height of the picture (degrees) of the walk. */ fov(): number; changed(on: boolean): void;
  /** The room stands in this year; the picture held stays. */ turn(y: Year): Promise<void>; words(big: string, small: string, seconds: number): void; shutter(s: number): void;
}
/** So long the picture takes to be another one, and the walk to have its own angle again (s). Estimates. */
const DISSOLVE = 0.7, WIDEN = 0.6;
/** So long the men are worked out in one picture (ms); estimate. */ const PIECE = 24, GONE = new Error("the visitor went on");
const ease = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * k * (10 - 15 * k + 6 * k * k); };
/** The scene in the room for a visitor who wants it (key C): its three pictures, and again. Space: the other year from its beginning; a step leaves it. */
export class WheelWalk {
  on = false; s = 0; shot: ShotId = ORDER[0]; private shade = 1; private wide = 1; private from = 58; private signed = false; private readonly even = new Steady();
  constructor(private readonly h: WheelHand) {}
  /** At once at second s of this shot; the room stands in its year. */
  start(s = 0, k: ShotId = this.shot): void { const v = this.h.visitor, q = SHOTS[k]; if (!this.h.room()) return; this.h.hold(); this.shade = 0; this.wide = 1; this.s = s; this.shot = k; this.even.reset(); if (!this.on) { this.on = true; v.fly = false; v.steady = true; this.h.changed(true); } if (s < q.said / 2) this.h.words(...q.words, q.said - s); else if (q.said || s) this.h.words("", "", 0); }
  /** While the men are worked out for the moment jumped to; until then the picture shown last stays and the room is left alone. */ getting = false; private turnNo = 0;
  /** As start(); the men are worked out before, a few in each picture: all in one made a picture of half a second. */
  async begin(k: ShotId = ORDER[0], s = 0): Promise<void> {
    const r = this.h.room(), y = SHOTS[k].year; if (!r || this.getting) return; this.h.hold(); this.h.reveal(0); this.h.shutter(0); this.say(false); this.getting = true; const no = ++this.turnNo; let from = 0;
    const next = async (): Promise<void> => { await new Promise((q) => requestAnimationFrame(q)); from = performance.now(); if (no !== this.turnNo || !this.getting) throw GONE; };
    try { if (r.year !== y) { mark(r, false); lead(r, null); await this.h.turn(y); } this.start(s, k); this.h.reveal(0); await next(); await ready(r, followWheel(r, k, s), async () => { if (performance.now() - from > PIECE) await next(); }); await next(); this.getting = false; } catch (e) { if (e !== GONE) throw e; }
  }
  /** Space: the other year. */
  other(y: Year): void { if (!this.getting && y !== this.h.room()?.year) void this.begin(ORDER.find((k) => SHOTS[k].year === y)); }
  /** He goes on by himself from where he is. */
  stop(): void { if (!this.on) return; this.on = this.getting = false; const v = this.h.visitor, r = this.h.room(); v.led(null); v.steady = false; this.say(false); this.h.shutter(0); if (r) { mark(r, false); lead(r, null); } this.widen(); if (this.shade < 1) { this.shade = 1; this.h.reveal(1); } this.h.changed(false); }
  /** The walk gets its own angle back, slowly. */
  widen(): void { this.from = this.h.camera.fov; this.wide = 0; }
  private say(on: boolean): void { if (on !== this.signed) { this.signed = on; this.h.sign(on ? "time runs faster" : ""); } }
  /** On a phone held upright the picture keeps its width. */ private angle(v: number): void { const c = this.h.camera; if (this.on) v = fitted(v, c.aspect); if (Math.abs(c.fov - v) > 1e-3) { c.fov = v; c.updateProjectionMatrix(); } }
  /** Before the picture: how many times as fast as life the plant runs in it; null: the wheel has no say. */
  step(dt: number, paused: boolean): number | null {
    if (this.shade < 1) { this.shade = Math.min(1, this.shade + dt / DISSOLVE); this.h.reveal(this.shade); }
    if (!this.on) { if (this.wide < 1) { this.wide = Math.min(1, this.wide + dt / WIDEN); this.angle(this.from + (this.h.fov() - this.from) * ease(this.wide)); } return null; }
    const r = this.h.room()!, y = r.year, q = SHOTS[this.shot]; if (!paused && this.s >= q.seconds && this.shade >= 1) { void this.begin(ORDER[(ORDER.indexOf(this.shot) + 1) % ORDER.length]); return 0; }
    const a = followWheel(r, this.shot, this.s), to = paused ? this.s : this.s + this.even.step(dt), b = followWheel(r, this.shot, to); this.s = to; lead(r, b); r.t[y] = a.plant; this.h.visitor.led(b.at); this.angle(b.fov); this.h.shutter(paused ? 0 : b.shutter); this.say(b.fast && !paused); return paused || dt <= 0 ? 0 : (b.plant - a.plant) / dt;
  }
  /** After the plant has moved: the light goes with the wheel. */
  after(): void { const r = this.h.room(); if (r && this.on) mark(r, true); }
}
/** Height of the picture (degrees) with which a picture made for 16 to 10 keeps its width on a screen that is narrower. */
export const fitted = (v: number, aspect: number): number => (aspect < 1.6 ? (2 * Math.atan((Math.tan((v * Math.PI) / 360) * 1.6) / aspect) * 180) / Math.PI : v);
