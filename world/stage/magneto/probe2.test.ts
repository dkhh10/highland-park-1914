import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { it } from "vitest";
import { Crowd } from "../men/crowd";
import { looksFor } from "../men/looks";
const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
it("shape", async () => {
  globalThis.fetch = (async () => new Response(file)) as typeof fetch; const crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 20, 1);
  const g = (crowd as any).geo[0], P = g.getAttribute("aPos").array, I = g.getAttribute("aWi").array, W = g.getAttribute("aWw").array;
  for (const p of crowd.parts.filter((q) => q.kind === "outfit")) { let s = `${p.name} body ${p.body} k ${p.k} `; for (const y of [0.95, 1.05, 1.15, 1.25, 1.35]) { let x = 0, z0 = 9, z1 = -9; for (let i = p.at.v; i < p.at.v + p.nv; i++) { const Y = (P[i * 4 + 1] / 32767) * p.posR; if (Math.abs(Y - y) > 0.03) continue; let w = 0; for (let j = 0; j < 4; j++) if (I[i * 4 + j] <= 4) w += W[i * 4 + j] / 255; if (w < 0.9) continue; const X = (P[i * 4] / 32767) * p.posR, Z = (P[i * 4 + 2] / 32767) * p.posR; x = Math.max(x, Math.abs(X)); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); } s += ` y${y}: x${x.toFixed(3)} z${z0.toFixed(3)}..${z1.toFixed(3)}`; }
    // arm radius round the upper arm middle
    appendFileSync(process.env.PROBE!, s + "\n"); }
  appendFileSync(process.env.PROBE!, "mats/bones ok\n");
}, 60000);
