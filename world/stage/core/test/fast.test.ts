import { describe, expect, it } from "vitest";
import type { ManPose, StageFrame, Year } from "../../contract";
import { calm, playOf } from "../../men/timing";
import { Fast, LAG, QUICK } from "../fast";
import { LAPSE, RIDE } from "../ride";
import { ridden } from "./ridden";

/** Farthest that anything shown may go between two pictures at 60 a second (m): a quick walk, and as much again for catching up with a small step. A man whose shoulders are half a metre wide then always covers most of where he was. */
const STEP = 0.1;
const by = <T extends { id: string | number }>(l: readonly T[]) => new Map(l.map((p) => [String(p.id).replace(/^\d+~/, ""), p]));

describe("fast time on the ride", () => {
  const fast = new Fast(), top: Record<Year, number> = { "1913": 0, "1914": 0 }, wrong: string[] = [], alone: string[] = [], seen = { fast: 0, real: 0 }, turns = { fast: 0, real: 0 };
  let off = 0, step = 0, realAway = 0, realMoved = 0, twice = 0, invented = 0, own = 0, behind = 0, away = 0, all = 0, year = "", last: { t: number; f: StageFrame; raw: StageFrame; b: number; men: Map<string, ManPose>; scene: number } | null = null;
  ridden((s) => {
    if (s.skipped || s.year !== year) { fast.clear(); last = null; year = s.year; }
    const raw: StageFrame = { ...s.f, speed: s.rate, dt: 1 / 60 }, f = fast.view(raw, RIDE[s.year].car), b = s.ride.behind;
    top[s.year] = Math.max(top[s.year], s.rate);
    if (!s.f.cars.some((c) => c.id === RIDE[s.year].car) === f.cars.some((c) => c.id === RIDE[s.year].car)) own++;
    for (const k of ["men", "trucks", "cars"] as const) {
      const truth = by(raw[k] as unknown as { id: string | number; x: number; z: number }[]), now = by(f[k] as unknown as { id: string | number; x: number; z: number }[]), old = last && by(last.f[k] as unknown as { id: string | number; x: number; z: number }[]);
      if (now.size !== f[k].length) twice++;
      all += raw[k].length; away += raw[k].length - f[k].length;
      if (s.rate <= 1.001 && s.ride.linger === 0) realAway += raw[k].length - f[k].length;
      for (const [id, p] of now) {
        const t = truth.get(id); if (!t) { invented++; continue; }
        const { x: _, z: __, id: ___, ...does } = p as unknown as Record<string, unknown>, { x: _x, z: _z, id: _i, ...did } = t as unknown as Record<string, unknown>;
        if (Object.keys(did).some((q) => did[q] !== does[q])) invented++;
        const d = Math.hypot(p.x - t.x, p.z - t.z); off = Math.max(off, d); if (s.rate <= 1.001) realMoved = Math.max(realMoved, d);
        const q = old?.get(id); if (q && q.id === p.id && !(k === "cars" && Number(id) === RIDE[s.year].car)) { const g = Math.hypot(p.x - q.x, p.z - q.z); if (s.rate > 1.5) step = Math.max(step, g); if (s.rate > 1.5 && g > STEP) wrong.push(`${s.year} ${s.t.toFixed(2)} ${k} ${id} ${g.toFixed(2)}`); }
      }
    }
    // a truck that rolls has its man at the bar, in what is drawn as in the simulation (F80)
    for (const t of f.trucks) {
      const q = last?.f.trucks.find((u) => u.id === t.id); if (!q || Math.hypot(t.x - q.x, t.z - q.z) < 0.004) continue;
      const bar = (m: ManPose, u: { x: number; z: number; heading: number } = t) => Math.hypot(m.x - u.x + Math.sin(u.heading) * 1.65, m.z - u.z + Math.cos(u.heading) * 1.65); // others go by behind him, with trucks of their own
      const his = raw.men.filter((m) => m.action === "push_truck" && bar(m) < 1.2 && !raw.trucks.some((u) => u.id !== t.id && bar(m, u) < bar(m))).sort((a, b) => bar(a) - bar(b))[0]?.id;
      if (his && !f.men.some((m) => m.id === his || m.id.endsWith(`~${his}`))) alone.push(`${s.year} ${s.t.toFixed(2)} ${t.id}`);
    }
    // the hands' own clock goes on as life does at most, whatever the plant's does, and never back
    if (last && last.scene === s.ride.scene) { const go = raw.t / 1000 - b - (last.raw.t / 1000 - last.b); behind = Math.max(behind, go - (s.t - last.t), -go); }
    if (last) for (const m of f.men) {
      const q = last.men.get(m.id); if (!q || q.action !== m.action || q.op !== m.op || q.posture !== m.posture || q.carrying !== m.carrying || q.handling?.part !== m.handling?.part || q.speed > 0.05 || m.speed > 0.05) continue;
      calm.behind = last.b * 1000; const u = playOf(q, s.year, last.raw.t, last.raw.speed); calm.behind = b * 1000; const v = playOf(m, s.year, raw.t, raw.speed), d = Math.abs(v.phase - u.phase), k = s.rate > 1.5 ? "fast" : "real";
      seen[k]++; if (u.clip !== v.clip || Math.min(d, 1 - d) > 0.05) turns[k]++;
    }
    const kept = <T>(l: readonly T[]) => l.map((q) => ({ ...q })); // the choreography goes on with the same objects
    last = { t: s.t, f: { ...f, men: kept(f.men), trucks: kept(f.trucks), cars: kept(f.cars) }, men: new Map(f.men.map((q) => [q.id, { ...q }])), raw: { ...raw }, b, scene: s.ride.scene };
  });
  calm.behind = null;
  console.log({ off, step, realAway, realMoved, behind, seen, turns, away: away / all });
  it("runs equally fast in both years", () => { for (const y of ["1913", "1914"] as const) expect(top[y]).toBeCloseTo(LAPSE, 6); });
  it("shows everybody and everything where the simulation has it, at what it does there, once", () => { expect(off).toBeLessThanOrEqual(LAG); expect(invented).toBe(0); expect(twice).toBe(0); expect(own).toBe(0); });
  it("leaves nobody out, and nobody beside his place, while time is real", () => { expect(realAway).toBe(0); expect(realMoved).toBeLessThan(0.05); });
  it("lets nothing jump that is seen", () => { expect(wrong.slice(0, 5)).toEqual([]); });
  it("shows no truck that rolls without the man at its bar", () => { expect(alone.slice(0, 5)).toEqual([]); });
  it("keeps the hands at the pace of life", () => { expect(behind).toBeLessThan(0.002); expect(turns.fast / seen.fast).toBeLessThan(0.01); });
}, 180_000);

it("takes out who goes too quick and puts him in where he stands next, as the same man", () => {
  const F = new Fast(), at = (x: number) => F.view({ men: [{ id: "w7", x, z: 0 }], trucks: [], cars: [], dt: 1 / 60 } as unknown as StageFrame, -1, LAPSE).men;
  expect(at(0)).toHaveLength(1); const s = (QUICK * 6) / 60; let n = 0, x = 0;
  for (let i = 0; i < 20; i++) n += at((x += s)).length;
  expect(n).toBeLessThanOrEqual(1);
  const m = at(x); expect(m).toHaveLength(1); expect(m[0].x).toBe(x); expect(m[0].id).toMatch(/^1~w7$/);
});
