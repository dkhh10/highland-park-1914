// Nobody is seen from inside (F162): the visitor walks round men, and whoever still comes too near his eye is not drawn.
import * as THREE from "three/webgpu";
import { expect, it } from "vitest";
import { Visitor } from "../controls";
import { headOf, INSIDE, points, tooNear } from "../near";
import { START } from "../plan";
import { OPENING } from "../tour";
import { Plant } from "./helpers";

(globalThis as unknown as { addEventListener: unknown }).addEventListener ??= () => undefined;
it("he walks against men who stand at their work: his eyes do not get into a head", () => {
  let least = 9, met = 0;
  for (const year of ["1913", "1914"] as const) {
    const f = new Plant(year).seek(OPENING[year] + 60), men = f.men.filter((m) => m.x < 246 && Math.abs(headOf(m, year, f.t)[1] - START.eye) < 0.3).slice(0, 60);
    for (const m of men) {
      const v = new Visitor({ addEventListener: () => undefined, style: {} } as unknown as HTMLElement), c = new THREE.PerspectiveCamera(), h = headOf(m, year, f.t); v.enabled = true; v.set(h[0] + 1.5, START.eye, h[2], Math.PI / 2, 0); (v as unknown as { keys: Set<string> }).keys.add("KeyW");
      let near = 9; for (let i = 0; i < 90; i++) { v.update(1 / 30, c, [], points(f, v)); near = Math.min(near, Math.hypot(h[0] - v.x, h[2] - v.z)); } if (near < 1) { met++; least = Math.min(least, near); }
    }
  }
  console.log(`${met} men walked against, nearest ${least.toFixed(2)} m from the middle of the head to the eye`); expect(met).toBeGreaterThan(20); expect(least).toBeGreaterThan(0.45);
});
it("whose head is on his eye is left out, whoever stands beside him is not", () => {
  const f = new Plant("1914").seek(OPENING["1914"]), m = f.men[5], h = headOf(m, "1914", f.t); expect(tooNear(m, f, { x: h[0], y: h[1], z: h[2] })).toBe(true); expect(tooNear(m, f, { x: h[0] + INSIDE + 0.3, y: h[1], z: h[2] })).toBe(false);
});
