// What stands outside the glass: sky, John R Street, the yard behind it. Unlit, its light is in its colours.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { Year } from "../contract";
import type { HallLayout } from "./constants";
import { skyRadiance, uLight } from "./sky";
const { positionWorld, cameraPosition, vec3 } = TSL as any;

export interface Exterior { group: THREE.Group; draws: number; tris: number; setYear(y: Year): void }

export function buildExterior(l: HallLayout): Exterior {
  const group = new THREE.Group(); group.name = "hall_exterior";
  const sky = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  sky.colorNode = skyRadiance(positionWorld.sub(cameraPosition).normalize()).mul(uLight);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), sky);
  dome.position.set(l.x[1], 0, -(l.y[0] + l.y[1]) / 2); dome.renderOrder = -10; dome.frustumCulled = false;
  const g = new THREE.MeshBasicNodeMaterial(); g.colorNode = vec3(0.42, 0.39, 0.34).mul(uLight);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 700), g); ground.rotation.x = -Math.PI / 2; ground.position.set(l.x[1] + 200.4, -0.06, -(l.y[0] + l.y[1]) / 2);
  group.add(dome, ground);
  return { group, draws: 2, tris: 2300, setYear() {} };
}
