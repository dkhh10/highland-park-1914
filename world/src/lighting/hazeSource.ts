// Haze in-scatter source of one ambient-cube probe (light pass 12, shop_se.json haze.source).
//
// The cube's six faces are E/pi (cosine-weighted irradiance over pi) along +x, -x, +y, -y, +z, -z.
// They determine the radiance field's spherical bands 0 and 1 exactly:
//  - c0 = mean of the six faces = the sphere-mean radiance (the weight |x| + |y| + |z| has no
//    band 1 or band 2 part, so bands 0 to 3 of the field are counted exactly; band 4 and above
//    bias it, by up to about 10 % for the probes of this bake whose asymmetry is 0.6 to 0.8);
//  - the clamped cosine's band-1 factor is 2/3 and its odd bands above 1 vanish, so the odd
//    half-difference (f+ - f-) / 2 along each axis is exactly 2/3 of the field's band-1 vector:
//    c1 = 1.5 x (f+ - f-) / 2.
// The field is taken as Henyey-Greenstein-shaped about its own mean direction d = c1 / |c1| with
// asymmetry gs = |c1| / (3 c0) (an HG field of asymmetry gs has band 1 = 3 gs c0). HG convolved
// with HG is HG with the product of the asymmetries (spherical convolution multiplies the band
// coefficients, g^l x gs^l), so the single-scattering source towards the camera for a medium of
// asymmetry g is c0 x HG(g gs, d . view), HG normalised to a sphere mean of 1. This keeps the
// level (c0) and the first moment of the probe field and needs no assumed direction.

export type Cube6 = ReadonlyArray<ReadonlyArray<number>>;

/** Upper bound on gs (a non-negative field cannot exceed 1; the cube's band-4 bias can, for a beam along an axis). */
export const HAZE_GS_MAX = 0.95;

const lum = (f: ReadonlyArray<number>) => 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];

/** c0 (rgb), mean light direction (unit, towards the light, the cube's own frame) and asymmetry gs (luminance). */
export function hazeSourceOfCube(cube: Cube6): { c0: [number, number, number]; dir: [number, number, number]; gs: number } {
  const c0 = [0, 1, 2].map((ch) => cube.reduce((a, f) => a + f[ch], 0) / 6) as [number, number, number];
  const c1 = [0, 1, 2].map((ax) => 1.5 * 0.5 * (lum(cube[2 * ax]) - lum(cube[2 * ax + 1])));
  const m = Math.hypot(c1[0], c1[1], c1[2]);
  const l0 = lum(c0);
  const gs = l0 > 0 ? Math.min(HAZE_GS_MAX, m / (3 * l0)) : 0;
  const dir = (m > 0 ? c1.map((x) => x / m) : [0, 1, 0]) as [number, number, number];
  return { c0, dir, gs };
}

/** Henyey-Greenstein phase normalised to a sphere mean of 1 (4 pi x the usual density). */
export function hg4pi(G: number, cos: number): number {
  return (1 - G * G) / Math.pow(Math.max(1 + G * G - 2 * G * cos, 1e-4), 1.5);
}
