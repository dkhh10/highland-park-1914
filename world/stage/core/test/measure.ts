// Measures what a visitor would point at: jumps, men in cars, in columns and in each other.
import type { Year } from "../../contract";
import { boxesFor } from "../agent";
import { ChoreoA } from "../choreoA";
import { run } from "./helpers";

export function boxesHit(year: Year, seconds: number) {
  const last = new Map<string, [number, number, number]>();
  const lastCar = new Map<number, [number, number]>(), lastTruck = new Map<string, [number, number]>();
  const r = { frames: 0, men: 0, maxMan: 0, maxManAt: "", jumps: 0, maxCar: 0, carAt: "", maxTruck: 0, stillInBox: 0, deepest: -1, stillInBoxEx: [] as string[], walkInBox: 0, stillStill: 0, stillEx: [] as string[], movePairs: 0, manFrames: 0, walkFrames: 0, work: 0, lateSum: 0, lateN: 0, ms: 0, trucks: 0, cars: 0, truckPairs: 0, truckEx: [] as string[], truckCar: 0 };
  let t0 = performance.now(), acc = 0;
  run(year, seconds, (f, i, d) => {
    acc += performance.now() - t0;
    const dt = 0.033;
    r.frames++;
    r.men = f.men.length; r.trucks = f.trucks.length; r.cars = f.cars.length;
    const boxes = d.choreo.boxes;
    for (const m of f.men) {
      const p = last.get(m.id);
      if (p) {
        const v = Math.hypot(m.x - p[0], m.z - p[1]) / dt;
        const sitting = m.op === "stage.drive" && m.action === "rest";
        if (v > r.maxMan && !sitting) { r.maxMan = v; r.maxManAt = `${m.id} f${i} ${m.action} ${m.op} (${m.x.toFixed(2)},${m.z.toFixed(2)})`; }
        if (v > 3.2 && !sitting) r.jumps++;
      }
      last.set(m.id, [m.x, m.z, 0]);
      r.manFrames++;
      const walking = m.speed > 0.25;
      if (walking) r.walkFrames++;
      if (m.action === "work") r.work++;
      // the table of grips says where a man with a part in his hands stands, close to the car or between its wheels: he may, down to 0.25 m in the outline, and he walks out from there
      // a man with a heavy part sets it down inside the outline of the finished car, before radiator and crank are on
      if (i % 10 === 0 && m.y < 0.3 && !d.choreo.agents.get(m.id)!.goal?.led) for (const b of boxesFor(d.choreo.agents.get(m.id)!, boxes)) if (m.x > b.x0 - 0.12 && m.x < b.x1 + 0.12 && m.z > b.z0 - 0.12 && m.z < b.z1 + 0.12) {
        const by = d.choreo.agents.get(m.id)!, deep = Math.min(m.x - b.x0, b.x1 - m.x, m.z - b.z0, b.z1 - m.z);
        if (m.handling || by.goal?.fixed || by.inside) r.deepest = Math.max(r.deepest, deep);
        else if (walking) r.walkInBox++;
        else { r.stillInBox++; if (r.stillInBoxEx.length < 6) r.stillInBoxEx.push(`${m.id} f${i} ${m.action} ${m.op} ${d.choreo.agents.get(m.id)!.goal!.key} (${m.x.toFixed(2)},${m.z.toFixed(2)}) box ${b.x0.toFixed(2)}..${b.x1.toFixed(2)} ${b.z0.toFixed(2)}..${b.z1.toFixed(2)}`); }
      }
    }
    if (i % 10 === 0) for (let a = 0; a < f.men.length; a++) for (let b = a + 1; b < f.men.length; b++) {
      const p = f.men[a], q = f.men[b], D = Math.hypot(p.x - q.x, p.z - q.z);
      if (D < 0.36 && Math.abs(p.y - q.y) < 0.3) {
        if (p.speed < 0.25 && q.speed < 0.25) { r.stillStill++; if (r.stillEx.length < 8) r.stillEx.push(`f${i} ${d.choreo.agents.get(p.id)!.goal!.key} / ${d.choreo.agents.get(q.id)!.goal!.key} ${D.toFixed(2)}`); }
        else r.movePairs++;
      }
    }
    for (const c of f.cars) {
      const p = lastCar.get(c.id);
      if (p) { const v = Math.hypot(c.x - p[0], c.z - p[1]) / dt; if (v > r.maxCar) { r.maxCar = v; r.carAt = `${c.id} f${i} ${c.stage} (${c.x.toFixed(2)},${c.z.toFixed(2)})`; } }
      lastCar.set(c.id, [c.x, c.z]);
    }
    for (const c of f.trucks) {
      const p = lastTruck.get(c.id);
      if (p) r.maxTruck = Math.max(r.maxTruck, Math.hypot(c.x - p[0], c.z - p[1]) / dt);
      lastTruck.set(c.id, [c.x, c.z]);
    }
    if (i % 10 === 0 && d.choreo instanceof ChoreoA) for (let a = 0; a < f.trucks.length; a++) {
      const p = f.trucks[a];
      for (let b = a + 1; b < f.trucks.length; b++) if (Math.hypot(p.x - f.trucks[b].x, p.z - f.trucks[b].z) < 0.7) { r.truckPairs++; if (r.truckEx.length < 5) r.truckEx.push(`f${i} ${p.id} ${f.trucks[b].id} (${p.x.toFixed(1)},${p.z.toFixed(1)})`); }
      for (const c of d.choreo.leaving) if (Math.hypot(p.x - c.x, p.z - c.z) < 1.3) r.truckCar++;
    }
    if (d.choreo instanceof ChoreoA && f.t) for (const g of (d.choreo as unknown as { view: { floor: { gangs: { state: string; men: string[] }[] } } }).view.floor.gangs) if (g.state === "working") { r.lateN += g.men.length; for (const m of g.men) if (d.choreo.agents.get(m)!.left > 1) r.lateSum++; }
    t0 = performance.now();
  });
  r.ms = acc / r.frames;
  return r;
}
