// The ride without the page: both years, the change between them, the dissolves and the clock, as main.ts joins them.
import type { StageFrame, Year } from "../../contract";
import { Change } from "../change";
import { FINEST, Ride, type Pose } from "../ride";
import { calm } from "../../men/timing";
import { Plant } from "./helpers";
import type { Look } from "./led";

export interface Seen { t: number; year: Year; plant: number; rate: number; at: Pose; f: StageFrame; ride: Ride; since: number; /** What stands at the edge of the picture. */ sign: string; changing: boolean; /** The first frame after some time was left out. */ skipped: boolean }
export function ridden(each: (s: Seen) => void, fps = 60): { finished: boolean; end: number } {
  let year = "1913" as Year, finished = false, since = 0, sign = "", skip: (() => void) | null = null;
  const plants = { "1913": new Plant("1913"), "1914": new Plant("1914") };
  const change = new Change({ hold: () => undefined, reveal: () => undefined, release: () => undefined, turn: (y) => { year = y; since = 0; plants[y].director.reset(); } });
  const ride = new Ride({
    turn: (y) => change.start(y, false, true), skip: (sec, lead) => { skip = () => { plants[year].director.guest = ride.foothold(sec); plants[year].seek(sec, ...(lead ?? [8, 0.1])); }; }, reveal: () => undefined,
    words: () => undefined, sign: (s) => { sign = s; }, over: (d) => { finished = d; },
  });
  for (const y of ["1913", "1914"] as const) { plants[y].director.finest = FINEST; plants[y].director.guest = y === "1913" ? ride.foothold(ride.warp[y].at(0).p) : null; plants[y].seek(ride.warp[y].at(0).p, 20, 0.1); }
  ride.start();
  let end = 0;
  for (const dt = 1 / fps; ride.running; ) {
    change.advance(dt);
    ride.advance(dt, change.pace, year);
    const skipped = skip !== null; (skip as (() => void) | null)?.(); skip = null;
    if (!ride.running) break;
    since += dt; end = ride.t;
    plants[year].director.guest = ride.walker;
    const f = plants[year].to(ride.plant);
    each({ t: ride.t, year, plant: ride.plant, rate: ride.rate, at: ride.pose(f), f, ride, since, sign, changing: change.running, skipped });
  }
  return { finished, end };
}

/** The ride as the lists of contact and clashes look at a path (contact.ts, clash.ts: `play`): the same frames and the same clock of the hands as the page has. */
export function rideLooks(each: (l: Look) => void): void {
  ridden((s) => { calm.behind = s.ride.behind * 1000; each({ t: s.t, shot: s.ride.scene, year: s.year, at: s.at as Look["at"], f: { ...s.f, speed: s.rate, dt: 1 / 30 }, clock: s.rate, lines: false, plant: s.plant }); }, 30);
  calm.behind = null;
}
