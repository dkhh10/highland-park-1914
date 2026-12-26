// A man does not walk through the wheel he carries (F87; red on 9e940d52: thighs 8.5 cm deep in it at every step).
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEEP } from "../../cars/test/clash";
import { legsInWheel } from "./legs";
import { FILE, module_ } from "./quick";

// Not asked: `seat`, where his foot stands up to 4 cm in the tyre, as before.
describe.skipIf(!existsSync(FILE))("the wheel of 1913 before him", () => {
  it("stays clear of his legs while he lifts it and walks, at every stand", async () => {
    const r = legsInWheel("1913", 620, await module_()); expect(r.ids.size).toBeGreaterThan(20); expect(r.all).toBeGreaterThan(20_000);
    const by = new Map<string, number>(); for (const d of r.deep) if (d.deep > DEEP && d.phase !== "seat") { const k = `${d.phase} ${d.limb} in ${d.clip}`; by.set(k, Math.max(by.get(k) ?? 0, Math.round(d.deep * 100))); }
    expect([...by].map(([k, v]) => `${k} ${v} cm`)).toEqual([]);
  }, 600_000);
});
