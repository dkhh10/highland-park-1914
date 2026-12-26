// The place of a held part as the man sees it: twelve numbers, rows of the matrix from the part's own space to his (x to his left, y up, z ahead).
import * as THREE from "three/webgpu";
import type { Held } from "../world/stage/handling";
export function poseIn(h: Held, man: { x: number; y?: number; z: number; heading: number }): number[] {
  const m = h.m ? h.m.clone() : new THREE.Matrix4().makeRotationY(h.yaw).setPosition(h.x, h.y, h.z), v = new THREE.Matrix4().makeRotationY(-man.heading).multiply(new THREE.Matrix4().makeTranslation(-man.x, -(man.y ?? 0), -man.z)), e = v.multiply(m).elements;
  return [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => Math.round(e[c * 4 + r] * 1e5) / 1e5));
}
