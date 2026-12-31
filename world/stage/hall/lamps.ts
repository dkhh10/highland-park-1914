// The light in the hanging lamps, for the evening of the story's day (hours.ts). The lamps themselves hang in both years and are part of the kit (kit.py, lamp); by day they are not lit
// (docs/research/air_and_lamps.md). Drawn only while they burn: the bulb, and the white inside of its shade.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uLamp, uLight } from "./sky";
const { attribute } = TSL as any;

/** rows: x, y (plant), height of the block on the soffit, turn, size, length, -, seed, cord (m), as in layout.json. */
export function lampLights(rows: number[][]): THREE.Object3D {
  const lit = (g: THREE.BufferGeometry, v: number): THREE.BufferGeometry => { g.deleteAttribute("uv"); g.setAttribute("lit", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(v), 1)); return g; };
  // brightness as a share of the light the lamp gives: a disc of 0.12 m that sends out all of it; the bulb in it is three times as bright: as far as the picture can show it (estimate)
  const g = mergeGeometries([lit(new THREE.SphereGeometry(0.031, 12, 8).scale(1, 1.6, 1).translate(0, -0.138, 0), 9), lit(new THREE.CylinderGeometry(0.03, 0.166, 0.085, 24, 1, true).translate(0, -0.102, 0), 3)]);
  const m = new THREE.MeshBasicNodeMaterial({ name: "hall_lamplight", side: THREE.DoubleSide }); m.colorNode = uLamp.mul(attribute("lit", "float")).mul(uLight);
  const o = new THREE.InstancedMesh(g, m, rows.length), M = new THREE.Matrix4(); rows.forEach((r, i) => o.setMatrixAt(i, M.makeScale(1, r[5], 1).setPosition(r[0], r[2] - r[8] * r[5], -r[1]))); o.name = "lamplight"; o.frustumCulled = false; o.visible = false; return o;
}
