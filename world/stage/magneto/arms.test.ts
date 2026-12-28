// The arms of the men with a tool (D415): real joints, outside their own trunks, clear of heads, wheels and tools at every moment. Measured on the bones
// the picture is drawn from, over whole operations with fetching and laying down. ARMS_LOG=<file> writes the worst value of every man.
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { beforeAll, describe, expect, it } from "vitest";
import { loadScenarioFiles } from "../../../sim/node/files";
import { Crowd } from "../men/crowd";
import { looksFor } from "../men/looks";
import { ARM_BONES, ARMS } from "../men/palm";
import { Crew } from "./crew";
import { add, cross, dot, len, mix, mul, mv, sub, unit, WHEEL, type Side, type V } from "./hand";
import { SHOWN, Shop } from "./jobs";
import { JOINTS } from "./joints";
import { BRACE, DRIVER, FIRST, MEN, PLAN, SECONDS, type State } from "./plan";
import { ends } from "./stations";
import { record } from "./timeline";
import { unpack } from "./tracks";

const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), DEG = 180 / Math.PI;
let crowd: Crowd; beforeAll(async () => { const real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch; crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 620, 1); globalThis.fetch = real; }, 60000);

/** Trunk with clothes in the axes of the chest at rest (m), read off the outfits; the same numbers for every state of the code. */
const outside = (c: V): number => (Math.hypot(c[0] / 0.185, (c[2] - 0.045) / 0.145) - 1) * 0.165;
/** Least distance (m) between two stretches. */
function apart(a: V, b: V, c: V, d: V): number { let m = Infinity; for (let i = 0; i <= 12; i++) { const p = mix(a, b, i / 12), n = sub(d, c), k = Math.max(0, Math.min(1, dot(sub(p, c), n) / (dot(n, n) || 1))); m = Math.min(m, len(sub(p, add(c, n, k)))); } return m; }

/** [name, limit, "most" or "least"] */
const LIMITS = {
  elbow: [130, 1], wrist: [72, 1], raised: [110, 1], across: [125, 1], behind: [-65, -1], twist: [80, 1], "elbow to trunk": [0.02, -1], "upper arm to trunk": [0, -1], "forearm to trunk": [0, -1],
  "tool to head": [0.17, -1], "hand to head": [0.2, -1], "forearm over wheels": [0.03, -1], "tool to forearm": [0.03, -1],
} as const;
type Name = keyof typeof LIMITS;

describe.each([["A", "seven men", 7.6, 31.4], ["B", "seven men", 23, 45], ["A", "whole line", 24, 34], ["B", "whole line", 121, 146]] as const)("arms at the tool, state %s, %s", (state: State, which, from, to) => {
  const q = loadScenarioFiles(`magneto_${state}`), all = which === "whole line", track = all ? ends(unpack(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../assets/stage/magneto/track_${state}.json`), "utf8")))) : record(state, q.scenario, q.tables, FIRST[state], MEN, SECONDS), shop = new Shop(state, track), P = PLAN[state], men = shop.jobs.map((j, k) => (j.tool ? k : -1)).filter((k) => k >= 0);
  const worst: Record<number, Partial<Record<Name, [number, number, string]>>> = {}, still: string[] = [];
  it("is measured", () => {
    const crew = new Crew(crowd, shop, state), D = crowd.data;
    for (let t: number = from; t < to; t += all ? 0.1 : 1 / 15) {
      crew.pose(t, { x: 0, z: 0 });
      for (const k of men) {
        const { rows, body, solved } = crew.men[k], f = shop.facing(k), J = JOINTS[body], w = (worst[k] ??= {}), note = (n: Name, v: number, s = ""): void => { const m = w[n]; if (!m || (LIMITS[n][1] > 0 ? v > m[0] : v < m[0])) w[n] = [v, t, s]; };
        const at = (b: number, v: readonly number[]): V => { const o = rows + b * 12, p = [0, 4, 8].map((r) => D[o + r] * v[0] + D[o + r + 1] * v[1] + D[o + r + 2] * v[2] + D[o + r + 3]); return [p[0] * -f, p[1], p[2] * -f]; };
        const O = at(4, [0, 0, 0]), X = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => sub(at(4, e), O)), chest = (p: V): V => { const d = sub(p, O); return [dot(d, X[0]), dot(d, X[1]), dot(d, X[2])]; }, head = at(7, [0, J[7][1] + 0.08, J[7][2] + 0.05]);
        const o = shop.jobs[k].tool!(t), up = mv(o.q, [0, 1, 0]), spec = state === "A" ? BRACE : DRIVER, top = state === "A" ? BRACE.knob : DRIVER.tee, foot = add(o.p, up, -spec.tip), end = add(o.p, up, top), c = Math.cos(o.crank), s1 = Math.sin(o.crank);
        const handle = state === "A" ? [0.066, 0.163].map((y) => add(o.p, mv(o.q, [BRACE.crank * c, y, -BRACE.crank * s1]))) : [0.06, 0.15].map((x) => add(o.p, mv(o.q, [-x, DRIVER.at + DRIVER.crank * s1, -DRIVER.crank * c]))), tee = state === "A" ? [end, end] : [-0.09, 0.09].map((z) => add(end, mv(o.q, [0, 0, z])));
        for (const p of [end, ...handle, ...tee]) note("tool to head", len(sub(p, head)));
        for (const s of ["L", "R"] as const) {
          const B = ARM_BONES[s], A = ARMS[body][s], S = at(B.upper, A.shoulder), E = at(B.upper, A.elbow), W = at(B.hand, A.wrist), sg = s === "L" ? 1 : -1, u = unit(sub(E, S)), g = unit(sub(W, E));
          note("elbow", Math.acos(dot(u, g)) * DEG, s); note("wrist", solved[s].wrist, s);
          const e = chest(E), d = unit(sub(e, chest(S))), raised = Math.acos(-d[1]) * DEG, side = Math.atan2(d[2], d[0] * sg) * DEG; note("raised", raised, s); if (raised > 25) { if (side > 0 || side < -120) note("across", side < 0 ? side + 360 : side, s); else note("behind", side, s); }
          // turn of the upper arm about its own length against the chest, from the rest pose: what wrings the sleeve at the shoulder
          { const a0 = unit(sub([...A.elbow] as V, [...A.shoulder] as V)), side0 = unit(cross(a0, [0, 1, 0])), ob = at(B.upper, [0, 0, 0]), s2 = sub(at(B.upper, side0), ob), a1 = d, s3: V = [dot(s2, X[0]), dot(s2, X[1]), dot(s2, X[2])], ax = cross(a0, a1), l = len(ax), an = Math.atan2(l, dot(a0, a1)), n = l > 1e-6 ? mul(ax, 1 / l) : [1, 0, 0] as V, c1 = Math.cos(an), s4 = Math.sin(an), r = add(add(mul(side0, c1), cross(n, side0), s4), n, dot(n, side0) * (1 - c1)); note("twist", Math.abs(Math.atan2(dot(cross(r, s3), a1), dot(r, s3))) * DEG, s); }
          note("elbow to trunk", outside(e), s); note("upper arm to trunk", outside(chest(mix(S, E, 0.7))), s); note("forearm to trunk", Math.min(outside(chest(mix(E, W, 0.35))), outside(chest(mix(E, W, 0.7))), outside(chest(W))), s); note("hand to head", len(sub(solved[s].tcp, head)), s);
          for (const j of [0, 0.25, 0.5, 0.75]) { const p = mix(E, W, j); for (const unitId of shop.units) { const x = (shop.wheelX(unitId, t) - shop.place(k, t)) * -f; if (!(Math.abs(x - p[0]) < 0.3)) continue; const r = Math.max(0, Math.hypot(p[0] - x, p[2] - P.stand) - WHEEL.r), y = Math.max(0, p[1] - P.rail - WHEEL.magnets); if (p[1] > P.rail - 0.02) note("forearm over wheels", Math.hypot(r, y), s); } }
          const free = mix(E, W, 0.92); [Math.min(apart(E, free, foot, state === "A" ? o.p : end), apart(E, free, state === "A" ? add(o.p, up, 0.2) : foot, end)), apart(E, free, handle[0], handle[1]), apart(E, free, tee[0], tee[1])].forEach((v, i) => note("tool to forearm", v, s + " " + ["shaft", "crank", "head"][i]));
        }
      }
    }
    if (process.env.ARMS_LOG) for (const k of men) appendFileSync(process.env.ARMS_LOG, `${state} ${which} station ${shop.number[k]}: ` + Object.entries(worst[k]).map(([n, v]) => `${n} ${v![0].toFixed(Math.abs(v![0]) > 2 ? 0 : 3)}${v![2]}@${v![1].toFixed(1)}`).join("; ") + "\n");
  }, 300000);
  it.each(Object.keys(LIMITS) as Name[])("%s", (n) => { const [limit, sign] = LIMITS[n], bad = men.flatMap((k) => { const v = worst[k]?.[n]; return v && (v[0] - limit) * sign > 0 ? [`station ${shop.number[k]}: ${v[0].toFixed(3)} ${v[2]} at ${v[1].toFixed(1)} s`] : []; }); expect(bad).toEqual([]); });
  it("no bolt is left out", () => {
    const at13 = shop.number.indexOf(state === "A" ? 13 : 6), left: string[] = []; if (at13 < 0) return;
    for (const o of track.ops[at13]) if (!o.push && o.start > 0) for (let i = 0; i < 16; i++) { const r = shop.bolt(o.unit, i, o.end + 0.1).rise; if (r > 1e-4) left.push(`wheel ${o.unit} bolt ${i}`); }
    expect(left).toEqual([]);
  });
  it("the wheel in work is before its man all the time the room shows", () => {
    const [a, b] = all ? SHOWN[state] : [from, to], off: string[] = []; track.ops.forEach((l, k) => l.forEach((o) => { if (!o.push) for (let t = Math.max(a, o.start + 1); t < Math.min(b, o.end); t += 0.5) { const d = Math.abs(shop.wheelX(o.unit, t) - shop.place(k, t)); if (d > 0.45) { off.push(`station ${shop.number[k]} ${t.toFixed(0)} s ${d.toFixed(2)} m`); break; } } }));
    expect(off).toEqual([]);
  });
  it("whoever has nothing to do for two seconds lets his hands down", () => {
    track.ops.forEach((l, k) => l.forEach((o, i) => { const next = l[i + 1]; if (!next || next.push || next.start - o.end < 2 || next.start > (all ? 160 : SECONDS) || o.end < SHOWN[state][0] * +all) return; const t = (o.end + next.start) / 2 + 0.1; for (const s of ["L", "R"] as Side[]) { const p = shop.aim(k, s, t).p; if (p[1] > 0.88 || p[2] > 0.2) still.push(`station ${shop.number[k]} ${s} at ${t.toFixed(1)} s, ${p[1].toFixed(2)} m high`); } }));
    if (process.env.ARMS_LOG && still.length) appendFileSync(process.env.ARMS_LOG, `${state} ${which} idle: ${still.join("; ")}\n`); expect(still).toEqual([]);
  });
});
