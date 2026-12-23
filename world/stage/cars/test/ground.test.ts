// The tyres touch what they stand on: on the hall floor, over the run-out behind the chain and on the street outside door D.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { run } from "../../core/test/helpers";
import { B, FT, HALL } from "../../core/plan";
import { GIVE, HUB_Y, STREET, ground, groupsOf, stand, standOn, wheelMatrix } from "../car";

describe("wheels", () => {
  it("know the street of the hall module", () => {
    const src = readFileSync(resolve(import.meta.dirname, "../../hall/exterior.ts"), "utf8"), m = /const prof: \[number, number\]\[\] = (\[\[.*?\]\]);/.exec(src)!;
    const prof = JSON.parse(m[1]) as [number, number][];
    for (const X of [818.3, 819, 822, 829, 833, 837]) { let i = 1; while (prof[i][0] < X) i++; const [a, p] = prof[i - 1], [b, q] = prof[i]; expect(ground(X * FT, -180)).toBeCloseTo(p + ((q - p) * (X - a)) / (b - a), 4); }
    expect(STREET[0][0]).toBe(prof[0][0]);
  });
  it("touch their ground on the whole way out", () => {
    const on = stand(), W = new THREE.Matrix4(), last = new Map<number, THREE.Vector3>(); let worst = 0, where = "", seen = 0, out = 0, jump = 0, at = "", tilt = 0;
    run("1914", 420, (f) => {
      for (const c of f.cars) {
        const wheels = groupsOf("1914", c.stage, c.fitted).has("wheels"); if (!wheels) continue;
        standOn(c, "1914", true, on);
        const p = new THREE.Vector3().setFromMatrixPosition(on.m), q = last.get(c.id); last.set(c.id, p);
        if (q && Math.abs(p.y - q.y) > jump) { jump = Math.abs(p.y - q.y); at = `s ${(B.southZ - c.z).toFixed(2)} x ${c.x.toFixed(1)}`; }
        tilt = Math.max(tilt, (Math.acos(on.m.elements[5]) * 180) / Math.PI);
        if (!on.on) continue;
        seen++; if (c.x > HALL.maxX + 1) out++;
        for (let i = 0; i < 4; i++) {
          wheelMatrix(i, 0, 0, W, on.lift[i]).premultiply(on.m); const e = W.elements, x = e[12], z = e[14], s = B.southZ - z;
          const g = ground(x, z, "1914"), gap = Math.abs(e[13] - HUB_Y + GIVE - g);
          if (gap > worst && (x < 249.28 || x > 249.4)) // but for the edge of the sill, over which it rolls
             { worst = gap; where = `car ${c.id} wheel ${i} s ${s.toFixed(2)} x ${x.toFixed(2)}`; }
        }
      }
    }, { dtMs: 100, viewMs: 100 });
    console.log(`largest gap ${(worst * 1000).toFixed(2)} mm (${where}); ${seen} places, ${out} outside; largest step of a body ${(jump * 1000).toFixed(1)} mm (${at}); tilt ${tilt.toFixed(2)} deg`);
    expect(out).toBeGreaterThan(50); expect(worst).toBeLessThan(0.0025); expect(jump).toBeLessThan(0.02); expect(tilt).toBeLessThan(5);
  }, 240_000);
});
