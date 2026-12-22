// What stands outside the glass: morning sky, John R Street, the yard with its docks, cars and poles
// (footprints: plant.json buildings, S106 p.20; heights, colours and small things are estimates).
// Low detail, unlit materials that compute sky and sun themselves, so no shadow map is spent on it.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { Year } from "../contract";
import type { HallLayout } from "./constants";
import { skyRadiance, uLight, uSunDir } from "./sky";
const { positionWorld, cameraPosition, vec2, vec3, vec4, float, attribute, normalWorldGeometry, texture, mix, max, dot, smoothstep, exp, clamp } = TSL as any;

export interface Exterior { group: THREE.Group; draws: number; tris: number; setYear(y: Year): void }
const FT = 0.3048;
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
  mesh(m: THREE.Material, name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("alb", new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i);
    const o = new THREE.Mesh(g, m); o.name = name; return o;
  }
}
const rnd = (() => { let s = 1914; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();

function boxcar(b: Boxes, X: number, Y: number): void {
  const red: RGB = [0.115 + rnd() * 0.04, 0.045, 0.03], L = 37;
  b.add([X, X + L], [Y - 4.4, Y + 4.4], [3.7, 11.8], red).add([X - 0.6, X + L + 0.6], [Y - 4.9, Y + 4.9], [11.8, 12.2], [0.09, 0.08, 0.07]).add([X, X + L], [Y - 0.9, Y + 0.9], [12.2, 12.9], [0.12, 0.1, 0.08]);
  b.add([X + 0.4, X + L - 0.4], [Y - 4, Y + 4], [2.9, 3.7], [0.03, 0.028, 0.025]).add([X + 15.5, X + 21.5], [Y - 4.65, Y + 4.65], [4, 11.2], [red[0] * 0.85, 0.036, 0.025]);
  for (const t of [X + 5.5, X + L - 5.5]) for (const w of [-2.7, 2.7]) b.add([t + w - 1.35, t + w + 1.35], [Y - 2.7, Y + 2.7], [0.2, 2.9], [0.03, 0.026, 0.022]);
}
function pole(b: Boxes, X: number, Y: number): void {
  b.add([X - 0.45, X + 0.45], [Y - 0.45, Y + 0.45], [0, 34], [0.09, 0.07, 0.055]);
  for (const z of [31.4, 28.8]) b.add([X - 4, X + 4], [Y - 0.2, Y + 0.2], [z, z + 0.4], [0.08, 0.065, 0.05]);
}

export function buildExterior(l: HallLayout, noise: THREE.Texture): Exterior {
  const group = new THREE.Group(); group.name = "hall_exterior";
  const mid = -(l.y[0] + l.y[1]) / 2;
  const sky = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const away = positionWorld.sub(cameraPosition).normalize();
  // thin smoke and cloud, stretched along the horizon
  const cl = texture(noise, vec2(away.z.div(away.y.max(0.03).add(0.12)).mul(0.16), away.x.div(away.y.max(0.03).add(0.12)).mul(0.23))), veil = smoothstep(0.42, 0.75, cl.r).mul(smoothstep(0.02, 0.2, away.y));
  sky.colorNode = mix(skyRadiance(away), vec3(1.15, 1.12, 1.06), veil.mul(0.28)).mul(uLight);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(390, 48, 24), sky);
  dome.position.set(l.x[1], 0, mid); dome.renderOrder = -10; dome.frustumCulled = false;

  const mat = new THREE.MeshBasicNodeMaterial({ name: "hall_exterior" });
  {
    const a = attribute("alb", "vec4"), P = positionWorld, N = normalWorldGeometry;
    const g = texture(noise, P.xz.div(11)).r.mul(0.5).add(texture(noise, P.zx.div(2.3).add(P.y.mul(0.31))).g.mul(0.5));
    // window grids of the distant buildings: dark sash in light piers
    const along = P.z.add(P.x), cell = along.div(1.6).fract().sub(0.5).abs(), lvl = P.y.div(4.0).fract();
    const pane = smoothstep(0.42, 0.38, cell).mul(smoothstep(0.2, 0.24, lvl)).mul(smoothstep(0.92, 0.88, lvl)).mul(N.y.oneMinus()).mul(a.w);
    // roadway: ruts and damp between the stones
    const road = N.y.mul(smoothstep(0.02, -0.02, P.y)).mul(smoothstep(l.x[1] + 3, l.x[1] + 4.2, P.x)), rut = smoothstep(0.55, 0.75, texture(noise, vec2(P.x.div(2.1), P.z.div(37))).g);
    const alb = mix(a.xyz, vec3(0.05, 0.055, 0.06), pane.mul(0.85)).mul(mix(0.72, 1.24, g)).mul(mix(1, 0.72, rut.mul(road)));
    const skyE = vec3(2.05, 2.3, 2.75).mul(N.y.mul(0.5).add(0.5)).add(vec3(0.62, 0.57, 0.48).mul(float(1).sub(N.y).mul(0.5)));
    const E = skyE.mul(mix(0.55, 1, smoothstep(0, 1.6, P.y.add(N.y.mul(2))))).add(vec3(11.7, 9.7, 7.2).mul(max(dot(N, uSunDir), 0)));
    const d = P.sub(cameraPosition).length(), haze = clamp(float(1).sub(exp(d.sub(25).max(0).div(-420))), 0, 0.8);
    mat.colorNode = vec4(mix(alb.mul(E).div(Math.PI), vec3(1.05, 1.04, 0.98), haze).mul(uLight), 1);
  }
  const both = new Boxes(), stone: RGB = [0.19, 0.175, 0.155], walk: RGB = [0.30, 0.285, 0.25], earth: RGB = [0.155, 0.13, 0.10];
  // sidewalk and kerb along the building, roadway (60 ft, S106 p.20), far kerb, yard
  both.add([819.4, 829.5], [-250, 1050], [-1, -0.05], walk).add([829.5, 830.1], [-250, 1050], [-1, 0], [0.33, 0.31, 0.28]).add([830.1, 880], [-250, 1050], [-1.5, -0.5], stone).add([880, 1500], [-250, 1050], [-1.5, -0.3], earth);
  both.add([883, 1300], [6, 65], [0, 78], [0.30, 0.28, 0.25], 1).add([883, 1300], [65, 105], [0, 52], [0.22, 0.2, 0.18], 0.6).add([883, 925], [105, 200], [0, 78], [0.30, 0.28, 0.25], 1).add([925, 1300], [105, 165], [0, 78], [0.29, 0.27, 0.24], 1);
  both.add([905, 1082], [418, 450], [0, 17], [0.15, 0.095, 0.078], 0.7).add([900, 1262], [708, 752], [0, 24], [0.155, 0.1, 0.082], 0.8).add([900, 1262], [787, 858], [0, 26], [0.16, 0.105, 0.085], 0.8);
  for (const [X, Y] of [[915, [509, 557]], [915, [310, 358]], [1130, [409, 458]]] as [number, [number, number]][]) {
    both.add([X, X + 380], Y, [0, 3.6], [0.17, 0.145, 0.115]).add([X + 4, X + 380], [Y[0] + 6, Y[1] - 6], [15.4, 16.2], [0.10, 0.095, 0.09]);
    for (let k = 0; k < 20; k++) for (const y of [Y[0] + 8, Y[1] - 8]) both.add([X + 8 + k * 19, X + 8.7 + k * 19], [y, y + 0.7], [3.6, 15.4], [0.12, 0.10, 0.08]);
    for (let k = 0; k < 26; k++) { const x = X + 6 + rnd() * 200, y = Y[0] + 8 + rnd() * 28, s = 2 + rnd() * 3.4; both.add([x, x + s], [y, y + s], [3.6, 3.6 + 1.6 + rnd() * 4], [0.2 + rnd() * 0.08, 0.15 + rnd() * 0.05, 0.09]); }
  }
  for (const Y of [285, 299, 372, 392, 472, 496, 571, 585, 612, 682]) { both.add([890, 1400], [Y - 2.6, Y - 2.3], [-0.3, 0.12], [0.13, 0.11, 0.1]).add([890, 1400], [Y + 2.3, Y + 2.6], [-0.3, 0.12], [0.13, 0.11, 0.1]); }
  for (const [X, Y, n] of [[902, 299, 5], [934, 372, 3], [896, 496, 4], [921, 571, 5], [906, 682, 3]]) for (let k = 0; k < n; k++) boxcar(both, X + k * 40.5, Y);
  for (let Y = 30; Y < 780; Y += 118) pole(both, 882.5, Y);
  for (const z of [31.9, 29.3]) for (const x of [-3.6, -1.8, 1.8, 3.6]) for (let Y = 30; Y < 730; Y += 118) for (let k = 0; k < 6; k++) { const s = (t: number) => z - 2.2 * 4 * t * (1 - t), a = k / 6, h = (s(a) + s(a + 1 / 6)) / 2; both.add([882.5 + x - 0.04, 882.5 + x + 0.04], [Y + a * 118, Y + (a + 1 / 6) * 118], [h - 0.04, h + 0.04], [0.02, 0.02, 0.02]); }
  const o = both.mesh(mat, "street"); o.frustumCulled = false;
  group.add(dome, o);
  return { group, draws: 2, tris: 2300 + both.i.length / 3, setYear() {} };
}
