// "What moves the wheel?" The scene of the flywheel magneto line in both years, one after the other (D442 to D444). Each year in two pictures from an eye that stands still, and one rise between them:
//   1. near: what takes the wheel on. 1913: a man's hands push it. 1914: a bare piece of the chain between two wheels, the dog on it pushes the one before it, and no hand is near.
//   2. from above: the row, with the men, rails and posts beside it, while time runs at one steady pace. 1913: it lies, goes on by hands, lies. 1914: all of it slides past, and the men stay.
// Both rows are seen in the same picture for as long. A thin light lies round the same wheel all the time. Men, wheels and times are the simulation's; chosen are the place, the moments, the eye and the pace.
//
// For the story: `const v = followWheel(room, year, s)` with s from 0 to WHEEL_SECONDS (so long is one year), once for "1913" and once for "1914"; then `lead(room, v)`, room.update(dt, 0), `mark(room, true)`, and
// the camera to v.at and v.fov. The room must stand in that year (room.turn); before the first picture of a year `await ready(room, v, rest)` behind a held picture. `v.fast`: show the sign that time runs faster.
// `v.shutter`: seconds for Pipeline.shutter. SAYS: the words of each year. When it is over: `lead(room, null)`, `mark(room, false)`. dt should be even from picture to picture (Steady).
import * as THREE from "three/webgpu";
import type { Year } from "../contract";
import type { Visitor } from "../core/controls";
import { along, Clock, towards, type Mark, type Pose } from "../story/scene";
import { toWorld } from "./crew";
import { WHEEL } from "./hand";
import type { Room } from "./index";
import type { Shop } from "./jobs";
import { PLAN } from "./plan";

/** So long the eye stands near, rises, and stands above (s): the same in both years. */
export const NEAR = 4.9, RISE = 1.8, ABOVE = 10.4, WHEEL_SECONDS = NEAR + RISE + ABOVE;
/** How many times as fast as life the plant runs while the row is seen from above; from there hands are small and may blur. Choice. */
export const PACE = 8;
/** The wheel with the light; second of the plant at which the year begins; pace while the eye is near (hands at the pace of life; no hand is near the chain, and at the pace of life it moves 7 cm in 4 s: nobody saw it);
 *  where the eye is near, along the line. `bay`: the lines of the two years are not equally long; the row of 1913 is seen just one bay of the building (20 ft) further back, so that columns, windows and floor lie the same in both pictures. */
export const TRIP: Record<Year, { unit: number; from: number; near: number; bay: number }> = { "1913": { unit: 1500, from: 340.8, near: 1, bay: 1 }, "1914": { unit: 1086, from: 315.1, near: 2.5, bay: 0 } };
const clock = (y: Year): Clock => { const { from, near } = TRIP[y]; return new Clock(from, [[0, near], [NEAR, near], [NEAR + RISE, PACE]]); };
const CLOCKS: Record<Year, Clock> = { "1913": clock("1913"), "1914": clock("1914") };
/** The eye: along the building from the middle of the picture from above, height over the floor, across from the line to the side of the windows; then what it looks at; height of the picture (degrees). */
const ROW = [0, 3.12, 0.95, 0, 0.8, 0.02, 49] as const;
const EYE: Record<Year, readonly Mark[]> = {
  "1913": [[0, -0.5, 1.5, 1.05, -0.75, 0.8, -0.05, 40], [NEAR, -0.5, 1.5, 1.05, -0.75, 0.8, -0.05, 40], [NEAR + RISE, ...ROW], [WHEEL_SECONDS, ...ROW]],
  "1914": [[0, -1.48, 1.5, 0.78, -1.48, 0.87, 0, 35], [NEAR, -1.48, 1.5, 0.78, -1.48, 0.87, 0, 35], [NEAR + 0.5 * RISE, -1.0, 2.55, 1.3, -0.95, 0.85, -0.02, 42], [NEAR + RISE, ...ROW], [WHEEL_SECONDS, ...ROW]],
};
/** Middle of the picture from above on the line of 1914 (m), and a bay of the building. */
const MIDDLE = 16.2, BAY = 6.096, FULL = 60 * 0.3048;
/** Middle of the line of this year: the same place of the building in both (index.ts puts the middle of both lines there). */
const mid = (l: { from: number; to: number }): number => (l.from + l.to) / 2;
/** The shutter while the row is seen from above (s): whoever moves quickly leaves a short trail. */
const OPEN = 0.05;
/** Men seen from above are taken as so much further away (m), so that postures come a few times a second and the picture goes evenly between them; and all the time in steps for one pace, or every change of pace would work out all men anew in one picture (crew.ts, step). */
const FURTHER = 3.4, STEADY = 0.3;
/** One short sentence a year: what it is, and where to look. */
export const SAYS: Record<Year, readonly [string, string]> = { "1913": ["1913", "Flywheels with magnets: they make the spark for the engine."], "1914": ["1914", "Look between the wheels."] };
export const SAID = 5.2;

export interface View { /** Second of the plant, and how many times as fast as life it runs. */ plant: number; rate: number; fast: boolean; /** Eye and look on the line itself: along, up, to the visitor's side (m). */ eye: [number, number, number]; look: [number, number, number]; fov: number; shutter: number; /** Added to the distance of the men (m). */ further: number }
/** The scene at second s on the line itself, without a room: for tests. `line`: where it begins and ends (m). After its end it goes on as it was. */
export function viewOf(line: { from: number; to: number }, y: Year, s: number): View {
  const c = CLOCKS[y].at(s), e = along(EYE[y], s), x = MIDDLE - FULL / 2 + mid(line) - TRIP[y].bay * BAY, up = Math.max(0, Math.min(1, (s - NEAR) / RISE)); return { plant: c.plant, rate: c.rate, fast: c.rate > 1.5, eye: [x + e[0], e[1], e[2]], look: [x + e[3], e[4], e[5]], fov: e[6], shutter: s >= NEAR + RISE ? OPEN : 0, further: FURTHER * up };
}
export interface Followed { plant: number; rate: number; fast: boolean; at: Pose; fov: number; shutter: number; /** Where the men take the eye to be. */ seen: { x: number; z: number } }
/** The scene in the room: place and look of the eye in the world. */
export function followWheel(room: Room, y: Year, s: number): Followed {
  const l = room.line_, v = viewOf(l, y, s), w = (p: [number, number, number]): number[] => { const [x, z] = toWorld(l.place, p[0], p[2]); return [x, p[1], z]; }, f = w([v.eye[0], 0, v.eye[2] + v.further]); return { plant: v.plant, rate: v.rate, fast: v.fast, at: towards(w(v.eye), w(v.look)), fov: v.fov, shutter: v.shutter, seen: { x: f[0], z: f[2] } };
}
/** The room at this moment of the scene; null: the room is the visitor's again. Before room.update(). */
export function lead(room: Room, v: Followed | null): void { if (v) room.t[room.year] = v.plant; room.led = v && { eye: v.seen, pace: STEADY, fast: v.fast }; }
/** Works out what the first picture needs of the men, in pieces with `rest` between them. */
export async function ready(room: Room, v: Followed, rest: () => Promise<void>): Promise<void> { const c = room.line_.crew; c.fast = v.rate > 1.5; c.pose(v.plant - STEADY, v.seen, NOBODY); await c.prepare(v.plant, v.seen, rest); }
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
export function mark(room: Room, on: boolean): void { const l = room.line_, m = l.mark; if (lit) lit.visible = false; lit = on ? m : null; if (on) m.visible = true; if (on) m.position.set(l.shop.wheelX(TRIP[room.year].unit, room.t[room.year]), PLAN[l.shop.state].rail + RING.up, 0); }

export interface WheelHand {
  visitor: Visitor; camera: THREE.PerspectiveCamera; room(): Room | null; /** Keeps the picture shown last, and its share of the new one. */ hold(): void; reveal(a: number): void; sign(text: string): void; /** Height of the picture (degrees) of the walk. */ fov(): number; changed(on: boolean): void;
  /** The room stands in this year; the picture held stays. */ turn(y: Year): Promise<void>; words(big: string, small: string, seconds: number): void; shutter(s: number): void;
}
/** So long the picture takes to be another one, and the walk to have its own angle again (s). Estimates. */
const DISSOLVE = 0.7, WIDEN = 0.6;
/** So long the men are worked out in one picture (ms); estimate. */ const PIECE = 24, GONE = new Error("the visitor went on");
const ease = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * k * (10 - 15 * k + 6 * k * k); };
/** The scene in the room for a visitor who wants it (key C): 1913, then 1914, and again. Space: the same second in the other year; a step leaves it. */
export class WheelWalk {
  on = false; s = 0; private shade = 1; private wide = 1; private from = 58; private signed = false; private readonly even = new Steady();
  constructor(private readonly h: WheelHand) {}
  /** At once at second s of the year the room stands in. */
  start(s = 0): void { const v = this.h.visitor, r = this.h.room(); if (!r) return; this.h.hold(); this.shade = 0; this.wide = 1; this.s = s; this.even.reset(); if (!this.on) { this.on = true; v.fly = false; v.steady = true; this.h.changed(true); } if (s < SAID / 2) this.h.words(...SAYS[r.year], SAID - s); else this.h.words("", "", 0); }
  /** While the men are worked out for the moment jumped to; until then the picture shown last stays and the room is left alone. */ getting = false; private turnNo = 0;
  /** As start(), in this year; the men are worked out before, a few in each picture: all in one made a picture of half a second. */
  async begin(y: Year = "1913", s = 0): Promise<void> {
    const r = this.h.room(); if (!r || this.getting) return; this.h.hold(); this.h.reveal(0); this.h.shutter(0); this.say(false); this.getting = true; const no = ++this.turnNo; let from = 0;
    const next = async (): Promise<void> => { await new Promise((q) => requestAnimationFrame(q)); from = performance.now(); if (no !== this.turnNo || !this.getting) throw GONE; };
    try { if (r.year !== y) { mark(r, false); lead(r, null); await this.h.turn(y); } this.start(s); this.h.reveal(0); await next(); await ready(r, followWheel(r, y, s), async () => { if (performance.now() - from > PIECE) await next(); }); await next(); this.getting = false; } catch (e) { if (e !== GONE) throw e; }
  }
  /** Space: the other year at the same second. */
  other(y: Year): void { if (!this.getting && y !== this.h.room()?.year) void this.begin(y, this.s); }
  /** He goes on by himself from where he is. */
  stop(): void { if (!this.on) return; this.on = this.getting = false; const v = this.h.visitor, r = this.h.room(); v.led(null); v.steady = false; this.say(false); this.h.shutter(0); if (r) { mark(r, false); lead(r, null); } this.from = this.h.camera.fov; this.wide = 0; if (this.shade < 1) { this.shade = 1; this.h.reveal(1); } this.h.changed(false); }
  private say(on: boolean): void { if (on !== this.signed) { this.signed = on; this.h.sign(on ? "time runs faster" : ""); } }
  /** On a phone held upright the picture keeps its width. */ private angle(v: number): void { const c = this.h.camera; if (this.on && c.aspect < 1.6) v = (2 * Math.atan((Math.tan((v * Math.PI) / 360) * 1.6) / c.aspect) * 180) / Math.PI; if (Math.abs(c.fov - v) > 1e-3) { c.fov = v; c.updateProjectionMatrix(); } }
  /** Before the picture: how many times as fast as life the plant runs in it; null: the wheel has no say. */
  step(dt: number, paused: boolean): number | null {
    if (this.shade < 1) { this.shade = Math.min(1, this.shade + dt / DISSOLVE); this.h.reveal(this.shade); }
    if (!this.on) { if (this.wide < 1) { this.wide = Math.min(1, this.wide + dt / WIDEN); this.angle(this.from + (this.h.fov() - this.from) * ease(this.wide)); } return null; }
    const r = this.h.room()!, y = r.year; if (!paused && this.s >= WHEEL_SECONDS && this.shade >= 1) { void this.begin(y === "1913" ? "1914" : "1913"); return 0; }
    const a = followWheel(r, y, this.s), to = paused ? this.s : this.s + this.even.step(dt), b = followWheel(r, y, to); this.s = to; lead(r, b); r.t[y] = a.plant; this.h.visitor.led(b.at); this.angle(b.fov); this.h.shutter(paused ? 0 : b.shutter); this.say(b.fast && !paused); return paused || dt <= 0 ? 0 : (b.plant - a.plant) / dt;
  }
  /** After the plant has moved: the light goes with the wheel. */
  after(): void { const r = this.h.room(); if (r && this.on) mark(r, true); }
}
