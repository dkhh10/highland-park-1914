// A man whom the simulation has at work is not drawn waiting (lead, 24 December; F62, F67). Before, the second man at the hoist stood still for the 18 s
// his operation still had, and nine men at the east side of line 3 stepped back from every column: fewer clashes on every list, because nobody was at his work.
// Counted from the moment when he stands still: his way there does not count, and neither does a man with a part in his hands. Every exception has its reason and its longest time.
import { expect, it } from "vitest";
import type { Year } from "../../contract";
import { opNumber } from "../ops";
import { OPENING } from "../tour";
import { Plant } from "./helpers";

/** Longest time (s) that he may stand still without an exception. */
const MOST = 2;
/** `key`: what he is about, as the choreography names it. `most`: longest time measured in 300 s, rounded up. */
const ALLOWED: readonly { year: Year; ops: readonly number[]; key: RegExp; most: number; why: string }[] = [
  { year: "1914", ops: [10], key: /^hoist:/, most: 3.5, why: "his hands are not needed until the motor hangs over the frame, and after the release the empty chains rise past him for 3.1 s; then he works at the universal joint" },
  { year: "1914", ops: [8, 18, 38], key: /^line:/, most: 4, why: "two men fetch the same kind of part from one table: the second waits until the first has his in his hands" },
  { year: "1914", ops: [45], key: /^sit:/, most: 24, why: "he drives his car out (F183) while the simulation already has him at the next one: measured 9 to 24 s, in which nothing changes on that car" },
  { year: "1913", ops: [3], key: /^wheels:/, most: 5, why: "two men take their wheels from one stack: the second waits until the first goes off" },
  { year: "1913", ops: [1, 2, 4], key: /^lift:/, most: 8, why: "a heavy part is lifted by all its men together: who is there first waits for the last, and then they lift at once" },
  { year: "1913", ops: [1, 2], key: /^stand:\d+:[12]:0$/, most: 5, why: "there is nothing on the stand yet that he could work at: others of his gang are bringing the first axle or the frame" },
];

for (const year of ["1914", "1913"] as const) it(`${year}: who works in the simulation is not drawn waiting for more than ${MOST} s`, () => {
  const P = new Plant(year); P.seek(OPENING[year]);
  const C = P.director.choreo as unknown as { agents: Map<string, { goal: { key: string } | null }>; view: { workers: { id: string; state: string; op: { id: string } | null }[] } };
  const still = new Map<string, { id: string; op: number; from: number; s: number; key: string }>(), long: string[] = [], used = new Set<string>(); let men = 0;
  const end = (id: string): void => {
    const r = still.get(id); still.delete(id); if (!r || r.s <= MOST) return;
    const a = ALLOWED.find((e) => e.year === year && e.ops.includes(r.op) && e.key.test(r.key)); if (a) used.add(a.why);
    if (!a || r.s > a.most) long.push(`operation ${r.op} ${r.id}: ${r.s.toFixed(1)} s from ${r.from.toFixed(1)} s, ${r.key}`);
  };
  for (let t = 0; t < 300; t += 0.1) {
    const f = P.step(0.1), by = new Map(f.men.map((m) => [m.id, m]));
    for (const w of C.view.workers) {
      const m = by.get(w.id); if (w.state !== "working" || !m || m.handling || m.speed > 0.1 || (m.action !== "wait" && m.action !== "rest")) { end(w.id); continue; }
      const r = still.get(w.id) ?? { id: w.id, op: opNumber(w.op?.id ?? ""), from: t, s: 0, key: C.agents.get(w.id)?.goal?.key ?? "" }; r.s += 0.1; still.set(w.id, r); men++;
    }
  }
  for (const id of [...still.keys()]) end(id);
  console.log(`${year}: ${(men / 10).toFixed(0)} man-seconds at work but standing still in 300 s; longer than ${MOST} s for these reasons:\n  ${[...used].join("\n  ")}`);
  expect(long).toEqual([]);
  // an exception that nobody needs any more goes
  expect(ALLOWED.filter((e) => e.year === year && !used.has(e.why)).map((e) => e.why)).toEqual([]);
}, 300_000);
