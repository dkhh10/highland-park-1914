// 1913: frame and motor go on the car out of the hands of a group of men who stand at the part all the way. 1914: the
// driver stays on the tank while the car rolls, at any frame rate.
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { run } from "../../core/test/helpers";
import { numberOf, sizeOf } from "../../men/timing";
import { groupsOf } from "../car";
import { Carry } from "../carry";
import { Loads, Plant } from "../plant";
import { parts } from "./parts";

const HEAVY = ["front_axle", "rear_axle", "frame", "motor"];
const v = new THREE.Vector3(), M = new THREE.Matrix4();

describe("heavy parts of 1913", () => {
  it("are carried by men who have hold of them", () => {
    const all = new Map(parts); for (const k of ["cradle", "crate", "irons", "can"]) all.set(k, parts.get("tank")!);
    const now = new Map<string, { m: THREE.Matrix4; n: number }>(); let n = 0, t0 = -1;
    const put = (p: string, k: string | number, m: THREE.Matrix4) => { if (HEAVY.includes(p)) now.set(`${p}|${k}`, { m: m.clone(), n }); };
    const carry = new Carry(parts, new Plant(new Loads(all), put), put), had = new Map<number, ReadonlySet<string>>();
    const on: Record<string, number> = {}, held: Record<string, number> = {}, gaps: number[] = [], far: Record<string, number[]> = { frame: [], motor: [] }; let alone = 0;
    run("1913", 200, (f) => {
      if (t0 < 0) t0 = f.t; const t = (f.t - t0) / 1000; n++;
      carry.hands(f);
      for (const c of f.cars) {
        const has = groupsOf("1913", c.stage, c.fitted), w = had.get(c.id);
        for (const g of HEAVY) if (w && has.has(g) && !w.has(g) && t > 20) { on[g] = (on[g] ?? 0) + 1; if ((now.get(`${g}|h/${g}/${c.id}/0`)?.n ?? -9) >= n - 2) held[g] = (held[g] ?? 0) + 1; }
        had.set(c.id, new Set(has)); carry.seen(c.id, has);
      }
      if (t < 20 || n % 5) return;
      for (const [k, q] of now) if (q.n === n && /^(frame|motor)[|]h[/]/.test(k)) {
        const [g] = k.split("|"), a = parts.get(g)!.lods[1].getAttribute("position"), pts: THREE.Vector3[] = []; let low = 9;
        for (let i = 0; i < a.count; i++) { const p = new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(q.m); pts.push(p); low = Math.min(low, p.y); }
        if (low < 0.75) continue; // on its way up from the floor
        const mid = v.copy(parts.get(g)!.centre).applyMatrix4(q.m).clone(), men = f.men.filter((m) => m.carrying === g && m.op?.includes(".op") && Math.hypot(m.x - mid.x, m.z - mid.z) < 2.2);
        if (men.length < 2) alone++;
        for (const m of men) {
          M.makeRotationY(m.heading).setPosition(m.x, 0, m.z);
          const two = [1, -1].map((s) => { v.set(0.24 * s, 1.02, 0.36).multiplyScalar(sizeOf(numberOf(m.id))).applyMatrix4(M); return Math.min(...pts.map((p) => p.distanceTo(v))); });
          gaps.push(Math.min(...two)); far[g].push(Math.max(...two));
        }
      }
    }, { dtMs: 100, viewMs: 100 });
    gaps.sort((a, b) => a - b);
    const mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1].toFixed(2);
    const p95 = gaps[Math.floor(gaps.length * 0.95)];
    console.log("put on", on, "out of hands", held, `nearer hand to the part: median ${gaps[gaps.length >> 1].toFixed(2)} m, 95 % ${p95.toFixed(2)} m, frames with one man ${alone}`, `other hand: frame ${mid(far.frame)} m, motor ${mid(far.motor)} m`);
    expect(held.frame).toBe(on.frame); expect(held.motor).toBe(on.motor); expect(alone).toBe(0); expect(p95).toBeLessThan(0.3);
  }, 120_000);
});

describe("driver of 1914", () => {
  it.each([33, 100, 250])("sits on the tank until the car stands in the street, frames of %i ms", (dtMs) => {
    const phase = new Map<string, number>(); let rides = 0;
    run("1914", 200, (f) => {
      for (const m of f.men) if (m.op === "stage.drive") {
        const up = m.y > 0.85, p = phase.get(m.id) ?? 0;
        if (up && !p) phase.set(m.id, 1);
        if (p && !up) throw new Error(`${m.id} off the seat at ${(f.t / 1000) % 1e4}, y ${m.y}`);
        if (p) rides++;
      } else phase.delete(m.id);
    }, { dtMs, viewMs: Math.max(100, dtMs) });
    expect(rides).toBeGreaterThan(20);
  }, 60_000);
});
