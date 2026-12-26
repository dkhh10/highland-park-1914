// The dash of 1913 in the kit is where kit.ts says it lies, else it would jump into the man's hands; his palms are on it (F88).
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { CarPose } from "../../contract";
import { local, NORTH, KIT_AT } from "../../core/plan";
import { FETCH } from "../../fetch";
import { holding } from "../../handling";
import { atKit, KIT_STEPS, lying, PUTS, TAKES } from "../../kit";
import { Skin } from "./contact";
import { parts } from "./parts";
import { Loads } from "../plant";

const car = { id: 1, x: 3, y: 0, z: -7, heading: NORTH, stage: "wheels", rolled: 0 } as unknown as CarPose;
describe("the dash of 1913 from the kit", () => {
  it("lies where it is drawn", () => {
    const [x, z] = local(car.x, car.z, car.heading, KIT_AT.dash[0], KIT_AT.dash[1]), m = new Loads(parts as never).unit("dash", 0, "kit").find(([n]) => n === "dash")![1].clone().premultiply(new THREE.Matrix4().makeRotationY(car.heading + KIT_AT.dash[2]).setPosition(x, 0, z)), l = lying(car), M = FETCH.dash.mid;
    let far = 0; for (const [i, j] of [[-0.35, -0.3], [0.35, -0.3], [0.35, 0.22], [-0.35, 0.22]]) { const p = new THREE.Vector3(M[0] + i, M[1] + j, M[2]); far = Math.max(far, p.clone().applyMatrix4(m).distanceTo(p.applyMatrix4(l))); } expect(far).toBeLessThan(0.01);
  });
  it("is held by both palms from the floor to the car, and never moves by more than a walk", () => {
    const skin = new Skin(parts.get("dash")!.lods[0]), p = new THREE.Vector3(), old = new THREE.Vector3(), c = new THREE.Vector3(...FETCH.dash.mid); let off = 0, step = 0;
    for (const [phases, at] of [[["grip", "lift"], TAKES], [["seat"], PUTS]] as const) { const man = atKit(car, at); old.set(0, -9, 0);
      for (const phase of phases) for (let t = 0; t < KIT_STEPS[phase]; t += 1 / 30) { const h = holding({ part: "dash", at: "kit", phase, u: t / KIT_STEPS[phase] }, man, car), inv = h.m!.clone().invert(); p.copy(c).applyMatrix4(h.m!); if (old.y > -1) step = Math.max(step, p.distanceTo(old)); old.copy(p);
        for (const q of [h.left!, h.right!]) { expect(q.w).toBeGreaterThan(0.99); off = Math.max(off, skin.gap(p.set(...q.p).applyMatrix4(inv))); } } }
    expect(off).toBeLessThan(0.01); expect(step * 30).toBeLessThan(1.4);
  });
});
