// One flywheel on its way through the hands of three men, in both years (D434 to D436). A pair: the same three pieces of work (magnets 9 to 12, magnets 13 to 16, "do they lie
// true"), the same moments of the work at the same second of the film, seen from the same side and distance. The eye rests while hands work,
// and glides on with the wheel while time runs faster: in 1913 the wheel lies still until a man pushes it, in 1914 it never stops. So whoever changes the year at any second sees the same work done the other way.
// Men, wheels and times are the simulation's; chosen are the wheel, the moments and the place of the eye. Hands at work are seen at the pace of life, waiting and long work run faster (the story's sign).
//
// For the story: `const v = followWheel(room, year, s)` with s from 0 to WHEEL_SECONDS; then room.t[year] = v.plant, room.update(dt, 0), and the camera to v.at and v.fov. The room must stand in that
// year (room.turn). `v.fast`: show the sign. `mark(room, on)`: the light round the wheel.
import * as THREE from "three/webgpu";
import type { Year } from "../contract";
import type { Visitor } from "../core/controls";
import { along, Clock, stretches, towards, type Mark, type Pose } from "../story/scene";
import { toWorld } from "./crew";
import { WHEEL } from "./hand";
import type { Room } from "./index";
import type { Shop } from "./jobs";
import { PLAN } from "./plan";

/** Lengths in the film (s), the same in both years: four times hands at the pace of life, and between them time that runs faster. */
export const LIFE = [4.9, 4, 3, 4] as const, QUICK = [2.3, 1.4, 2.3] as const;
export const WHEEL_SECONDS = LIFE.reduce<number>((a, b) => a + b, 0) + QUICK.reduce<number>((a, b) => a + b, 0);
/** Second of the film at which each piece begins that is seen at the pace of life. */
export const BEGINS = LIFE.map((_, i) => LIFE.slice(0, i).reduce<number>((a, b) => a + b, 0) + QUICK.slice(0, i).reduce<number>((a, b) => a + b, 0));
/** The wheel, its three men (from 0), and the second of the plant at which each of the four pieces begins: the first man's last bolts and the push (1914: he lets go); the next takes it and sets magnets; he is done; the third takes it.
 *  Found by looking through all wheels of the record; wheel.test.ts holds that hands do there what is said here. */
export const TRIP: Record<Year, { unit: number; men: readonly [number, number, number]; from: readonly [number, number, number, number] }> = {
  "1913": { unit: 1510, men: [3, 4, 5], from: [48.2, 69.2, 88.9, 107] },
  "1914": { unit: 1105, men: [2, 3, 4], from: [139.7, 188.6, 204.8, 261.5] },
};
const clock = (y: Year): Clock => { const f = TRIP[y].from; return new Clock(f[0], stretches(LIFE.flatMap((l, i) => (i < 3 ? [l, [QUICK[i], f[i + 1] - f[i] - l] as const] : [l])))); };
const CLOCKS: Record<Year, Clock> = { "1913": clock("1913"), "1914": clock("1914") };
/** The eye against the middle of the picture: along the line, height over the rails, across it to the side without men (m); what it looks at; height of the picture (degrees). The third man of 1914 stands on this side: there the eye keeps further back along
 *  the line and looks past him, so that his arms come in from the edge of the picture and his back does not fill it. */
const EYE: readonly Mark[] = [[0, -0.42, 0.68, 1.6, 0.03, 0.13, -0.1, 40], [BEGINS[2] + 1, -0.42, 0.68, 1.6, 0.03, 0.13, -0.1, 40], [BEGINS[3], -1.6, 0.6, 1.5, 0, 0.13, -0.05, 37], [WHEEL_SECONDS, -1.6, 0.6, 1.5, 0, 0.13, -0.05, 37]];
/** The wheel stands so far left of the middle at the beginning of a piece (m). */
const LEFT = 0.16;
const ease = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * k * (10 - 15 * k + 6 * k * k); };

/** What the picture turns on (m along the line). By the same rule in both years: while hands are seen it stands still, so that one sees whether the wheel moves and what moves it; while time runs faster the eye glides on with the wheel. */
export function middle(shop: Shop, y: Year, s: number): number {
  const { unit, from } = TRIP[y], at = (i: number): number => shop.wheelX(unit, from[i]) + LEFT; let x = at(0); for (let i = 0; i < 3; i++) x += (at(i + 1) - at(i)) * ease((s - BEGINS[i] - LIFE[i]) / QUICK[i]); return x;
}
export interface View { /** Second of the plant, and how many times as fast as life it runs. */ plant: number; rate: number; fast: boolean; /** Eye and look on the line itself: along, up, to the visitor's side (m). */ eye: [number, number, number]; look: [number, number, number]; fov: number }
/** The film at second s on the line itself, without a room: for tests. After its end time goes on at the pace of life and the eye stays with the wheel. */
export function viewOf(shop: Shop, y: Year, s: number): View {
  const c = CLOCKS[y].at(s), e = along(EYE, s), x = middle(shop, y, s), r = PLAN[shop.state].rail; return { plant: c.plant, rate: c.rate, fast: c.rate > 1.5, eye: [x + e[0], r + e[1], e[2]], look: [x + e[3], r + e[4], e[5]], fov: e[6] };
}
export interface Followed { plant: number; rate: number; fast: boolean; at: Pose; fov: number }
/** The film in the room: place and look of the eye in the world. */
export function followWheel(room: Room, y: Year, s: number): Followed {
  const l = room.line_, v = viewOf(l.shop, y, s), w = (p: [number, number, number]): number[] => { const [x, z] = toWorld(l.place, p[0], p[2]); return [x, p[1], z]; }; return { plant: v.plant, rate: v.rate, fast: v.fast, at: towards(w(v.eye), w(v.look)), fov: v.fov };
}

/** The light that lies round the wheel so that it is known again: a mark for the visitor, not a part of it. Height over the rails and thickness (m), brightness; estimates by eye. */
const RING = { up: 0.012, thick: 0.0032, light: 0.55 };
export function halo(): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ name: "magneto.mark", fog: false }); m.color.setRGB(RING.light, RING.light * 0.86, RING.light * 0.62);
  const o = new THREE.Mesh(new THREE.TorusGeometry(WHEEL.r + 0.006, RING.thick, 6, 96).rotateX(Math.PI / 2), m); o.name = "mark"; o.visible = false; return o;
}
let lit: THREE.Object3D | null = null;
/** Lays the light round the wheel of this year where the wheel is now, or takes it away. After room.update. */
export function mark(room: Room, on: boolean): void { const l = room.line_, m = l.mark; if (lit) lit.visible = false; lit = on ? m : null; if (on) m.visible = true; if (on) m.position.set(l.shop.wheelX(TRIP[room.year].unit, room.t[room.year]), PLAN[l.shop.state].rail + RING.up, 0); }

export interface WheelHand { visitor: Visitor; camera: THREE.PerspectiveCamera; room(): Room | null; /** Keeps the picture shown last, and its share of the new one. */ hold(): void; reveal(a: number): void; sign(text: string): void; /** Height of the picture (degrees) of the walk. */ fov(): number; changed(on: boolean): void }
/** So long the picture takes to be another one, the walk to have its own angle again, and the last piece goes on before it all begins anew (s). Estimates. */
const DISSOLVE = 0.6, WIDEN = 0.6, STAYS = 1.5;
/** So long the men are worked out in one picture (ms); estimate. */ const PIECE = 36, GONE = new Error("the visitor went on");
/** The visitor's own wheel in the room: a key begins, Space keeps it (the same second in the other year), a step leaves it. */
export class WheelWalk {
  on = false; s = 0; private shade = 1; private wide = 1; private from = 58; private signed = false;
  constructor(private readonly h: WheelHand) {}
  start(s = 0): void { const v = this.h.visitor; if (!this.h.room()) return; this.h.hold(); this.shade = 0; this.wide = 1; this.s = s; if (!this.on) { this.on = true; v.fly = false; v.steady = true; this.h.changed(true); } }
  /** While the men are worked out for the moment jumped to; until then the picture shown last stays and the room is left alone. */ getting = false; private turnNo = 0;
  /** As start(), but the men are worked out before, a few in each picture: all in one made a picture of half a second. */
  async begin(): Promise<void> {
    const r = this.h.room(); if (!r || this.getting) return; this.start(); this.h.reveal(0); this.getting = true; const no = ++this.turnNo, y = r.year, v = followWheel(r, y, 0), eye = { x: v.at[0], z: v.at[2] }, crew = r.line_.crew; let from = 0;
    const next = async (): Promise<void> => { await new Promise((q) => requestAnimationFrame(q)); from = performance.now(); if (no !== this.turnNo || !this.getting) throw GONE; };
    // one man a moment earlier: so the crew takes time to run at the pace of life, not to have jumped, and what is worked out is what the next pictures ask for
    try { await next(); crew.fast = false; crew.pose(v.plant - 0.001, eye, 0); await crew.prepare(v.plant, eye, async () => { if (performance.now() - from > PIECE) await next(); }); await next(); this.getting = false; } catch (e) { if (e !== GONE) throw e; }
  }
  /** He does not wait for the men (Space). */
  go(): void { this.getting = false; }
  /** He goes on by himself from where he is. */
  stop(): void { if (!this.on) return; this.on = this.getting = false; const v = this.h.visitor, r = this.h.room(); v.led(null); v.steady = false; this.say(false); if (r) mark(r, false); this.from = this.h.camera.fov; this.wide = 0; if (this.shade < 1) { this.shade = 1; this.h.reveal(1); } this.h.changed(false); }
  private say(on: boolean): void { if (on !== this.signed) { this.signed = on; this.h.sign(on ? "time runs faster" : ""); } }
  /** On a phone held upright the picture keeps its width. */ private angle(v: number): void { const c = this.h.camera; if (this.on && c.aspect < 1.2) v = (2 * Math.atan((Math.tan((v * Math.PI) / 360) * 1.2) / c.aspect) * 180) / Math.PI; if (Math.abs(c.fov - v) > 1e-3) { c.fov = v; c.updateProjectionMatrix(); } }
  /** Before the picture: how many times as fast as life the plant runs in it; null: the wheel has no say. */
  step(dt: number, paused: boolean): number | null {
    if (this.shade < 1) { this.shade = Math.min(1, this.shade + dt / DISSOLVE); this.h.reveal(this.shade); }
    if (!this.on) { if (this.wide < 1) { this.wide = Math.min(1, this.wide + dt / WIDEN); this.angle(this.from + (this.h.fov() - this.from) * ease(this.wide)); } return null; }
    const r = this.h.room()!, y = r.year; if (!paused && this.s > WHEEL_SECONDS + STAYS && this.shade >= 1) { void this.begin(); return 0; }
    const a = followWheel(r, y, this.s), to = paused ? this.s : this.s + dt, b = followWheel(r, y, to); this.s = to; r.t[y] = a.plant; this.h.visitor.led(b.at); this.angle(b.fov); this.say(b.fast && !paused); return paused || dt <= 0 ? 0 : (b.plant - a.plant) / dt;
  }
  /** After the plant has moved: the light goes with the wheel. */
  after(): void { const r = this.h.room(); if (r && this.on) mark(r, true); }
}
