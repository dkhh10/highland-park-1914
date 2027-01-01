// The plan of our man's day in 1914 (row 11; D640, D641): two takes of photographs of one evening shift. Which seconds of the plant are in them is chosen by tools/stage_stream.ts
// (stream.json); here stands what it may choose from: how the line goes on from picture to picture, and how the hours do.

/** The line brings the next car to the same place in so many seconds (3.81 m at 6 ft a minute). */
export const ROUND = 125;
/** The evening shift of the car assemblers, 3:30 to 11:40 (S001 p. 60; docs/research/chassis_open.md): it begins with this second of the plant, and from then on its clock is the hall's. */
export const SHIFT = { from: 1077, starts: 15.5, ends: 23 + 40 / 60 } as const;
export const hourOf = (plant: number): number => SHIFT.starts + (plant - SHIFT.from) / 3600;
/** First photograph (s of the plant); a photograph stands so long (s); seconds of the first take, and of the second while men are in it. */
export const DAY = { from: 1082.4, each: 1 / 30, flows: 11.4, scored: 3.85, /** So long his way is drawn as he goes it, before the hours run away (s). */ once: 0.85, /** Dusk: until this second of the second take the clock goes by only so many hours a second, so that the windows are seen blue while the lamps come on. */ dusk: 2.8, slowly: 0.38, /** Length of the second take (s). */ alone: 7,
  /** While the wife speaks the line goes by more slowly, so that both wheels he sets on a car fill her sentence: from, to (s), seconds of the plant to a second of the film. He goes for the first of the two at `busy` (s of his round after the first photograph). */
  says: [8.0, 11.0], slow: 16, busy: 112.3, /** Rounds of the line before that. */ turns: 3, /** Until then no car is left out (s). */ open: 1.2,
  /** Hour by the clock at which the eye goes up, and at which the men go. */ up: 17.7, late: 23.63 } as const;
/** Seconds of the plant that a second of the film goes on, by marks with even change between them; `v`: where nothing else is wanted. */
const marks = (v: number): readonly (readonly [number, number])[] => { const [a, b] = DAY.says; return [[0, 2], [1.3, v], [a - 0.3, v], [a, DAY.slow], [b, DAY.slow], [DAY.flows, v], [99, v]]; };
const gone = (v: number, s: number): number => { const M = marks(v); let sum = 0; for (let i = 0; i < M.length - 1 && s > M[i][0]; i++) { const [a, p] = M[i], [b, q] = M[i + 1], t = Math.min(s, b) - a; sum += t * (p + (((q - p) * t) / (b - a)) / 2); } return sum; };
/** The pace of the line, so that he goes for his first wheel as she begins. */
export const PACE = ((a, b) => (DAY.turns * ROUND + DAY.busy - a) / (b - a))(gone(0, DAY.says[0]), gone(1, DAY.says[0]));
/** The second take begins where he goes for a wheel again: between the two the line goes on by so much. */
const SKIP = ((x) => ((DAY.busy - 1 - x) % ROUND) + (x % ROUND > DAY.busy - 1 ? ROUND : 0))(gone(PACE, DAY.flows) % ROUND);
/** So far the line has gone on since the first photograph (s of the plant), at second s of both takes together. */
export const line = (s: number): number => gone(PACE, s) + (s < DAY.flows - 1e-6 ? 0 : SKIP);
const leaps = (h: number, s: number): number => SHIFT.from + (h - SHIFT.starts) * 3600 - DAY.from - line(s);
/** The hours, without the choice of cars: this second of the plant belongs to second s of both takes. One sweep in the first; in the second the last hours run away. */
export function sweep(s: number): number {
  const T = DAY.flows, E = 1, x = Math.max(0, s - DAY.open), all = T - DAY.open - E / 2; if (s <= T) return DAY.from + line(s) + leaps(DAY.up, T) * ((x < E ? (x * x) / (2 * E) : x - E / 2) / all);
  const up = SHIFT.from + (DAY.up - SHIFT.starts) * 3600, late = SHIFT.from + (DAY.late - SHIFT.starts) * 3600, t = Math.min(s, T + DAY.scored), on = up + line(t) - line(T), rest = late - up - line(T + DAY.scored) + line(T), v = DAY.slowly * 3600, u = Math.max(0, t - T - DAY.dusk) / (DAY.scored - DAY.dusk);
  return on + v * Math.max(0, t - T - DAY.once) + (rest - v * (DAY.scored - DAY.once)) * u ** 2;
}
