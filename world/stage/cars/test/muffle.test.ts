// The muffler in one man's hands, in both years (F136, F146): it lies where it is drawn, both palms are on it from there to the car, and it never leaps.
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { CarPose } from "../../contract";
import { B, KIT_AT, local, NORTH, ZONES } from "../../core/plan";
import { holding } from "../../handling";
import { atPile, atStand, lyingMuffler, MUFFLER_STEPS, pieceOf, piled, PILE_X, PUTS, SLOT, TAKES } from "../../muffle";
import { Loads } from "../plant";
import { Skin } from "./contact";
import { parts } from "./parts";

const car = (x: number, z: number): CarPose => ({ id: 1, x, y: 0, z, heading: NORTH, stage: "dash", rolled: 0 }) as unknown as CarPose;
const mid = (ZONES[19].startM + ZONES[19].endM) / 2, loads = new Loads(parts as never), ends = [[-0.183, 0.545, -1.2], [-0.183, 0.557, 0.3]].map((q) => new THREE.Vector3(...q));
const far = (a: THREE.Matrix4, b: THREE.Matrix4): number => Math.max(...ends.map((p) => p.clone().applyMatrix4(a).distanceTo(p.clone().applyMatrix4(b))));
describe("the muffler in his hands", () => {
  it("lies where it is drawn, on the floor of 1913 and in the pile of 1914", () => {
    const c = car(3, -7), [x, z] = local(3, -7, NORTH, KIT_AT.muffler[0], KIT_AT.muffler[1]);
    expect(far(loads.unit("muffler", 0, "kit")[0][1].clone().premultiply(new THREE.Matrix4().makeRotationY(NORTH + KIT_AT.muffler[2]).setPosition(x, 0, z)), lyingMuffler(c))).toBeLessThan(0.01);
    for (const line of [2, 3]) for (const l of [0, 1, 2]) expect(far(loads.unit("muffler", pieceOf(l), "floor")[0][1].clone().premultiply(new THREE.Matrix4().makeRotationY(NORTH).setPosition(PILE_X(line)!, 0, B.southZ - mid)), piled(line, l)), `${line} ${l}`).toBeLessThan(0.01);
  });
  for (const [name, slot, line] of [["1913", 0, 0], ["1914 line 2", SLOT(2), 2], ["1914 line 2, bottom", SLOT(0), 2], ["1914 line 3", SLOT(1), 3]] as const) it(`both palms are on it all the way: ${name}`, () => {
    const c = line ? { ...car(B.lineX[line - 1], B.southZ - mid), y: 0.33 } : car(3, -7), skin = new Skin(parts.get("muffler")!.lods[0]), p = new THREE.Vector3(), old: THREE.Vector3[] = []; let off = 0, step = 0, low = 9, at = "";
    const take = line ? atPile(line) : atStand(c, TAKES, true), put = atStand(c, PUTS);
    for (const phase of ["reach", "grip", "lift", "move", "seat", "release"] as const) for (let t = 0; t < MUFFLER_STEPS[phase]; t += 1 / 30) {
      const u = t / MUFFLER_STEPS[phase], k = phase === "move" ? Math.min(1, u * 1.3) : phase === "seat" || phase === "release" ? 1 : 0, man = { x: take.x + (put.x - take.x) * k, z: take.z + (put.z - take.z) * k, heading: take.heading + (put.heading - take.heading) * k };
      const h = holding({ part: "muffler", at: "kit", slot, phase, u }, man, c), inv = h.m!.clone().invert();
      ends.forEach((e, i) => { p.copy(e).applyMatrix4(h.m!); if (old[i] && phase !== "move" /* there his own turn says how fast (agent.ts) */) { const v = p.distanceTo(old[i]); if (v > step) [step, at] = [v, `${phase} ${u.toFixed(2)}`]; } (old[i] ??= new THREE.Vector3()).copy(p); low = Math.min(low, p.y); });
      if (phase !== "reach" && phase !== "release") for (const q of [h.left!, h.right!]) { expect(q.w).toBeGreaterThan(0.99); const g = skin.gap(p.set(...q.p).applyMatrix4(inv)); if (g > off) { off = g; } }
    }
    console.log(name, "off", off.toFixed(4), "fastest", (step * 30).toFixed(2), at, "lowest", low.toFixed(3));
    expect(off).toBeLessThan(0.015); expect(step * 30).toBeLessThan(2.2); expect(low).toBeGreaterThan(0.02);
  });
});
