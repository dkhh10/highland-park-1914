import { appendFileSync, readFileSync, rmSync } from "node:fs"; const OUTF = process.env.PROBE ?? "/tmp/probe.txt"; rmSync(OUTF, { force: true }); const say = (...a: unknown[]): void => appendFileSync(OUTF, a.join(" ") + "\n");
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { it } from "vitest";
import { loadScenarioFiles } from "../../../sim/node/files";
import { ARM_BONES, ARMS } from "../men/palm";
import { Crowd } from "../men/crowd";
import { looksFor } from "../men/looks";
import { Crew } from "./crew";
import { Shop } from "./jobs";
import { JOINTS } from "./joints";
import { FIRST, MEN, SECONDS } from "./plan";
import { record } from "./timeline";
type V = number[]; const D2 = 57.2958;
const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
it("probe", async () => {
  const real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch; const crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 620, 1); globalThis.fetch = real;
  for (const [state, k, from, to] of [["A", 4, 13.4, 18.4], ["B", 4, 33, 41]] as const) {
    const q = loadScenarioFiles(`magneto_${state}`), track = record(state, q.scenario, q.tables, FIRST[state], MEN, SECONDS), shop = new Shop(state, track), crew = new Crew(crowd, shop, state);
    say(state, "ops", JSON.stringify(track.ops.map((o, i) => [shop.number[i], shop.facing(i), ...o.slice(0, 5).map((x) => `${x.unit}:${x.push ? "p" : ""}${x.start.toFixed(1)}-${x.end.toFixed(1)}`)])));
    for (const c of ["line_low", "line_fit", "line_wrench"]) { const B = crowd.bodies.get("A")!; if (!B.h.clips[c]) continue; crowd.begin(); crowd.put("A", 0, { x: 0, y: 0, z: 0, heading: 0, scale: 1, lx: 0, lz: 0 }, [{ clip: c, phase: 0.2, w: 1 }], null, [[1],[1],[1],[1]] as never, true); const D = crowd.data, J = JOINTS.A, o = (crowd as any).at * crowd.stride * 4; say(c, [0, 1, 2, 3, 4, 5, 7, 9, 10, 12, 33, 34, 36, 13, 14, 15, 37, 38, 39].map((b) => { const r = o + b * 12, v = J[b]; return b + ":" + [0, 4, 8].map((q) => (D[r + q] * v[0] + D[r + q + 1] * v[1] + D[r + q + 2] * v[2] + D[r + q + 3]).toFixed(2)) + "/" + (Math.atan2(D[r + 9], D[r + 5]) * D2).toFixed(0); }).join("  ")); }
    if (state === "A") say(Object.keys(crowd.bodies.get("A")!.h.clips).join(" "));
    const out: string[] = [];
    for (let t: number = from; t < to; t += 0.1) {
      crew.pose(t, { x: 0, z: 0 }); const m = crew.men[k], D = crowd.data, body = m.body, r = (b: number) => m.rows + b * 12, f = shop.facing(k);
      const at = (b: number, v: readonly number[]): V => { const o = r(b), w = [0, 1, 2].map((i) => D[o + i * 4] * v[0] + D[o + i * 4 + 1] * v[1] + D[o + i * 4 + 2] * v[2] + D[o + i * 4 + 3]); return [w[0] * -f, w[1], w[2] * -f]; };
      const inv = (b: number, p: V): V => { const O = at(b, [0, 0, 0]), X = [0, 1, 2].map((i) => { const e = [0, 0, 0]; e[i] = 1; const q2 = at(b, e); return q2.map((x, j) => x - O[j]); }), d = p.map((x, j) => x - O[j]); return X.map((x) => x[0] * d[0] + x[1] * d[1] + x[2] * d[2]); };
      const head = at(7, [0, JOINTS[body][7][1] + 0.05, JOINTS[body][7][2] + 0.1]), tool = shop.jobs[k].tool!(t); let line = `${t.toFixed(1)} p${(m.solved.pitch * D2).toFixed(0)} face ${head.map((x) => x.toFixed(2))} tool ${tool.p.map((x) => x.toFixed(2))} cr ${(tool.crank * D2 % 360).toFixed(0)}`;
      for (const s of ["L", "R"] as const) {
        const A = ARMS[body][s], B = ARM_BONES[s], S = at(B.upper, A.shoulder), E = at(B.upper, A.elbow), W = at(B.hand, A.wrist), sg = s === "L" ? 1 : -1;
        const u = E.map((x, i) => x - S[i]), g = W.map((x, i) => x - E[i]), n = (v: V) => Math.hypot(...v), dt = (a: V, b: V) => a.reduce((z, x, i) => z + x * b[i], 0), flex = Math.acos(dt(u, g) / n(u) / n(g)) * D2;
        const c = inv(4, E).map((x, i) => x - inv(4, S)[i]), l = n(c), up = Math.acos(-c[1] / l) * D2, az = Math.atan2(c[2], c[0] * sg) * D2, el = inv(4, E);
        line += ` | ${s} flex ${flex.toFixed(0)} up ${up.toFixed(0)} az ${az.toFixed(0)} elbowInChest ${[el[0] * sg, el[1], el[2]].map((x) => x.toFixed(2))} sh ${S.map((x) => x.toFixed(2))} W ${W.map((x) => x.toFixed(2))} |SW| ${n(W.map((x, i) => x - S[i])).toFixed(2)} wr ${m.solved[s].wrist.toFixed(0)}`;
      }
      out.push(line);
    }
    say(out.join("\n"));
  }
}, 200000);
