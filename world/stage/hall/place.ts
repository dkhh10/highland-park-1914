// How light it is where the visitor stands: the mean irradiance of the probe grid at his head (1 = 6,000 lux), whichever way
// he looks. The core's eye adapts to it in part (core/pipeline.ts).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
const { uniform } = TSL as any;

/** Irradiance at the visitor, mean of all directions, without the direct sun; and 1 inside the hall, 0 outside or above it. */
export const place = { light: uniform(0.35), inside: uniform(0), /** So many times as far as the eye would open (hours.ts). */ open: uniform(1), /** How much dark places are helped (core/pipeline.ts, `local`): under lamps they stay dark. */ deep: uniform(1), /** Colour and strength of the light in the haze, 1 as in the morning (hours.ts). */ haze: uniform(new THREE.Vector3(0.95, 1, 1.05)) };
