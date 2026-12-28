import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadScenarioFiles } from "../../../sim/node/files";
import { Shop } from "./jobs";
import { Clatter } from "./sound";
import { ends } from "./stations";
import { record } from "./timeline";
import { unpack } from "./tracks";

describe.each([["A", 29], ["B", 14]] as const)("magneto room, state %s", (state, men) => {
  const file = unpack(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../assets/stage/magneto/track_${state}.json`), "utf8")));
  it("shows every station of the simulation, and the file is what the simulation does", () => {
    expect(file.stations.length).toBe(men); const q = loadScenarioFiles(`magneto_${state}`), now = record(state, q.scenario, q.tables, 0, men, 60);
    now.ops.forEach((l, k) => l.filter((o) => o.end < 60).forEach((o) => { const p = file.ops[k].find((r) => r.unit === o.unit && Math.abs(r.start - o.start) < 0.011); expect(p, `${k} ${o.id} ${o.start}`).toBeTruthy(); expect(Math.abs(p!.end - o.end)).toBeLessThan(0.011); expect(p!.push).toBe(o.push); }));
    expect(file.speed).toBeCloseTo(now.speed, 5);
  }, 60000);
  const shop = new Shop(state, ends(file));
  it("lets no part hang on a wheel that no hand put there, and has work for every man", () => { for (let k = 0; k < men; k++) expect(shop.jobs[k].L.length + shop.jobs[k].R.length, `man ${k}`).toBeGreaterThan(4); });
  it("is heard: sounds come from what happens, none while time stands", () => {
    const c = new Clatter(shop, { x: 0, z: 0, yaw: 0 }, [-9, 9]), hear = (a: number, b: number): string[] => { const o = { sounds: [] as { shot: string }[] }; c.add(a, b, o as never, { x: 0, z: 1 }, false); return o.sounds.map((s) => s.shot); };
    expect(hear(30, 30)).toEqual([]); const all: string[] = []; for (let t = 30; t < 60; t += 0.05) all.push(...hear(t, t + 0.05)); expect(all.length).toBeGreaterThan(20); expect(all.includes("link")).toBe(state === "B"); expect(all.includes("clink")).toBe(true);
  });
});

describe.each(["A", "B"] as const)("ends of the line, state %s", (state) => {
  it("no wheel comes from nowhere, is gone or jumps", async () => {
    const { Stuff } = await import("./stuff"), { PLAN } = await import("./plan"), { FEED, OUT } = await import("./stations");
    const shop = new Shop(state, ends(unpack(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../assets/stage/magneto/track_${state}.json`), "utf8"))))), n = shop.x.length, step = PLAN[state].gap / 2, rail = PLAN[state].rail;
    const s = Object.assign(Object.create(Stuff.prototype), { shop, state, piles: state === "A" ? step : 0.4224, span: state === "A" ? [shop.x[0] - FEED * step, shop.x[n - 1] + OUT * step] : [-0.42, 18.73] }) as { piled(t: number): Map<number, [number, number]> };
    let last = s.piled(20); for (let t = 20.05; t < 90; t += 0.05) {
      const now = s.piled(t); for (const [u, [x, y]] of now) { const w = last.get(u); if (w) expect(Math.hypot(x - w[0], y - w[1]), `wheel ${u} at ${t.toFixed(2)} s`).toBeLessThan(0.2); else expect(rail - y, `wheel ${u} comes at ${t.toFixed(2)} s`).toBeGreaterThan(0.05); }
      for (const [u, [, y]] of last) if (!now.has(u)) expect(rail - y, `wheel ${u} gone at ${t.toFixed(2)} s`).toBeGreaterThan(0.05); last = now;
    }
  });
});
