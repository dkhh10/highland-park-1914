// What the magneto simulation does during the time a visitor can watch, as files: assets/stage/magneto/track_[AB].json. Running it in the page would cost
// eight seconds. The files are made by timeline.ts from the simulation itself and compared with it in room.test.ts:
//   npx tsx world/stage/magneto/tracks.build.ts
import type { Track } from "./timeline";
import type { State } from "./plan";

/** Seconds of the plant in the files; the visitor sees SHOWN of them (jobs.ts), then his time begins again with a short darkening. */
export const LONG = 600;
interface Packed { state: State; seconds: number; stations: string[]; side: number[]; speed: number; ops: number[][]; steps: number[]; chain: number[] }
const ms = (v: number): number => Math.round(v * 1000);
export const pack = (t: Track): Packed => ({ state: t.state, seconds: t.seconds, stations: t.stations, side: t.side, speed: t.speed, ops: t.ops.map((l) => l.flatMap((o) => [o.unit, +o.push, ms(o.start), ms(o.end)])), steps: t.steps.flatMap((s) => [s.unit, s.place, ms(s.t)]), chain: [...t.chain].flatMap(([u, d]) => [u, Math.round(d * 1e5)]) });
export function unpack(p: Packed): Track {
  const every = <T>(l: number[], n: number, f: (a: number[]) => T): T[] => Array.from({ length: l.length / n }, (_, i) => f(l.slice(i * n, i * n + n)));
  return { state: p.state, seconds: p.seconds, stations: p.stations, side: p.side, speed: p.speed, pitch: 0, ops: p.ops.map((l) => every(l, 4, ([unit, push, a, b]) => ({ unit, id: push ? "push" : "work", push: !!push, start: a / 1000, end: b / 1000 }))), steps: every(p.steps, 3, ([unit, place, t]) => ({ unit, place, t: t / 1000 })), chain: new Map(every(p.chain, 2, ([u, d]) => [u, d / 1e5] as [number, number])) };
}
