// 1913: frame and motor go on the car out of the hands of a group of men who stand at the part all the way. 1914: the
// driver stays on the tank while the car rolls, at any frame rate.
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { run } from "../../core/test/helpers";
import { groupsOf } from "../car";
import { Carry } from "../carry";
import { Loads, Plant } from "../plant";
import { parts } from "./parts";

const HEAVY = ["front_axle", "rear_axle", "frame", "motor"];
const v = new THREE.Vector3();

describe("heavy parts of 1913", () => {
  it("are carried by men who have hold of them", () => {
    const all = new Map(parts); for (const k of ["cradle", "crate", "irons", "can"]) all.set(k, parts.get("tank")!);
    const now = new Map<string, { m: THREE.Matrix4; n: number }>(); let n = 0, t0 = -1;
    const put = (p: string, k: string | number, m: THREE.Matrix4) => { if (HEAVY.includes(p)) now.set(`${p}|${k}`, { m: m.clone(), n }); };
    const carry = new Carry(parts, new Plant(new Loads(all), put), put), had = new Map<number, ReadonlySet<string>>();
    const on: Record<string, number> = {}, held: Record<string, number> = {}; let alone = 0;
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
        const men = f.men.filter((m) => m.handling?.part === g && `${m.handling.carId}` === k.split("/")[2]); // where their palms are: contact.ts
        if (men.length < 2) alone++;
      }
    }, { dtMs: 100, viewMs: 100 });
    console.log("put on", on, "out of hands", held, `pictures with one man at a frame or a motor: ${alone}`);
    expect(held.frame).toBe(on.frame); expect(held.motor).toBe(on.motor); expect(alone).toBe(0);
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
