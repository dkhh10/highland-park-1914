// What stands outside the glass: morning sky, John R Street, the yard with its docks, cars and poles
// (footprints: plant.json buildings, S106 p.20; heights, colours and small things are estimates).
// Unlit materials that compute sky and sun themselves, so no shadow map is spent on it: the shade of cars,
// docks and poles on the ground comes from street.webp (street_shade.py).
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { Year } from "../contract";
import type { HallLayout } from "./constants";
import { skyRadiance, uLight, uSunDir } from "./sky";
import type { LayerTextures } from "./textures";
import { HALL_ROWS } from "./materials";
import { SOFFIT } from "./instances";
import { pooledPosition } from "../core/pool";
const { positionWorld, cameraPosition, vec2, vec3, vec4, float, int, attribute, varying, uniform, uv, hash, floor, fract, abs, min, step, fwidth, normalWorldGeometry, texture, mix, max, dot, smoothstep, exp, clamp } = TSL as any;
const lum = (c: any) => dot(c, vec3(0.2126, 0.7152, 0.0722));

export interface Exterior { group: THREE.Group; draws: number; tris: number; setYear(y: Year): void; setHeight(y: number): void }
const FT = 0.3048;
/** Ground covered by street.webp (m; plant X from the west, Y from the south). Same numbers in street_shade.py. */
const STREET = { x0: 819 * FT, w: 131 * FT, y0: 60 * FT, h: 720 * FT };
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

/** Sun and sky on a surface out of doors (1 unit = 6,000 lux), with haze towards the distance. */
/** 1 at eye height. From above, with the roof open, the eye is adapted to the room: the sunlit yard steps back there (a view of a model, not a physical one). */
const uOutside = uniform(1);
function daylit(alb: any, N: any, ao: any, sun: any, spec: any = float(0)): any {
  const P = positionWorld, d = P.sub(cameraPosition).length(), haze = clamp(float(1).sub(exp(d.sub(25).max(0).div(-420))), 0, 0.8);
  const E = vec3(2.05, 2.3, 2.75).mul(N.y.mul(0.5).add(0.5)).add(vec3(0.62, 0.57, 0.48).mul(float(1).sub(N.y).mul(0.5))).mul(ao).add(vec3(11.7, 9.7, 7.2).mul(max(dot(N, uSunDir), 0)).mul(sun));
  return vec4(mix(alb.mul(E).div(Math.PI).add(spec), vec3(1.05, 1.04, 0.98), haze).mul(uLight).mul(uOutside), 1);
}

/** Cars, poles, freight, track: instanced kit parts of class "ext" (kit_exterior.py). */
export function extMaterial(L: LayerTextures, noise: THREE.Texture): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ name: "hall_ext" }), sizes = L.layers.map((l) => l.size);
  const mk = attribute("_mask", "vec4"), col = attribute("color", "vec4"), seed = varying(attribute("aSeed", "vec4").x), P = positionWorld;
  const kk = varying(col.a.mul(255)).add(0.5).floor(), paint = step(99.5, kk), k = kk.sub(paint.mul(100));
  const q = uv(0).add(vec2(seed.mul(17.3), seed.mul(5.1))).div((TSL as any).uniformArray(sizes, "float").element(int(k)));
  const sA = texture(L.albedo, q).depth(int(k)).toVar(), sN = texture(L.normal, q).depth(int(k)).toVar(), hz = P.x.add(P.z);
  const w = texture(noise, vec2(hz.div(3.1), P.y.div(4.3)).add(seed)).toVar(), run = texture(noise, vec2(hz.div(0.9), P.y.div(14)).add(seed)).g;
  const N0 = normalWorldGeometry.normalize(), N = N0.add(vec3(sN.x.sub(0.5), 0, sN.x.sub(0.5)).mul(paint.oneMinus().mul(0.5))).normalize();
  // every car its own red; sun and soot have dulled the paint, dirt is thrown up from the wheels
  let c = sA.rgb.mul(col.rgb.mul(2)).mul(mix(0.78, 1.24, w.r)).mul(mix(1, seed.mul(0.7).add(0.62), paint)).toVar();
  c = mix(c, vec3(lum(c)).mul(vec3(1.15, 0.98, 0.86)), paint.mul(seed.mul(0.35).add(0.15)));
  c = c.mul(mix(1, 0.62, smoothstep(0.48, 0.70, run).mul(mk.z)));
  c = mix(c, vec3(0.115, 0.095, 0.072), smoothstep(1.9, 0.4, P.y).mul(w.g.mul(0.7).add(0.15)).mul(mk.z)); c = mix(c, vec3(0.055, 0.05, 0.045), smoothstep(0.5, 0.95, N0.y).mul(0.4).mul(mk.z));
  const V = cameraPosition.sub(P).normalize(), H = V.add(uSunDir).normalize(), spec = vec3(11.7, 9.7, 7.2).mul(max(dot(N, H), 0).pow(40)).mul(0.05).mul(max(dot(N, uSunDir), 0));
  m.colorNode = daylit(c, N, mk.x.mul(sN.a).mul(mix(float(0.42), float(1), smoothstep(-0.1, 1.5, P.y.add(N0.y.max(0).mul(2))))), 1, spec);
  m.positionNode = pooledPosition(HALL_ROWS);
  return m;
}

/** Sidewalk, street and yard: one mesh, zones by distance from the wall (S106 p.20: street 60 ft; surfaces are estimates). */
function groundMaterial(L: LayerTextures, noise: THREE.Texture, stain: THREE.Texture, shade: THREE.Texture, rect: { x0: number; w: number; y0: number; h: number }, year: any): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ name: "hall_ground" }), P = positionWorld, p = vec2(P.x, P.z.negate()), X = P.x.div(FT);
  const A = (k: number, q: any, s = 1) => texture(L.albedo, q.div(L.layers[k].size * s)).depth(int(k)), Nn = (k: number, q: any, s = 1) => texture(L.normal, q.div(L.layers[k].size * s)).depth(int(k));
  const fw = max(fwidth(p.x), fwidth(p.y)), w1 = texture(noise, p.div(9.1)).toVar(), w2 = texture(noise, p.yx.div(2.3)).toVar();
  const wob = w2.g.sub(0.5).mul(0.02), walk = step(X, 829.3), kerb = step(829.3, X).mul(step(X, 829.9)).add(step(880, X).mul(step(X, 880.6))), road = step(829.9, X).mul(step(X, 880)), yard = step(886, X);
  // brick paving, courses across the street, sunk and polished in the wheel tracks
  const pv = A(6, p.yx), pn = Nn(6, p.yx), wear = texture(noise, vec2(P.x.div(3.3), P.z.div(61))).g;
  let c = pv.rgb.mul(mix(0.78, 1.25, w1.r)).mul(1.12).toVar(); let nx = pn.xy.mul(2).sub(1).mul(0.9).toVar(), rough = pn.b.toVar();
  const rut = smoothstep(0.5, 0.68, wear).toVar();
  c = mix(c, vec3(0.155, 0.128, 0.098), smoothstep(0.42, 0.72, w2.r.mul(0.6).add(w1.g.mul(0.5))).mul(rut.mul(-0.7).add(1)).mul(0.30)); c = c.mul(rut.mul(-0.24).add(1));
  // sidewalk of 5-ft flags, tooled joints; oil and tyre marks in front of the door
  const sA = A(5, p, 0.9), sN = Nn(5, p, 0.9), fl = (v: any) => abs(fract(v.div(1.524)).sub(0.5)).oneMinus().sub(0.5).mul(1.524), jt = smoothstep(max(fw, 0.006), 0, min(fl(p.x.sub(249.9)), fl(p.y)).sub(0.004)).mul(clamp(float(0.01).div(fw), 0, 1));
  const cell = floor(p.sub(vec2(249.9, 0)).div(1.524).add(0.5)), door = exp(P.z.add(612.5 * FT).div(2.3).pow(2).negate());
  let sw = vec3(lum(sA.rgb)).mul(vec3(1.10, 1.0, 0.86)).mul(1.75).mul(hash(cell.x.mul(31).add(cell.y.mul(7)).add(4000)).mul(0.22).add(0.86)).mul(mix(0.82, 1.12, w1.g)).mul(jt.mul(-0.6).add(1));
  sw = sw.mul(door.mul(smoothstep(0.3, 0.7, w2.r)).mul(-0.42).add(1)); c = mix(c, sw, walk); nx = mix(nx, sN.xy.mul(2).sub(1).mul(0.7), walk);
  c = mix(c, vec3(0.27, 0.255, 0.23).mul(mix(0.7, 1.15, w2.g)), kerb);
  // yard: cinders and trodden earth
  const far = smoothstep(0.03, 0.20, fw), e1 = mix(A(4, p, 1.7), A(4, p.yx.mul(0.83), 1.7).level(6), far.mul(0.85).add(0.15)), en = Nn(3, p.yx, 0.6); c = mix(c, mix(vec3(lum(e1.rgb)), e1.rgb, 0.35).mul(mix(vec3(0.42, 0.40, 0.38), vec3(0.78, 0.72, 0.64), smoothstep(0.40, 0.62, w1.r.mul(mix(float(0.55), float(0.12), far)).add(texture(noise, p.yx.mul(vec2(1, -1)).add(p.mul(0.4)).div(67)).r.mul(mix(float(0.45), float(0.88), far)))))).mul(mix(0.8, 1.15, w2.b)), yard); nx = mix(nx, en.xy.mul(2).sub(1).mul(1.3), yard);
  // drips, droppings, straw; dirt washed into the gutters; a few damp hollows
  const st = texture(stain, p.div(4.6)), gut = max(smoothstep(3.0, 0.2, abs(X.sub(879.2))), smoothstep(1.6, 0.1, abs(X.sub(830.4))).mul(0.6)).mul(road);
  c = c.mul(st.r.mul(0.5).mul(max(door, road.mul(0.8))).oneMinus()); c = mix(c, vec3(0.20, 0.155, 0.085), smoothstep(0.80, 0.90, texture(noise, p.div(0.61)).b.mul(0.5).add(w1.b.mul(0.5))).mul(road).mul(0.55)); c = mix(c, vec3(0.085, 0.07, 0.052), gut.mul(w2.r.mul(0.6).add(0.35)));
  const damp = smoothstep(0.62, 0.80, w1.g.mul(0.6).add(w2.r.mul(0.3)).add(gut.mul(0.30)).sub(0.04)).mul(walk.oneMinus()).toVar(); c = c.mul(damp.mul(-0.42).add(1)); rough = mix(mix(rough, float(0.85), walk), float(0.32), damp);
  const N = normalWorldGeometry.add(vec3(nx.x, 0, nx.y.negate()).mul(0.8)).normalize();
  const uvs = vec2(P.x.sub(rect.x0).div(rect.w), P.z.negate().sub(rect.y0).div(rect.h)), sh = texture(shade, clamp(uvs, 0.002, 0.998)), inside = step(uvs.x, 1).mul(step(0, uvs.y)).mul(step(uvs.y, 1));
  const sun = mix(float(0.75), mix(sh.r, sh.g, year), inside), ao = mix(float(1), sh.b, inside);
  const V = cameraPosition.sub(P).normalize(), R = V.negate().reflect(N), F = float(1).sub(max(dot(N, V), 0)).pow(5).mul(0.9).add(0.04), gl = damp.mul(0.40).add(0.05);
  const spec = skyRadiance(vec3(R.x, R.y.abs().add(0.03), R.z)).mul(F).mul(gl).add(vec3(11.7, 9.7, 7.2).mul(max(dot(N, V.add(uSunDir).normalize()), 0).pow(mix(float(18), float(160), damp))).mul(sun).mul(mix(float(0.03), float(0.5), damp)).mul(F.add(0.05)));
  void [wob, rough, step];
  m.colorNode = daylit(c, N, ao.mul(pn.a.mul(0.5).add(0.5)), sun, spec);
  return m;
}
export function buildExterior(l: HallLayout, noise: THREE.Texture, layers: LayerTextures, stain: THREE.Texture, shade: THREE.Texture): Exterior {
  const group = new THREE.Group(); group.name = "hall_exterior";
  const mid = -(l.y[0] + l.y[1]) / 2;
  const sky = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const away = positionWorld.sub(cameraPosition).normalize();
  // thin smoke and cloud, stretched along the horizon
  const cl = texture(noise, vec2(away.z.div(away.y.max(0.03).add(0.12)).mul(0.16), away.x.div(away.y.max(0.03).add(0.12)).mul(0.23))), veil = smoothstep(0.42, 0.75, cl.r).mul(smoothstep(0.02, 0.2, away.y));
  sky.colorNode = mix(skyRadiance(away), vec3(1.15, 1.12, 1.06), veil.mul(0.28)).mul(uLight).mul(uOutside);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(390, 48, 24), sky);
  dome.position.set(l.x[1], 0, mid); dome.renderOrder = 4; dome.frustumCulled = false;

  const mat = new THREE.MeshBasicNodeMaterial({ name: "hall_exterior" });
  {
    const a = attribute("alb", "vec4"), P = positionWorld, N = normalWorldGeometry;
    const g = texture(noise, P.xz.div(11)).r.mul(0.5).add(texture(noise, P.zx.div(2.3).add(P.y.mul(0.31))).g.mul(0.5));
    // window grids of the distant buildings: dark sash in light piers
    const along = P.z.add(P.x), cell = along.div(1.6).fract().sub(0.5).abs(), lvl = P.y.div(4.0).fract();
    const pane = smoothstep(0.42, 0.38, cell).mul(smoothstep(0.2, 0.24, lvl)).mul(smoothstep(0.92, 0.88, lvl)).mul(N.y.oneMinus()).mul(a.w);
    const bars = max(smoothstep(0.045, 0.02, along.div(0.40).fract().sub(0.5).abs().sub(0.46).abs()), smoothstep(0.05, 0.02, lvl.mul(7).fract().sub(0.5).abs().sub(0.45).abs())), one = hash(along.div(0.40).floor().mul(17).add(P.y.div(4 / 7).floor().mul(5)).add(5000));
    const br = texture(layers.albedo, vec2(along, P.y).div(layers.layers[2].size)).depth(int(2)).rgb, course = mix(float(1), dot(br, vec3(0.3, 0.5, 0.2)).div(0.17), a.w.mul(N.y.abs().oneMinus()).mul(0.7));
    const alb = mix(a.xyz.mul(course), mix(vec3(0.045, 0.05, 0.055), vec3(0.10, 0.105, 0.105), one.pow(4)).mul(bars.mul(0.5).add(1)), pane.mul(0.92)).mul(mix(0.72, 1.24, g));
    mat.colorNode = daylit(alb, N, mix(float(0.55), float(1), smoothstep(0, 1.6, P.y.add(N.y.mul(2)))), 1);
  }
  const both = new Boxes(), year = uniform(0);
  // the street falls from the wall to the far gutter; the cars leave on the level strip next to the wall
  const prof: [number, number][] = [[817.9, -0.012], [819.3, -0.012], [829.3, -0.02], [829.9, -0.02], [838, -0.02], [862, -0.05], [879.4, -0.17], [880, -0.17], [880.05, -0.02], [886, -0.03], [889, -0.11], [1500, -0.11], [2700, -0.11]];
  const gp: number[] = [], gi: number[] = [], Y0 = -900, Y1 = 1900;
  prof.forEach(([X, y], i) => { gp.push(X * FT, y, -Y0 * FT, X * FT, y, -Y1 * FT); if (i) { const k = i * 2; gi.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } });
  const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); gg.setIndex(gi); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, groundMaterial(layers, noise, stain, shade, STREET, year)); ground.name = "street_ground"; ground.frustumCulled = false; ground.renderOrder = 3;
  both.add([883, 1300], [6, 65], [0, 78], [0.30, 0.28, 0.25], 1).add([883, 1300], [65, 105], [0, 52], [0.22, 0.2, 0.18], 0.6).add([883, 925], [105, 200], [0, 78], [0.30, 0.28, 0.25], 1).add([925, 1300], [105, 165], [0, 78], [0.29, 0.27, 0.24], 1);
  both.add([905, 1082], [418, 450], [0, 17], [0.15, 0.095, 0.078], 0.7).add([900, 1262], [708, 752], [0, 24], [0.155, 0.1, 0.082], 0.8).add([900, 1262], [787, 858], [0, 26], [0.16, 0.105, 0.085], 0.8);
  both.add([1130, 1510], [409, 458], [0, 3.6], [0.17, 0.145, 0.115]).add([1134, 1510], [415, 452], [15.4, 16.2], [0.10, 0.095, 0.09]);
  // the foundry group (S106 p.20), then what closes the view: frame houses, stacks and poles beyond the plant (backdrop, estimate)
  both.add([1262, 1321], [707, 780], [0, 24], [0.15, 0.1, 0.085], 0.8); for (let k = 0; k < 14; k++) both.add([1321 + k * 34, 1346 + k * 34], [702, 862], [0, 27 + (k % 2) * 5], [0.15, 0.10, 0.085], 0.7);
  for (let Y = 150; Y < 1040; ) {
    const w = 19 + rnd() * 12, h = 15 + rnd() * 9, x = 1950 + rnd() * 30, t = 0.10 + rnd() * 0.16, tone: RGB = [t * 1.05, t * (0.86 + rnd() * 0.16), t * (0.7 + rnd() * 0.25)], roof: RGB = [0.07, 0.065, 0.06];
    both.add([x, x + 40], [Y, Y + w], [0, h], tone, 0.5); for (let k = 0; k < 5; k++) both.add([x - 1, x + 41], [Y - 1.4 + k * w * 0.1, Y + w + 1.4 - k * w * 0.1], [h + k * 2.1, h + (k + 1) * 2.1], roof);
    both.add([x + 12, x + 14.5], [Y + w * 0.6, Y + w * 0.6 + 2.5], [h, h + 15], [0.13, 0.075, 0.06]); if (rnd() < 0.5) both.add([1938, 1939], [Y - 6, Y - 5], [0, 34], [0.08, 0.07, 0.06]); Y += w + 5 + rnd() * 26;
  }
  for (const [X, Y, r, h] of [[1500, 790, 5, 95], [1640, 742, 6, 120], [1720, 560, 4, 70]]) for (let k = 0; k < 4; k++) both.add([X - r + k * 0.5, X + r - k * 0.5], [Y - r + k * 0.5, Y + r - k * 0.5], [(h * k) / 4, (h * (k + 1)) / 4], [0.15, 0.09, 0.07]);
  const table = new Boxes(), tm = new THREE.MeshBasicNodeMaterial({ name: "hall_table" }); tm.colorNode = vec3(0.045, 0.044, 0.042).mul(uLight).mul(uOutside);
  // round the hall there is only a dark table: the machine shop to the west and the plant beyond are not built, and a view from above should not show sky there
  for (const [X, Y] of [[[-1700, l.x[0] / FT], [-900, 1900]], [[l.x[0] / FT, 818], [-900, l.y[0] / FT]], [[l.x[0] / FT, 818], [l.y[1] / FT, 1900]]] as [[number, number], [number, number]][]) table.add(X, Y, [-1, -0.4], [0, 0, 0]);
  // wires between the poles, 118 ft apart
  const wp: number[] = [];
  for (const z of [31.9, 29.3]) for (const x of [-3.6, -1.8, 1.8, 3.6]) for (let Y = 89; Y < 700; Y += 118) for (let k = 0; k < 12; k++) for (const t of [k / 12, (k + 1) / 12]) wp.push((882 + x) * FT, (z - 8.8 * t * (1 - t)) * FT, -(Y + t * 118) * FT);
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
  const wm = new THREE.LineBasicNodeMaterial({ name: "hall_wires", transparent: true, depthWrite: false }), wd = positionWorld.sub(cameraPosition).length();
  // one pixel wide at any distance: the wire's share of that pixel goes into its opacity
  wm.colorNode = vec3(0.05, 0.05, 0.055).mul(uLight); wm.opacityNode = clamp(float(16).div(wd), 0.10, 0.85);
  const wires = new THREE.LineSegments(wg, wm); wires.name = "street_wires"; wires.renderOrder = 5; wires.frustumCulled = false;
  void rnd;
  const o = both.mesh(mat, "street"); o.frustumCulled = false;
  const tb = table.mesh(tm, "table"); tb.renderOrder = 3; tb.frustumCulled = false; group.add(dome, ground, o, wires, tb);
  return { group, draws: 5, tris: 2300 + (gi.length + both.i.length) / 3, setYear(y) { year.value = y === "1914" ? 1 : 0; }, setHeight(h) { const t = Math.max(0, Math.min(1, (h - SOFFIT) / 3)); uOutside.value = 1 - 0.72 * t * t * (3 - 2 * t); } };
}
