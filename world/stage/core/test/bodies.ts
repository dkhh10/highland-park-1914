// Who stands in something while he works? All men at their work points in both years, with the bodies they are drawn with at that moment: the clip each one
// plays, his size, stance and lean (cars/test/contact.ts gives the bones, clash.ts the limbs). When clips change, this follows by itself.
// A visitor is set down every few metres along the hall; the plant runs on between the rounds.
import * as THREE from "three/webgpu";
import type { ManPose, Year } from "../../contract";
import { contact, type Seen } from "../../cars/test/contact";
import { between, limbs, type Limb } from "../../cars/test/clash";
import { parts } from "../../cars/test/parts";
import { Skin } from "../../cars/test/contact";
import { opNumber } from "../ops";
import { B, FT, HALL, wx } from "../plan";
import { OPENING } from "../tour";
import { Plant } from "./helpers";
import type { Look } from "./led";

/** So deep (m) a limb may be in a part: cloth gives way. Limbs are thinner than the clothes. */
export const DEEP = 0.03;
/** Metres between two places of the visitor, and from him to a man who still counts; the men module is asked for all within 18 m. */
const STOP = 12, NEAR = 11;
/** Neither machine nor part: they carry a car or run under it. */
const UNDER = /^(links|sling|hook|hoist|saddle|chain|sprocket|dog|skid|slide|friction)$/;
/** Below the elbow a man reaches into the car on purpose; the hands have a test of their own (contact.test.ts). */
const COUNTS = (l: Limb): boolean => l.name !== "forearm";

export interface Hit { year: Year; op: number; man: string; line: number; side: string; limb: string; what: string; deep: number; pictures: number; first: number; clip: string; place: string }
export interface Heads { year: Year; a: string; b: string; ops: string; middle: number; gap: number; t: number }
export interface Bodies { hits: Hit[]; heads: Heads[]; /** Pictures of men at work that were measured, by operation and line. */ seen: Map<string, number> }

export async function bodies(year: Year, o: { seconds?: number; every?: number } = {}): Promise<Bodies> {
  const seconds = o.seconds ?? 240, every = o.every ?? 8, hits = new Map<string, Hit>(), heads = new Map<string, Heads>(), seen = new Map<string, number>(), skins = new Map<string, Skin>();
  const skin = (n: string): Skin => { let s = skins.get(n); if (!s) { const l = parts.get(n)!.lods; skins.set(n, (s = new Skin(l[Math.min(2, l.length - 1)]))); } return s; };
  const I = new THREE.Matrix4(), w = new THREE.Vector3(), done = new Set<string>(); let plant = 0;
  const line = (x: number): number => (year === "1914" ? B.lineX.findIndex((q) => Math.abs(q - x) < 1.6) + 1 : 0);
  const play = (each: (l: Look) => void): void => {
    const P = new Plant(year); P.seek(OPENING[year]); let n = 0;
    for (let t = 0; t < seconds; t += every) {
      const f = P.step(every); f.dt = 1 / 30; done.clear(); plant = t + every;
      for (let z = HALL.southZ - 4; z > HALL.northZ; z -= STOP) for (const yaw of [0, Math.PI]) each({ t: ++n, shot: 0, year, at: [wx(790), 1.6, z, yaw, 0], f, clock: 1, lines: false, plant: P.t });
    }
  };
  await contact({ play, look: (P) => {
    const near = P.f.men.filter((m) => Math.hypot(m.x - P.eye.x, m.z - P.eye.z) < NEAR && (m.z - P.eye.z) * P.look.z >= 0), all = [...P.now.values()].filter((s) => !UNDER.test(s.part));
    const at = (m: ManPose): Limb[] | null => { const l = limbs(P, m.id); return l && l.length ? l : null; };
    for (const m of near) {
      if (m.action !== "work" || !m.target || m.handling || !m.op || m.speed > 0.1 || done.has(m.id)) continue; const L = at(m); if (!L) continue; done.add(m.id);
      const c = P.f.cars.reduce((p, q) => (Math.hypot(q.x - m.target![0], q.z - m.target![2]) < Math.hypot(p.x - m.target![0], p.z - m.target![2]) ? q : p)), S = Math.sin(c.heading), K = Math.cos(c.heading), left = (m.x - c.x) * K - (m.z - c.z) * S, ahead = (m.x - c.x) * S + (m.z - c.z) * K;
      const op = opNumber(m.op), who = `${op} ${line(c.x)}`; seen.set(who, (seen.get(who) ?? 0) + 1);
      const note = (limb: string, what: string, deep: number): void => {
        const k = `${m.id}|${op}|${limb}|${what}`, h = hits.get(k);
        if (h) { h.pictures++; if (deep > h.deep) { h.deep = deep; h.clip = P.clip(m.id) ?? ""; } return; }
        hits.set(k, { year, op, man: m.id, line: line(c.x), side: left > 0 ? "left" : "right", limb, what, deep, pictures: 1, first: OPENING[year] + plant, clip: P.clip(m.id) ?? "", place: `${ahead.toFixed(2)} ahead ${Math.abs(left).toFixed(2)} out` });
      };
      for (const s of all) {
        const R = parts.get(s.part)!.radius; if (Math.hypot(s.c.x - m.x, s.c.z - m.z) > R + 1.2) continue; I.copy(s.m).invert(); const wheel = /^wheel_[fr]$/.test(s.part), most = new Map<string, number>();
        for (const l of L) { if (!COUNTS(l)) continue; for (let k = 0; k <= 6; k++) { w.lerpVectors(l.a, l.b, k / 6).applyMatrix4(I); // a wheel is a full disc: nobody works through its spokes
          const g = wheel ? Math.hypot(Math.max(0, Math.hypot(w.y, w.z) - 0.38), Math.max(0, Math.abs(w.x) - 0.035)) : skin(s.part).gap(w); if (l.r - g > DEEP) most.set(l.name, Math.max(most.get(l.name) ?? 0, l.r - g)); } }
        for (const [limb, d] of most) note(limb, s.part, d);
      }
      for (const q of near) {
        if (q === m || Math.hypot(q.x - m.x, q.z - m.z) > 2.2) continue; const N = at(q); if (!N) continue; let d = 0; for (const a of L) for (const b of N) d = Math.max(d, a.r + b.r - between(a, b)); if (d > DEEP) note("body", `man ${q.id} (${q.action} ${opNumber(q.op)})`, d);
        const a = L.find((l) => l.name === "head"), b = N.find((l) => l.name === "head"); if (!a || !b) continue; const mid = between(a, b), k = [m.id, q.id].sort().join("|"), h = heads.get(k); if (mid < 0.5 && (!h || mid < h.middle)) heads.set(k, { year, a: m.id, b: q.id, ops: `${op}/${opNumber(q.op)}`, middle: mid, gap: mid - a.r - b.r, t: OPENING[year] + plant });
      }
    }
  } });
  return { hits: [...hits.values()].sort((a, b) => b.deep - a.deep), heads: [...heads.values()].sort((a, b) => a.middle - b.middle), seen };
}
export type { Seen };
