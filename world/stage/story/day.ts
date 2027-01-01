// The plan of the end of our man's day in 1914 (row 11; D641, D663): photographs of one evening shift, thirty in a second. Which seconds of the plant are in them is chosen by
// tools/stage_stream.ts (stream.json); here stands what it may choose from: how the line goes on from picture to picture, and how the hours do.
import { along } from "./scene";

/** The line brings the next car to the same place in so many seconds (3.81 m at 6 ft a minute). */
export const ROUND = 125;
/** The evening shift of the car assemblers, 3:30 to 11:40 (S001 p. 60; docs/research/chassis_open.md): it begins with this second of the plant, and from then on its clock is the hall's. */
export const SHIFT = { from: 1077, starts: 15.5, ends: 23 + 40 / 60 } as const;
export const hourOf = (plant: number): number => SHIFT.starts + (plant - SHIFT.from) / 3600;
/** First photograph (s of the plant): the front wheel is on, he goes for the next one. A photograph stands so long (s). For `feet` seconds no car is left out, and he is seen to walk his way, `walks` seconds of it:
 *  to the stack and with the wheel to the car. Then the line goes by at `pace` seconds to a second, and the hours run away. The men go at `men`; length of the whole (s). */
export const DAY = { from: 1729.75, each: 1 / 30, feet: 1.7, walks: 7.8, pace: 62, men: 4.6, alone: 7.6, /** Hour by the clock at which the men go. */ late: 23.63 } as const;
/** So far the line has gone on since the first photograph (s of the plant), at second s: as he walks, then faster, with even change in half a second. */
export const line = (s: number): number => { const a = DAY.walks / DAY.feet, u = Math.max(0, s - DAY.feet), R = 0.5, v = DAY.pace - a; return a * s + (u < R ? (v * u * u) / (2 * R) : v * (u - R / 2)); };
/** The hours once they run: seconds of the picture, hour by the clock. To dusk at once; there more slowly, so that the windows are seen blue while the lamps come on; then the night. */
const HOURS: readonly (readonly [number, number])[] = [[DAY.feet, hourOf(DAY.from + DAY.walks)], [2.6, 17.75], [3.7, 18.5], [DAY.men, DAY.late]];
/** The hours, without the choice of cars: this second of the plant belongs to second s. */
export const sweep = (s: number): number => (s <= DAY.feet ? DAY.from + line(s) : Math.max(DAY.from + line(s), SHIFT.from + (along(HOURS, Math.min(s, DAY.men))[0] - SHIFT.starts) * 3600 + line(s) - line(Math.min(s, DAY.men))));
