// The lines of 1914 have rails on the floor (F159, D287): who goes to the frame stack or carries a frame goes round their south ends.
import { expect, it } from "vitest";
import { B } from "../plan";
import { Plant } from "./helpers";

it("1914: nobody walks through the rails of a line, and a frame is carried round them", () => {
  const p = new Plant("1914"), south = B.southZ - (B.chainEndM - 44 * 2.4384), inside = (x: number, z: number, w: number) => z < south && z > B.southZ && B.lineX.some((X) => Math.abs(x - X) < w); let men = 0, frames = 0, walked = 0; p.seek(100);
  const was = new Map<string, { x: number; z: number }>();
  for (let i = 0; i < 2600; i++) {
    const f = p.step(0.1);
    // seconds in which a man on the floor crosses rails: 10.7 s in 260 s at 371a1b09, and 11.3 s of men with a frame
    for (const m of f.men) { const q = was.get(m.id); was.set(m.id, { x: m.x, z: m.z }); if (!q || m.y > 0.2 || m.speed < 0.3) continue; walked += 0.1; if (inside(m.x, m.z, 0.4) && Math.abs(m.x - q.x) > Math.abs(m.z - q.z)) { if (m.carrying === "frame") frames += 0.1; else men += 0.1; } }
  }
  expect(walked).toBeGreaterThan(500); expect(frames).toBe(0); expect(men).toBeLessThan(3);
}, 170_000);
