// The light of one evening shift (D590): the story's day runs from 3:30 in the afternoon to 11:40 at night. The hall's own bake is a morning; for this scene two other
// layers take its place, the sky with the sun in the west and the hanging lamps, each baked for itself (world/blender/stage/hall/bake.py, *_eve and *_lamp). Light adds up,
// so any hour is a sum of the two and nothing has to be baked for it.
//
// By the clock of Detroit in 1914, which was Central time (Eastern from 15 May 1915 on): the sun of 15 April as in world/src/lighting/sun.ts, sunset at 6:03. The windows of
// the hall look east: from noon on no sun comes in, and what crosses the evening is the sky going out. Brightness of the sky and the hour at which the lamps are lit: estimates.
import * as THREE from "three/webgpu";
import { dayOfYear, SITE, sunDirectionWorld, sunPosition } from "../../src/lighting/sun";
import { setSkySun, SUN_OUT, uBulb, uLamp, uSky, uSunOut } from "./sky";
import { place } from "./place";

/** Central time is that of 90 degrees west. */
const AHEAD = (SITE.longitudeDeg + 90) / 15;
/** Clear sky without the sun on a flat roof, lux, by the height of the sun in degrees (estimate: 14,000 at 30 as in the bake; twilight as in the tables for civil twilight, 3.4 lux at 6 degrees below). */
const LUX: readonly [number, number][] = [[-9, 0.1], [-6, 3.4], [-4, 40], [-2, 220], [0, 750], [2, 2000], [5, 4200], [10, 7000], [20, 11000], [30, 14000]];
/** Colour of the light of the sky: white by day (the bake has its blue), blue when the sun is down. Direct sun outside as a share of 60,000 lux, and its colour. Estimates. */
const TINT: readonly [number, number, number, number][] = [[-5, 0.5, 0.78, 1.5], [-1, 0.72, 0.9, 1.22], [4, 0.97, 0.99, 1.02], [12, 1, 1, 1]];
const SUN: readonly [number, number, number, number, number][] = [[-0.5, 0, 1.7, 0.75, 0.25], [2, 0.13, 1.65, 0.8, 0.32], [6, 0.35, 1.45, 0.88, 0.48], [14, 0.65, 1.28, 0.94, 0.62], [28, 1, 1.17, 0.97, 0.72]];
const at = (K: readonly (readonly number[])[], x: number): number[] => { let i = 0; while (i < K.length - 2 && K[i + 1][0] <= x) i++; const [a, ...p] = K[i], [b, ...q] = K[i + 1], k = Math.max(0, Math.min(1, (x - a) / (b - a))); return p.map((v, j) => v + (q[j] - v) * k); };
const LOG = LUX.map(([a, l]) => [a, Math.log(l)]);
/** The lamps are lit at this hour, within a minute. One of them gives about 325 lumens below its shade (60 W, 500 lm, two thirds of it), 1 unit = 6,000 lux; and so many times more is shown: the
 *  camera, unlike an eye, does not open far enough for 15 lux. Colour as an eye sees it that is half used to it. Estimates. */
export const LIT = 17.95, LAMP = 325 / 6000, SHOWN = 6, WARM = [1.24, 0.96, 0.62] as const;

/** Share of the baked light of the lamps that the room sends back and that comes from far lamps; the near ones are reckoned for every point (lamps.ts). Estimate. */
const BACK = 0.34;

/** How far the picture is opened beside what the eye would do by itself, by the hour: a bright room first, and from the evening on a little less light in every picture. A choice of the picture. */
const OPEN: readonly [number, number][] = [[15.5, 2.2], [17.4, 1.8], [17.65, 1.15], [17.9, 0.62], [17.95, 0.62], [17.965, 1.5], [18.25, 1.6], [19.5, 1.75], [23.7, 1.45]];

export const hours = {
  /** Hour by the clock; null: the morning of the hall's own bake. */ clock: null as number | null,
  /** The layers for the evening are on their way (hall/index.ts). */ loading: Promise.resolve() as Promise<void>,
};
export const sunAt = (clock: number) => sunPosition({ dayOfYear: dayOfYear("1914-04-15"), solarHour: clock + AHEAD });
/** Light of this hour into the uniforms; returns sky and lamps as shares of their bakes. */
export function light(clock: number): { sky: number; lamp: number } {
  const p = sunAt(clock), h = p.altitudeDeg, sky = Math.exp(at(LOG, h)[0]) / 14000 * (h < -9 ? 0 : 1), [r, g, b] = at(TINT, h), [s, R, G, B] = at(SUN, h), k = Math.max(0, Math.min(1, (clock - LIT) * 60)), lamp = LAMP * SHOWN * k;
  setSkySun(new THREE.Vector3(...sunDirectionWorld(p))); uSky.value.set(r, g, b).multiplyScalar(sky); uSunOut.value.set(R, G, B).multiplyScalar(10 * (h < -0.5 ? 0 : s)); uBulb.value.set(...WARM).multiplyScalar(lamp); uLamp.value.copy(uBulb.value).multiplyScalar(BACK);
  place.open.value = at(OPEN, clock)[0]; place.deep.value = 1 - k; // haze: as bright as what lights it
  place.haze.value.set(0.95, 1, 1.05).multiply(uSky.value).add(new THREE.Vector3(...WARM).multiplyScalar(lamp * 0.05)); return { sky, lamp };
}
export function morning(dir: THREE.Vector3): void { setSkySun(dir); uSky.value.set(1, 1, 1); uSunOut.value.set(...SUN_OUT); uLamp.value.set(0, 0, 0); uBulb.value.set(0, 0, 0); place.open.value = 1; place.deep.value = 1; place.haze.value.set(0.95, 1, 1.05); }
