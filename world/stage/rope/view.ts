// From where the rope trial is seen. Shown is "side" (D672); the other three were tried for D553.
import { AXLE, carZ, DRUM, LINE, SECONDS } from "./place";
export type View = "drum" | "under" | "wheel" | "side";
type Eye = { at: [number, number, number]; yaw: number; pitch: number; fov: number };
const towards = (at: [number, number, number], to: [number, number, number], fov: number): Eye => { const x = to[0] - at[0], y = to[1] - at[1], z = to[2] - at[2]; return { at, yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)), fov }; };
export function eyeAt(view: View, s: number): Eye {
  const u = Math.min(1, s / SECONDS), z = carZ(s);
  // from the side, locked (D672): the man at the crank, drum, rope, car and the men who go along with it, all at once. Beside the sunbeams and not along them: looked at along them the haze paled the men and gave them a second edge (F247)
  if (view === "side") return towards([242.5, 1.5, -106.7], [246.6, 0.95, -105.75], 54);
  // beside the drum, the rope running away from it to the car
  if (view === "drum") return towards([LINE - 0.62, 0.62, DRUM - 0.55], [LINE + 0.12, 0.62, DRUM + 4], 44);
  // low under the rope, which goes over the lens
  if (view === "under") return towards([LINE - 0.2 + 0.05 * u, 0.24, DRUM + 0.95], [LINE - 0.02, 0.62, DRUM + 6], 40);
  // with the front wheel, the rope going out of the picture ahead of it
  return towards([LINE - 2.3, 0.5, z - AXLE - 1.6], [LINE - 0.1, 0.62, z - AXLE + 0.4], 42);
}
