// World matrices of env instances (plant frame to world), shared by the building, the background
// layer and the lamps; no renderer or DOM dependency (unit tests import it directly).

import * as THREE from "three/webgpu";
import type { Instance } from "./instances";
import { plantRotZToWorldQuat, plantScaleToWorld, plantToWorld } from "./frame";

const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const scl = new THREE.Vector3();

export function instanceMatrix(i: Instance, out = new THREE.Matrix4()): THREE.Matrix4 {
  const p = plantToWorld({ X: i.X, Y: i.Y, Z: i.Z });
  const q = plantRotZToWorldQuat(i.rotZ);
  const s = plantScaleToWorld({ sx: i.sx, sy: i.sy, sz: i.sz });
  return out.compose(pos.set(p.x, p.y, p.z), quat.set(q[0], q[1], q[2], q[3]), scl.set(s[0], s[1], s[2]));
}

const tiltM = new THREE.Matrix4();
const tiltAxis = new THREE.Vector3();
const pivotM = new THREE.Matrix4();

/**
 * A pendant lamp instance as placed, from the set applyLampVariation() returns
 * (world/src/lampVariation.ts; the bake reads the same set): the instance Z already carries the
 * lamp's `dZ` (ft, + up), so it is placed at its Z as given, like build_env.py does, and `dZ` is
 * not added again; `tiltDeg` swings it from vertical about its hanger (the top of the asset's
 * bounding box) around the horizontal local axis at `tiltAzDeg` (0 = local X, 90 = local -Z), and
 * `lit: false` (burnt out, switched off) gives it no glow and no light. Absent fields: as before.
 */
export function lampPlacement(i: Instance, hangerY: number, bulbUpM: number, out = new THREE.Matrix4()): { matrix: THREE.Matrix4; bulb: THREE.Vector3; lit: boolean } {
  instanceMatrix(i, out);
  if (i.tiltDeg) {
    const az = ((i.tiltAzDeg ?? 0) * Math.PI) / 180;
    tiltAxis.set(Math.cos(az), 0, -Math.sin(az));
    tiltM.makeRotationAxis(tiltAxis, (i.tiltDeg * Math.PI) / 180);
    // about the hanger: T(+h) R T(-h), applied in the asset's local frame
    pivotM.makeTranslation(0, hangerY, 0).multiply(tiltM);
    tiltM.makeTranslation(0, -hangerY, 0);
    out.multiply(pivotM).multiply(tiltM);
  }
  return { matrix: out, bulb: new THREE.Vector3(0, bulbUpM, 0).applyMatrix4(out), lit: i.lit !== false };
}
