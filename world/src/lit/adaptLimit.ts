// John R materials pass (D112 ruling 3): the anchor of the colour exposure's adaptation limit
// (photo1914.params.json colourPreview.adaptation.rangeLimit). Pure: the caller passes the light
// set's incident-meter reading as a function of plant feet, so the tests and the scratch tools
// compute the same anchor as the runtime.

/** Plan samples per probe step of the anchor's sampling: 4 (the shop's 20-ft grid every 5 ft, the room's 8-ft grid every 2 ft). */
export const ANCHOR_SAMPLES_PER_STEP = 4;

/**
 * The light set's daylit-zone reading: the `percentile` (0..1) of `meter(X, Y, Z)` over the plan
 * box at height Zft, sampled every probeStep_ft / ANCHOR_SAMPLES_PER_STEP (both ends included).
 */
export function meterAnchor(meter: (Xft: number, Yft: number, Zft: number) => number, X: [number, number], Y: [number, number], Zft: number, percentile: number, probeStep_ft: number): number {
  const d = probeStep_ft / ANCHOR_SAMPLES_PER_STEP;
  const v: number[] = [];
  for (let x = X[0]; x <= X[1] + 1e-9; x += d) for (let y = Y[0]; y <= Y[1] + 1e-9; y += d) v.push(meter(x, y, Zft));
  if (!v.length) return 0;
  v.sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.max(0, Math.floor(percentile * v.length)))];
}
