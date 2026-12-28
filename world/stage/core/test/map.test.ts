// The map (core/map.ts, D341) without a page: places and directions are right in both years, and whoever clicks a place of the hall lands on free floor near it, from which he can walk to the door.
import { describe, expect, it } from "vitest";
import type { WalkBlocker, Year } from "../../contract";
import { DEPTS, fitted, fromSheet, landing, PLACES, rowsOf, sheet, shown, toSheet, turnOf } from "../map";
import { FT, HALL, START, toLocal } from "../plan";
import { Plant } from "./helpers";
import { floor } from "./stock";

const SIZES = [[700, 680], [370, 640]] as const, R = 0.28;
/** All floor of the hall that a walker reaches from here, on a grid (m). */
function reach(list: readonly WalkBlocker[], x: number, z: number, cell = 0.12): (x: number, z: number) => boolean {
  const nx = Math.ceil((HALL.maxX - HALL.minX) / cell), nz = Math.ceil((HALL.southZ - HALL.northZ) / cell), shut = new Uint8Array(nx * nz), i = (px: number, pz: number): number => Math.round((px - HALL.minX) / cell) * nz + Math.round((pz - HALL.northZ) / cell);
  for (const b of list) for (let a = Math.max(0, Math.ceil((b.minX - R - HALL.minX) / cell)); a < nx && HALL.minX + a * cell < b.maxX + R; a++) for (let c = Math.max(0, Math.ceil((b.minZ - R - HALL.northZ) / cell)); c < nz && HALL.northZ + c * cell < b.maxZ + R; c++) shut[a * nz + c] = 1;
  let from = i(x, z); while (shut[from]) from -= nz; const go = [from]; shut[from] = 2; // from the door inwards
  while (go.length) { const o = go.pop()!, c = o % nz; for (const w of [o - nz, o + nz, c ? o - 1 : -1, c < nz - 1 ? o + 1 : -1]) if (w >= 0 && w < nx * nz && !shut[w]) { shut[w] = 2; go.push(w); } }
  return (px, pz) => [0, 1, -1].some((a) => [0, 1, -1].some((c) => shut[i(px, pz) + a * nz + c] === 2));
}
describe("the sheet", () => {
  it("north is up, east is right, and a point leads back to its place", () => { for (const [W, H] of SIZES) { const s = sheet(W, H), a = toSheet(s, START.x, START.z), n = toSheet(s, START.x, START.z - 10), e = toSheet(s, START.x + 10, START.z); expect(n[1]).toBeLessThan(a[1]); expect(n[0]).toBeCloseTo(a[0]); expect(e[0]).toBeGreaterThan(a[0]); const b = fromSheet(s, ...a); expect(b[0]).toBeCloseTo(START.x); expect(b[1]).toBeCloseTo(START.z);
    for (const [x, z] of [[HALL.minX, HALL.northZ], [HALL.maxX, HALL.southZ]]) { const [u, v] = toSheet(s, x, z); expect(u).toBeGreaterThan(0); expect(u).toBeLessThan(W); expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(H); } } });
  it("the arrow points the way he looks", () => { const s = sheet(700, 680); for (let yaw = -3; yaw < 3.2; yaw += 0.3) { const a = toSheet(s, START.x, START.z), b = toSheet(s, START.x - Math.sin(yaw) * 5, START.z - Math.cos(yaw) * 5) /* a step ahead, as controls.ts walks */, t = (turnOf(yaw) * Math.PI) / 180, L = Math.hypot(b[0] - a[0], b[1] - a[1]); expect((b[0] - a[0]) / L).toBeCloseTo(Math.sin(t)); expect((b[1] - a[1]) / L).toBeCloseTo(-Math.cos(t)); } });
  it("the departments lie around the hall, none in it, each with its name, and that it is not built, but for the magneto line", () => {
    expect(DEPTS.length).toBeGreaterThan(30); for (const d of DEPTS) { expect(d.X[1] * FT, d.id).toBeLessThanOrEqual(HALL.minX + 0.01 + (/manchester/.test(d.id) ? 99 : 0)); expect(d.name, d.id).not.toMatch(/[()\d]/); expect(d.note, d.id).toMatch(PLACES.some((p) => p.dept === d.id && p.walk) ? /a click takes you there/ : /not built yet/); }
    expect(DEPTS.filter((d) => PLACES.some((p) => p.dept === d.id && p.walk)).map((d) => d.name)).toEqual(["Flywheel magneto line"]); expect(fitted("Rear Axle & Drive Shaft", 75, 80)).toEqual(["Rear Axle &", "Drive Shaft"]); expect(fitted("Transmission", 40, 80)).toBeNull();
  });
});
for (const year of ["1913", "1914"] as const) describe(year, () => {
  it("its rows or lines are where its cars stand", () => { const f = new Plant(year).seek(year === "1913" ? 600 : 2000), rows = rowsOf(year), cars = f.cars.filter((c) => c.stage !== "driven_off" && shown(c, year)); expect(rows.length).toBe(year === "1913" ? 2 : 3); expect(cars.length).toBeGreaterThan(30); const off = cars.filter((c) => !rows.some((r) => Math.abs(r.x - c.x) < 0.3 && c.z < r.from + 4.5 && c.z > r.to - 4.5)); expect(off.map((c) => `${c.id} ${c.x.toFixed(1)} ${c.z.toFixed(1)}`)).toEqual([]); });
  it("a click lands on free floor near it, and he can walk on from there", async () => {
    const p = new Plant(year), look = await floor(year as Year); let far = 0, sum = 0, n = 0, none = 0;
    for (const at of [300, 1500]) { const f = p.seek(at);
      for (let z = HALL.southZ; z >= HALL.northZ; z -= 9.7) { look.see(f, z); const walks = reach(look.list, HALL.maxX - 0.6, HALL.door.z);
        for (let x = HALL.minX; x <= HALL.maxX; x += 2.9) { const to = landing(x, z, f, look.list); if (!to) { none++; continue; } const k = `${x.toFixed(1)}, ${z.toFixed(1)} -> ${to.x.toFixed(2)}, ${to.z.toFixed(2)}`, d = Math.hypot(to.x - x, to.z - z); n++; sum += d; far = Math.max(far, d);
          expect(look.list.some((b) => to.x > b.minX - R && to.x < b.maxX + R && to.z > b.minZ - R && to.z < b.maxZ + R), `${k} in a thing`).toBe(false); expect(Math.min(...f.men.map((m) => Math.hypot(m.x - to.x, m.z - to.z))), `${k} in a man`).toBeGreaterThan(0.9);
          expect(f.cars.some((c) => { const [a, l] = toLocal(c.x, c.z, c.heading, to.x, to.z); return Math.abs(a) < 2 && Math.abs(l) < 1; }), `${k} in a car`).toBe(false); if (year === "1914") expect(Math.min(...rowsOf(year).filter((r) => to.z < r.from && to.z > r.to).map((r) => Math.abs(r.x - to.x)), 9), `${k} before the cars that come`).toBeGreaterThan(1);
          expect(to.x > HALL.minX && to.x < HALL.maxX && to.z > HALL.northZ && to.z < HALL.southZ, k).toBe(true); expect(walks(to.x, to.z), `${k} shut in`).toBe(true); } } }
    console.log(`${year}: ${n} places clicked, ${(sum / n).toFixed(1)} m from it on average, ${far.toFixed(1)} m at most, ${none} without free floor`); expect(none).toBe(0); expect(far).toBeLessThan(8);
  }, 240_000);
});
