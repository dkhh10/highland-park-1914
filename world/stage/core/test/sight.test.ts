// F161: a visitor on his car sees it at every place of the line: nothing of the plant stands between, and he is never over the boards of a platform.
import { describe, expect, it } from "vitest";
import { Mount } from "../mount";
import type { Pose } from "../ride";
import { B, HALL } from "../plan";
import { Plant } from "./helpers";
import { Sight } from "./sight";

/** Of the six points of the car so many may be hidden at one moment by a post or a chain that goes by. */
const MOST = 2;
describe("1914, on his car from its first men to the street", () => {
  it.each([0, 1, 2])("line %i", (line) => {
    const p = new Plant("1914"), s = new Sight(), over: string[] = [], hidden: string[] = [], what = new Map<string, number>(); let f = p.seek(300), looks = 0;
    const car = () => p.director.choreo.cars.find((c) => c.id === unit)!, unit = f.cars.filter((c) => Math.abs(c.x - B.lineX[line]) < 0.3 && p.director.about(c.id)).sort((a, b) => b.z - a.z)[0].id, went = new Mount(); let was = [NaN, NaN], quiet = 0;
    for (const end = p.t + 4200; p.t < end;) {
      f = p.to(p.t + 2); const c = car(), n = c && p.director.about(unit); if (!n || n.out === "parked") break; if (Math.hypot(c.x - was[0], c.z - was[1]) < 0.2 && (quiet += 2) < 60) continue; was = [c.x, c.z]; quiet = 0; looks++;
      s.frame(f, c.z);
      // whoever has ridden so far at any speed, and whoever takes the car here and now
      for (const [how, at] of [["fast", went.pose(n, 0.1, 20, f)], ["slow", went.pose(n, 4, 1, f)], ["taken here", new Mount().pose(n, 0, 1, f)]] as [string, Pose][]) {
        const place = `${(B.southZ - c.z).toFixed(1)} m, ${n.part}, ${how}`, u = s.under(at, unit), h = s.hides(at, c, "1914").filter((q): q is string => q !== null);
        if (u && /bridge|hood|skid|slide/.test(u)) over.push(`${place}: ${u}`); if (h.length > MOST) { hidden.push(`${place}: ${h.join(" ")}`); for (const k of h) what.set(k, (what.get(k) ?? 0) + 1); }
      }
    }
    console.log(`line ${line + 1}: car ${unit}, ${looks} places, over boards ${over.length}, car hidden ${hidden.length} ${JSON.stringify([...what])}`); if (process.env.SAY) console.log(over.slice(0, 40).join("\n"), "\n", hidden.slice(0, 80).join("\n"));
    expect(looks).toBeGreaterThan(300); expect(car()?.x ?? HALL.maxX + 9).toBeGreaterThan(HALL.maxX); expect(over).toEqual([]); expect(hidden).toEqual([]);
  }, 400_000);
});
