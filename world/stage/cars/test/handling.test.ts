// The shared table of what is in a man's hands, against the parts themselves.
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { CarPose, HandlingPhase } from "../../contract";
import { GRIPS, PUSH, ROLL, STAND, STEPS, WHEEL, footing, holding, hubOf, rollWay, type Job, type V3 } from "../../handling";
import { B, NORTH, carYOnRail } from "../../core/plan";
import { FITTED, carMatrix, wheelMatrix } from "../car";
import { CREWED, crewSpot, inKit, type CrewPart } from "../../crew";
import { BOARD_STEPS, IRON, WAYS, boarding } from "../../board";
import { CHAIN, DROP, FRONT, GEAR, LEAD, dropPhase, handChain, hoistSpot } from "../../hoist";
import { FETCH, atCar, atTable, onTable, type FetchPart } from "../../fetch";
import { Show } from "../show";
import { A, ZONES, COLUMN_HALF, COLUMN_X, COLUMN_Z, KIT_AT, local, standAt, standHeading } from "../../core/plan";
import { Supply } from "../supply";
import { parts } from "./parts";

const AT = ["fl", "fr", "rl", "rr"], car = (line: number, z: number): CarPose => ({ id: 1, x: B.lineX[line], y: carYOnRail(line), z, heading: NORTH, stage: "dash", rolled: 0 }) as unknown as CarPose;
/** Shortest way from a point to the surface of a part. */
export function gap(part: string, p: THREE.Vector3): number {
  const g = parts.get(part)!.lods[0], a = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : a.count, t = new THREE.Triangle(), q = new THREE.Vector3(); let best = Infinity;
  for (let i = 0; i < n; i += 3) { const [i0, i1, i2] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2]; t.setFromAttributeAndIndices(a as THREE.BufferAttribute, i0, i1, i2); if (t.getArea() > 1e-10) { t.closestPointToPoint(p, q); best = Math.min(best, q.distanceTo(p)); } }
  return best;
}
describe("parts in hand", () => {
  it("knows the hubs as the car has them", () => {
    for (const l of [0, 1, 2]) AT.forEach((at, i) => { const c = car(l, -120), p = new THREE.Vector3().setFromMatrixPosition(wheelMatrix(i, 0, 0, new THREE.Matrix4()).premultiply(carMatrix(c, new THREE.Matrix4()))); expect(p.distanceTo(new THREE.Vector3(...hubOf(c, at)))).toBeLessThan(0.001); });
  });
  it("puts the palms of the men who push the car of 1913 on its surface", () => {
    for (const q of PUSH) for (const side of ["left", "right"] as const) { const g = q[side]; if (!g) continue; const { p, out, fingers } = g; expect(gap(q.on[side], new THREE.Vector3(...p)), `${q.on[side]} ${side}`).toBeLessThan(0.01); expect(Math.abs(new THREE.Vector3(...out).dot(new THREE.Vector3(...fingers)))).toBeLessThan(0.05); }
  });
  it("has tank and radiator where the slide ends, with the palms on them, and one hold from there to the car", () => {
    const show = new Show(parts as never, () => {}), supply = (show as unknown as { plant: { supply: Supply } }).plant.supply as unknown as { piece(c: string, s: number, u: number, k: number): THREE.Matrix4 };
    for (const part of ["tank", "dash", "radiator"] as FetchPart[]) {
      const F = FETCH[part]; for (const g of [F.near, F.top, F.under]) expect(gap(part, new THREE.Vector3(...g.p)), part).toBeLessThan(0.004);
      for (const t of [0, 1]) { const a = onTable(part, t).elements, b = supply.piece(part, t, 0, 7).elements; a.forEach((v, i) => expect(Math.abs(v - b[i]), `${part} ${i}`).toBeLessThan(0.002)); }
      for (const side of [1, -1] as const) {
        const line = side > 0 ? 0 : 1, c = car(line, -80.4), at = side > 0 ? "l" : "r", T = atTable(part, line + 1, side), C = atCar(part, c, side), old: Record<string, number[]> = {}; let far = 0;
        // a hand marked regrip goes round the edge, up to 5 cm off the part (lead, 24 December); the other one stays on it, and contact.ts judges the new hold itself
        const see = (phase: HandlingPhase, u: number, man: typeof T, fresh = false) => { const h = holding({ part, phase, u, at }, man, c); for (const s of ["left", "right"] as const) { const p = h[s]!.p, o = old[s]; if (o && !fresh && !h[s]!.regrip) far = Math.max(far, Math.hypot(...p.map((v, i) => v - o[i]))); old[s] = [...p]; expect(gap(part, new THREE.Vector3(...p).applyMatrix4(h.m!.clone().invert())), `${part} ${phase} ${s}`).toBeLessThan(h[s]!.regrip ? 0.05 : 0.008); } };
        for (const p of ["reach", "grip", "lift"] as const) for (let u = 0; u <= 1; u += 0.02) see(p, u, T);
        for (const p of ["move", "seat", "release"] as const) for (let u = 0; u <= 1; u += 0.02) see(p, u, C, p === "move" && u === 0);
        expect(far, part).toBeLessThan(0.06); // no jump between two phases
      }
    }
  });
  it("moves the row on a slide up without a jump, also when the next piece is taken before the row has come to rest", () => {
    const now = new Map<string, THREE.Vector3>(), supply = new Supply({ rest: () => ({ m: new THREE.Matrix4() }) } as never, (part, key, m) => { if (part === "dash" || part === "tank" || part === "radiator") now.set(String(key), new THREE.Vector3().setFromMatrixPosition(m)); }, () => true);
    for (const part of ["dash", "tank", "radiator"]) {
      let far = 0, old = new Map<string, THREE.Vector3>();
      for (let i = 0; i < 300; i++) {
        if (i === 30 || i === 114) supply.take(part, B.lineX[0]); // 2.8 s apart, as the two men at one slide do
        now.clear(); supply.stock(part, { id: part, count: 40 } as never, { dt: 1 / 30, speed: 1, paused: false } as never, []);
        for (const [k, p] of now) if (!k.includes("deck") && old.has(k)) far = Math.max(far, p.distanceTo(old.get(k)!)); old = new Map(now);
      }
      expect(far, part).toBeGreaterThan(0.001); expect(far, part).toBeLessThan(0.03); // m in a thirtieth of a second: 0.9 m/s, less than the slide lets it (contact.ts)
    }
  });
  it("holds the heavy parts of 1913 on their surface, from the floor to the car", () => {
    const stand = { x: 100, y: 0, z: -100, heading: Math.PI / 2 }, off: string[] = [];
    for (const part of Object.keys(CREWED) as CrewPart[]) CREWED[part].men.forEach((h, i) => { for (const s of ["left", "right"] as const) { const g = h[s], d = Math.min(...FITTED[part].map((q) => gap(q, new THREE.Vector3(...g.p)))); if (d > 0.006) off.push(`${part} ${i} ${s} ${d.toFixed(3)}`); expect(Math.abs(new THREE.Vector3(...g.out).dot(new THREE.Vector3(...g.fingers)))).toBeLessThan(0.05); } });
    expect(off).toEqual([]);
    const loads = (new Show(parts as never, () => {}) as unknown as { plant: { loads: { unit(c: string, i: number, w: string): [string, THREE.Matrix4][] } } }).plant.loads, base = new THREE.Matrix4().makeRotationY(stand.heading);
    for (const part of Object.keys(CREWED) as CrewPart[]) { // the pile of the kit and the first grip are the same place
      const [x, z] = local(stand.x, stand.z, stand.heading, KIT_AT[part][0], KIT_AT[part][1]), a = inKit(part, stand).elements, b = base.clone().setPosition(x, 0, z).multiply(loads.unit(part, 0, "kit").find(([g]) => g === part)![1]).elements;
      a.forEach((v, i) => expect(Math.abs(v - b[i]), `${part} ${i}`).toBeLessThan(0.002));
    }
    for (const part of Object.keys(CREWED) as CrewPart[]) CREWED[part].men.forEach((h, slot) => {
      let last: ReturnType<typeof holding> | null = null, far = 0;
      for (const phase of ["reach", "grip", "lift", "move", "seat", "release"] as const) { if (h.ready && phase !== "seat" && phase !== "release") continue; for (let u = 0; u <= 1; u += 0.01) {
        const at = crewSpot(part, slot, stand, phase === "move" ? u : phase === "seat" || phase === "release" ? 1 : 0), q = holding({ part, slot, phase, u, at: "" }, at, stand);
        if (last) far = Math.max(far, Math.hypot(...[0, 1, 2].map((k) => q.left!.p[k] - last!.left!.p[k])));
        last = q;
      } }
      expect(far, `${part} ${slot}`).toBeLessThan(0.05);
    });
  });
  it("keeps heavy parts and their men clear of the columns at every stand of 1913", () => {
    const bad: string[] = [], corner = new THREE.Vector3();
    for (let i = 0; i < A.perRow * A.rows.length; i++) { const s = standAt(i), own = { x: s.x, y: 0, z: s.z, heading: standHeading(s.row) };
      for (const part of Object.keys(CREWED) as CrewPart[]) { const g = parts.get(part)!.lods[2].getAttribute("position");
        for (const u of [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1]) {
          const h = holding({ part, slot: 0, phase: "move", u, at: "" }, own, own);
          for (const cx of COLUMN_X) for (const cz of COLUMN_Z) { if (Math.hypot(cx - s.x, cz - s.z) > 6) continue;
            for (let k = 0; k < g.count; k += 7) { corner.fromBufferAttribute(g as THREE.BufferAttribute, k).applyMatrix4(h.m!); if (Math.abs(corner.x - cx) < COLUMN_HALF && Math.abs(corner.z - cz) < COLUMN_HALF) { bad.push(`${i} ${part} ${u}`); break; } }
            CREWED[part].men.forEach((_, slot) => { const m = crewSpot(part, slot, own, u); if (Math.max(Math.abs(m.x - cx), Math.abs(m.z - cz)) < COLUMN_HALF + 0.15) bad.push(`${i} ${part} man ${slot} ${u}`); });
          }
        } } }
    expect(bad).toEqual([]);
  });
  // D263: places after the photograph: one man at the front end all the way, one at the tail from the platform, each with a hand chain of his own
  it("has two men at the motor that comes over on the hoist: palms on its front end, its tail and the hand chains", () => {
    for (const g of [LEAD, FRONT, GEAR]) expect(gap("motor", new THREE.Vector3(...g.p))).toBeLessThan(0.006);
    const old: number[][] = [[], [], [], []]; let far = 0, reach = 0;
    for (let a = 0; a < DROP.unhook; a += 0.001) { // 1 mm of the car's way = 1/30 s
      const c = car(0, B.southZ - ZONES[10].startM - a), who = [0, 1].map((slot) => dropPhase(a, slot));
      expect(who.some((q) => q && q.phase !== "grip" && q.phase !== "reach") || a < DROP.reach, `somebody has the motor at ${a}`).toBe(true);
      for (const slot of [0, 1]) { const chain = handChain(c, slot), len = chain.path.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - chain.path[i][k])), 0);
      expect(len, `chain at ${a}`).toBeGreaterThan(CHAIN.length - 0.02); expect(len, `chain at ${a}`).toBeLessThan(CHAIN.length + 0.12);
        const q = who[slot]; if (!q) { old[slot * 2] = []; old[slot * 2 + 1] = []; continue; }
        const man = hoistSpot(slot, c), h = holding({ part: "hoist_motor", at: "", slot, phase: q.phase, u: q.u }, man, c);
        [h.left!, h.right!].forEach((p, i) => { const o = old[slot * 2 + i]; if (o.length && p.w > 0.5) far = Math.max(far, Math.hypot(p.p[0] - o[0], p.p[1] - o[1], p.p[2] - o[2])); old[slot * 2 + i] = [...p.p]; if (p.w > 0.9) reach = Math.max(reach, Math.hypot(p.p[0] - man.x, p.p[2] - man.z)); });
      }
    }
    console.log(`hoist: farthest a hand goes in one picture ${far.toFixed(3)} m, farthest from the man's axis ${reach.toFixed(2)} m`);
    expect(far).toBeLessThan(0.12); expect(reach).toBeLessThan(0.82);
  });
  it("has holds and a step for the driver who gets on, and no jump on his way to the tank", () => {
    for (const w of [WAYS.l, WAYS.r]) for (const g of [w.fore, w.aft]) expect(gap(g.on, new THREE.Vector3(...g.p)), g.on).toBeLessThan(0.01);
    for (const s of [1, -1]) expect(Math.min(gap("frame", new THREE.Vector3(s * IRON[0], IRON[1], IRON[2])), gap("brackets", new THREE.Vector3(s * IRON[0], IRON[1], IRON[2])))).toBeLessThan(0.006);
    for (const at of ["l", "r"] as const) {
      let old: number[][] | null = null, far = 0, leg = 0, armFore = 0, armAft = 0;
      for (const phase of ["reach", "grip", "lift", "move", "seat", "release"] as const) for (let t = 0; t <= BOARD_STEPS[phase]; t += 1 / 30) {
        const b = boarding(at, phase, t / BOARD_STEPS[phase]), now = [b.p, b.hips, b.first.p, b.second.p]; if (old) now.forEach((p, i) => { far = Math.max(far, Math.hypot(...p.map((v, k) => v - old![i][k]))); }); old = now;
        for (const f of [b.first, b.second]) if (f.down) leg = Math.max(leg, Math.hypot(...f.p.map((v, k) => v - b.hips[k])));
        const chest = [b.hips[0], b.hips[1] + 0.48, b.hips[2]], W = WAYS[at]; if (phase !== "reach") armFore = Math.max(armFore, Math.hypot(...W.fore.p.map((v, k) => v - chest[k]))); if (phase === "grip" || phase === "lift") armAft = Math.max(armAft, Math.hypot(...W.aft.p.map((v, k) => v - chest[k])));
      }
      console.log(`driver ${at}: step per picture ${far.toFixed(3)} m, hip to sole ${leg.toFixed(2)} m, chest to front grip ${armFore.toFixed(2)} m, to the tank ${armAft.toFixed(2)} m`);
      expect(far).toBeLessThan(0.08); expect(leg).toBeLessThan(1.05);
    }
  });
  it("puts the palms on the tyre", () => {
    for (const w of ["wheel_f", "wheel_r"]) for (const g of ["wheel_top", "wheel_left", "wheel_right", "spoke_left", "spoke_right"] as const) expect(gap(w, new THREE.Vector3(...GRIPS[g].p.map((v, i) => v - GRIPS[g].fingers[i] * (GRIPS[g].back ?? 0)) as V3)), `${w} ${g}`).toBeLessThan(0.006);
  });
  it("carries a wheel from the row to the hub without a jump, on the floor or in two hands", () => {
    for (const l of [0, 1, 2]) for (const at of AT) for (const recede of [0, 1.4]) {
      const c0 = car(l, -130), h0 = hubOf(c0, at), side = at[1] === "l" ? -1 : 1, v = 0.03, hubAt = (t: number) => ({ x: h0[0], z: h0[2] - v * t });
      let order = STEPS.wheel, ends: number[] = [], total = 0, job!: Job;
      for (let k = 0; k < 3; k++) { // the way he rolls it sets the time, and the time sets how far the car has come
      if (k) order = STEPS.wheel.map((s) => (s.phase === "roll" ? { ...s, s: rollWay(job) / ROLL } : s));
      ends = order.map(((t) => (s) => (t += s.s))(0)); total = ends[ends.length - 1];
      job = { at, heading: NORTH, hub: hubAt((ends[2] + ends[6]) / 2), nut: hubAt((ends[6] + total) / 2), row: { x: B.lineX[l] + side * 1.69, z: h0[2] - (at[0] === "f" ? 0.9 : 3.4) - recede } }; }
      let last: ReturnType<typeof holding> | null = null, foot = null as { x: number; z: number } | null;
      for (let t = 0; t < total; t += 1 / 30) {
        const i = ends.findIndex((e) => t < e), u = (t - (ends[i] - order[i].s)) / order[i].s, phase: HandlingPhase = order[i].phase, c = { ...c0, z: c0.z - v * t } as CarPose, man = footing(job, phase, u), h = holding({ phase, u, at }, man, c);
        if (last) {
          const d = Math.hypot(h.x - last.x, h.y - last.y, h.z - last.z); expect(d, `${at} ${phase} ${u.toFixed(2)}`).toBeLessThan(0.06);
          let turn = Math.abs(h.yaw - last.yaw) % (2 * Math.PI); turn = Math.min(turn, 2 * Math.PI - turn); expect(turn, `${at} ${phase} ${u.toFixed(2)} turns`).toBeLessThan(0.25);
          expect(Math.hypot(man.x - foot!.x, man.z - foot!.z), `${at} ${phase} feet`).toBeLessThan(0.06);
        }
        if (h.on === "floor") { expect(h.y).toBeCloseTo(WHEEL.r, 6); expect([h.left, h.right].some((p) => p && p.w === 1), `${at} ${phase} ${u}`).toBe(true); }
        if (h.on === "hands") { expect(h.left!.w).toBe(1); expect(h.right!.w).toBe(1); expect(Math.hypot(h.x - man.x, h.z - man.z)).toBeLessThan(STAND - WHEEL.track + 0.03); }
        last = h; foot = man;
      }
    }
  });
});
