import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import { AT_CAR } from "../../core/wheelkit";
import { ahead, carried, course, deckMatrix, down, LOADS, mineOf, onTruck, places, spot } from "../../deliver";
import type { Carried } from "../../contract";

// F124, D277: in 1913 every part comes from its truck to its stand in the hands of the men of that round. Ten minutes of the plant at 30 pictures a second, all deliveries.
const MINUTES = Number(process.env.DELIVER_MIN ?? 10), HAND = 0.1; // a hand's breadth (m)
const at = (m: THREE.Matrix4, part: string, comp: string): THREE.Vector3 => new THREE.Vector3(...(MID[part] ?? MID[comp] ?? [0, 0, 0])).applyMatrix4(m);
/** A point in the middle of each part (its own metres): the axles, motor and so on are drawn about the middle of the car. */
const MID: Record<string, [number, number, number]> = { front_axle: [0, 0.35, 1.2], rear_axle: [0, 0.38, -0.9], frame: [0, 0.63, 0], motor: [0, 0.6, 0.7], dash: [0, 0.98, 0.5], radiator: [0, 0.85, 1.24], tank: [0, 0.78, -0.23], muffler: [-0.18, 0.55, -0.5], pans: [0, 0.6, 0.88], brackets: [0, 0.6, 0], springs: [0, 0.6, 0] };

describe("1913: from the truck to the floor", () => {
  it("every part goes in the hands of the men of its round, never jumps and lies where it stays", { timeout: 3_600_000 }, () => {
    const p = new Plant("1913"); p.step(0.1);
    const A = (p.director as unknown as { choreo: { fleet: { plans: { key: string; truck: string; round: { component: string; men: string[]; locations: number[]; dropT: number[] }; jobs: { t: number; f: number; down: number; stop: number; men: string[]; carried: Carried }[] }[] } } }).choreo;
    type Way = { comp: string; stand: number; last: Map<string, THREE.Vector3>; bare: string[]; step: number; start: number; end: number; stood: number; off: number; seen: number; truck: number; down: number; due: number };
    const ways = new Map<string, Way>(), t0 = p.step(1 / 30).t, whole = new Set<string>();
    for (let i = 0; i < MINUTES * 1800; i++) {
      const f = p.step(1 / 30), men = new Map(f.men.map((m) => [m.id, m])), trucks = new Map(f.trucks.map((q) => [q.id, q]));
      for (const q of A.fleet.plans) for (const j of q.jobs) {
        if (j.stop < 0) continue; const key = `${q.key}/${j.stop}`, comp = q.round.component, L = LOADS[comp], stand = j.carried.to as number;
        let w = ways.get(key); if (!w && f.t < j.t) ways.set(key, (w = { comp, stand, last: new Map(), bare: [], step: 0, start: 0, end: 0, stood: 0, off: 0, seen: 0, truck: 0, down: 0, due: q.round.dropT[j.stop] })); if (!w) continue;
        w.down = j.down; if (f.t < j.t || f.t >= j.down) { if (f.t >= j.down) whole.add(key); continue; } w.seen++;
        if (!j.men.every((m) => q.round.men.includes(m))) w.bare.push("a stranger");
        const T = trucks.get(q.truck)!; if (places(L).length > 1) w.stood = Math.max(w.stood, T.rolled); // one-man parts: another man may push on once the part is off
        const names = onTruck(comp, j.carried.unit, j.carried.from.nose), floor = down(comp, stand, j.carried.unit);
        j.men.forEach((id, slot) => {
          const m = men.get(id)!, h = m.handling; if (!mineOf(L, slot).first) return; if (f.t > j.down + (course(j.carried).ms.release - ahead(L, slot)) * j.f) return; // his wheels are down already
          if (!h?.load || h.load.to !== stand || h.slot !== slot) { if (w!.last.size === names.length || !w!.last.has(`${L.pieces[mineOf(L, slot).piece].items[0]}`)) w!.bare.push(`${id} without it`); return; }
          const s = spot(h); w!.off = Math.max(w!.off, Math.hypot(m.x - s.x, m.z - s.z)); if (h.load.down && h.phase === "reach") return;
          const c = carried(h, m); c.items.forEach((M, k) => {
            const n = c.mine[k], P = at(M, names[n][0], comp), key2 = `${n}`, o = w!.last.get(key2);
            if (o) w!.step = Math.max(w!.step, P.distanceTo(o)); else { w!.start = Math.max(w!.start, P.distanceTo(at(deckMatrix(j.carried.from).multiply(names[n][1]), names[n][0], comp))); w!.truck = Math.max(w!.truck, Math.hypot(T.x - j.carried.from.x, T.z - j.carried.from.z)); }
            w!.last.set(key2, P); w!.end = P.distanceTo(at(floor[n], names[n][0], comp));
          });
        });
      }
    }
    const l = [...ways].filter(([k, w]) => whole.has(k) && w.seen > 10 && w.down < t0 + MINUTES * 60_000), all = l.map(([, w]) => w), worst = (f: (w: Way) => number): string => { const [k, w] = l.reduce((a, b) => (f(b[1]) > f(a[1]) ? b : a)); return `${f(w).toFixed(3)} (${w.comp} ${k})`; };
    const late = all.map((w) => (w.down - w.due) / 1000), n = (f: (x: number) => boolean): number => late.filter(f).length;
    console.log(`${all.length} deliveries of ${new Set(all.map((w) => w.comp)).size} components; longest step between two pictures ${worst((w) => w.step)} m; from its place on the truck ${worst((w) => w.start)} m; to its place on the floor ${worst((w) => w.end)} m; truck from its place ${worst((w) => w.truck)} m; men from theirs ${worst((w) => w.off)} m; not in hands ${all.filter((w) => w.bare.length).length}`);
    console.log(`down within 0.3 s of the moment of the simulation: ${n((x) => Math.abs(x) <= 0.3)}; earlier ${n((x) => x < -0.3)} (over 10 s: ${n((x) => x < -10)}, most ${(-Math.min(...late)).toFixed(1)} s); later ${n((x) => x > 0.3)} (over 3 s: ${n((x) => x > 3)}, over 10 s: ${n((x) => x > 10)}, most ${Math.max(...late).toFixed(1)} s)`);
    for (const [k, w] of l) if (w.down - w.due > 15_000) console.log(`late ${w.comp} ${k} ${((w.down - w.due) / 1000).toFixed(0)} s, down at ${((w.down - t0) / 1000).toFixed(0)} s`);
    expect(new Set(all.map((w) => w.comp)).size).toBe(Object.keys(LOADS).length); expect(AT_CAR.length).toBe(4);
    expect(l.filter(([, w]) => w.bare.length).map(([k, w]) => `${w.comp} ${k}: ${w.bare[0]}`)).toEqual([]);
    for (const w of all) { expect(w.step, `${w.comp} at stand ${w.stand}`).toBeLessThan(HAND); expect(w.start, w.comp).toBeLessThan(0.03); expect(w.end, w.comp).toBeLessThan(0.03); expect(w.truck, w.comp).toBeLessThan(0.02); expect(w.off, w.comp).toBeLessThan(0.12); }
    // Down at the moment of the simulation, or earlier where the gang could not be at the next stand in time otherwise; later only when its men came home late from the round before (D278). Measured, not hidden.
    expect(n((x) => x > 3) / all.length).toBeLessThan(LATE);
  });
});
const LATE = 0.12;
