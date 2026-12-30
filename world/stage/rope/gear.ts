// The rope, its hitch round the front axle, and the windlass. All of it imagined (D552): the source names a rope and a windlass and nothing more.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { material } from "../magneto/assets";
import { AXLE, BARREL, CRANK, DRUM, LINE, ROPE_R, ROPE_Y, SHAFT, WOUND, type V3 } from "./place";

const { attribute, uniform, positionWorld, float, sin, vec3, mix, smoothstep, fwidth, uv, clamp } = TSL as any;
/** Three strands laid round each other along a way of points, as real geometry: its edge is that of a rope, and it turns the light like one. */
export function laid(P: THREE.Vector3[], R: number, sides = 7, along?: (i: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], tex: number[] = [], own: number[] = [], idx: number[] = [], T = new THREE.Vector3(), N = new THREE.Vector3(0, 1, 0), B = new THREE.Vector3(), rs = 0.54 * R, off = 0.5 * R, lay = 7.5 * R;
  const frames = P.map((p, i) => { T.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); if (Math.abs(N.dot(T)) > 0.95) N.set(T.z, T.x, T.y); N.addScaledVector(T, -N.dot(T)).normalize(); return { p, n: N.clone(), b: B.crossVectors(T, N).clone() }; });
  for (let k = 0; k < 3; k++) {
    let l = 0; const first = pos.length / 3;
    frames.forEach((f, i) => {
      if (i) l += f.p.distanceTo(frames[i - 1].p); const a = (l / lay) * 2 * Math.PI + (k * 2 * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), cx = f.p.x + (f.n.x * c + f.b.x * s) * off, cy = f.p.y + (f.n.y * c + f.b.y * s) * off, cz = f.p.z + (f.n.z * c + f.b.z * s) * off;
      for (let j = 0; j <= sides; j++) { const q = (j / sides) * 2 * Math.PI, d = Math.cos(q), e = Math.sin(q), x = f.n.x * d + f.b.x * e, y = f.n.y * d + f.b.y * e, z = f.n.z * d + f.b.z * e; pos.push(cx + x * rs, cy + y * rs, cz + z * rs); nor.push(x, y, z); col.push(0.25 + 0.75 * Math.max(0, 0.5 + 0.5 * Math.cos(q - a))); tex.push(j / sides, l); own.push(along ? along(i) : 0); }
    });
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < sides; j++) { const a = first + i * (sides + 1) + j, b = a + sides + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(tex, 2)); g.setAttribute("groove", new THREE.Float32BufferAttribute(col, 1)); g.setAttribute("along", new THREE.Float32BufferAttribute(own, 1)); g.setIndex(idx); return g;
}
/** Manila, handled and dusty (colour: estimate). `shows`: which part of it is there now. */
function manila(shows?: any): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 }), g = attribute("groove", "float"), u = uv(), f = u.x.mul(26).add(u.y.mul(330)), fine = clamp(float(1).sub(fwidth(f).mul(0.35)), 0, 1), yarn = sin(f).mul(0.5).add(0.5), worn = sin(u.y.mul(2.3)).mul(sin(u.y.mul(5.9).add(1.7))).mul(0.5).add(0.5);
  m.colorNode = mix(vec3(0.1, 0.07, 0.042), mix(vec3(0.3, 0.235, 0.15), vec3(0.41, 0.335, 0.225), worn), smoothstep(0.2, 0.95, g)).mul(mix(1, yarn.mul(0.35).add(0.72), fine)); if (shows) m.maskNode = shows; m.shadowSide = THREE.DoubleSide; m.name = "rope"; return m;
}
const line = (pts: V3[], step: number): THREE.Vector3[] => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal"); return c.getSpacedPoints(Math.ceil(c.getLength() / step)); };

/** Middle of the axle beam in the car's frame, half its height and depth (m; measured on the model). */
export const BEAM = { y: 0.3416, z: AXLE, up: 0.022, deep: 0.016 } as const;
/** Two turns round the beam, two half hitches round the standing part, the end hanging. Imagined. */
export function hitch(): V3[] {
  const h = BEAM.up + ROPE_R, d = BEAM.deep + ROPE_R, y = BEAM.y, z = BEAM.z, p: V3[] = [[0, ROPE_Y, z + 0.4], [0, ROPE_Y, z + 0.16], [0, ROPE_Y + 0.004, z + 0.07]]; let x = 0;
  for (let k = 0; k < 2; k++) for (const [a, b] of [[h, d * 0.72], [h, -d * 0.72], [0, -d], [-h, -d * 0.72], [-h, d * 0.72], [0, d]]) { if (k === 1 && a === 0 && b > 0) break; p.push([x, y + a, z + b]); x -= 0.0052; }
  p.push([x * 0.9, y - h * 0.9, z + 0.055]); const r = 2 * ROPE_R;
  for (let i = 0; i <= 16; i++) { const a = -2.3 + (i / 16) * 4 * Math.PI; p.push([r * Math.cos(a) * 1.02, ROPE_Y + r * Math.sin(a) * 1.02, z + 0.085 + (i / 16) * 0.055]); }
  p.push([-0.036, ROPE_Y - 0.024, z + 0.146], [-0.046, ROPE_Y - 0.075, z + 0.15], [-0.05, ROPE_Y - 0.15, z + 0.142], [-0.043, ROPE_Y - 0.19, z + 0.146]); return p;
}

export interface Gear { group: THREE.Group; /** Rope and hitch, in the car's frame. */ pull: THREE.Group; set(car: number, drum: number, crank: number): void }
const LENGTH = 11, PITCH = 0.0265;
/** Wheel with teeth, round x, `n` teeth on radius r. */
function toothed(n: number, r: number, deep: number, spokes: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), m = (2 * r) / n; for (let i = 0; i < n; i++) for (const [q, d] of [[-0.27, -1.1], [-0.15, 0.9], [0.15, 0.9], [0.27, -1.1]]) { const a = ((i + q) / n) * 2 * Math.PI, R = r + d * m; if (i || q > -0.27) s.lineTo(R * Math.cos(a), R * Math.sin(a)); else s.moveTo(R * Math.cos(a), R * Math.sin(a)); } s.closePath();
  if (spokes) for (let i = 0; i < spokes; i++) { const h = new THREE.Path(), a0 = (i / spokes) * 2 * Math.PI + 0.16, a1 = ((i + 1) / spokes) * 2 * Math.PI - 0.16, i0 = 0.075, o0 = r - 0.045; h.moveTo(i0 * Math.cos((a0 + a1) / 2), i0 * Math.sin((a0 + a1) / 2)); h.lineTo(o0 * Math.cos(a0), o0 * Math.sin(a0)); h.absarc(0, 0, o0, a0, a1, false); h.closePath(); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -deep / 2); g.rotateY(Math.PI / 2); g.rotateX(-Math.PI / 2) ; return g; // axis x, angle 0 = up, growing towards +z
}
export async function gear(url: (p: string) => string): Promise<Gear> {
  const from = (p: string): string => url(`stage/magneto/${p}`), own = async (n: string, c: [number, number, number], metal?: number, rough?: number): Promise<THREE.MeshStandardNodeMaterial> => { const m = (await material(from, n)).clone() as THREE.MeshStandardNodeMaterial; m.color.setRGB(...c); if (metal !== undefined) m.metalness = metal; if (rough !== undefined) m.roughness = rough; m.shadowSide = THREE.DoubleSide; return m; };
  const [wood, oiled, iron, steel] = await Promise.all([own("mat.wood_raw", [0.3, 0.38, 0.5]), own("mat.wood_oiled", [0.3, 0.45, 0.66]), own("mat.cast_iron", [1.5, 1.45, 1.35], 0.4), own("mat.steel_rolled", [1.7, 1.65, 1.55], 0.6)]);
  const group = new THREE.Group(); group.name = "windlass and rope"; const at = new THREE.Group(); at.position.set(LINE, 0, DRUM); group.add(at);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, o: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; o.add(k); return k; };
  /** A timber: its grain along its longest side, its picture in metres and nowhere the same. */
  let seed = 0; const beam = (lx: number, ly: number, lz: number, x: number, y: number, z: number, tilt = 0, m: THREE.Material = wood): void => { const g = new THREE.BoxGeometry(lx, ly, lz), P = g.getAttribute("position"), n = g.getAttribute("normal"), u = g.getAttribute("uv"), L = Math.max(lx, ly, lz); seed += 0.371; for (let i = 0; i < u.count; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)], a = L === lx ? 0 : L === ly ? 1 : 2, w = [0, 1, 2].filter((k) => k !== a), f = Math.abs([n.getX(i), n.getY(i), n.getZ(i)][w[0]]) > 0.5 ? w[1] : w[0]; u.setXY(i, q[a] + seed, q[f] + seed * 1.7); } add(g, m, at, x, y, z).rotation.x = tilt; };
  const rod = (r: number, l: number, m: THREE.Material, o: THREE.Object3D, x: number, y = 0, z = 0, sides = 20): THREE.Mesh => { const g = new THREE.CylinderGeometry(r, r, l, sides); g.rotateZ(Math.PI / 2); return add(g, m, o, x, y, z); };
  const top = SHAFT + CRANK.up, back = -CRANK.back;
  /** A flat iron bar from one point of a side frame to another. */
  const bar = (x: number, y0: number, z0: number, y1: number, z1: number, w = 0.05, t = 0.022): void => { const l = Math.hypot(y1 - y0, z1 - z0), g = new THREE.BoxGeometry(t, l, w), k = add(g, iron, at, x, (y0 + y1) / 2, (z0 + z1) / 2); k.rotation.x = Math.atan2(z1 - z0, y1 - y0); };
  const bolt = (x: number, y: number, z: number): void => { add(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 6), steel, at, x, y, z); };
  for (const x of [-0.31, 0.31]) {
    beam(0.12, 0.1, 1.3, x, 0.05, 0); bar(x, 0.1, -0.42, top, back - 0.03); bar(x, 0.1, 0.42, top, back + 0.03); bar(x, SHAFT - 0.06, -0.28, SHAFT - 0.06, 0.28); bar(x, 0.111, -0.5, 0.111, 0.5, 0.022, 0.09);
    for (const [y, z] of [[SHAFT, 0], [top, back]]) { rod(0.046, 0.075, iron, at, x, y, z, 28); add(new THREE.BoxGeometry(0.06, 0.06, 0.13), iron, at, x, y - 0.035, z); } for (const z of [-0.46, 0.46, -0.36, 0.36]) bolt(x + (Math.abs(z) > 0.4 ? 0 : 0.028), 0.13, z);
  }
  for (const z of [-0.42, 0.42]) rod(0.012, 0.66, steel, at, 0, 0.17, z); rod(0.012, 0.66, steel, at, 0, SHAFT - 0.06, -0.26); for (const z of [-0.58, 0.58]) beam(0.76, 0.05, 0.12, 0, 0.125, z);
  // the drum, with what is wound on it; then the crank with its pinion
  const drum = new THREE.Group(), coil = new THREE.Group(), crank = new THREE.Group(); drum.position.y = SHAFT; crank.position.set(0, top, back); at.add(drum, crank); drum.add(coil);
  rod(BARREL, 0.5, oiled, drum, 0, 0, 0, 40); rod(0.02, 0.86, steel, drum, 0.03); for (const x of [-0.245, 0.245]) rod(0.168, 0.012, iron, drum, x, 0, 0, 48);
  const c = Math.hypot(CRANK.up, CRANK.back), a0 = Math.atan2(back, CRANK.up), big = (c * CRANK.wheel) / (CRANK.wheel + CRANK.pinion), wheel = add(toothed(CRANK.wheel, big, 0.036, 6), iron, drum, 0.4); wheel.rotation.x = a0; rod(0.045, 0.06, iron, drum, 0.4);
  const pin = add(toothed(CRANK.pinion, c - big, 0.044, 0), iron, crank, 0.4); pin.rotation.x = a0 + Math.PI + Math.PI / CRANK.pinion; rod(0.017, 0.92, steel, crank, 0.08); rod(0.032, 0.05, iron, crank, CRANK.side);
  add(new THREE.BoxGeometry(0.014, CRANK.arm + 0.05, 0.036), steel, crank, CRANK.side, CRANK.arm / 2, 0); rod(0.009, CRANK.grip + 0.02, steel, crank, CRANK.side + CRANK.grip / 2, CRANK.arm); const grip = rod(0.0165, CRANK.grip - 0.05, oiled, crank, CRANK.side + CRANK.grip / 2 + 0.01, CRANK.arm, 0, 16); grip.name = "grip";
  // on the drum: phi is the way round from where the rope comes in; what is not wound yet is not shown
  const turned = uniform(0), F: number[] = [], pts: THREE.Vector3[] = []; for (let f = -46; f <= 26; f += 0.07) { F.push(f); pts.push(new THREE.Vector3((PITCH * f) / (2 * Math.PI), -WOUND * Math.cos(f), -WOUND * Math.sin(f))); }
  const phi = attribute("along", "float"), rolled = add(laid(pts, ROPE_R, 6, (i) => F[i]), manila(phi.greaterThan(turned.negate())), coil); rolled.name = "coil"; rolled.frustumCulled = false;
  // from the axle to the drum
  const pull = new THREE.Group(); pull.rotation.y = Math.PI; group.add(pull); const straight = add(laid(Array.from({ length: Math.ceil(LENGTH / 0.011) }, (_, i) => new THREE.Vector3(0, ROPE_Y, AXLE + 0.39 + i * 0.011)), ROPE_R), manila(positionWorld.z.greaterThan(DRUM)), pull); straight.frustumCulled = false; straight.name = "straight"; add(laid(line(hitch(), 0.0065), ROPE_R), manila(), pull).name = "hitch";
  return { group, pull, set(car, d, k) { pull.position.set(LINE, 0, car); drum.rotation.x = d; crank.rotation.x = k; turned.value = d; coil.position.x = (PITCH * d) / (2 * Math.PI); } };
}
