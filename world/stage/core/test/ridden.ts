// The ride without the page: both years, the change between them and the clock, as main.ts joins them.
import type { StageFrame, Year } from "../../contract";
import { Change } from "../change";
import { FINEST, Ride, type Pose } from "../ride";
import { Plant } from "./helpers";

export interface Seen { t: number; year: Year; plant: number; rate: number; at: Pose; f: StageFrame; ride: Ride; since: number }
export function ridden(each: (s: Seen) => void, fps = 60): { finished: boolean; end: number } {
  let year = "1913" as Year, finished = false, since = 0;
  const plants = { "1913": new Plant("1913"), "1914": new Plant("1914") };
  const change = new Change({ hold: () => undefined, reveal: () => undefined, release: () => undefined, turn: (y) => { year = y; since = 0; plants[y].director.reset(); } });
  const ride = new Ride({ turn: (y) => change.start(y), anew: () => plants["1914"].director.reset(), words: () => undefined, sign: () => undefined, over: (d) => { finished = d; } });
  let first!: StageFrame;
  for (const y of ["1913", "1914"] as const) { plants[y].director.finest = FINEST; first = plants[y].seek(ride.warp[y].at(0).p); }
  ride.start(Ride.car(first, "1914"));
  let end = 0;
  for (const dt = 1 / fps; ride.running; ) {
    change.advance(dt);
    ride.advance(dt, change.pace, year);
    if (!ride.running) break;
    since += dt; end = ride.t;
    const f = plants[year].to(ride.plant);
    each({ t: ride.t, year, plant: ride.plant, rate: ride.rate, at: ride.pose(f), f, ride, since });
  }
  return { finished, end };
}
