// What lies in a stock lies still until a hand, a truck or a sling takes it (F69). The guided walk alone does not show this: the motor that slid over the floor
// on its stand beside the hoist did so 7 s after a drop, and the walk had gone on by then. So here a visitor stands in front of each hoist and does not leave.
import { expect, it } from "vitest";
import { B, ZONES } from "../../core/plan";
import { Plant } from "../../core/test/helpers";
import { OPENING } from "../../core/tour";
import { contact, type Event } from "./contact";

it.each([1, 2, 3] as const)("motors and their stands at the hoist of line %i, looked at for two cars", async (line) => {
  const P = new Plant("1914"); P.seek(OPENING["1914"]); const x = B.lineX[line - 1] - 1.8, z = B.southZ - ZONES[10].mid;
  const r = await contact({ play: (each) => { for (let i = 0; i < 180; i++) P.step(0.5); /* the first drop begins about 100 s after the opening, the second 125 s later */ for (let i = 1; i < 2550; i++) each({ t: 90 + i / 15, shot: 0, year: "1914", at: [x, 1.6, z + 4.5, 0, -0.2], f: P.step(1 / 15), clock: 1, lines: false, plant: P.t }); } });
  const mine = (e: Event): boolean => /^(motor|cradle)$/.test(e.part) && /stock\.motors/.test(e.key), row = (e: Event): string => `${e.part} ${e.key} ${e.from.toFixed(1)} to ${e.to.toFixed(1)} s, ${e.way.toFixed(2)} m, ${e.nearest.toFixed(1)} m away${e.view ? ", in view" : ""}`;
  expect(r.seen).toBeGreaterThan(80); // counted as pictures at 30 a second;
  expect(r.bad.filter(mine).map(row)).toEqual([]);
  expect(r.popped.filter((e) => mine(e) && e.view && !e.behind).map(row)).toEqual([]);
}, 900_000);
