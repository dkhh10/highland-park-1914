// Morning sky over John R Street. The same function (bake.py sky()) lights the bake, is seen through
// the windows, and is reflected by floor, steel and brass. CIE general sky type 13 (clear, polluted
// atmosphere; ISO 15469), scaled to 14,000 lux horizontal without the sun (estimate). 1 unit = 6,000 lux.

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
const { Fn, vec3, float, max, exp, acos, clamp, mix, smoothstep, uniform } = TSL as any;

export const SKY = { a: -1, b: -0.32, c: 16, d: -3, e: 0.3, horizontal: 14000 / 6000 };
const cie = (cosZ: number, cosChi: number) => {
  const chi = Math.acos(Math.max(-1, Math.min(1, cosChi)));
  return (1 + SKY.a * Math.exp(SKY.b / Math.max(cosZ, 0.02))) * (1 + SKY.c * (Math.exp(SKY.d * chi) - Math.exp((SKY.d * Math.PI) / 2)) + SKY.e * cosChi * cosChi);
};
/** Factor that gives the sky its horizontal irradiance for a sun direction (world frame). */
export function skyScale(s: THREE.Vector3): number {
  let e = 0;
  const nt = 60, np = 120;
  for (let i = 0; i < nt; i++) for (let j = 0; j < np; j++) {
    const th = ((i + 0.5) / nt) * (Math.PI / 2), ph = ((j + 0.5) / np) * 2 * Math.PI;
    const d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    e += cie(d[1], d[0] * s.x + d[1] * s.y + d[2] * s.z) * Math.cos(th) * Math.sin(th) * (Math.PI / 2 / nt) * ((2 * Math.PI) / np);
  }
  return SKY.horizontal / e;
}

export const uSunDir = uniform(new THREE.Vector3(0.667, 0.475, 0.574));
export const uSkyScale = uniform(1);
/** All light of the hall follows the core's sun: ctx.sun.intensity / SUN_REF. */
export const uLight = uniform(1);
/** Another hour than that of the bake (hours.ts): sky and what it lights as a share of the baked, the sun out of doors, and the hanging lamps. */
export const SUN_OUT = [11.7, 9.7, 7.2] as const;
export const uSky = uniform(new THREE.Vector3(1, 1, 1)), uSunOut = uniform(new THREE.Vector3(...SUN_OUT)), uLamp = uniform(new THREE.Vector3());
/** The hanging lamps themselves (lamps.ts, `underLamps`): what comes straight from them; `uLamp` is then what the room sends back of it. */
export const uBulb = uniform(new THREE.Vector3());

export function setSkySun(dir: THREE.Vector3): void {
  uSunDir.value.copy(dir).normalize();
  uSkyScale.value = skyScale(uSunDir.value);
}

/** Radiance of the open sky in direction d (unit, world). Below the horizon: the horizon value. */
const radiance = (d: any, soft: any) => {
  const cz = max(d.y, 0.02), cc = clamp(d.dot(uSunDir), -1, 1), chi = soft ? acos(cc).pow(2).add(soft.mul(soft)).sqrt() : acos(cc);
  const L = float(1).add(exp(float(SKY.b).div(cz)).mul(SKY.a)).mul(float(1).add(exp(chi.mul(SKY.d)).sub(Math.exp((SKY.d * Math.PI) / 2)).mul(SKY.c)).add(cc.mul(cc).mul(SKY.e)));
  const near = smoothstep(0.35, 0.98, cc), up = smoothstep(0.02, 0.75, d.y);
  const col = mix(mix(vec3(0.94, 1.0, 1.12), vec3(0.82, 1.0, 1.27), up), vec3(1.1, 1.0, 0.82), near.mul(0.85));
  return col.mul(L).mul(uSkyScale).mul(uSky);
};
export const skyRadiance = Fn(([d]: any) => radiance(d, null));
/** The same seen through a cone of half-width `soft` (rad): the bright ring around the sun spreads out, as in a rough surface. */
export const skySoft = Fn(([d, soft]: any) => radiance(d, soft));
