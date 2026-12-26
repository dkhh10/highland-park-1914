// 1914: tanks, dashes and radiators come down a slide into a man's hands and onto the car, never through a platform; the
// piece lies near his hands from the moment he takes it.
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { run } from "../../core/test/helpers";
import { B, SLIDE_FOOT, ZONES } from "../../core/plan";
import { groupsOf, stand, standOn } from "../car";
import { Carry } from "../carry";
import { Loads, Plant } from "../plant";
import { parts } from "./parts";

const IN = 0.0254, KEYS = ["tank", "dash", "radiator"] as const;
/** So many pieces of each part in 240 s, and each so long in hands (s). Estimates; measured 6 pieces of each and 4.6 to 6.1 s. The upper limit
 *  is there because men once stood for 150 to 200 s with a part in their hands, and a mere count of pictures took that for much work. */
const PIECES = 4, HOLD = { least: 4, most: 15 };

describe("supply of 1914", () => {
  it("never goes through a platform and stays near the hands", () => {
    const decks = [8, 18, 38].map((o) => ZONES[o].mid + 0.5 - SLIDE_FOOT), through: string[] = [], far = { d: 0, who: "" }, step = { d: 0, who: "" }, low = { y: 9, who: "" }, v = new THREE.Vector3();
    const last = new Map<string, { p: THREE.Vector3; n: number }>(), taken = new Set<string>(); let n = 0, t = 0;
    const seen = (part: string, key: string, m: THREE.Matrix4) => {
      if (!(KEYS as readonly string[]).includes(part)) return;
      const pos = parts.get(part)!.lods[2].getAttribute("position");
      for (let i = 0; i < pos.count; i += 2) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m); const s = B.southZ - v.z;
        // the slab and beams of the deck, and its south railing
        if (decks.some((d) => Math.abs(s - d) < 38 * IN) && v.y > 74 * IN && v.y < 82.5 * IN) { through.push(`${t.toFixed(1)} s ${part} ${key} y ${v.y.toFixed(2)} s ${s.toFixed(2)}`); break; }
        if (key.startsWith("h/") && v.y < low.y) { low.y = v.y; low.who = `${part} ${key} ${t.toFixed(1)}`; }
      }
      const c = v.copy(parts.get(part)!.centre).applyMatrix4(m).clone(), k = key.startsWith("h/") ? key : `${part}/${key}`, q = last.get(k);
      if (q && q.n === n - 1 && c.distanceTo(q.p) > step.d) { step.d = c.distanceTo(q.p); step.who = `${k} at ${t.toFixed(1)} s`; }
      last.set(k, { p: c, n });
      if (key.startsWith("h/")) taken.add(part);
    };
    const put = (part: string, key: string | number, m: THREE.Matrix4) => seen(part, String(key), m);
    const all = new Map(parts); for (const k of ["cradle", "crate", "irons", "can"]) all.set(k, parts.get("tank")!);
    const plant = new Plant(new Loads(all), put), carry = new Carry(parts, plant, put), on = stand(); const held = new Map<string, number>();
    run("1914", 240, (f) => {
      n++; t = f.t / 1000; carry.hands(f);
      for (const c of f.cars) { const has = groupsOf("1914", c.stage, c.fitted); standOn(c, "1914", has.has("wheels"), on); for (const g of KEYS) if (has.has(g)) { const m = carry.toCar(f, c, g, on.m); if (m) seen(g, `car ${c.id}`, m); } carry.seen(c.id, has); }
      plant.year1914(f, []);
      for (const m of f.men) if (m.handling && (KEYS as readonly string[]).includes(m.handling.part) && ["lift", "move", "seat"].includes(m.handling.phase)) {
        const part = m.handling.part, piece = `${part} ${m.id} ${m.handling.carId}`; held.set(piece, (held.get(piece) ?? 0) + 0.1); const q = last.get(`h/${part}/${m.id}/${part}`); if (!q || q.n !== n) continue;
        const d = Math.hypot(q.p.x - m.x, q.p.z - m.z); if (d > far.d) { far.d = d; far.who = `${part} ${m.id} ${t.toFixed(1)} s`; }
      }
    }, { dtMs: 100, viewMs: 100 });
    const times = [...held.values()];
    console.log(`${held.size} pieces, in hands ${Math.min(...times).toFixed(1)} to ${Math.max(...times).toFixed(1)} s; farthest ${far.d.toFixed(2)} m (${far.who}); largest step ${step.d.toFixed(3)} m (${step.who}); lowest point in hands ${low.y.toFixed(2)} m (${low.who}); through a deck ${through.length}`, through.slice(0, 4));
    expect([...taken].sort()).toEqual(["dash", "radiator", "tank"]); expect(through).toEqual([]); 
    for (const k of KEYS) expect([...held.keys()].filter((q) => q.startsWith(k)).length, `pieces of ${k}`).toBeGreaterThanOrEqual(PIECES);
    expect([...held].filter(([, s]) => s < HOLD.least || s > HOLD.most).map(([q, s]) => `${q} ${s.toFixed(1)} s in hands`)).toEqual([]);
    expect(far.d).toBeLessThan(0.95); expect(step.d).toBeLessThan(0.3);
  }, 240_000);
});
