// Men of the crowd file (assets/stage/men/crowd.bin), each frozen in one moment of one clip, as plain triangles for Blender (world/blender/stage/gate/men.py).
//   npx tsx tools/gate/pose.ts      writes build/gate/pose/<name>.json + .bin
//   npx tsx tools/gate/pose.ts --near    the men before the eye (near.json) at their finest, with an expression and the ways of lids, eyes and mouth: build/gate/pose_near
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { MeshoptDecoder as M } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { ARM_BONES, ARMS, NECK } from "../../world/stage/men/palm";
import type { CrowdHeader } from "../../world/stage/men/crowd";
/** Who is made: outfit and head of the crowd, clip and moment (0..1), finest level used for clothes and head. */
export const MEN: { name: string; outfit: string; head: string; clip: string; at: number; /** Hands go down into the pockets of the coat. */ arms?: string; /** Weights of the face at rest (crewheads.py MOVES). */ face?: Record<string, number> }[] = JSON.parse(readFileSync(resolve(import.meta.dirname, process.argv.includes("--near") ? "near.json" : "men.json"), "utf8"));
const NEAR = process.argv.includes("--near");
/** The rail of the gate (place.ts): how far before the middle of a man, and its upper side (m). */ const RAIL = { z: 0.36, y: 1.265 };
/** What the face of a near man does by itself: he shuts his eyes, looks to his left, looks down, screws up his face against the cold (weights of MOVES). */ const WAYS: Record<string, number>[] = [{ 0: 1.02 }, { 1: 1 }, { 2: 1 }, { 5: 0.6, 3: 0.45, 7: 0.9 }];
const REPO = resolve(import.meta.dirname, "../.."), OUT = resolve(REPO, NEAR ? "build/gate/pose_near" : "build/gate/pose"); mkdirSync(OUT, { recursive: true });
const file = readFileSync(resolve(REPO, "assets/stage/men/crowd.bin")), n = file.readUInt32LE(0), h = JSON.parse(file.subarray(4, 4 + n).toString()) as CrowdHeader, dir = new Map(h.blocks.map((b) => [b[0], b])); await M.ready;
const block = (name: string): Uint8Array => { const [, o, len, count, stride, kind] = dir.get(name)!, out = new Uint8Array(count * stride); (M as any).decodeGltfBuffer(out, count, stride, new Uint8Array(file.subarray(4 + n + o, 4 + n + o + len)), kind); return out; };
const rowsOf = new Map<string, Int16Array>();
const rows = (body: string): Int16Array => { let r = rowsOf.get(body); if (r) return r; const b = h.bodies.find((x) => x.name === body)!, out = new Uint8Array(b.frames * b.stride); for (let c = 0, at = 0; at < b.stride; c++) { const p = block(`${body}.rows.${c}`), w = dir.get(`${body}.rows.${c}`)![4]; for (let i = 0; i < b.frames; i++) out.set(p.subarray(i * w, (i + 1) * w), i * b.stride + at); at += w; } rowsOf.set(body, (r = new Int16Array(out.buffer))); return r; };
/** 3 x 4 matrices of all bones in one frame of a body. */
function bones(body: string, clip: string, at: number): Float64Array {
  const b = h.bodies.find((x) => x.name === body)!, c = b.clips[clip], raw = rows(body), f = c.at + Math.round(at * (c.frames - 1)), R = new Float64Array(h.bones * 12), k = b.rowR / 32767, st = b.stride / 2;
  for (let q = 0; q < h.bones; q++) { const i = f * st + q * 7, l = 1 / Math.hypot(raw[i], raw[i + 1], raw[i + 2], raw[i + 3]), [x, y, z, w] = [0, 1, 2, 3].map((e) => raw[i + e] * l), [X, Y, Z] = [4, 5, 6].map((e) => raw[i + e] * k); R.set([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), X, 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), Y, 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), Z], q * 12); }
  return R;
}
function solid(part: string, B: Float64Array, head: number[], lod: number, clip: string, at: number, face: Record<string, number> = {}): { nrm: Float32Array; ways: Float32Array; pos: Float32Array; uv: Float32Array; mat: Uint8Array; arm: Uint8Array; idx: Uint32Array } {
  const p = h.parts.find((x) => x.name === part)!, v = block(part + ".vert"), s = new Int16Array(v.buffer), u = new Uint16Array(v.buffer), pos = new Float32Array(p.nv * 3), uv = new Float32Array(p.nv * 2), mat = new Uint8Array(p.nv), nrm = new Float32Array(p.nv * 4), ways = new Float32Array(p.kind === "head" ? p.nv * 12 : 0), arm = new Uint8Array(p.nv);
  const c = p.clips[clip], w = c ? new Int16Array(block(part + ".w").buffer) : null, bas = Array.from({ length: c ? p.k : 0 }, (_, k) => new Int8Array(block(`${part}.basis${k}`).buffer)), f = c ? c.at + Math.round(at * (c.frames - 1)) : 0;
  const face_ = p.kind === "head" && NEAR ? Array.from({ length: p.k }, (_, k) => new Int8Array(block(`${part}.basis${k}`).buffer)) : [];
  for (let i = 0; i < p.nv; i++) {
    const q = [0, 1, 2].map((e) => (Math.max(-1, s[i * 16 + e] / 32767)) * p.posR); if (i < p.nd) for (let k = 0; k < bas.length; k++) { const g = (p.basis[k][0] * w![f * p.k + k]) / 32767; for (let e = 0; e < 3; e++) q[e] += Math.max(-1, bas[k][i * 8 + e] / 127) * g; }
    const way = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], N = [0, 1, 2].map((e) => new Int8Array(v.buffer)[i * 32 + 8 + e] / 127);
    if (p.kind === "head") { for (let e = 0; e < 3; e++) q[e] += head[e]; if (i < p.nd && NEAR) { const b = (k: number, e: number): number => Math.max(-1, face_[k][i * 8 + e] / 127) * p.basis[k][0]; for (const [k, g] of Object.entries(face)) for (let e = 0; e < 3; e++) { q[e] += b(+k, e) * g; N[e] += Math.max(-1, face_[+k][i * 8 + 4 + e] / 127) * p.basis[+k][1] * g; } WAYS.forEach((w, j) => { for (const [k, g] of Object.entries(w)) for (let e = 0; e < 3; e++) way[j * 3 + e] += b(+k, e) * g; }); } }
    const o = [0, 0, 0]; for (let j = 0; j < 4; j++) { const b = v[i * 32 + 20 + j] * 12, g = v[i * 32 + 24 + j] / 255; if (g) for (let a = 0; a < 3; a++) o[a] += g * (B[b + a * 4] * q[0] + B[b + a * 4 + 1] * q[1] + B[b + a * 4 + 2] * q[2] + B[b + a * 4 + 3]); }
    { const b = v[i * 32 + 20] * 12, turn = (x: number[]): number[] => [0, 1, 2].map((a) => B[b + a * 4] * x[0] + B[b + a * 4 + 1] * x[1] + B[b + a * 4 + 2] * x[2]); nrm.set([...turn(N), Math.max(0, new Int8Array(v.buffer)[i * 32 + 11] / 127)], i * 4); if (ways.length) for (let j = 0; j < 4; j++) ways.set(turn(way.slice(j * 3, j * 3 + 3)), i * 12 + j * 3); }
    pos.set(o, i * 3); uv[i * 2] = p.uvR[0] + (u[i * 16 + 6] / 65535) * p.uvR[2]; uv[i * 2 + 1] = p.uvR[1] + (u[i * 16 + 7] / 65535) * p.uvR[3]; mat[i] = v[i * 32 + 28]; let g = 0; for (let j = 0; j < 4; j++) if (h.arms.includes(v[i * 32 + 20 + j])) g += v[i * 32 + 24 + j]; arm[i] = Math.min(255, g);
  }
  const b = block(`${part}.lod${lod}`), idx = Uint32Array.from(dir.get(`${part}.lod${lod}`)![4] === 4 ? new Uint32Array(b.buffer) : new Uint16Array(b.buffer)); return { pos, uv, mat, arm, idx, nrm, ways };
}
type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V): number => Math.hypot(...a), unit = (a: V): V => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const took = (B: Float64Array, b: number, p: readonly number[]): V => [0, 1, 2].map((a) => B[b * 12 + a * 4] * p[0] + B[b * 12 + a * 4 + 1] * p[1] + B[b * 12 + a * 4 + 2] * p[2] + B[b * 12 + a * 4 + 3]) as V;
/** The shortest turn from one direction to another, applied to a bone about a point that goes from `was` to `now`. */
function swing(B: Float64Array, list: number[], from: V, to: V, was: V, now: V): void {
  const a = unit(from), b = unit(to), v = cross(a, b), c = dot(a, b), k = 1 / (1 + c), R = [v[0] * v[0] * k + c, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[1] * v[0] * k + v[2], v[1] * v[1] * k + c, v[1] * v[2] * k - v[0], v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], v[2] * v[2] * k + c];
  for (const q of list) { const M = B.slice(q * 12, q * 12 + 12); for (let e = 0; e < 3; e++) M[e * 4 + 3] -= was[e]; for (let r = 0; r < 3; r++) for (let e = 0; e < 4; e++) B[q * 12 + r * 4 + e] = R[r * 3] * M[e] + R[r * 3 + 1] * M[4 + e] + R[r * 3 + 2] * M[8 + e] + (e === 3 ? now[r] : 0); }
}
/** Both hands down into the pockets of the coat (places are estimates by eye, m, seen from the hips). */
function pockets(B: Float64Array, body: string): void {
  for (const side of ["L", "R"] as const) {
    const A = ARMS[body][side], N = ARM_BONES[side], k = side === "L" ? 1 : -1, S = took(B, N.upper, A.shoulder), E = took(B, N.upper, A.elbow), W = took(B, N.hand, A.wrist), T = took(B, 0, [k * 0.215, A.wrist[1] - 0.085, 0.115]), l1 = len(sub(E, S)), l2 = len(sub(W, E)), d = Math.min(len(sub(T, S)), l1 + l2 - 0.004), u = unit(sub(T, S)), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out: V = [k * 0.55, 0, -1], w = unit(add(out, u, -dot(out, u))), E2 = add(add(S, u, x), w, Math.sqrt(Math.max(0, l1 * l1 - x * x))), W2 = add(S, u, d), fingers = Array.from({ length: 15 }, (_, i) => N.fingers[0] + i);
    swing(B, [N.upper], sub(E, S), sub(E2, S), S, S); swing(B, [N.fore, N.foreb, N.hand, ...fingers], sub(W, E), sub(W2, E2), E, E2);
  }
}
/** A hand put to a place: middle of the palm, where the fingers point, where the palm faces (seen from the man). The fingers close as in a clip in which he holds something; the elbow goes to `hint`. */
function put_(B: Float64Array, body: string, side: "L" | "R", palm: V, fingers: V, faces: V, hint: V, closed: [string, number]): void {
  const A = ARMS[body][side], N = ARM_BONES[side], frame = (f: V, o: V): V[] => { const a = unit(f), c = unit(add(o, a, -dot(o, a))); return [a, c, cross(a, c)]; }, S0 = frame(A.fingers as V, A.out as V), S1 = frame(fingers, faces), R = [0, 1, 2].map((r) => [0, 1, 2].map((c) => S1[0][r] * S0[0][c] + S1[1][r] * S0[1][c] + S1[2][r] * S0[2][c])), rot = (p: readonly number[]): V => R.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) as V;
  const T = sub(palm, rot(A.palm)), H = R.flatMap((r, i) => [...r, T[i]]), W2 = add(rot(A.wrist), T), S = took(B, N.upper, A.shoulder), E = took(B, N.upper, A.elbow), W = took(B, N.hand, A.wrist), l1 = len(sub(E, S)), l2 = len(sub(W, E)), D = len(sub(W2, S)), d = Math.min(D, l1 + l2 - 0.004), u = unit(sub(W2, S)), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), w = unit(add(hint, u, -dot(hint, u))), E2 = add(add(S, u, x), w, Math.sqrt(Math.max(0, l1 * l1 - x * x))); if (D > l1 + l2) console.log("  too far by (m)", (D - l1 - l2).toFixed(3));
  swing(B, [N.upper], sub(E, S), sub(E2, S), S, S); swing(B, [N.fore, N.foreb], sub(W, E), sub(W2, E2), E, E2);
  const C = bones(body, closed[0], closed[1]), mul = (P: ArrayLike<number>, Q: ArrayLike<number>): number[] => { const o: number[] = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(P[r * 4] * Q[c] + P[r * 4 + 1] * Q[4 + c] + P[r * 4 + 2] * Q[8 + c] + (c === 3 ? P[r * 4 + 3] : 0)); return o; }, h = C.slice(N.hand * 12, N.hand * 12 + 12), inv = [h[0], h[4], h[8], 0, h[1], h[5], h[9], 0, h[2], h[6], h[10], 0]; for (let r = 0; r < 3; r++) inv[r * 4 + 3] = -(inv[r * 4] * h[3] + inv[r * 4 + 1] * h[7] + inv[r * 4 + 2] * h[11]);
  B.set(H, N.hand * 12); for (let q = N.fingers[0]; q <= N.fingers[1]; q++) B.set(mul(H, mul(inv, C.slice(q * 12, q * 12 + 12))), q * 12);
}
/** What the hands of a near man do. Gives the places they hold on to. */
function hands(B: Float64Array, body: string, arms: string): V[] {
  const held: V[] = []; if (arms.startsWith("rail")) for (const side of arms === "rail" ? (["L", "R"] as const) : (["R"] as const)) { const k = side === "L" ? 1 : -1, p: V = [k * (side === "L" ? 0.17 : 0.21), RAIL.y + 0.004, RAIL.z - 0.012]; put_(B, body, side, p, [-k * 0.22, 0.02, 1], [0, -1, 0.05], [k * 0.6, -1, -0.4], ["fetch_hold_l".replace(/l$/, side.toLowerCase()), 0.5]); held.push(p); }
  if (arms === "mouth") for (const side of ["L", "R"] as const) { const k = side === "L" ? 1 : -1, m = took(B, 7, [0, NECK[body][2][1] + 0.030, 0.150]), p: V = [m[0] + k * 0.030, m[1] - (body === "A" ? 0.046 : 0.066) - (k < 0 ? 0.012 : 0), m[2] + 0.055 + (k < 0 ? 0.012 : 0)]; put_(B, body, side, p, [-k * 0.42, 0.88, -0.12], [-k * 0.75, 0.05, -0.66], [k * 0.45, -1, 0.1], ["wait_hear", 0.5]); held.push(p); }
  return held;
}
for (const m of MEN) {
  const out = h.parts.find((p) => p.name === m.outfit)!, body = h.bodies.find((b) => b.name === out.body)!, B = bones(out.body, m.clip, m.at); if (m.arms === "pocket" || m.arms === "rail1") pockets(B, out.body); const held = hands(B, out.body, m.arms ?? ""), fine = NEAR ? 0 : 1, o = solid(m.outfit, B, [0, 0, 0], fine, m.clip, m.at), d = solid(m.head, B, body.head, fine, m.clip, m.at, m.face), files: Record<string, [string, number, number]> = {}, parts: Buffer[] = []; let at = 0;
  const put = (k: string, a: Float32Array | Uint8Array | Uint32Array): void => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); files[k] = [a instanceof Float32Array ? "f4" : a instanceof Uint32Array ? "u4" : "u1", at, a.length]; const pad = Buffer.alloc((4 - (b.length % 4)) % 4); parts.push(b, pad); at += b.length + pad.length; };
  for (const [k, s] of [["o", o], ["h", d]] as const) for (const [q, a] of Object.entries(s)) put(`${k}.${q}`, a);
  writeFileSync(resolve(OUT, m.name + ".bin"), Buffer.concat(parts)); writeFileSync(resolve(OUT, m.name + ".json"), JSON.stringify({ ...m, held, look: h.parts.find((p) => p.name === m.head), files, layer: h.parts.find((p) => p.name === m.head)!.layer })); console.log(m.name, o.idx.length / 3, d.idx.length / 3);
}
