// The plan of the end of our man's day in 1914 (row 11; D641, D663): photographs of one evening shift, thirty in a second. Which seconds of the plant are in them is chosen by
// tools/stage_stream.ts (stream.json); here stands what it may choose from: how the line goes on from picture to picture, and how the hours do.
import { along } from "./scene";

/** The line brings the next car to the same place in so many seconds (3.81 m at 6 ft a minute). */
export const ROUND = 125;
/** The evening shift of the car assemblers, 3:30 to 11:40 (S001 p. 60; docs/research/chassis_open.md): it begins with this second of the plant, and from then on its clock is the hall's. */
export const SHIFT = { from: 1077, starts: 15.5, ends: 23 + 40 / 60 } as const;
export const hourOf = (plant: number): number => SHIFT.starts + (plant - SHIFT.from) / 3600;
/** He in one picture for the shift (row 10 of the ninth script; D681): `life` seconds at the pace of life from `from` on, then `runs` seconds of photographs through three rounds of the line, `last` seconds of life again from `to` on, as he bends. */
export const TURNS = { from: 1081.5, life: 3.6, runs: 8.4, /** Rounds that are leapt over. */ leapt: 94, to: 13209.2, last: 3.4 } as const;
/** Seconds of the plant by which the line has gone on in second s of the run, without what is leapt over: out of life and back into it; the 37 s of a round in which he sets on two wheels at 36 times life, the 76 s in which he only stands at 62. So both are seen: he waits in about six of ten pictures (the model: 68 percent of a round), and his bending can be followed. */
const AWAY = TURNS.to - TURNS.from - TURNS.life - ROUND * TURNS.leapt, BENDS = 1082.5, GOES = ((): readonly number[] => {
  const n = 1680, h = TURNS.runs / n, R = 0.5, soft = (x: number): number => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
  const pace = (on: number): number => { const q = (((TURNS.from + TURNS.life + on - BENDS) % ROUND) + ROUND) % ROUND; return 36 + 26 * soft((q - 33) / 8) * (1 - soft((q - 106) / 8)); };
  const go = (k: number): number[] => { const A = [0]; for (let i = 0; i < n; i++) { const s = (i + 0.5) * h, e = soft(Math.min(s, TURNS.runs - s) / R); A.push(A[i] + h * (1 + e * (k * pace(A[i]) - 1))); } return A; };
  let a = 0.3, b = 3; for (let i = 0; i < 40; i++) { const k = (a + b) / 2; if (go(k)[n] > AWAY) b = k; else a = k; } return go(a);
})();
export const onward = (s: number): number => { const u = Math.max(0, Math.min(1, s / TURNS.runs)) * (GOES.length - 1), i = Math.min(GOES.length - 2, Math.floor(u)); return GOES[i] + (GOES[i + 1] - GOES[i]) * (u - i); };
/** The hour in second s of the run: the afternoon at an even pace, then slower, so that it is seen to go blue while the lamps come on. */
const AFTER: readonly (readonly [number, number])[] = [[0, hourOf(TURNS.from + TURNS.life)], [0.7, 15.7], [4.7, 17.7], [7.4, 18.6], [TURNS.runs, hourOf(TURNS.to)]];
export const turning = (s: number): number => along(AFTER, s)[0];
/** First photograph (s of the plant): the front wheel is on, he goes for the next one. A photograph stands so long (s). For `feet` seconds no car is left out, and he is seen to walk his way, `walks` seconds of it:
 *  to the stack and with the wheel to the car. Then the line goes by at `pace` seconds to a second, and the hours run away. The men go at `men`; length of the whole (s). */
export const DAY = { from: 13230.25, each: 1 / 30, feet: 1.7, walks: 7.8, pace: 62, men: 4.6, alone: 7.6, /** Hour by the clock at which the men go. */ late: 23.63 } as const;
/** So far the plant has gone on since the first photograph (s), at second s: as he walks; then ever faster, evenly on a scale of times, so that his way is drawn once round before the eye and then over and over, and never leaps to being complete (D682); to the end of the shift at `men`. */
const WALK = DAY.walks / DAY.feet, LEFT = 3600 * (DAY.late - SHIFT.starts) + SHIFT.from - DAY.from - DAY.walks, GROW = ((): number => { let a = 0.1, b = 10; for (let i = 0; i < 60; i++) { const k = (a + b) / 2; if ((WALK / k) * (Math.exp(k * (DAY.men - DAY.feet)) - 1) > LEFT) b = k; else a = k; } return a; })();
/** From this second on the line goes by at `pace` and not faster: what is more is leapt over by whole rounds. */
const FULL = DAY.feet + Math.log(DAY.pace / WALK) / GROW;
const grown = (s: number): number => DAY.walks + (WALK / GROW) * (Math.exp(GROW * (s - DAY.feet)) - 1);
export const line = (s: number): number => (s <= DAY.feet ? WALK * s : s <= FULL ? grown(s) : grown(FULL) + DAY.pace * (s - FULL));
/** The hours, without the choice of cars: this second of the plant belongs to second s. */
export const sweep = (s: number): number => DAY.from + (s <= FULL ? line(s) : s <= DAY.men ? grown(s) : grown(DAY.men) + line(s) - line(DAY.men));
