// Nobody stands in the car, in the line or in another man while he works (F57): trunk, neck, head, upper arms, thighs and shins of the body he is drawn
// with, in the clip he really plays, at every work point of both years: every man at every point where he stands for 1.5 s or longer within four minutes.
// It took over from points.test.ts (straight lines from an upright man's hip and shoulder), which did not see a man of operation 36 whose bent chest was in the front wheel.
import { expect, it } from "vitest";
import { LINE_OPS } from "../ops";
import { bodies } from "./bodies";

/** Air between the heads of two men (m), skin to skin, at least one of them at work (lead, 24 December; estimate). Heads inside one another are a fault without any allowance: less than nothing is less than this. */
const HEADS = 0.1;

it.each(["1913", "1914"] as const)("no man of %s stands in a part or in another man at his work point", async (year) => {
  const b = await bodies(year);
  expect(b.missed).toEqual([]); // no man at a work point without a picture
  expect(b.points).toBeGreaterThan(150);
  // every operation of the main lines that is work at a point must have been looked at, else the test proves nothing (3, 8, 10, 18, 33 and 38 begin with a part in hands, contact.test.ts)
  const ops = new Set([...b.seen.keys()].map((k) => Number(k.split(" ")[0])));
  if (year === "1914") expect(Object.keys(LINE_OPS).map(Number).filter((n) => ![3, 8, 10, 33].includes(n) && !ops.has(n))).toEqual([]);
  else expect(b.seen.size).toBeGreaterThanOrEqual(3);
  expect(b.hits.map((h) => `op ${h.op} line ${h.line} ${h.side}, ${h.man} at ${h.place}: ${h.limb} ${(h.deep * 100).toFixed(0)} cm in ${h.what}, ${h.pictures} pictures from ${h.first} s, ${h.clip}`)).toEqual([]);
  expect(b.heads.filter((h) => h.gap < HEADS).map((h) => `${h.a} and ${h.b}, op ${h.ops}: ${(h.gap * 100).toFixed(0)} cm between the heads at ${h.t} s`)).toEqual([]);
}, 900_000);
