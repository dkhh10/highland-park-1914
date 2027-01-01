// From where the rope trial is seen. Three compositions were tried (D553); the one shown, "along", goes from the first to the third.
import { AXLE, carZ, DRUM, LINE, SECONDS } from "./place";
export type View = "drum" | "under" | "wheel" | "along";
type Eye = { at: [number, number, number]; yaw: number; pitch: number; fov: number };
const towards = (at: [number, number, number], to: [number, number, number], fov: number): Eye => { const x = to[0] - at[0], y = to[1] - at[1], z = to[2] - at[2]; return { at, yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)), fov }; };
export function eyeAt(view: View, s: number): Eye {
  const u = Math.min(1, s / SECONDS), z = carZ(s);
  // beside the drum, the rope running away from it to the car
  if (view === "drum") return towards([LINE - 0.62, 0.62, DRUM - 0.55], [LINE + 0.12, 0.62, DRUM + 4], 44);
  // low under the rope, which goes over the lens
  if (view === "under") return towards([LINE - 0.2 + 0.05 * u, 0.24, DRUM + 0.95], [LINE - 0.02, 0.62, DRUM + 6], 40);
  // from the turning drum low along the rope to where the car comes up: the way goes past the side frame of the windlass at 0.13 m and stands still for the last seconds
  if (view === "along") { const g = Math.min(1, Math.max(0, (s - 0.6) / 6)), q = g * g * (3 - 2 * g), m = (a: number, b: number): number => a + (b - a) * q; return towards([LINE - m(0.62, 0.5), m(0.9, 0.42), m(DRUM - 0.98, -107.75)], [LINE - m(0.02, 0.12), m(0.52, 0.8), m(DRUM + 1.9, -104.6)], 46); }
  // with the front wheel, the rope going out of the picture ahead of it
  return towards([LINE - 2.3, 0.5, z - AXLE - 1.6], [LINE - 0.1, 0.62, z - AXLE + 0.4], 42);
}
