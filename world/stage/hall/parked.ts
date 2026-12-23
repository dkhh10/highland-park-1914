// Chassis that wait on John R Street: finished on the lines, driven out through door D, set aside along the far kerb.
// "Faulty chassis go to the Hospital across the street" (S001 p.156); how many stand there and where: estimate.
// The geometry is the cars' own file, already loaded for the hall. Out of doors, so it carries its own daylight.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { readParts } from "../cars/batch";
import { wheelMatrix } from "../cars/car";
import { MATS, type Mat } from "../cars/surface";
import { pooledPosition } from "../core/pool";
import { HALL_ROWS } from "./materials";
import { skyRadiance, uSunDir } from "./sky";
const { attribute, varying, vec3, vec4, float, int, normalWorldGeometry, positionWorld, cameraPosition, max, dot, mix, smoothstep, uniformArray } = TSL as any;

/** Albedo or reflectance, roughness, metalness of what a chassis is made of; anything else counts as black japan. Values as in cars/surface.ts, dusted. */
const LOOK: Partial<Record<Mat, [number, number, number, number, number]>> = {
  iron: [0.075, 0.069, 0.063, 0.6, 0.15], steel: [0.42, 0.405, 0.385, 0.36, 1], scale: [0.12, 0.115, 0.115, 0.5, 0.5], brass: [0.78, 0.55, 0.25, 0.22, 1], aluminium: [0.6, 0.6, 0.59, 0.5, 1],
  tyre: [0.15, 0.134, 0.108, 0.95, 0], varnish: [0.05, 0.0245, 0.0135, 0.25, 0], pine: [0.235, 0.178, 0.122, 0.85, 0], terne: [0.46, 0.455, 0.44, 0.42, 1], asbestos: [0.6, 0.57, 0.51, 0.95, 0],
  copper: [0.8, 0.43, 0.28, 0.35, 1], hose: [0.028, 0.025, 0.022, 0.65, 0], coilbox: [0.062, 0.028, 0.0145, 0.22, 0], leather: [0.13, 0.066, 0.032, 0.65, 0], porcelain: [0.72, 0.7, 0.66, 0.15, 0],
};
const JAPAN: [number, number, number, number, number] = [0.0105, 0.0098, 0.0092, 0.2, 0];
const BODY = ["frame", "brackets", "springs", "front_axle", "rear_axle", "front_guards", "tank", "motor", "dash", "muffler", "pans", "radiator", "tank_fit", "hoses"];
/** Nearer than this (m) a car is drawn with the finer mesh, once the eye is out of doors; through the panes nobody sees the difference. */
const FINE = 24, WALL = 818 * 0.3048;

export interface Parked { group: THREE.Group; tris: number; update(camera: THREE.Camera): void }

/** `at`: plant X, Y (m), height, turn about the upright (rad, 0 = facing south), lean with the street (rad). */
export function buildParked(car: THREE.Object3D, at: number[][], daylit: (alb: any, N: any, ao: any, sun: any, spec: any) => any): Parked | null {
  const parts = readParts(car), group = new THREE.Group(); group.name = "hall_parked";
  if (!at.length || [...BODY, "wheel_f", "wheel_r"].some((k) => !parts.has(k))) return null;
  const whole = (lod: number): THREE.BufferGeometry => {
    const all: THREE.BufferGeometry[] = [], M = new THREE.Matrix4();
    const take = (k: string, l: number) => { const p = parts.get(k)!, s = p.lods[Math.min(l, p.lods.length - 1)], g = new THREE.BufferGeometry(); for (const n of ["position", "normal", "color"]) g.setAttribute(n, s.getAttribute(n).clone()); g.setIndex(s.index!.clone()); return g; };
    for (const k of BODY) all.push(take(k, lod));
    for (let i = 0; i < 4; i++) all.push(take(i < 2 ? "wheel_f" : "wheel_r", lod).applyMatrix4(wheelMatrix(i, i * 1.7, 0, M)));
    return mergeGeometries(all);
  };
  const m = new THREE.MeshBasicNodeMaterial({ name: "hall_parked" }), T = MATS.map((k) => LOOK[k] ?? JAPAN);
  const A = uniformArray(T.map((t) => new THREE.Vector4(t[0], t[1], t[2], t[3])), "vec4"), B = uniformArray(T.map((t) => t[4]), "float");
  const vc = attribute("color", "vec4"), q = varying(vec4(vc.xyz, vc.w.mul(255))), id = int(q.w.add(0.5)), a = A.element(id), metal = B.element(id);
  const N = normalWorldGeometry.normalize(), P = positionWorld, V = cameraPosition.sub(P).normalize(), R = V.negate().reflect(N), ao = q.x.mul(mix(smoothstep(-0.2, 0.35, P.y).mul(0.75).add(0.25), float(1), smoothstep(-0.2, 0.5, N.y))); // the ground takes the light from below
  // road dust on what lies flat and near the wheels
  const dust = smoothstep(0.3, 0.95, N.y).mul(0.30).add(smoothstep(0.8, 0.0, P.y).mul(0.34)).add(q.z.mul(0.12)), alb = mix(a.xyz.mul(q.y.sub(0.5).mul(0.7).add(1)), vec3(0.20, 0.175, 0.145), dust), rough = mix(a.w, float(0.9), dust);
  const F = float(1).sub(max(dot(N, V), 0)).pow(5).mul(rough.oneMinus()).mul(0.9).add(rough.oneMinus().mul(0.045)), f = mix(vec3(F), a.xyz, metal.mul(dust.oneMinus()));
  const seen = mix(skyRadiance(vec3(R.x, R.y.max(0.03), R.z).normalize()), vec3(0.30, 0.25, 0.20), smoothstep(0.12, -0.12, R.y)); // sky above, paving below
  const e = float(2).div(rough.mul(rough).mul(rough).mul(rough).max(0.0016)).sub(2).max(1), sunSpec = vec3(11.7, 9.7, 7.2).mul(max(dot(N, V.add(uSunDir).normalize()), 0).pow(e)).mul(e.add(8).div(25.1).min(5)).mul(max(dot(N, uSunDir), 0));
  m.colorNode = daylit(alb.mul(metal.mul(dust.oneMinus()).oneMinus()), N, ao, ao.mul(0.75).add(0.25), seen.mul(ao.mul(ao)).add(sunSpec).mul(f));
  m.positionNode = pooledPosition(HALL_ROWS);
  const rows = at.map(([x, y, h, turn, lean]) => new THREE.Matrix4().makeRotationY(turn).premultiply(new THREE.Matrix4().makeRotationZ(lean)).setPosition(x, h, -y).transpose().elements.slice(0, 12)); // three rows
  const levels = [2, 3].map((lod) => {
    const g = whole(lod), ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const n of ["position", "normal", "color"]) ig.setAttribute(n, g.getAttribute(n));
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(at.length * 12), 12); buf.setUsage(THREE.DynamicDrawUsage);
    HALL_ROWS.slice(0, 3).forEach((n, i) => ig.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    const box = new THREE.Box3(); for (const [x, y] of at) box.expandByPoint(new THREE.Vector3(x, 0.8, -y)); ig.boundingSphere = box.expandByScalar(2.2).getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(ig, m); mesh.name = `parked.L${lod}`; mesh.renderOrder = 2; group.add(mesh);
    return { mesh, ig, buf, tris: g.index!.count / 3 };
  });
  let key = "";
  return { group, tris: at.length * levels[1].tris + 3 * (levels[0].tris - levels[1].tris),
    update(camera) {
      const p = camera.position, out = p.x > WALL, near = at.map(([x, y]) => (out && Math.hypot(x - p.x, p.y - 0.8, -y - p.z) < FINE ? 1 : 0)), k = near.join("");
      if (k === key) return;
      key = k;
      levels.forEach((l, i) => {
        let n = 0; near.forEach((v, j) => { if (v === 1 - i) (l.buf.array as Float32Array).set(rows[j], 12 * n++); });
        l.ig.instanceCount = n; l.mesh.visible = n > 0; l.buf.needsUpdate = true;
      });
    } };
}
