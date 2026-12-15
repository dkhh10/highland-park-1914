// Crowd r22: the per-man stance variation of the near men (world/src/stanceVary.ts).
import { describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import { applyStance, STANCE_PARENT, STANCE_VARY, stanceParams, type Pose } from "../src/stanceVary";

// A rough worker at the bench in the glTF model frame (+X left, +Y up, +Z forward): bent forward, elbows out, hands
// on the work 0.4 m in front; joints only (rotations identity except where set).
function pose(): Pose {
  const J: Record<string, [number, number, number]> = {
    root: [0, 0, 0], hips: [0, 0.95, 0], spine: [0, 1.02, 0.01], spine1: [0, 1.12, 0.04], chest: [0, 1.24, 0.09], neck: [0, 1.42, 0.16], head: [0, 1.5, 0.2], prop: [0, 0, 0],
    clavicle_L: [0.03, 1.38, 0.14], upperarm_L: [0.17, 1.37, 0.14], forearm_L: [0.3, 1.15, 0.2], hand_L: [0.12, 0.98, 0.38], fingers_L: [0.1, 0.96, 0.44], fingers2_L: [0.09, 0.95, 0.47], thumb_L: [0.1, 0.98, 0.41],
    clavicle_R: [-0.03, 1.38, 0.14], upperarm_R: [-0.17, 1.37, 0.14], forearm_R: [-0.3, 1.15, 0.2], hand_R: [-0.12, 0.98, 0.38], fingers_R: [-0.1, 0.96, 0.44], fingers2_R: [-0.09, 0.95, 0.47], thumb_R: [-0.1, 0.98, 0.41],
    thigh_L: [0.09, 0.92, 0], shin_L: [0.1, 0.5, 0.06], foot_L: [0.1, 0.08, 0], toe_L: [0.1, 0.02, 0.14],
    thigh_R: [-0.09, 0.92, 0], shin_R: [-0.1, 0.5, 0.06], foot_R: [-0.1, 0.08, 0], toe_R: [-0.1, 0.02, 0.14],
  };
  const P: Pose = {};
  for (const n of Object.keys(STANCE_PARENT)) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3 * (n.length % 3), 0.2 * (n.length % 2), 0.1));
    P[n] = new THREE.Matrix4().compose(new THREE.Vector3(...J[n]), q, new THREE.Vector3(1, 1, 1));
  }
  return P;
}
const pos = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m);
// the head (and its children) turned about the vertical through the neck joint
function turnLocal(P: Pose, deg: number): void {
  const p = pos(P.neck);
  const M = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationY((deg * Math.PI) / 180)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  for (const n of ["neck", "head"]) P[n].premultiply(M);
}
const ids = Array.from({ length: 60 }, (_, i) => `w${i + 1}`);

describe("stance variation", () => {
  it("is seeded per man and within its ranges", () => {
    for (const id of ids) {
      const p = stanceParams(id);
      expect(p).toEqual(stanceParams(id));
      expect(Math.abs(p.spine[0])).toBeLessThanOrEqual(STANCE_VARY.spine.flex);
      expect(Math.abs(p.head[0])).toBeLessThanOrEqual(STANCE_VARY.head.yaw);
      expect(p.width >= STANCE_VARY.legs.widthLo && p.width <= STANCE_VARY.legs.widthHi).toBe(true);
      for (const t of p.toe) expect(t >= STANCE_VARY.legs.toeMin && t <= STANCE_VARY.legs.toeMax).toBe(true);
      for (const t of p.tuck) expect(t >= STANCE_VARY.tuck.min && t <= STANCE_VARY.tuck.max).toBe(true);
    }
    expect(new Set(ids.map((id) => stanceParams(id).head[0].toFixed(3))).size).toBeGreaterThan(50);
  });
  it("keeps both hands (position and rotation) and the prop, moves the head, keeps the bones' lengths", () => {
    for (const id of ids) {
      const P0 = pose();
      const P = pose();
      applyStance(P, stanceParams(id));
      for (const n of ["hand_L", "hand_R", "fingers_L", "fingers2_R", "thumb_L", "prop"]) {
        expect(pos(P[n]).distanceTo(pos(P0[n]))).toBeLessThan(1e-6);
        const r0 = new THREE.Matrix4().extractRotation(P0[n]).elements, r1 = new THREE.Matrix4().extractRotation(P[n]).elements;
        for (let k = 0; k < 16; k++) expect(Math.abs(r0[k] - r1[k])).toBeLessThan(1e-6);
      }
      for (const [c, p] of Object.entries(STANCE_PARENT)) {
        if (!p || c === "prop") continue;
        expect(Math.abs(pos(P[c]).distanceTo(pos(P[p])) - pos(P0[c]).distanceTo(pos(P0[p])))).toBeLessThan(1e-6);
      }
      // the feet stay near the floor (the leg's turn about the hip)
      for (const f of ["foot_L", "foot_R"]) expect(Math.abs(pos(P[f]).y - pos(P0[f]).y)).toBeLessThan(0.004);
    }
    const moved = ids.map((id) => { const P = pose(); applyStance(P, stanceParams(id)); return pos(P.head).distanceTo(pos(pose().head)); });
    expect(Math.max(...moved)).toBeGreaterThan(0.01);
  });
  it("never turns the gaze more than GAZE.maxOff away from the hands' work point (crowd r23)", () => {
    const lev = (v: THREE.Vector3) => new THREE.Vector3(v.x, 0, v.z);
    const err = (P: Pose) => {
      const g = lev(new THREE.Vector3(0, 1, 0).applyMatrix4(new THREE.Matrix4().extractRotation(P.head)));
      const w = lev(pos(P.hand_L).add(pos(P.hand_R)).multiplyScalar(0.5).sub(pos(P.neck)));
      return (g.angleTo(w) * 180) / Math.PI;
    };
    // the head's yaw alone (trunk, nod, tilt, pelvis and legs still): the clip's own gaze error e0, then the yaw may
    // only bring it to within maxOff, or by the full yaw range toward the work when e0 is larger
    for (const turnHead of [-8, -5, -2, 0, 2, 5, 8]) for (const headYaw of [-40, -15, 0, 15, 40]) {
      const P0 = pose();
      turnLocal(P0, headYaw);
      const e0 = err(P0);
      const P = pose();
      turnLocal(P, headYaw);
      applyStance(P, { spine: [0, 0, 0], head: [turnHead, 0, 0], width: 0, toe: [0, 0], stagger: 0, tuck: [0, 0] });
      expect(err(P)).toBeLessThanOrEqual(Math.max(STANCE_VARY.gaze.maxOff, e0 - STANCE_VARY.head.yaw) + 1e-6);
    }
  });
  it("tucks the elbows toward the midline on average", () => {
    let d = 0;
    for (const id of ids) {
      const P = pose();
      const P0 = pose();
      applyStance(P, stanceParams(id));
      d += Math.abs(pos(P.forearm_L).x) - Math.abs(pos(P0.forearm_L).x) + Math.abs(pos(P.forearm_R).x) - Math.abs(pos(P0.forearm_R).x);
    }
    expect(d / ids.length).toBeLessThan(0);
  });
});
