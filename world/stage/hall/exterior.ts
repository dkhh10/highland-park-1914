// What stands outside the glass: morning sky, John R Street, the yard with its docks, cars and poles
// (footprints: plant.json buildings, S106 p.20; heights, colours and small things are estimates).
// Unlit materials that compute sky and sun themselves, so no shadow map is spent on it: the shade of cars,
// docks and poles on the ground comes from street.webp (street_shade.py). Only what drives there is looked up in the
// core's wide shadow map of the sun, which reaches down to the street.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { Year } from "../contract";
import type { HallLayout } from "./constants";
import { skyRadiance, uLight, uSky, uSunDir, uSunOut } from "./sky";
import { hours } from "./hours";
import type { LayerTextures } from "./textures";
import { HALL_ROWS } from "./materials";
import { SOFFIT } from "./instances";
import { pooledPosition } from "../core/pool";
import { buildParked } from "./parked";
const { positionWorld, cameraPosition, vec2, vec3, vec4, float, int, attribute, varying, uniform, uv, hash, floor, fract, select, abs, min, step, fwidth, normalWorldGeometry, texture, mix, max, dot, smoothstep, exp, clamp, Fn, If } = TSL as any;
const lum = (c: any) => dot(c, vec3(0.2126, 0.7152, 0.0722));

/** The core's wide shadow map of the sun as set in index.ts. */
export interface SunMap { matrix: any; depth: THREE.DepthTexture; range: number; px: [number, number] }
export interface Exterior { group: THREE.Group; draws: number; tris: number; setYear(y: Year): void; update(camera: THREE.Camera): void }
const FT = 0.3048;
/** Ground covered by street.webp (m; plant X from the west, Y from the south). Same numbers in street_shade.py. */
const STREET = { x0: 819 * FT, w: 131 * FT, y0: 60 * FT, h: 720 * FT };
/** Ground covered by yard.webp: R ballast along the tracks, G wheel ruts, B where water stands. Same numbers in street_shade.py. */
const YARD = { x0: 880 * FT, w: 400 * FT, y0: 240 * FT, h: 500 * FT };
type RGB = [number, number, number];

class Boxes {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  /** Plant feet: X, Y, Z ranges; rgb = albedo; window pattern code in the fourth channel. */
  add(X: [number, number], Y: [number, number], Z: [number, number], rgb: RGB, win = 0): this {
    const x = X.map((v) => v * FT), y = Z.map((v) => v * FT), z = [-Y[1] * FT, -Y[0] * FT];
    const f: [number[], number[][]][] = [
      [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]], [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
      [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
    ];
    for (const [n, q] of f) {
      const o = this.p.length / 3;
      for (const v of q) { this.p.push(x[v[0]], y[v[1]], z[v[2]]); this.n.push(...n); this.c.push(...rgb, win); }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    return this;
  }
  /** Gable roof over a footprint, ridge along X (as seen from the west: a gable end) or along Y. */
  gable(X: [number, number], Y: [number, number], z: number, rise: number, rgb: RGB, wall: RGB, ridgeX: boolean): this {
    const v = (x: number, y: number, h: number) => new THREE.Vector3(x * FT, h * FT, -y * FT), tri = (q: THREE.Vector3[], c: RGB) => {
      const o = this.p.length / 3, n = new THREE.Vector3().crossVectors(q[1].clone().sub(q[0]), q[2].clone().sub(q[0])).normalize();
      for (const a of q) { this.p.push(a.x, a.y, a.z); this.n.push(n.x, n.y, n.z); this.c.push(...c, 0); }
      for (let k = 2; k < q.length; k++) this.i.push(o, o + k - 1, o + k);
    };
    const [a, b] = X, [c, d] = Y, m = (a + b) / 2, n = (c + d) / 2, t = z + rise;
    if (ridgeX) { tri([v(a, c, z), v(b, c, z), v(b, n, t), v(a, n, t)], rgb); tri([v(b, d, z), v(a, d, z), v(a, n, t), v(b, n, t)], rgb); tri([v(a, d, z), v(a, c, z), v(a, n, t)], wall); tri([v(b, c, z), v(b, d, z), v(b, n, t)], wall); }
    else { tri([v(a, d, z), v(a, c, z), v(m, c, t), v(m, d, t)], rgb); tri([v(b, c, z), v(b, d, z), v(m, d, t), v(m, c, t)], rgb); tri([v(a, c, z), v(b, c, z), v(m, c, t)], wall); tri([v(b, d, z), v(a, d, z), v(m, d, t)], wall); }
    return this;
  }
  /** A mill building with depth in its walls: sash set back behind piers, sills, lintels and a parapet with coping. Floors: heights of the storeys (ft). */
  mill(X: [number, number], Y: [number, number], floors: number[], rgb: RGB, o: { bay?: number; pier?: number; sill?: number; head?: number; trim?: RGB; z0?: number } = {}): this {
    const { bay = 16, pier = 2.6, sill = 3.4, head = 1.6, trim = [0.30, 0.285, 0.255] as RGB, z0 = 0 } = o, g = 1.1, H = z0 + floors.reduce((a, b) => a + b, 0), top = H + 2.2;
    let z = z0; // the sash of every storey knows how high its ceiling is (m, in hundredths behind the 2)
    floors.forEach((h, i) => { this.add([X[0] + g, X[1] - g], [Y[0] + g, Y[1] - g], [z, z + h + (i === floors.length - 1 ? 0.5 : 0)], rgb, 2 + ((z + h - 0.9) * FT) / 100); z += h; });
    z = z0;
    for (const h of floors) { const a = z === z0 ? z0 : z - head, b = z + sill; this.ring(X, Y, [a, b], 0.35, rgb); this.ring(X, Y, [b, b + 0.35], 0.05, trim); z += h; }
    this.ring(X, Y, [H - head, top], 0.35, rgb); this.ring([X[0] - 0.3, X[1] + 0.3], [Y[0] - 0.3, Y[1] + 0.3], [top, top + 0.5], 0, trim, 2.2);
    const nx = Math.max(1, Math.round((X[1] - X[0]) / bay)), ny = Math.max(1, Math.round((Y[1] - Y[0]) / bay));
    for (let i = 0; i <= nx; i++) { const x = X[0] + ((X[1] - X[0] - pier) * i) / nx; for (const y of [Y[0], Y[1] - 1.4]) this.add([x, x + pier], [y, y + 1.4], [z0, top], rgb, 1); }
    for (let i = 1; i < ny; i++) { const y = Y[0] + ((Y[1] - Y[0] - pier) * i) / ny; for (const x of [X[0], X[1] - 1.4]) this.add([x, x + 1.4], [y, y + pier], [z0, top], rgb, 1); }
    return this;
  }
  /** A concrete frame under construction: columns and slabs, forms and props under the topmost one, brick begun on the lower storeys. */
  frame(X: [number, number], Y: [number, number], floors: number[], rgb: RGB, bricked: number, brick: RGB): this {
    const nx = Math.round((X[1] - X[0]) / 20), ny = Math.max(1, Math.round((Y[1] - Y[0]) / 20)), H = floors.reduce((a, b) => a + b, 0);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = X[0] + 1 + ((X[1] - X[0] - 2) * i) / nx, y = Y[0] + 1 + ((Y[1] - Y[0] - 2) * j) / ny; this.add([x - 1, x + 1], [y - 1, y + 1], [0, H], rgb); if (i % 3) for (const d of [-0.12, 0.12]) this.add([x + d - 0.03, x + d + 0.03], [y - 0.03, y + 0.03], [H, H + 3.2], [0.06, 0.04, 0.03]); }
    let z = 0;
    floors.forEach((h, f) => {
      if (f < bricked) { this.add([X[0] + 0.3, X[1]], [Y[0] + 0.3, Y[0] + 1.3], [z, z + 3.2], brick, 1).add([X[0] + 0.3, X[0] + 1.3], [Y[0], Y[1]], [z, z + 3.2], brick, 1).add([X[0] + 0.3, X[1]], [Y[1] - 1.3, Y[1] - 0.3], [z, z + 3.2], brick, 1); }
      z += h; this.add([X[0] - 0.2, X[1] + 0.2], [Y[0] - 0.2, Y[1] + 0.2], [z - 0.8, z], rgb);
    });
    const wood: RGB = [0.20, 0.155, 0.105];
    for (let i = 0; i < nx * 3; i++) for (const y of [Y[0] + 0.6, (Y[0] + Y[1]) / 2, Y[1] - 0.6]) { const x = X[0] + 3 + i * 6.6; if (x < X[1] - 1) this.add([x, x + 0.35], [y, y + 0.35], [H - floors[floors.length - 1], H - 0.8], wood); }
    return this.add([X[0] - 1, X[1] + 1], [Y[0] - 1, Y[0] - 0.7], [H - 1.2, H + 0.4], wood).add([X[0] - 1, X[0] - 0.7], [Y[0] - 1, Y[1] + 1], [H - 1.2, H + 0.4], wood);
  }
  /** Timber hoist tower of a building site. */
  hoist(x: number, y: number, h: number): this {
    const w: RGB = [0.19, 0.145, 0.10], a = 6;
    for (const [i, j] of [[0, 0], [a, 0], [0, a], [a, a]]) this.add([x + i, x + i + 0.6], [y + j, y + j + 0.6], [0, h], w);
    for (let z = 6; z < h; z += 7) this.add([x, x + a + 0.6], [y, y + 0.3], [z, z + 0.5], w).add([x, x + a + 0.6], [y + a, y + a + 0.3], [z, z + 0.5], w).add([x, x + 0.3], [y, y + a], [z, z + 0.5], w).add([x + a, x + a + 0.3], [y, y + a], [z, z + 0.5], w);
    return this;
  }
  private ring(X: [number, number], Y: [number, number], Z: [number, number], inset: number, rgb: RGB, w = 1.3): this {
    const [a, b] = [X[0] + inset, X[1] - inset], [c, d] = [Y[0] + inset, Y[1] - inset];
    return this.add([a, b], [c, c + w], Z, rgb, 1).add([a, b], [d - w, d], Z, rgb, 1).add([a, a + w], [c + w, d - w], Z, rgb, 1).add([b - w, b], [c + w, d - w], Z, rgb, 1);
  }
  mesh(m: THREE.Material, name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("alb", new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i);
    const o = new THREE.Mesh(g, m); o.name = name; return o;
  }
}
const rnd = (() => { let s = 1914; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();

/** Sun and sky on a surface out of doors (1 unit = 6,000 lux), with haze towards the distance. */
/** 1 at eye height. From above, with the roof open, the eye is adapted to the room: the sunlit yard steps back there (a view of a model, not a physical one). */
const uOutside = uniform(1);
function daylit(alb: any, N: any, ao: any, sun: any, spec: any = float(0)): any {
  const P = positionWorld, v = P.sub(cameraPosition), d = v.length(), haze = clamp(float(1).sub(exp(d.sub(40).max(0).div(-330))), 0, 0.93);
  // coal smoke of a morning: the distance takes the colour of the sky low down behind it, so far things melt instead of standing out
  const air = skyRadiance(vec3(v.x, v.y.max(0).add(d.mul(0.045)), v.z).normalize()).mul(0.80);
  // in the afternoon the plant itself, four storeys high, throws its shadow over street and yard
  const own = select(uSunDir.x.lessThan(-0.01), smoothstep(-1, 1, P.y.sub(17).add(P.x.sub(249.9).max(0).mul(uSunDir.y.max(0)).div(uSunDir.x.negate().max(0.01)))), float(1));
  const E = vec3(2.05, 2.3, 2.75).mul(N.y.mul(0.5).add(0.5)).add(vec3(0.62, 0.57, 0.48).mul(float(1).sub(N.y).mul(0.5))).mul(ao).mul(uSky).add(uSunOut.mul(max(dot(N, uSunDir), 0)).mul(sun).mul(own));
  return vec4(mix(alb.mul(E).div(Math.PI).add(spec), air, haze).mul(uLight).mul(uOutside), 1);
}

/** Cars, poles, freight, track: instanced kit parts of class "ext" (kit_exterior.py). */
export function extMaterial(L: LayerTextures, noise: THREE.Texture): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ name: "hall_ext" }), sizes = L.layers.map((l) => l.size);
  const mk = attribute("_mask", "vec4"), at = attribute("color", "vec4"), t4 = varying(vec4(at.rgb, at.a.mul(255).add(0.5).floor().add(attribute("aSeed", "vec4").x.mul(0.96).add(0.02)))), P = positionWorld; // packed as in materials.ts
  const kk = t4.w.floor().toVar(), seed = t4.w.sub(kk).sub(0.02).div(0.96).toVar(), col = t4.xyz, paint = step(99.5, kk), k = kk.sub(paint.mul(100));
  const q = uv(0).add(vec2(seed.mul(17.3), seed.mul(5.1))).div((TSL as any).uniformArray(sizes, "float").element(int(k)));
  const sA = texture(L.albedo, q).depth(int(k)).toVar(), sN = texture(L.normal, q).depth(int(k)).toVar(), hz = P.x.add(P.z);
  const w = texture(noise, vec2(hz.div(3.1), P.y.div(4.3)).add(seed)).toVar(), run = texture(noise, vec2(hz.div(0.9), P.y.div(14)).add(seed)).g;
  const N0 = normalWorldGeometry.normalize(), N = N0.add(vec3(sN.x.sub(0.5), 0, sN.x.sub(0.5)).mul(paint.oneMinus().mul(0.5))).normalize();
  // every car its own red; sun and soot have dulled the paint, dirt is thrown up from the wheels
  let c = sA.rgb.mul(col.mul(2)).mul(mix(0.78, 1.24, w.r)).mul(mix(1, seed.mul(0.7).add(0.62), paint)).toVar();
  c = mix(c, vec3(lum(c)).mul(vec3(1.10, 0.99, 0.86)), paint.oneMinus().mul(0.55)); // weathered wood is grey
  c = mix(c, vec3(lum(c)).mul(vec3(1.15, 0.98, 0.86)), paint.mul(seed.mul(0.35).add(0.15)));
  c = c.mul(mix(1, 0.62, smoothstep(0.48, 0.70, run).mul(mk.z)));
  c = mix(c, vec3(0.115, 0.095, 0.072), smoothstep(1.9, 0.4, P.y).mul(w.g.mul(0.7).add(0.15)).mul(mk.z)); c = mix(c, vec3(0.055, 0.05, 0.045), smoothstep(0.5, 0.95, N0.y).mul(0.4).mul(mk.z));
  const V = cameraPosition.sub(P).normalize(), H = V.add(uSunDir).normalize(), spec = uSunOut.mul(max(dot(N, H), 0).pow(40)).mul(0.05).mul(max(dot(N, uSunDir), 0));
  m.colorNode = daylit(c, N, mk.x.mul(sN.a).mul(mix(float(0.42), float(1), smoothstep(-0.1, 1.5, P.y.add(N0.y.max(0).mul(2))))), 1, spec);
  m.positionNode = pooledPosition(HALL_ROWS);
  return m;
}

/** Sidewalk, street and yard: one mesh, zones by distance from the wall (S106 p.20: street 60 ft; surfaces are estimates). */
function groundMaterial(L: LayerTextures, noise: THREE.Texture, stain: THREE.Texture, shade: THREE.Texture, yardMap: THREE.Texture, rect: typeof STREET, year: any, sunMap: SunMap | null): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ name: "hall_ground" }), P = positionWorld, p = vec2(P.x, P.z.negate()), X = P.x.div(FT);
  const A = (k: number, q: any, s = 1) => texture(L.albedo, q.div(L.layers[k].size * s)).depth(int(k)), Nn = (k: number, q: any, s = 1) => texture(L.normal, q.div(L.layers[k].size * s)).depth(int(k));
  const fw = max(fwidth(p.x), fwidth(p.y)), w1 = texture(noise, p.div(9.1)).toVar(), w2 = texture(noise, p.yx.div(2.3)).toVar(), st = texture(stain, p.div(4.6)).toVar();
  const wob = w2.g.sub(0.5).mul(0.02), walk = step(X, 829.3), kerb = step(829.3, X).mul(step(X, 829.9)).add(step(880, X).mul(step(X, 880.6))), road = step(829.9, X).mul(step(X, 880)), yard = step(886, X);
  // brick paving, courses across the street, sunk and polished in the wheel tracks
  // laid on edge as paving bricks were: 8 by 3 1/2 in of each shows
  const pq = p.yx.mul(vec2(0.98, 1.13)), pv = A(6, pq), pn = Nn(6, pq);
  // wheels keep to four pairs of tracks, 56 in wide, and wander; nothing runs dead straight along the street
  const wan = texture(noise, vec2(P.z.div(71), 0.37)).toVar(), lane = (X0: number, k: any) => [0, 4.67].map((d) => exp(X.sub(X0 + d).add(k.sub(0.5).mul(5)).div(1.0).pow(2).negate())).reduce((a: any, b: any) => a.add(b));
  let c = mix(vec3(lum(pv.rgb)).mul(vec3(1.20, 1.0, 0.84)), pv.rgb, 0.50).mul(mix(0.70, 1.20, w1.r)).mul(0.80).toVar(); let nx = pn.xy.mul(2).sub(1).mul(0.9).toVar(), rough = pn.b.toVar();
  const rut = lane(836.5, wan.r).add(lane(846.5, wan.g)).add(lane(856, wan.r)).add(lane(866, wan.g)).mul(w1.b.mul(0.9).add(0.1)).min(1).mul(road).toVar();
  c = mix(c, vec3(0.096, 0.082, 0.066), smoothstep(0.38, 0.70, w2.r.mul(0.6).add(w1.g.mul(0.5))).mul(rut.mul(-0.7).add(1)).mul(0.55)); c = c.mul(rut.mul(-0.16).add(1)).mul(mix(1.10, 0.84, smoothstep(0.35, 0.65, texture(noise, p.add(p.yx.mul(0.3)).div(27)).r)));
  // sidewalk of 5-ft flags, tooled joints; oil and tyre marks in front of the door
  const sA = A(5, p, 0.9), sN = Nn(5, p, 0.9), fl = (v: any) => abs(fract(v.div(1.524)).sub(0.5)).oneMinus().sub(0.5).mul(1.524), jt = smoothstep(max(fw, 0.006), 0, min(fl(p.x.sub(249.9)), fl(p.y)).sub(0.004)).mul(clamp(float(0.01).div(fw), 0, 1));
  const cell = floor(p.sub(vec2(249.9, 0)).div(1.524).add(0.5)), door = exp(P.z.add(612.5 * FT).div(2.3).pow(2).negate());
  let sw = vec3(lum(sA.rgb)).mul(vec3(1.10, 1.0, 0.86)).mul(1.08).mul(hash(cell.x.mul(31).add(cell.y.mul(7)).add(4000)).mul(0.22).add(0.86)).mul(mix(0.82, 1.12, w1.g)).mul(jt.mul(-0.6).add(1));
  sw = sw.mul(mix(1, 0.70, smoothstep(0.46, 0.74, w1.b.mul(0.55).add(w2.g.mul(0.45)).add(smoothstep(822, 829, X).mul(0.13))))).mul(st.r.mul(-0.30).add(1)); // soot, trodden dirt towards the kerb, drips
  sw = sw.mul(door.mul(smoothstep(0.3, 0.7, w2.r)).mul(-0.42).add(1)); c = mix(c, sw, walk); nx = mix(nx, sN.xy.mul(2).sub(1).mul(0.7), walk);
  c = mix(c, vec3(0.185, 0.172, 0.150).mul(mix(0.6, 1.15, w2.g)), kerb);
  // yard: rolled cinders and trodden earth, coarse ballast along the tracks, wagon ruts with water in them (yard.webp, street_shade.py)
  const yv = vec2(P.x.sub(YARD.x0).div(YARD.w), P.z.negate().sub(YARD.y0).div(YARD.h)), yt = texture(yardMap, clamp(yv, 0.004, 0.996)).toVar(), far = smoothstep(0.03, 0.20, fw), w3 = texture(noise, p.div(0.71)).toVar();
  const e1 = mix(A(4, p, 1.7), A(4, p.yx.mul(0.83), 1.7).level(6), far.mul(0.85).add(0.15)), en = Nn(3, p.yx, 0.6), grit = A(3, p.yx, 0.45).a.sub(0.5).mul(far.oneMinus());
  const earth = smoothstep(0.40, 0.62, w1.r.mul(mix(float(0.55), float(0.12), far)).add(texture(noise, p.yx.mul(vec2(1, -1)).add(p.mul(0.4)).div(67)).r.mul(mix(float(0.45), float(0.88), far)))).toVar();
  const stone = smoothstep(0.30, 0.62, yt.r.add(w3.g.sub(0.5).mul(0.35)).add(grit.mul(0.3))).toVar(), rutY = yt.g.mul(yard).toVar();
  let yc = mix(vec3(lum(e1.rgb)), e1.rgb, 0.35).mul(mix(vec3(0.25, 0.232, 0.215), vec3(0.52, 0.455, 0.375), earth)).mul(mix(0.78, 1.18, w2.b)).mul(grit.mul(0.9).add(1)).toVar();
  yc = mix(yc, vec3(0.062, 0.057, 0.052).mul(mix(0.55, 1.6, w3.r)).mul(grit.mul(1.8).add(1)), stone.mul(0.85)); yc = yc.mul(rutY.mul(-0.40).add(1));
  c = mix(c, yc, yard); nx = mix(nx, en.xy.mul(2).sub(1).mul(stone.mul(1.2).add(1.3)), yard);
  // drips, droppings, straw; dirt washed into the gutters; a few damp hollows
  const gut = max(smoothstep(3.0, 0.2, abs(X.sub(879.2))), smoothstep(1.6, 0.1, abs(X.sub(830.4))).mul(0.6)).mul(road);
  c = c.mul(st.r.mul(0.5).mul(max(door, road.mul(0.8))).oneMinus()); c = mix(c, vec3(0.20, 0.155, 0.085), smoothstep(0.80, 0.90, w3.b.mul(0.5).add(w1.b.mul(0.5))).mul(road).mul(0.55)); c = mix(c, vec3(0.085, 0.07, 0.052), gut.mul(w2.r.mul(0.6).add(0.35)));
  const lvl = mix(w1.g.mul(0.6).add(w2.r.mul(0.3)).add(gut.mul(w2.b).mul(0.44)).add(rut.mul(road).mul(0.08)).sub(0.03), yt.b.add(w2.r.sub(0.5).mul(0.22)).add(w3.b.sub(0.5).mul(0.10)).add(0.28), yard).sub(walk.mul(0.06)).toVar();
  const damp = smoothstep(0.60, 0.80, lvl).toVar(), pool = smoothstep(0.80, 0.835, lvl.sub(pn.a.sub(0.8).mul(road).mul(0.08))).toVar(); c = c.mul(damp.mul(-0.42).add(1)).mul(pool.mul(-0.45).add(1)); nx = nx.mul(pool.oneMinus()); rough = mix(mix(rough, float(0.85), walk), float(0.32), damp);
  const N = normalWorldGeometry.add(vec3(nx.x, 0, nx.y.negate()).mul(0.8)).normalize();
  const uvs = vec2(P.x.sub(rect.x0).div(rect.w), P.z.negate().sub(rect.y0).div(rect.h)), sh = texture(shade, clamp(uvs, 0.002, 0.998)), inside = step(uvs.x, 1).mul(step(0, uvs.y)).mul(step(uvs.y, 1));
  // the car that has just left and the man in it: five looks into the wide shadow map of the sun
  const driven = sunMap ? Fn(() => {
    const lit = float(1).toVar(), q = sunMap.matrix.mul(vec4(P, 1)).xyz.toVar(), at = vec2(q.x, q.y.oneMinus()), z = q.z.sub(0.02 / sunMap.range), [w, h] = sunMap.px;
    If(X.lessThan(884).and(abs(q.x.sub(0.5)).lessThan(0.49)).and(abs(q.y.sub(0.5)).lessThan(0.49)), () => {
      lit.assign([[0, 0], [-1.3, -0.6], [0.6, -1.3], [1.3, 0.6], [-0.6, 1.3]].map(([x, y]) => texture(sunMap.depth, at.add(vec2(x / w, y / h))).compare(z)).reduce((a: any, b: any) => a.add(b)).div(5));
    });
    return lit;
  })() : float(1);
  const sun = mix(float(0.75), mix(sh.r, sh.g, year), inside).mul(driven), ao = mix(float(1), sh.b, inside);
  const V = cameraPosition.sub(P).normalize(), R = V.negate().reflect(N), F = float(1).sub(max(dot(N, V), 0)).pow(5).mul(0.9).add(0.04), gl = max(damp.mul(0.40).add(0.05), pool);
  const spec = skyRadiance(vec3(R.x, R.y.abs().add(0.03), R.z)).mul(F).mul(gl).add(uSunOut.mul(max(dot(N, V.add(uSunDir).normalize()), 0).pow(mix(float(18), float(160), damp).add(pool.mul(1400)))).mul(sun).mul(mix(float(0.03), float(0.5), damp).add(pool.mul(6))).mul(F.add(0.05)));
  void [wob, rough, step];
  m.colorNode = daylit(c, N, ao.mul(pn.a.mul(0.5).add(0.5)), sun, spec);
  return m;
}
/** From this hour on the cars parked in the yard are not drawn: they are lit for the day, and from above they stood as white scribbles in the black of the evening. */
const DUSK = 17.7;
export function buildExterior(l: HallLayout, noise: THREE.Texture, layers: LayerTextures, stain: THREE.Texture, shade: THREE.Texture, yardMap: THREE.Texture, sunMap: SunMap | null, car: THREE.Object3D | null): Exterior {
  const group = new THREE.Group(); group.name = "hall_exterior";
  const sky = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const away = positionWorld.sub(cameraPosition).normalize();
  // thin smoke and cloud, stretched along the horizon
  const cl = texture(noise, vec2(away.z.div(away.y.max(0.03).add(0.12)).mul(0.16), away.x.div(away.y.max(0.03).add(0.12)).mul(0.23))), veil = smoothstep(0.42, 0.75, cl.r).mul(smoothstep(0.02, 0.2, away.y));
  sky.colorNode = mix(skyRadiance(away), vec3(1.15, 1.12, 1.06).mul(uSky), veil.mul(0.28)).mul(uLight).mul(uOutside);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(390, 48, 24), sky);
  dome.renderOrder = 4; dome.frustumCulled = false;

  const mat = new THREE.MeshBasicNodeMaterial({ name: "hall_exterior" });
  {
    const a = attribute("alb", "vec4"), P = positionWorld, N = normalWorldGeometry;
    const g = texture(noise, P.xz.div(11)).r.mul(0.5).add(texture(noise, P.zx.div(2.3).add(P.y.mul(0.31))).g.mul(0.5));
    // a = 1 brick or board-marked concrete, 2 steel sash set back between the piers, 0 plain
    const along = mix(P.x, P.z, step(0.5, N.x.abs())), isSash = step(1.5, a.w).mul(N.y.abs().oneMinus()), fw = max(fwidth(along), fwidth(P.y));
    const line = (v: any, pitch: number, w: number) => smoothstep(float(w).add(fw), float(w).sub(fw).max(0), abs(fract(v.div(pitch)).sub(0.5)).sub(0.5).negate().mul(pitch)).mul(clamp(float(w * 2).div(fw), 0, 1));
    const bars = max(max(line(along, 0.36, 0.016), line(P.y, 0.52, 0.016)), line(along, 1.8, 0.05)), id = floor(along.div(0.36)).mul(17).add(floor(P.y.div(0.52)).mul(5)).add(90000);
    // a pane gives back the sky and lets one see into the room behind: its ceiling, lit near the glass, posts, and the windows of
    // the other side, a room's depth away. Sash hang a little out of true; some vents stand open; soot lies on the glass.
    const h1 = hash(id), h2 = hash(id.add(77000)), sheet = clamp(float(0.36).div(fw).mul(0.5), 0, 1), V = cameraPosition.sub(P).normalize();
    const unit = floor(along.div(1.8)).mul(13).add(floor(P.y.div(2.08))).add(40000), hu = hash(unit), open = step(hu, 0.16).mul(step(abs(fract(P.y.div(2.08)).sub(0.5)), 0.26));
    const Nt = N.add(vec3(h1.sub(0.5).mul(0.016), h2.sub(0.5).mul(0.016).add(open.mul(0.34)).add(hu.sub(0.5).mul(0.02)), h2.sub(h1).mul(0.016)).mul(sheet)).normalize(), R = V.negate().reflect(Nt);
    const film = texture(noise, vec2(along.div(2.9), P.y.div(2.3)).add(h1.mul(0.06))).r.mul(h1.mul(0.35).add(0.82)).toVar();
    const F = float(1).sub(max(dot(Nt, V), 0)).pow(5).mul(0.9).add(0.07), sheen = skyRadiance(vec3(R.x, R.y.abs().add(0.05), R.z).normalize()).mul(F).mul(film.mul(-0.4).add(1.1));
    const W = V.negate(), inv = float(1).div(dot(W, N).negate().max(0.06)), Wa = mix(W.x, W.z, step(0.5, N.x.abs())), top = fract(a.w).mul(100).sub(P.y).max(0.02), DEEP = 9;
    const tc = select(W.y.greaterThan(0), top.div(W.y.max(1e-3)), float(3.5).sub(top).max(0.1).div(W.y.negate().max(1e-3))), tb = inv.mul(DEEP), t = min(tc, tb).toVar(), into = t.div(inv).toVar();
    const post = (d: number) => smoothstep(0.56, 0.60, abs(fract(along.add(Wa.mul(inv).mul(d)).div(4.88)).sub(0.5)).mul(1.2)).mul(step(d, into)), farY = P.y.add(W.y.mul(t)).sub(P.y.add(top)).negate(), farA = along.add(Wa.mul(t));
    const panes = smoothstep(0.42, 0.38, abs(fract(farA.div(4.88)).sub(0.5))).mul(smoothstep(0.55, 0.7, farY)).mul(smoothstep(2.6, 2.4, farY)).mul(step(0.08, abs(fract(farA.div(0.9)).sub(0.5))).mul(0.3).add(0.7));
    const ceil = exp(into.div(-3.2)).mul(0.17).add(0.018).mul(select(W.y.greaterThan(0), float(1), float(0.55))).mul(step(0.10, fract(farA.div(2.44))).mul(0.35).add(0.65));
    const room = mix(ceil, panes.mul(0.62).add(0.02), step(tb, tc)).mul(max(post(3), post(6)).mul(-0.85).add(1));
    const glint = vec3(1, 0.96, 0.88).mul(uSky).mul(room).mul(mix(film.mul(-0.55).add(0.95), 1, open.mul(0.5))).mul(F.oneMinus()).add(sheen).mul(isSash).mul(bars.oneMinus());
    const br = texture(layers.albedo, vec2(along, P.y).div(layers.layers[2].size)).depth(int(2)).rgb, course = mix(float(1), dot(br, vec3(0.3, 0.5, 0.2)).div(0.17), step(0.5, a.w).mul(N.y.abs().oneMinus()).mul(0.7));
    // soot under sills and copings, streaked by rain
    const streak = texture(noise, vec2(along.div(1.7), P.y.div(19))).g, alb = mix(a.xyz.mul(course).mul(mix(1, 0.62, smoothstep(0.45, 0.7, streak))), mix(vec3(0.052, 0.050, 0.045).mul(film.mul(film)).mul(1.4), vec3(0.075, 0.072, 0.066), bars), isSash).mul(mix(0.72, 1.24, g));
    mat.colorNode = daylit(alb, N, mix(float(0.55), float(1), smoothstep(0, 1.6, P.y.add(N.y.mul(2)))).mul(isSash.mul(-0.35).add(1)), isSash.mul(-0.5).add(1), glint);
  }
  const both = new Boxes(), year = uniform(0);
  // the street falls from the wall to the far gutter; the cars leave on the level strip next to the wall
  const prof: [number, number][] = [[817.9, -0.012], [819.3, -0.012], [829.3, -0.02], [829.9, -0.02], [838, -0.02], [862, -0.05], [879.4, -0.17], [880, -0.17], [880.05, -0.02], [886, -0.03], [889, -0.11], [1500, -0.11], [2700, -0.11]];
  const gp: number[] = [], gi: number[] = [], Y0 = -900, Y1 = 1900;
  prof.forEach(([X, y], i) => { gp.push(X * FT, y, -Y0 * FT, X * FT, y, -Y1 * FT); if (i) { const k = i * 2; gi.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } });
  const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); gg.setIndex(gi); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, groundMaterial(layers, noise, stain, shade, yardMap, STREET, year, sunMap)); ground.name = "street_ground"; ground.frustumCulled = false; ground.renderOrder = 3;
  const BR: RGB = [0.135, 0.088, 0.070];
  both.mill([905, 1082], [418, 450], [16], BR).mill([900, 1262], [708, 752], [22], BR).mill([900, 1262], [787, 858], [24], BR);
  for (let k = 0; k < 6; k++) both.add([930 + k * 55, 962 + k * 55], [724, 736], [22, 29], [0.10, 0.095, 0.09]).gable([929 + k * 55, 963 + k * 55], [722, 738], 29, 3, [0.055, 0.052, 0.05], BR, true); // roof monitors
  both.add([1130, 1510], [409, 458], [0, 3.6], [0.17, 0.145, 0.115]).add([1134, 1510], [415, 452], [15.4, 16.2], [0.10, 0.095, 0.09]);
  // the foundry group (S106 p.20), then what closes the view: frame houses, stacks and poles beyond the plant (backdrop, estimate)
  both.add([1262, 1321], [707, 780], [0, 24], [0.135, 0.09, 0.075], 1); for (let k = 0; k < 14; k++) both.add([1321 + k * 34, 1355 + k * 34], [702, 862], [0, 24], [0.135, 0.09, 0.075], 1).gable([1321 + k * 34, 1355 + k * 34], [702, 862], 24, 11, [0.06, 0.056, 0.052], [0.12, 0.08, 0.068], false);
  for (let Y = 150; Y < 1040; ) {
    const w = 19 + rnd() * 12, h = 15 + rnd() * 9, x = 1950 + rnd() * 30, t = 0.10 + rnd() * 0.16, tone: RGB = [t * 1.05, t * (0.86 + rnd() * 0.16), t * (0.7 + rnd() * 0.25)], roof: RGB = [0.07, 0.065, 0.06];
    both.add([x, x + 40], [Y, Y + w], [0, h], tone).gable([x - 1, x + 41], [Y - 1.4, Y + w + 1.4], h, w * 0.45, roof, tone, true);
    both.add([x + 12, x + 14.5], [Y + w * 0.6, Y + w * 0.6 + 2.5], [h, h + 15], [0.13, 0.075, 0.06]); if (rnd() < 0.5) both.add([1938, 1939], [Y - 6, Y - 5], [0, 34], [0.08, 0.07, 0.06]); Y += w + 5 + rnd() * 26;
  }
  for (const [X, Y, r, h] of [[1500, 790, 5, 95], [1640, 742, 6, 120], [1720, 560, 4, 70]]) for (let k = 0; k < 4; k++) both.add([X - r + k * 0.5, X + r - k * 0.5], [Y - r + k * 0.5, Y + r - k * 0.5], [(h * k) / 4, (h * (k + 1)) / 4], [0.15, 0.09, 0.07]);
  // the new six-storey buildings: ground broken in July 1913, "approaching completion" in spring 1914 (S001 p.391, p.37); how far the frame stood in each year, forms and hoists: estimate
  const site: Record<Year, Boxes> = { "1913": new Boxes(), "1914": new Boxes() }, CO: RGB = [0.25, 0.235, 0.21], six = [15, 12.6, 12.6, 12.6, 12.6, 12.6];
  site["1913"].frame([883, 1103], [6, 65], [15], CO, 0, BR).frame([1103, 1300], [6, 65], [15, 12.6], CO, 0, BR).frame([925, 1125], [105, 165], [15], CO, 0, BR).hoist(1108, 68, 62).hoist(930, 96, 48);
  site["1914"].frame([883, 1300], [6, 65], six, CO, 6, BR).frame([925, 1300], [105, 165], six, CO, 5, BR).frame([883, 925], [105, 200], six, CO, 4, BR).hoist(1040, 68, 104).hoist(930, 201, 100);
  // the storeys above the hall (four in all, brick with continuous piers and an overhanging cornice: S004; heights: estimate). Seen from the street only, so gone when the roof is open
  const upper = new Boxes(), XO = l.x[1] / FT + 1.35; upper.mill([l.x[0] / FT, XO], [l.y[0] / FT - 1.3, l.y[1] / FT + 1.3], [13, 12.6, 12.6], [0.165, 0.092, 0.066], { bay: 20, pier: 2.6, sill: 2.8, head: 1.7, z0: 13.5 }).add([l.x[0] / FT, XO + 2.2], [l.y[0] / FT - 3, l.y[1] / FT + 3], [54.6, 55.8], [0.27, 0.255, 0.23]);
  upper.mill([700, 818.5], [772, 868], [18], BR); // the old plant goes on to Y 868 (S106 p.20); form: estimate
  const table = new Boxes(), tm = new THREE.MeshBasicNodeMaterial({ name: "hall_table" }); tm.colorNode = vec3(0.045, 0.044, 0.042).mul(uSky).mul(uLight).mul(uOutside);
  // round the hall there is only a dark table: the machine shop to the west and the plant beyond are not built, and a view from above should not show sky there
  for (const [X, Y] of [[[-1700, l.x[0] / FT], [-900, 1900]], [[l.x[0] / FT, 818], [-900, l.y[0] / FT]], [[l.x[0] / FT, 818], [l.y[1] / FT, 1900]]] as [[number, number], [number, number]][]) table.add(X, Y, [-1, -0.4], [0, 0, 0]);
  // wires between the poles, 118 ft apart
  const wp: number[] = [];
  for (const z of [31.9, 29.3]) for (const x of [-3.6, -1.8, 1.8, 3.6]) for (let Y = 89; Y < 700; Y += 118) for (let k = 0; k < 12; k++) for (const t of [k / 12, (k + 1) / 12]) wp.push((882 + x) * FT, (z - 8.8 * t * (1 - t)) * FT, -(Y + t * 118) * FT);
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
  const wm = new THREE.LineBasicNodeMaterial({ name: "hall_wires", transparent: true, depthWrite: false }), wd = positionWorld.sub(cameraPosition).length();
  // one pixel wide at any distance: the wire's share of that pixel goes into its opacity
  wm.colorNode = vec3(0.05, 0.05, 0.055).mul(uSky).mul(uLight); wm.opacityNode = clamp(float(16).div(wd), 0.10, 0.85);
  const wires = new THREE.LineSegments(wg, wm); wires.name = "street_wires"; wires.renderOrder = 5; wires.frustumCulled = false;
  void rnd;
  const o = both.mesh(mat, "street"); o.frustumCulled = false;
  const up = upper.mesh(mat, "upper"), sites = { "1913": site["1913"].mesh(mat, "site_1913"), "1914": site["1914"].mesh(mat, "site_1914") };
  for (const m of [up, sites["1913"], sites["1914"]]) { m.frustumCulled = false; group.add(m); }
  const tb = table.mesh(tm, "table"); tb.renderOrder = 3; tb.frustumCulled = false; group.add(dome, ground, o, wires, tb);
  const parked = car ? buildParked(car, l.parked ?? [], daylit) : null;
  if (parked) group.add(parked.group);
  return { group, draws: 9, tris: 2300 + (parked?.tris ?? 0) + (gi.length + both.i.length + upper.i.length + site["1914"].i.length) / 3,
    setYear(y) { year.value = y === "1914" ? 1 : 0; sites["1913"].visible = y === "1913"; sites["1914"].visible = y === "1914"; },
    update(camera) {
      const h = camera.position.y, t = Math.max(0, Math.min(1, (h - SOFFIT) / 3)); uOutside.value = 1 - 0.72 * t * t * (3 - 2 * t);
      parked?.update(camera); if (parked) parked.group.visible = h < SOFFIT + 3 && !(hours.clock !== null && hours.clock >= DUSK); dome.position.copy(camera.position); up.visible = h < SOFFIT; tb.visible = !up.visible; // the dome goes with the eye, inside the far plane
    } };
}
