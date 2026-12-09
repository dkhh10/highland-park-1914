// Overcast sky of the bake (assets/light/shop_se.lightmap.json `bake.sky`, CIE standard overcast)
// evaluated for the runtime: what a diffusing pane of glass passes into the shop. No three.js.
//
// CIE standard overcast: L(h) = Lz (1 + 2 sin h) / 3 for elevation h above the horizon
// (horizonRatio 1/3), uniform ground radiance below the horizon. Units are the bake's: the
// zenith radiance is 1.0 and the decoded lightmaps (E/pi of a white Lambertian surface) are on
// the same scale, so a glazing panel's emitted radiance can sit beside the baked floor.

export interface SkySpec {
  zenithRadiance: number;
  horizonRatio: number;
  groundRadiance: number;
  color_linear: [number, number, number];
}

/** Radiance of the overcast sky (or the ground) in a world direction (y up, unit vector). */
export function skyRadiance(sky: SkySpec, dir: [number, number, number]): number {
  const y = dir[1];
  if (y < 0) return sky.groundRadiance;
  const r = sky.horizonRatio;
  // generalised CIE overcast: L = Lz (r + (1 - r) sin h); r = 1/3 gives (1 + 2 sin h) / 3
  return sky.zenithRadiance * (r + (1 - r) * y);
}

/**
 * E / pi on a plane whose outward normal is n (world, y up): the outgoing radiance of a white
 * Lambertian surface, i.e. the radiance a perfectly diffusing pane passes on at transmission 1.
 * Numerical quadrature over the hemisphere (Fibonacci sphere), accurate to about 0.5 %.
 */
export function planeIrradianceOverPi(sky: SkySpec, n: [number, number, number], samples = 4096): number {
  const L = Math.hypot(n[0], n[1], n[2]) || 1;
  const nx = n[0] / L, ny = n[1] / L, nz = n[2] / L;
  const ga = Math.PI * (3 - Math.sqrt(5));
  let e = 0;
  for (let s = 0; s < samples; s++) {
    const y = 1 - (2 * (s + 0.5)) / samples;
    const r = Math.sqrt(1 - y * y);
    const x = Math.cos(ga * s) * r;
    const z = Math.sin(ga * s) * r;
    const c = x * nx + y * ny + z * nz;
    if (c <= 0) continue;
    e += skyRadiance(sky, [x, y, z]) * c;
  }
  return (e * 4 * Math.PI) / samples / Math.PI;
}

/** Glass slope from horizontal (deg) -> outward normal pointing up-and-out, facing world +x. */
export function slopedNormal(slopeDeg: number): [number, number, number] {
  const t = (slopeDeg * Math.PI) / 180;
  return [Math.sin(t), Math.cos(t), 0];
}
