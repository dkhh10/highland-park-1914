// Who stands in something while he works? All men at their work points in both years, with the bodies they are drawn with at that moment: the clip each one
// plays, his size, stance and lean (cars/test/contact.ts gives the bones, clash.ts the limbs). When clips change, this follows by itself.
// A visitor is set down every few metres along the hall; the plant runs on between the rounds.
import * as THREE from "three/webgpu";
import type { ManPose, Year } from "../../contract";
import { contact, type Seen } from "../../cars/test/contact";
import { between, limbs, limbsIn, type Limb } from "../../cars/test/clash";
import { parts } from "../../cars/test/parts";
import { opNumber } from "../ops";
import { B, FT, HALL, wx } from "../plan";
import { OPENING } from "../tour";
import { Plant } from "./helpers";
import { led, type Look } from "./led";

/** So deep (m) a limb, clothes included, may be in a part: cloth gives way (estimate). */
export const DEEP = 0.03;
/** Metres between two places of the visitor, and from him to a man who still counts; the men module is asked for all within 18 m. */
const STOP = 12, NEAR = 11;
/** Seconds a man has stood at a point before it counts as one: before that he is still coming in from his walk. */
const SETTLED = 1.5;
/** The crews of operations 1 and 2 of 1914 walk beside the frame with their hands on it, up to 0.35 m/s: they are at work, not on their way. */
const BESIDE = /^chassis\.B\.op0[12]\b/;
/** Neither machine nor part: they carry a car or run under it. */
const UNDER = /^(links|sling|hook|hoist|saddle|chain|sprocket|dog|skid|slide|friction)$/;
// Of the forearm the upper two thirds count (limbs() of clash.ts ends it there): the hand is at the part on purpose and has a test of its own (contact.test.ts), but nobody works through a wheel or the frame.

/** The body as thick as it is drawn, clothes included: median distance of the cloth from the axis of the limb, all four builds (cm): trunk 10 in front, 15.5 to the sides, 16 behind;
 * thigh 10.5; shin 7.5 (measured 24 December on the drawn outfits, 60 men). limbs() of clash.ts is thinner on purpose. The trunk is two rods side by side, set back. */
const TRUNK = { r: 0.125, side: 0.035, back: 0.03 } as const, THICK: Readonly<Record<string, number>> = { thigh: 0.105, shin: 0.075 };
export function clothed(L: Limb[]): Limb[] {
  const hips = L.filter((l) => l.name === "thigh").map((l) => l.a), across = hips[0].clone().sub(hips[1]).setY(0).normalize(), out: Limb[] = []; // his left first
  for (const l of L) {
    if (l.name === "trunk") { const up = l.b.clone().sub(l.a).normalize(), front = across.clone().cross(up).normalize(); for (const q of [1, -1]) { const d = across.clone().multiplyScalar(q * TRUNK.side).addScaledVector(front, -TRUNK.back); out.push({ a: l.a.clone().add(d), b: l.b.clone().add(d), r: TRUNK.r, name: "trunk" }); } }
    // the thigh ends before the knee: a rod of its thickness would stand out in front of a bent knee
    else out.push(l.name === "thigh" ? { ...l, b: l.b.clone().lerp(l.a, 0.1), r: THICK.thigh } : { ...l, r: THICK[l.name] ?? l.r });
  }
  return out;
}

export interface Hit { year: Year; op: number; man: string; line: number; side: string; limb: string; what: string; deep: number; pictures: number; first: number; clip: string; place: string }
export interface Heads { year: Year; a: string; b: string; ops: string; middle: number; gap: number; t: number }
export interface Bodies { hits: Hit[]; heads: Heads[]; /** Pictures of men at work that were measured, by operation and line. */ seen: Map<string, number>; /** Men at work that were measured, one picture each, and how many of these stood in something or head in head. */ all: number; bad: number; /** Work points of the run (man, operation, place at the car) and those of them that no picture showed. */ points: number; missed: string[] }

type Worker = ManPose & { target: [number, number, number]; op: string };
/** At work at a point, standing, nothing in hands that a phase of handling moves. */
const working = (m: ManPose, without?: number): m is Worker => m.action === "work" && !!m.target && !m.handling && !!m.op && opNumber(m.op) !== without && m.speed <= (BESIDE.test(m.op) ? 0.4 : 0.1);
/** Man, operation and his work point at the nearest car, to 10 cm. */
const pointOf = (m: Worker, cars: readonly { x: number; z: number; heading: number }[]): string => {
  const [x, , z] = m.target, c = cars.reduce((p, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(p.x - x, p.z - z) ? q : p)), S = Math.sin(c.heading), K = Math.cos(c.heading), a = (x - c.x) * S + (z - c.z) * K, l = (x - c.x) * K - (z - c.z) * S;
  return `${m.id} op ${opNumber(m.op)} at ${Math.hypot(a, l) > 2.5 ? "no car" : `${a.toFixed(1)}/${l.toFixed(1)}`}`;
};

/** `walk`: only what a visitor of the guided walk has in view within 8 m, twice a second, time lapse left out. */
export async function bodies(year: Year, o: { seconds?: number; every?: number; walk?: boolean; /** Seconds played picture by picture before each one that counts. */ run?: number; /** Every how many stops of the eye. */ stops?: number; /** Leave out the men of this operation. */ without?: number } = {}): Promise<Bodies> {
  const seconds = o.seconds ?? 240, every = o.every ?? 8, hits = new Map<string, Hit>(), heads = new Map<string, Heads>(), seen = new Map<string, number>();
  const I = new THREE.Matrix4(), w = new THREE.Vector3(), done = new Set<string>(); let plant = 0, all = 0, bad = 0, tick = 0, counts = true; const stands = new Map<string, { k: string; since: number }>(), wanted = new Set<string>(), taken = new Set<string>();
  const line = (x: number): number => (year === "1914" ? B.lineX.findIndex((q) => Math.abs(q - x) < 1.6) + 1 : 0);
  // Where a man's feet come to rest depends on how he came: a plant in far steps shows stances that no visitor sees. So each view is played at 30 pictures a second and only its last picture counts.
  const smooth = (each: (l: Look) => void): void => {
    let n = 0, k = 0; for (let t = every; t <= seconds; t += every) for (let z = HALL.southZ - 4; z > HALL.northZ; z -= STOP) for (const yaw of [0, Math.PI]) {
      if (k++ % (o.stops ?? 1)) continue; const P = new Plant(year); P.seek(OPENING[year]); for (let q = 0; q < t - o.run! - 1e-6; q += 0.5) P.step(0.5); done.clear(); n += 300; const N = Math.round(o.run! * 30);
      for (let i = 1; i <= N; i++) { const f = P.step(1 / 30); counts = i === N; plant = t; each({ t: ++n / 30, shot: 0, year, at: [wx(790), 1.6, z, yaw, 0], f, clock: 1, lines: false, plant: P.t }); }
    }
  };
  const play = (each: (l: Look) => void): void => {
    const P = new Plant(year); P.seek(OPENING[year]); let n = 0;
    // between the rounds, every half second: a man at a work point that no picture has shown yet gets one from the nearest place of the visitor
    for (let t = 0; t < seconds; t += every) {
      let f = P.step(0.5); for (let u = 0.5; ; u += 0.5) {
        for (const m of f.men) {
          if (!working(m, o.without)) { stands.delete(m.id); continue; }
          const k = pointOf(m, f.cars), was = stands.get(m.id), since = was?.k === k ? was.since : t + u; stands.set(m.id, { k, since }); if (t + u - since < SETTLED) continue; wanted.add(k);
          if (u < every && !taken.has(k)) { f.dt = 1 / 30; done.clear(); plant = t + u; const south = m.z > (HALL.southZ + HALL.northZ) / 2, x = Math.abs(m.x - wx(790)) < 9 ? wx(790) : m.x + 5 * Math.sign(wx(790) - m.x); each({ t: ++n, shot: 0, year, at: [x, 1.6, m.z + (south ? 3 : -3), south ? 0 : Math.PI, 0], f, clock: 1, lines: false, plant: P.t }); }
        }
        if (u >= every) break; f = P.step(0.5);
      }
      f.dt = 1 / 30; done.clear(); plant = t + every;
      let k = 0; for (let z = HALL.southZ - 4; z > HALL.northZ; z -= STOP) for (const yaw of [0, Math.PI]) if (!(k++ % (o.stops ?? 1))) each({ t: ++n, shot: 0, year, at: [wx(790), 1.6, z, yaw, 0], f, clock: 1, lines: false, plant: P.t });
    }
  };
  await contact({ play: o.walk ? (each) => { led(each, undefined, 10); } : o.run ? smooth : play, look: (P) => {
    if (!counts) return;
    if (o.walk && (P.year !== year || P.lapse || tick++ % 5)) return; if (o.walk) { done.clear(); plant = P.t - OPENING[year]; /* seconds of the walk */ }
    const near = P.f.men.filter((m) => Math.hypot(m.x - P.eye.x, m.z - P.eye.z) < (o.walk ? 9.5 : NEAR) && (m.z - P.eye.z) * P.look.z >= 0), things = [...P.now.values()].filter((s) => !UNDER.test(s.part));
    const at = (m: ManPose): Limb[] | null => { const l = limbs(P, m.id); return l && l.length ? clothed(l) : null; };
    for (const m of near) {
      if (!working(m, o.without) || done.has(m.id)) continue; if (o.walk && (Math.hypot(m.x - P.eye.x, m.z - P.eye.z) > 8 || w.set(m.x, m.y + 1, m.z).sub(P.eye).normalize().dot(P.look) < 0.68)) continue; const L = at(m); if (!L) continue; done.add(m.id); all++; let fault = false;
      const c = P.f.cars.reduce((p, q) => (Math.hypot(q.x - m.target![0], q.z - m.target![2]) < Math.hypot(p.x - m.target![0], p.z - m.target![2]) ? q : p)), S = Math.sin(c.heading), K = Math.cos(c.heading), left = (m.x - c.x) * K - (m.z - c.z) * S, ahead = (m.x - c.x) * S + (m.z - c.z) * K;
      const op = opNumber(m.op), who = `${op} ${line(c.x)}`; seen.set(who, (seen.get(who) ?? 0) + 1); taken.add(pointOf(m, P.f.cars));
      const note = (limb: string, what: string, deep: number): void => {
        fault = true;
        const k = `${m.id}|${op}|${limb}|${what}`, h = hits.get(k);
        if (h) { h.pictures++; if (deep > h.deep) { h.deep = deep; h.clip = P.clip(m.id) ?? ""; } return; }
        hits.set(k, { year, op, man: m.id, line: line(c.x), side: left > 0 ? "left" : "right", limb, what, deep, pictures: 1, first: OPENING[year] + plant, clip: P.clip(m.id) ?? "", place: `${ahead.toFixed(2)} ahead ${Math.abs(left).toFixed(2)} out` });
      };
      for (const s of things) {
        const R = parts.get(s.part)!.radius; if (Math.hypot(s.c.x - m.x, s.c.z - m.z) > R + 1.2) continue; const most = limbsIn(L, s, I.copy(s.m).invert()); // cars' function: a wheel is a full disc, a point inside a solid counts from its surface on
        for (const [limb, d] of most) if (d > DEEP) note(limb, s.part, d);
      }
      for (const q of near) {
        if (q === m || Math.hypot(q.x - m.x, q.z - m.z) > 2.2) continue; const N = at(q); if (!N) continue; let d = 0; for (const a of L) for (const b of N) d = Math.max(d, a.r + b.r - between(a, b)); if (d > DEEP) note("body", `man ${q.id} (${q.action} ${opNumber(q.op)})`, d);
        const a = L.find((l) => l.name === "head"), b = N.find((l) => l.name === "head"); if (!a || !b) continue; const mid = between(a, b); if (mid < a.r + b.r) fault = true; const k = [m.id, q.id].sort().join("|"), h = heads.get(k); if (mid < 0.5 && (!h || mid < h.middle)) heads.set(k, { year, a: m.id, b: q.id, ops: `${op}/${opNumber(q.op)}`, middle: mid, gap: mid - a.r - b.r, t: OPENING[year] + plant });
      }
      if (fault) bad++;
    }
  } });
  return { hits: [...hits.values()].sort((a, b) => b.deep - a.deep), heads: [...heads.values()].sort((a, b) => a.middle - b.middle), seen, all, bad, points: wanted.size, missed: [...wanted].filter((k) => !taken.has(k)) };
}
export type { Seen };
