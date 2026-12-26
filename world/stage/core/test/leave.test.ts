// F75: finished cars of 1914 leave the hall also when it runs for hours; none waits for a driver whose call was lost.
import { expect, it } from "vitest";
import { Plant } from "./helpers";

/** Estimate: the driver comes from his place a few metres away; a minute is ample (measured in 2 h: 23 s at most). */
const STANDS = 60;
/** Cars of one line between its end and the door: two on the rollers and the chain's last stretch, one with its driver (geometry of the pitch). */
const BEFORE_DOOR = 3;

it("no finished car stands on, none pile up in an hour and a half of 1914", () => {
  const P = new Plant("1914"), b = (P.director as unknown as { choreo: { out: { id: number; line: number; phase: string; driver: string | null }[] } }).choreo;
  const since = new Map<number, number>(), born = new Set<number>(), away = new Set<number>(), bad = new Set<string>();
  while (P.t < 5400) {
    P.step(0.1);
    for (const o of b.out) {
      born.add(o.id); if (o.phase === "drive") away.add(o.id);
      if (o.phase === "ready" && !o.driver) { if (!since.has(o.id)) since.set(o.id, P.t); if (P.t - since.get(o.id)! > STANDS) bad.add(`car ${o.id} on line ${o.line} stands without a driver`); }
    }
    for (const line of [1, 2, 3]) { const n = b.out.filter((o) => o.line === line && (o.phase === "chain" || o.phase === "ready")).length; if (n > BEFORE_DOOR) bad.add(`${n} cars before the door on line ${line}`); }
  }
  expect(born.size).toBeGreaterThan(50); // it did run and look at cars
  expect([...bad]).toEqual([]);
  expect(born.size - away.size).toBeLessThanOrEqual(3 * BEFORE_DOOR);
}, 300_000);
