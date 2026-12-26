// How light it is where the visitor stands: the mean irradiance of the probe grid at his head (1 = 6,000 lux), whichever way
// he looks. The core's eye adapts to it in part (core/pipeline.ts).

import * as TSL from "three/tsl";
const { uniform } = TSL as any;

/** Irradiance at the visitor, mean of all directions, without the direct sun; and 1 inside the hall, 0 outside or above it. */
export const place = { light: uniform(0.35), inside: uniform(0) };
