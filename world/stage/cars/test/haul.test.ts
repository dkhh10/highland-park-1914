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
        const owner = k.split("/")[2], lead = f.men.find((m) => m.id === owner)?.handling?.load; // put on a car: the key is the car's; brought from the truck: it is that of the first man, and theirs is the same load (cars/carry.ts)
        if (lead && f.men.find((m) => m.id === owner)!.handling!.phase === "reach") continue; // it still lies on the truck, or on the floor
        const men = f.men.filter((m) => (lead ? m.handling?.load?.comp === g && m.handling.load.to === lead.to && m.handling.load.unit === lead.unit && m.handling.phase !== "reach" : m.handling?.part === g && `${m.handling.carId}` === owner)); // where their palms are: contact.ts
        if (men.length < 2) alone++;
      }
    }, { dtMs: 100, viewMs: 100 });
    console.log("put on", on, "out of hands", held, `pictures with one man at a frame or a motor: ${alone}`);
    expect(held.frame).toBe(on.frame); expect(held.motor).toBe(on.motor); expect(alone).toBe(0);
  }, 120_000);
});

describe("driver of 1914", () => {
  // he gets off in visible steps at the kerb, still in his operation: what must not be is a car that rolls without him on it, or that he leaves before the street
  it.each([33, 100, 250])("his car rolls only while he sits on the tank, and he gets off in the street, frames of %i ms", (dtMs) => {
    const cars = new Map<string, { id: number; x: number; z: number; up: boolean }>(), wrong: string[] = []; let rolls = 0, off = 0;
    run("1914", 260, (f) => { // the three first drivers get off 198 to 232 s after the opening
      const now = new Set<string>();
      for (const m of f.men) if (m.op === "stage.drive") {
        const up = m.y > 0.85; let q = cars.get(m.id);
        if (!q) { if (!up) continue; const c = [...f.cars].sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; expect(Math.hypot(c.x - m.x, c.z - m.z), `${m.id} sits on a car`).toBeLessThan(1); cars.set(m.id, (q = { id: c.id, x: c.x, z: c.z, up })); }
        now.add(m.id); const c = f.cars.find((k) => k.id === q.id); if (!c) continue;
        const way = Math.hypot(c.x - q.x, c.z - q.z), at = `${m.id} at ${((f.t / 1000) % 1e4).toFixed(2)}, y ${m.y.toFixed(2)}, car ${c.id} ${c.stage}`;
        if (up && way > 0.001) rolls++;
        if (!up && way > 0.001) wrong.push(`${at}: rolls ${(way * 1000).toFixed(0)} mm without him`);
        if (!up && q.up) { off++; if (c.stage !== "driven_off") wrong.push(`${at}: off the seat before the street`); }
        q.x = c.x; q.z = c.z; q.up = up;
      }
      for (const id of cars.keys()) if (!now.has(id)) cars.delete(id);
    }, { dtMs, viewMs: Math.max(100, dtMs) });
    console.log(`${dtMs} ms: pictures with a rolling car ${rolls}, got off ${off}`);
    expect(wrong).toEqual([]); expect(rolls).toBeGreaterThan(20); expect(off, "somebody is seen getting off").toBeGreaterThan(0);
  }, 300_000); // computing time only, the Mac is often busy
});
