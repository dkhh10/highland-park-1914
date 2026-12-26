// The slings of the hoist of 1914 come off the motor in the men's hands (F91), at whatever cars come next: asked of what is drawn (red on 9e940d52: both slings loose in one picture, no hand nearer than half a metre).
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import type { Look } from "../../core/test/led";
import { contact, Skin, type Picture } from "./contact";
import { parts } from "./parts";

const CARS = 3, /** m: a palm is at it (that a fist closes round a strap 2 cm thick leaves its palm a little beside it). */ AT = 0.05, /** m in a picture: quicker, and it jumps (1.5 m/s). */ JUMP = 0.05;
describe("the slings of 1914", () => {
  it("are taken off the motor by a hand each, and rise out of it", async () => {
    let cars = 0, loose = 0; const wrong: string[] = [], g = parts.get("sling")!.lods[0], S = g.getAttribute("position") as THREE.BufferAttribute, mid = 0.65, ends = [0, 1].map((k) => [...Array(S.count).keys()].filter((i) => S.getZ(i) > mid === !k));
    const now = new THREE.Vector3(), was = new THREE.Vector3(), size = (m: THREE.Matrix4): number => now.setFromMatrixColumn(m, 0).length();
    await contact({ play: (each: (l: Look) => void) => {
      const p = new Plant("1914"); p.seek(900); let t = 0;
      // the man with a hand chain is about to let go of it (the motor is down); looked at until the hoist is well up
      while (cars < CARS && p.t < 2400) {
        const f = p.step(0.1), m = f.men.find((q) => q.handling?.part === "hoist_motor" && q.handling.slot === 1 && q.handling.phase === "seat" && q.handling.u > 0.8); if (!m) continue; cars++; const x = m.x - 3, z = m.z;
        for (let i = 0; i < 270; i++) { const f = p.step(1 / 30); t += 1 / 30; each({ t, shot: cars, year: "1914", at: [x, 1.6, z, -Math.PI / 2, 0], f, clock: 1, lines: false, plant: p.t }); }
      }
    }, look: (P: Picture) => {
      if (P.jump) return;
      for (const [k, s] of P.now) { const o = P.old.get(k); if (s.part !== "sling" || !o || s.c.distanceTo(P.eye) > 8) continue;
        // how far any point of it goes in this picture, over what the line does (3 cm/s)
        let far = 0; for (let i = 0; i < S.count; i += 5) far = Math.max(far, now.fromBufferAttribute(S, i).applyMatrix4(s.m).distanceTo(was.fromBufferAttribute(S, i).applyMatrix4(o.m)));
        if (far > JUMP) wrong.push(`${k} jumps ${(far * 100).toFixed(0)} cm at ${P.t.toFixed(2)} s`);
        if (Math.abs(size(s.m) - size(o.m)) < 1e-5) continue; loose++; // it is being drawn together
        const drawn = g.clone().applyMatrix4(s.m);
        ends.forEach((own, e) => { const c = own.reduce((v, i) => v.add(now.fromBufferAttribute(drawn.getAttribute("position") as THREE.BufferAttribute, i)), new THREE.Vector3()).divideScalar(own.length), skin = new Skin(drawn);
          const near = Math.min(...P.hands.filter((h) => h.p.distanceTo(c) < 0.8).map((h) => skin.gap(h.p))); if (near > AT) wrong.push(`${k} ${e ? "rear" : "front"} loosens at ${P.t.toFixed(2)} s, nearest palm ${(near * 100).toFixed(0)} cm`); });
      }
    } });
    expect(cars).toBe(CARS); expect(loose).toBeGreaterThan(0); expect(wrong).toEqual([]);
  }, 600_000);
});
