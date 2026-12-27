import { expect, it } from "vitest";
import { line, pushed } from "./mine";
// F149, F169, D311. Before: 28.2 and 26.2 s with a truck, a load or a man in the car.
it.each([[2053, 290, 200], [2035, 40, 200]])("1913: the visitor's own car %i leaves the hall with next to nothing in it", (unit, from, sec) => { const [r] = pushed(from, sec, { units: [unit], mine: unit }); expect(r, "it reaches the door").toBeDefined(); console.log(line(r)); expect(r.any).toBeLessThan(6); }, 600_000);
