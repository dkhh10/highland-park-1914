// The men who have a part in their hands, lead it, lower it or push it (D259), over the whole way of the part: does a body go through the car, the hall or another man?
// The same bodies and depths as bodies.ts. What he holds himself is left out: his hands and chest belong to it (contact.test.ts). Twice a second, each man seen from 3 m.
import * as THREE from "three/webgpu";
import type { Year } from "../../contract";
import { hall, inside, limbs, limbsIn, between, type Limb } from "../../cars/test/clash";
import { contact } from "../../cars/test/contact";
import { parts } from "../../cars/test/parts";
import { B, HALL, wx } from "../plan";
import { OPENING } from "../tour";
import { clothed, DEEP } from "./bodies";
import { Plant } from "./helpers";

const UNDER = /^(links|sling|hook|hoist|saddle|chain|sprocket|dog|skid|slide|friction)$/;
/** Names of the pieces that belong to what he handles. */
const OWN: [RegExp, RegExp][] = [[/^wheel/, /^(wheel_[fr]|nut|hub_cap)$/], [/^hoist_motor$/, /^(motor\w*|pans?|commutator|spark\w*)$/], [/^driver$/, /^(tank\w*|steering|pans?|motor_pan|floor\w*|dash\w*)$/], [/^car$/, /^$/]];
const owns = (part: string, thing: string, key: string): boolean => key.startsWith("h/") || thing === part || thing.startsWith(`${part}_`) || OWN.some(([a, b]) => a.test(part) && b.test(thing));
export interface Way { part: string; slot: number; at: string; line: number; man: string; pictures: number; /** Pictures in which he was in something. */ bad: number; worst: Map<string, { deep: number; n: number; phase: string; u0: number; u1: number; t: number }> }

export async function inHands(year: Year, o: { seconds?: number; every?: number; only?: RegExp } = {}): Promise<Way[]> {
  const out = new Map<string, Way>(), solids = (await hall())[year], I = new THREE.Matrix4(), v = new THREE.Vector3(), every = o.every ?? 0.5; let done = new Set<string>();
  const span = new Map<string, string>(), passes = new Map<string, number>(); // two whole ways of the same part, place and line are enough
  await contact({ play: (each) => {
    const P = new Plant(year); P.seek(OPENING[year]); let n = 0;
    for (let t = 0; t < (o.seconds ?? 240); t += every) {
      const f = P.step(every); f.dt = 1 / 30; done = new Set(); const todo = f.men.filter((m) => { const h = m.handling; if (!h || (o.only && !o.only.test(h.part))) return false; const k = `${h.part}|${h.slot}|${h.at}|${year === "1914" ? Math.round((m.x - B.lineX[0]) / 3.6) : 0}`, own = `${m.id}|${h.carId}`; if (span.get(k + own)) return true; const c = passes.get(k) ?? 0; if (c >= 2) return false; passes.set(k, c + 1); span.set(k + own, "x"); return true; });
      for (const m of todo) { if (done.has(m.id)) continue; each({ t: ++n / 30, shot: 0, year, at: [m.x + (m.x > wx(790) ? -3 : 3), 1.6, m.z, m.x > wx(790) ? -Math.PI / 2 : Math.PI / 2, 0], f, clock: 1, lines: false, plant: P.t }); }
    }
  }, look: (P) => {
    const all = [...P.now.values()].filter((s) => !UNDER.test(s.part)), at = (id: string): Limb[] | null => { const l = limbs(P, id); return l?.length ? clothed(l) : null; };
    for (const m of P.f.men) {
      const h = m.handling; if (!h || done.has(m.id) || (o.only && !o.only.test(h.part)) || Math.hypot(m.x - P.eye.x, m.z - P.eye.z) > 5 || (m.x - P.eye.x) * P.look.x < 0) continue; const L = at(m.id)?.filter((l) => l.name !== "forearm"); if (!L) continue; done.add(m.id);
      const line = year === "1914" ? B.lineX.reduce((p, x, i) => (Math.abs(x - m.x) < Math.abs(B.lineX[p] - m.x) ? i : p), 0) + 1 : 0, k = `${h.part}|${h.slot}|${h.at}|${line}`; let w = out.get(k); if (!w) out.set(k, (w = { part: h.part, slot: h.slot, at: h.at, line, man: m.id, pictures: 0, bad: 0, worst: new Map() })); w.pictures++; let fault = false;
      const note = (what: string, deep: number): void => { if (deep <= DEEP) return; fault = true; const e = w.worst.get(what); if (!e) w.worst.set(what, { deep, n: 1, phase: h.phase, u0: h.u, u1: h.u, t: P.t }); else { e.n++; if (deep > e.deep) { e.deep = deep; e.phase = h.phase; e.t = P.t; } if (e.phase === h.phase) { e.u0 = Math.min(e.u0, h.u); e.u1 = Math.max(e.u1, h.u); } } };
      for (const s of all) { if (owns(h.part, s.part, s.key) || s.c.distanceTo(v.set(m.x, m.y + 0.9, m.z)) > parts.get(s.part)!.radius + 1.2) continue; for (const [limb, d] of limbsIn(L, s, I.copy(s.m).invert())) note(`${limb} in ${s.part}`, d); }
      for (const s of solids) { if (Math.hypot(s.c.x - m.x, s.c.z - m.z) > s.r + 0.7) continue; for (const l of L) for (const u of [0, 0.25, 0.5, 0.75, 1]) note(`${l.name} in ${s.name}`, inside(s, v.lerpVectors(l.a, l.b, u))); }
      for (const q of P.f.men) { if (q === m || Math.hypot(q.x - m.x, q.z - m.z) > 1.4) continue; const N = at(q.id); if (!N) continue; let d = 0; for (const a of L) for (const b of N) d = Math.max(d, a.r + b.r - between(a, b)); note(`body in man (${q.handling ? `${q.handling.part} ${q.handling.slot}` : `${q.action}${process.env.WHO ? ` ${q.id} ${q.op ?? ""} v${q.speed.toFixed(1)} ${(q.x - m.x).toFixed(2)}/${(q.z - m.z).toFixed(2)}` : ""}`})`, d); }
      if (fault) w.bad++;
    }
  } });
  void HALL; return [...out.values()];
}
export const tell = (l: Way[]): string => [...l].sort((a, b) => a.part < b.part ? -1 : a.part > b.part ? 1 : a.line - b.line || a.slot - b.slot).map((w) => `${w.part} man ${w.slot}${w.at ? ` ${w.at}` : ""}${w.line ? ` line ${w.line}` : ""} (${w.man}): in something in ${w.bad} of ${w.pictures} pictures; ${[...w.worst].sort((a, b) => b[1].deep - a[1].deep).slice(0, 7).map(([k, e]) => `${k} ${(e.deep * 100).toFixed(0)} cm x${e.n} (${e.phase} ${e.u0.toFixed(1)}-${e.u1.toFixed(1)})`).join(", ")}`).join("\n");
