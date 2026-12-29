// What stands round the men: trodden snow, the wall of the works with its lit windows, lamps, wires, houses across the street, the gate, sky. All made here, no files. Forms are estimates (place.ts).
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { gateLamps, LAMPLIGHT, lit, mist, noise, sky, SNOW, WINDOW, windows } from "./light";
import { FAR_EAST, GATE, LAMP, POLE, WALL } from "./place";
type N = any;
const { Fn, float, vec2, vec3, vec4, mix, smoothstep, attribute, hash, positionWorld, normalWorld, cameraPosition, uv } = TSL as any;

/** Boxes and rods gathered into one mesh. `k`: what they are made of. */
class Pile {
  private readonly geos: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, k: number): this { g.translate(x, y, z); const n = g.getAttribute("position").count; g.deleteAttribute("uv"); g.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(n).fill(k), 1)); this.geos.push(g.index ? g.toNonIndexed() : g); return this; }
  box(w: number, h: number, d: number, x: number, y: number, z: number, k: number): this { return this.add(new THREE.BoxGeometry(w, h, d), x, y, z, k); }
  rod(r: number, h: number, x: number, y: number, z: number, k: number, r2 = r): this { return this.add(new THREE.CylinderGeometry(r2, r, h, 10), x, y, z, k); }
  mesh(m: THREE.Material): THREE.Mesh { const g = new THREE.BufferGeometry(); for (const [a, s] of [["position", 3], ["normal", 3], ["kind", 1]] as const) { const l = this.geos.map((q) => q.getAttribute(a).array as Float32Array), o = new Float32Array(l.reduce((t, q) => t + q.length, 0)); let at = 0; for (const q of l) { o.set(q, at); at += q.length; } g.setAttribute(a, new THREE.BufferAttribute(o, s)); } return new THREE.Mesh(g, m); }
}
/** 0 brick, 1 concrete, 2 iron, 3 wood, 4 clapboard, 5 snow, 6 a lit window. */
const BRICK = 0, STONE = 1, IRON = 2, WOOD = 3, HOUSE = 4, WHITE = 5, GLOW = 6;
const basic = (name: string, colour: N, more: THREE.MeshBasicNodeMaterialParameters = {}): THREE.MeshBasicNodeMaterial => { const m = new THREE.MeshBasicNodeMaterial({ name, fog: false, ...more }); m.colorNode = colour; return m; };

export function street(gated: boolean): THREE.Group {
  const g = new THREE.Group(), P = positionWorld as N, n = normalWorld as N, at = P.sub(vec3(FAR_EAST, 0, 0));
  const lights = (p: N, q: N, deep: N): N => { const e = lit(p, q, float(1), deep); return gated ? e.add(gateLamps(p, q, float(1), deep, GATE.posts, GATE.post)) : e; };
  // sky
  const dome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), basic("gate.sky", Fn(() => { const d = P.sub(cameraPosition).normalize(), cloud = noise(vec2(d.x, d.z).div(d.y.max(.03).add(.12)).mul(1.6)).mul(.6).add(noise(vec2(d.x, d.z).div(d.y.max(.03).add(.12)).mul(3.7)).mul(.4)); return vec4(sky(d).mul(cloud.sub(.5).mul(smoothstep(.02, .25, d.y)).mul(.55).add(1)), 1); })(), { side: THREE.BackSide, depthWrite: false })); dome.name = "sky"; dome.position.x = 0; dome.renderOrder = -1; g.add(dome);
  // trodden snow; among the men hardly any of the sky reaches it
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 120).rotateX(-Math.PI / 2).translate(150, 0, 10), basic("gate.snow", Fn(() => {
    const p = at.xz, crowded = smoothstep(.2, 1.4, at.x).mul(smoothstep(.2, 1.4, at.z)).mul(smoothstep(20.2, 19, at.z)), a = noise(p.mul(1.1)), b = noise(p.mul(5.3)), c = noise(p.mul(19)), trod = a.mul(.5).add(b.mul(.3)).add(c.mul(.2)), slush = smoothstep(.42, .7, trod).mul(crowded.mul(.4).add(.45));
    const colour = mix(vec3(...SNOW), vec3(.17, .165, .165), slush).mul(c.mul(.25).add(.8)), up = vec3(a.sub(b).mul(.5), 1, b.sub(c).mul(.5)).normalize(); return vec4(mist(colour.mul(lights(P, up, crowded.mul(1.25)))), 1);
  })())); ground.name = "snow"; g.add(ground);
  // the wall of the works, seen from the street
  const long = WALL.long, high = WALL.storey * WALL.storeys, x0 = -40, wall = new THREE.Mesh(new THREE.PlaneGeometry(long, high).translate(x0 + long / 2, high / 2, -.28), basic("gate.wall", Fn(() => {
    const u = at.x.add(60.96), y = at.y, s = y.div(WALL.storey).fract().mul(WALL.storey), across = u.div(WALL.bay).fract().mul(WALL.bay), open = smoothstep(WALL.sill, WALL.sill + .02, s).mul(smoothstep(WALL.head, WALL.head - .02, s)).mul(smoothstep(WALL.pier / 2, WALL.pier / 2 + .02, across)).mul(smoothstep(WALL.bay - WALL.pier / 2, WALL.bay - WALL.pier / 2 - .02, across));
    const brick = noise(vec2(u.mul(4.6), y.mul(13))).mul(.35).add(.75), front = vec3(.115, .062, .046).mul(brick).mul(lights(P, vec3(0, 0, 1), float(1.7).sub(y))).mul(1.15); return vec4(mist(mix(front, windows(u, y), open)), 1);
  })())); wall.name = "wall"; g.add(wall);
  const solid = basic("gate.solid", Fn(() => { const k = attribute("kind", "float"), is = (q: number): N => k.sub(q).abs().lessThan(.5), c = vec3(.105, .056, .042).mul(noise(vec2(P.x.add(P.z).mul(6), P.y.mul(14))).mul(.4).add(.75)).toVar(); c.assign(is(STONE).select(vec3(.235, .225, .21).mul(noise(vec2(P.x.add(P.z).mul(3), P.y.mul(3))).mul(.3).add(.8)), c)); c.assign(is(IRON).select(vec3(.014, .015, .016), c)); c.assign(is(WOOD).select(vec3(.06, .048, .038), c)); c.assign(is(HOUSE).select(vec3(.14, .135, .125), c)); c.assign(mix(c, vec3(...SNOW), is(WHITE).select(float(1), smoothstep(.75, .95, n.y).mul(.9)))); return vec4(mist(is(GLOW).select(vec3(...WINDOW).mul(.34), c.mul(lights(P, n, float(1.6).sub(P.y).mul(is(IRON).select(float(0), float(.7))))))), 1); })());
  const p = new Pile(); for (let x = -36.576; x < 256; x += WALL.bay) p.box(WALL.pier, high, .5, x, high / 2, -.12, STONE);
  for (let s = 0; s <= WALL.storeys; s++) p.box(long, .42, .42, x0 + long / 2, s * WALL.storey + (s ? .1 : .2), -.14, s === WALL.storeys ? STONE : BRICK); for (let s = 0; s < WALL.storeys; s++) p.box(long, .09, .22, x0 + long / 2, s * WALL.storey + WALL.sill, -.06, WHITE); p.box(long, .5, .9, x0 + long / 2, high + .3, .05, STONE); p.box(long, .1, .9, x0 + long / 2, high + .6, .05, WHITE);
  // lamps on the wall, poles and wires over the street, houses across it
  const bulbs: [number, number, number, number][] = []; for (let x = LAMP.first; x < 230; x += LAMP.every) { p.rod(.025, 1.5, 0, 0, 0, IRON); p.box(.05, .05, LAMP.z, x, LAMP.y + .42, LAMP.z / 2, IRON); p.rod(.26, .12, x, LAMP.y + .2, LAMP.z, IRON, .06); bulbs.push([x, LAMP.y + .06, LAMP.z, .105]); }
  for (let x = POLE.first - POLE.every; x < 250; x += POLE.every) { p.rod(.15, POLE.y, x, POLE.y / 2, POLE.z, WOOD, .1); for (const y of [.5, 1.15]) p.box(.1, .11, 2.3, x, POLE.y - y, POLE.z, WOOD); }
  for (const y of [.42, 1.07]) for (const z of [-1, -.45, .45, 1]) for (let x = POLE.first - POLE.every; x < 220; x += POLE.every) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, sag = (t: number): number => -.55 * 4 * t * (1 - t), l = POLE.every / 6; const w = new THREE.BoxGeometry(l * 1.01, .016, .016); w.rotateZ(Math.atan2(sag(b) - sag(a), l)); p.add(w, x + (a + b) / 2 * POLE.every, POLE.y - y + (sag(a) + sag(b)) / 2, POLE.z + z, IRON); }
  // two storeys, the gable to the street, snow on the roof; a few are awake
  for (let i = 0; i < 17; i++) {
    const r = (q: number): number => ((i * 37 + q * 61) % 23) / 23, x = -16 + i * 13.6, w = 7 + r(1) * 1.6, h = 5.4 + r(2) * 0.8, z = 31 + r(3) * 1.6, up = 2.9 + r(4), d = 11, f = z - d / 2; p.box(w, h, d, x, h / 2, z, HOUSE); const gable = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, up)]); p.add(new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }), x, h, f, HOUSE);
    const a = Math.atan2(up, w / 2), l = Math.hypot(up, w / 2) + 0.45; for (const k of [-1, 1]) p.add(new THREE.BoxGeometry(l, 0.2, d + 0.9).rotateZ(-k * a), x + k * (w / 4 + 0.1), h + up / 2 + 0.02, z, WHITE); p.box(0.6, 1.8, 0.6, x + w * 0.18, h + up + 0.2, z + 1, BRICK);
    p.box(w + 0.3, 0.16, 2, x, 2.7, f - 1, WHITE); for (const k of [-1, 0, 1]) p.box(0.14, 2.6, 0.14, x + k * (w / 2 - 0.2), 1.3, f - 1.8, STONE);
    for (const [wx, wy, q] of [[-0.25, 4.0, 5], [0.25, 4.0, 6], [-0.27, 1.5, 7], [0.05, 6.3, 8]] as const) p.box(0.95, wy > 6 ? 1.1 : 1.6, 0.08, x + wx * w, wy, f - 0.02, r(q) > 0.72 ? GLOW : IRON);
  }
  if (gated) { // brick posts with a lamp each, and iron leaves that are shut
    for (const z of GATE.posts) { p.box(.62, GATE.post - .45, .62, GATE.x, (GATE.post - .45) / 2, z, BRICK); p.box(.8, .16, .8, GATE.x, GATE.post - .4, z, STONE); p.rod(.05, .2, GATE.x, GATE.post - .25, z, IRON); bulbs.push([GATE.x, GATE.post + .02, z, .17]); }
    for (let i = 0; i < GATE.posts.length - 1; i++) { const a = GATE.posts[i] + .34, b = GATE.posts[i + 1] - .34, c = (a + b) / 2, m = Math.round((b - a) / .135); for (const y of [.18, 1.15, GATE.high - .2]) p.box(.045, .05, b - a, GATE.x, y, c, IRON); for (let j = 0; j <= m; j++) { const z = a + ((b - a) * j) / m, t = Math.abs(((z - c) / (b - a)) * 2), y = GATE.high + .28 * (1 - t * t); p.rod(.011, y - .1, GATE.x, y / 2 + .05, z, IRON); p.rod(.024, .1, GATE.x, y + .04, z, IRON, .002); } p.box(.07, GATE.high + .2, .07, GATE.x, (GATE.high + .2) / 2, c - .05, IRON); p.box(.07, GATE.high + .2, .07, GATE.x, (GATE.high + .2) / 2, c + .05, IRON); }
  }
  g.add(p.mesh(solid));
  // the lamps themselves and the glow round them in the frozen air
  const ball = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), basic("gate.bulb", vec3(...LAMPLIGHT).mul(5).add(vec3(.8, 1.2, 1.2))), bulbs.length), M = new THREE.Matrix4(); bulbs.forEach(([x, y, z, r], i) => ball.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z))); ball.frustumCulled = false; g.add(ball);
  const halo = new THREE.SpriteNodeMaterial({ name: "gate.halo", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), where = new THREE.InstancedBufferAttribute(new Float32Array(bulbs.flat()), 4), w4 = TSL.instancedBufferAttribute(where) as N; halo.positionNode = w4.xyz; halo.scaleNode = w4.w.mul(17); const r = uv().sub(.5).length().mul(2); halo.colorNode = vec4(vec3(...LAMPLIGHT).mul(smoothstep(1, 0, r).pow(3.2)).mul(.34), 1); const s = new THREE.Sprite(halo as never); s.count = bulbs.length; s.frustumCulled = false; s.name = "halo"; g.add(s); void hash;
  g.position.x = FAR_EAST; return g;
}
