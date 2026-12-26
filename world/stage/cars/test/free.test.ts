// F116: a stack of exhaust pipes doubled in height before a visitor's eyes. The guided walk does not show such things; here several visitors stand at the stocks of both years and do not look away.
// Nothing of a stock may become visible, grow or go in their view unless hands, a truck, a hoist or a slide bring it (free.ts). RED with a known cause, not to be loosened (facts_cars.md, "How each stock is
// filled again"): motors of 1914 (no delivery in the simulation, one place under the runway of line 2), wheels of 1914 (the first wheel of the man east of line 1), and what the trucks of 1913 bring and fetch.
import { describe, expect, it } from "vitest";
import { free, told, type Seen } from "./free";

const KINDS: Record<string, RegExp> = { "axles": /stock\.(front|rear)_axles/, "mufflers": /stock\.mufflers/, "tanks, dashes and radiators, slides and platforms": /stock\.(tanks|dashes|radiators)/, "motors": /stock\.motors/, "wheels": /stock\.wheels/ };

describe("1914, more than eight minutes", () => {
  let seen: Seen[] | undefined; const all = (): Seen[] => (seen ??= free("1914", 60, 500, 0.1));
  it.each(Object.keys(KINDS))("%s", (kind) => { expect(told(all().filter((s) => KINDS[kind].test(s.key)))).toEqual([]); }, 900_000);
  it("and nothing else", () => { expect(told(all().filter((s) => !Object.values(KINDS).some((k) => k.test(s.key))))).toEqual([]); }, 900_000);
});
describe("1913, five minutes", () => {
  let seen: Seen[] | undefined; const all = (): Seen[] => (seen ??= free("1913", 60, 300, 0.1)), used = (s: Seen): boolean => /\.(small_parts|fluids)\//.test(s.key) && s.key.startsWith("kit.") && s.what === "goes";
  it("cans, crates, irons and pans at the stands do not go before his eyes", () => { expect(told(all().filter(used))).toEqual([]); }, 900_000);
  it("everything else at stands, docks and on trucks", () => { expect(told(all().filter((s) => !used(s)))).toEqual([]); }, 900_000);
});
