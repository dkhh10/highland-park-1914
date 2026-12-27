// The guided walk without the page: both years, the change between them and the clock of the drawn lines, as main.ts joins them.
import type { StageFrame, Year } from "../../contract";
import { Change } from "../change";
import { clockAt } from "../overlay";
import { START } from "../plan";
import { OPENING, Tour, untilDrop } from "../tour";
import { Plant } from "./helpers";

export interface Look { t: number; shot: number; year: Year; at: [number, number, number, number, number]; f: StageFrame; clock: number; lines: boolean; plant: number }
export function led(each: (l: Look) => void, said: (what: string, t: number) => void = () => undefined, fps = 30): { end: number; finished: boolean; skips: { shot: number; seconds: number; found: boolean }[] } {
  const plants = { "1913": new Plant("1913"), "1914": new Plant("1914") }, skips: { shot: number; seconds: number; found: boolean }[] = [];
  let year = "1913" as Year, lines = false, drawn = 0, end = 0, finished = false, skip = null as [(f: StageFrame) => boolean, number] | null;
  for (const y of ["1913", "1914"] as const) { plants[y].director.guest = { x: START.x, z: START.z }; plants[y].seek(OPENING[y]); }
  const change = new Change({ hold: () => undefined, reveal: () => undefined, release: () => undefined, turn: (y) => { year = y; plants[y].director.reset(); } });
  const tour = new Tour({
    dim: () => undefined,
    turn: (y) => { said("key", tour.t); change.start(y); },
    trace: (on) => { lines = on; drawn = 0; said(on ? "lines" : "lines end", tour.t); },
    ready: (least) => {
      const p = plants["1914"], a = p.step(0.01), b0 = { ...a, cars: a.cars.map((c) => ({ ...c })) }, n = untilDrop(b0, p.step(1), 1, least);
      if (n) p.step(n.seconds - least);
    },
    skipTo: (test, limit) => { skip = [test, limit]; },
    toLift: (ahead, near, limit) => { skip = [() => { const l = plants["1913"].director.lift(); return !!l && Math.abs(l.wait - ahead) <= near; }, limit]; },
    lift: () => plants["1913"].director.lift(),
    words: (a, b) => said(`"${a} ${b}"`, tour.t),
    over: (d) => { finished = d; },
  });
  let f: StageFrame | null = null;
  const dt = 1 / fps;
  tour.start();
  for (let first = true; tour.running; first = false) {
    const at = tour.advance(dt, f);
    change.advance(dt);
    for (const y of ["1913", "1914"] as const) plants[y].director.guest = at && at[1] < 2.2 ? { x: at[0], z: at[2] } : null;
    if (lines) drawn += dt;
    const p = plants[year];
    if (skip) { // as in main.ts, after the frame in which it was asked for
      const [test, limit] = skip, from = p.t; skip = null;
      let found = false;
      while (!found && p.t < from + limit) found = test(p.step(0.25));
      skips.push({ shot: tour.shot, seconds: p.t - from, found });
    }
    const clock = (lines ? clockAt(year, drawn) : 1) * change.pace;
    f = p.step(dt * clock);
    if (at && !first) each({ t: tour.t, shot: tour.shot, year, at, f, clock, lines, plant: p.t });
    if (tour.running) end = tour.t;
  }
  return { end, finished, skips };
}
