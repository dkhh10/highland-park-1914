// Packs outfits, heads and body clips into the one file the browser loads (world/stage/men/crowd.ts):
// LOD index lists over one vertex set per part, quantised attributes, Meshopt compression.
//   npx tsx world/blender/stage/men/packcrew.ts            all of build/men/raw/crew.json
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { MeshoptSimplifier as S, MeshoptEncoder as E } from "meshoptimizer";
/** Cloth movements each outfit keeps: 24 leave a mean error of about 5 mm (32: 4 mm) and save a sixth of the download. */
const MOVES = 24;
/** Movements of the light alone (crew.py light), eight: four after the sixteen that the middle level uses, four at the end (LOD_K in crowd.ts). `l` = number of the light, `m` = number of the cloth movement. */
const ORDER = Array.from({ length: MOVES + 8 }, (_, k) => (k < 16 ? { m: k } : k < 20 ? { l: k - 16 } : k < 28 ? { m: k - 4 } : { l: k - 24 }) as { m?: number; l?: number });

const REPO = resolve(import.meta.dirname, "../../../.."), RAW = resolve(REPO, "build/men/raw"), OUT = resolve(REPO, "assets/stage/men");
await S.ready; await E.ready; mkdirSync(OUT, { recursive: true });
const TY: Record<string, any> = { f4: Float32Array, u2: Uint16Array, u4: Uint32Array, i2: Int16Array };
const STRAND = new Set(["hair", "brow", "mous", "lash"]);
/** Triangles per LOD: cloth, small things on it, boots, hands; face, headwear; all strands of a part together. */
const LODS = [
  { cloth: 13500, small: 1, eye: 700, boot: 2400, arm: 4000, head: 6000, tool: 1, cap: 1500, strand: 5400 },
  { cloth: 7000, small: .5, eye: 260, boot: 1100, arm: 1800, head: 2600, tool: 1, cap: 700, strand: 2200 },
  { cloth: 2300, small: .1, eye: 60, boot: 360, arm: 460, head: 800, tool: .5, cap: 240, strand: 600 },
  { cloth: 620, small: 0, eye: 16, boot: 90, arm: 110, head: 220, tool: .2, cap: 90, strand: 0 },
  { cloth: 170, small: 0, eye: 0, boot: 32, arm: 30, head: 56, tool: 0, cap: 30, strand: 0 },
];
const cls = (n: string): keyof (typeof LODS)[0] => STRAND.has(n) ? "strand" : n === "head" ? "head" : n.startsWith("boot") ? "boot" : n === "arm" ? "arm" : n.startsWith("eye") ? "eye" : ["cap", "peak", "hat", "shell"].includes(n) ? "cap" : n === "tool" ? "tool" : ["trousers", "shirt", "waistcoat", "apron", "braces", "coat", "bib", "collar", "cloth"].includes(n) ? "cloth" : "small";
const bytes = (a: ArrayBufferView) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const c8 = (x: number) => Math.max(-127, Math.min(127, Math.round(x * 127)));
/** Small movements are rounded to steps nobody sees (m, share of a normal, share of light), which packs them well. */
const STEP = [1.5e-4, .03, .03];
const st8 = (x: number, r: number, step: number) => c8((step * 127 > r * 1.5 ? Math.round(x / step) * step : x) / r);

/**
 * Who lies over whom. A pose nobody simulated brings skin through a shirt and a shirt through a waistcoat by a few millimetres to three centimetres.
 * Every vertex therefore says how far its depth is set back along the line of sight (mm, second byte of the material word); the shader moves only the
 * depth, not the place, so the outer garment wins at every point of the picture. Limbs keep nearly their own depth, or a folded arm would sink into the
 * waistcoat it lies on. The figures are chosen, not measured: gaps wide enough for what comes through, all below the thickness of a neck.
 */
const DEEP: Record<string, number> = { coat: 6, waistcoat: 8, strap: 5, apron: 10, bib: 10, string: 7, braces: 8, belt: 9, tab: 5, tie: 13, collar: 16, trousers: 17, shirt: 24 };
const NECK = 50, TRUNK = 62, FINGER = (b: number): boolean => (b >= 17 && b <= 31) || b >= 41, ARM = (b: number): boolean => (b >= 9 && b <= 12) || (b >= 33 && b <= 36);
function deep(names: string[], pid: ArrayLike<number>, pos: ArrayLike<number>, wi: ArrayLike<number>, ww: ArrayLike<number>, i: number, nape: number): number {
  const p = pid[i], n = names[p], at = (f: (b: number) => boolean): number => { let s = 0; for (let q = 0; q < 4; q++) if (f(wi[i * 4 + q])) s += ww[i * 4 + q]; return Math.min(1, s); };
  if (n === "head") {   // by height, not by weight: the upper neck, which the collar covers, belongs to the head bone. Behind it reaches up to the hair, in front only to under the chin
    const front = Math.min(1, Math.max(0, (pos[i * 3 + 2] - 0.055) / 0.06)), top = nape + 0.1 - 0.05 * front; return Math.round(NECK * Math.min(1, Math.max(0, (top - pos[i * 3 + 1]) / 0.02)));
  }
  const coat = names.includes("coat"), fingers = at(FINGER), limb = Math.min(1, (at(ARM) + fingers) / 0.6);
  if (n === "arm") return Math.round((TRUNK + (9 - TRUNK) * limb) * (1 - Math.min(1, fingers / 0.5)));
  if (n === "button") return names.slice(0, p).filter((x) => x === "button").length < 3 ? 19 : 4;
  let d = DEEP[n] ?? 0; if (n === "collar" && coat && names.slice(0, p).includes("collar")) d = 4;
  if (n === "trousers") d *= Math.min(1, Math.max(0, (pos[i * 3 + 1] - 0.3) / 0.12));
  if (n === "shirt") d += ((coat ? 4 : 0) - d) * limb; else if (n === "coat") d *= 1 - limb;
  return Math.round(d);
}

interface Raw { get(n: string): any; man: any }
const read = (name: string): Raw => { const man = JSON.parse(readFileSync(resolve(RAW, name + ".json"), "utf8")), buf = readFileSync(resolve(RAW, name + ".bin")); return { man, get: (n) => { const [o, t, sh] = man.files[n]; const c = sh.reduce((a: number, b: number) => a * b, 1), T = TY[t]; return new T(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + c * T.BYTES_PER_ELEMENT)); } }; };
const blocks: { n: string; b: Uint8Array; count: number; stride: number; kind: string }[] = [];
const wide = (n: string, a: Uint8Array, count: number, stride: number) => { for (let at = 0, c = 0; at < stride; c++) { const w = Math.min(256, stride - at), q = new Uint8Array(count * w); for (let i = 0; i < count; i++) q.set(a.subarray(i * stride + at, i * stride + at + w), i * w); blocks.push({ n: `${n}.${c}`, b: E.encodeVertexBuffer(q, count, w), count, stride: w, kind: "ATTRIBUTES" }); at += w; } };

let V = 0, I_ = 0, B = 0;
function part(raw: Raw, h: { name: string; kind: string; body: string; layer: number; arm: number; looks: any; clips: any }) {
  const man = raw.man, mended = new Map<string, any>(), get = (n: string): any => mended.get(n) ?? raw.get(n), pos = get("pos"), nrm = get("nrm"), uv = get("uv"), uv2 = get("uv2"), mat = get("mat"), pid = get("part"), ao = get("ao"), wi = get("wi"), ww = get("ww"), { nv, nd, k: KR } = man, lit = !!man.files.lm, order: { m?: number; l?: number }[] = lit ? ORDER : Array.from({ length: Math.min(KR, MOVES) }, (_, m) => ({ m })), K = order.length, names: string[] = man.parts;
  // the head brings the neck with it: the body's own neck beneath showed beside it inside the collar, in another tone and with a torn edge
  const own = names.indexOf("arm"), neck = (i: number): boolean => { let s = 0; for (let q = 0; q < 4; q++) if (wi[i * 4 + q] === 5 || wi[i * 4 + q] === 6) s += ww[i * 4 + q]; return s > 0.25; };
  // the two fronts of a coat lie 2 to 10 mm apart where they lap, and the rim of each stood out through the other: they crossed along a saw-tooth down the breast. The front that lies lower in the middle is set back as a whole near its rim
  const under = new Float32Array(nv); if (names.includes("coat")) {
    const coat = names.indexOf("coat"), I = get("idx") as Uint32Array, own = new Map<string, number>(), up: number[] = [], id = new Int32Array(nv).fill(-1), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    const of = (v: number): number => { if (id[v] < 0) { const key = [0, 1, 2].map((k) => Math.round(pos[v * 3 + k] * 1e5)).join(); if (!own.has(key)) { own.set(key, up.length); up.push(up.length); } id[v] = own.get(key)!; } return id[v]; };
    const near = (v: number): boolean => pid[v] === coat && pos[v * 3 + 2] > 0.03 && Math.abs(pos[v * 3]) < 0.07;
    for (let i = 0; i < I.length; i += 3) if (near(I[i]) && near(I[i + 1]) && near(I[i + 2])) { const r = root(of(I[i])); up[root(of(I[i + 1]))] = r; up[root(of(I[i + 2]))] = root(r); }
    const sets = new Map<number, number[]>(); for (let v = 0; v < nv; v++) if (id[v] >= 0) { const r = root(id[v]); sets.set(r, []); }
    for (let v = 0; v < nv; v++) if (id[v] >= 0) sets.get(root(id[v]))!.push(v);
    const [A, B] = [...sets.values()].sort((p, q) => q.length - p.length), mid = (l: number[]): number => { const z = l.filter((v) => Math.abs(pos[v * 3]) < 0.012).map((v) => pos[v * 3 + 2]); return z.reduce((x, y) => x + y, 0) / z.length; };
    console.log(`  ${h.name}: pieces of the front ${[...sets.values()].map((l) => l.length).sort((x, y) => y - x).slice(0, 5)}`);
    if (B && B.length > A.length / 3) { const low = mid(A) < mid(B) ? A : B, side = Math.sign(low.reduce((x, v) => x + pos[v * 3], 0)); for (const v of low) under[v] = Math.max(0, Math.min(1, (0.05 - side * pos[v * 3]) / 0.025)); }
  }
  const idx: Uint32Array = (get("idx") as Uint32Array).filter((_, k, I) => { const t = k - (k % 3); return pid[I[t]] !== own || !(neck(I[t]) || neck(I[t + 1]) || neck(I[t + 2])); });
  // the badge lies on the cloth and took its light: on the wide triangles beneath it a black dent of a hand's breadth. Cloth near it takes the light of the cloth around
  if (names.includes("badge")) {
    const own = names.indexOf("badge"), c = [0, 0, 0]; let m = 0; for (let i = 0; i < nv; i++) if (pid[i] === own) { m++; for (let q = 0; q < 3; q++) c[q] += pos[i * 3 + q]; } for (let q = 0; q < 3; q++) c[q] /= m;
    const far = (i: number) => Math.hypot(pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2]), is = (i: number) => pid[i] !== own && cls(names[pid[i]]) === "cloth", ring: number[] = [], hurt: number[] = []; for (let i = 0; i < nd; i++) if (is(i)) { const d = far(i); if (d < 0.05) hurt.push(i); else if (d < 0.085) ring.push(i); }
    const ba = get("ba"), lm = man.files.lm ? get("lm") : null, lb = man.files.lm ? get("lb") : null, maps: [Float32Array, number][] = [[ao, 0], ...Array.from({ length: KR }, (_, k) => [ba, k * nd] as [Float32Array, number])]; if (lm) maps.push([lm, 0]); if (lb) for (let k = 0; k < lb.length / nd; k++) maps.push([lb, k * nd]);
    if (ring.length) for (const i of hurt) { let W = 0; const s = new Float64Array(maps.length); for (const j of ring) { const w = 1 / (1e-6 + ((pos[i * 3] - pos[j * 3]) ** 2 + (pos[i * 3 + 1] - pos[j * 3 + 1]) ** 2 + (pos[i * 3 + 2] - pos[j * 3 + 2]) ** 2)); W += w; maps.forEach(([a, o], k) => { s[k] += w * a[o + j]; }); } maps.forEach(([a, o], k) => { a[o + i] = s[k] / W; }); }
    mended.set("ba", ba); if (lm) mended.set("lm", lm); if (lb) mended.set("lb", lb); console.log(`  ${h.name}: light under the badge from ${ring.length} points around, ${hurt.length} mended`);
  }
  const at = new Float32Array(nv * 6); for (let i = 0; i < nv; i++) { for (let q = 0; q < 3; q++) at[i * 6 + q] = nrm[i * 3 + q]; at[i * 6 + 3] = uv2[i * 2]; at[i * 6 + 4] = uv2[i * 2 + 1]; at[i * 6 + 5] = mat[i]; }
  const by = new Map<string, number[]>(), strands: { p: number; tri: number[] }[] = names.map((_, p) => ({ p, tri: [] }));
  for (let i = 0; i < idx.length; i += 3) { const p = pid[idx[i]], c = cls(names[p]); if (c === "strand") strands[p].tri.push(idx[i], idx[i + 1], idx[i + 2]); else { let l = by.get(c); if (!l) by.set(c, (l = [])); l.push(idx[i], idx[i + 1], idx[i + 2]); } }
  // height at which the neck passes from the trunk to the head
  let nape = 0, nn = 0; for (let i = 0; i < nv; i++) if (names[pid[i]] === "head") { let w = 0; for (let q = 0; q < 4; q++) if (wi[i * 4 + q] === 7) w += ww[i * 4 + q]; if (w > 0.4 && w < 0.6) { nape += pos[i * 3 + 1]; nn++; } } nape /= nn || 1;
  const base = new Map([...by].map(([c, t]) => [c, Uint32Array.from(t)]));
  const lods = LODS.map((L, li) => {
    const out: number[] = [];
    for (const [c, tri] of base) {
      const want = L[c as "cloth"], target = Math.floor((want > 1 ? want : (want * tri.length) / 3)) * 3; if (target <= 0) continue; let I: Uint32Array = tri;
      if (target < I.length) { [I] = S.simplifyWithAttributes(I, pos, 3, at, 6, [.3, .3, .3, .5, .5, 2], null, target, 1, li < 2 ? [] : ["Prune"]); if (li > 1 && I.length > target * 1.3) [I] = S.simplifySloppy(I, pos, 3, null, target, 1); if (li === 0) base.set(c, I); }
      for (const x of I) out.push(x);
    }
    const all = strands.reduce((a, s) => a + s.tri.length / 3, 0), every = Math.max(1, all / Math.max(1, L.strand));
    if (L.strand) for (const s of strands) {   // strips are connected runs: keep every n-th
      const root = new Map<number, number>(), f = (x: number): number => { let r = x; while ((root.get(r) ?? r) !== r) r = root.get(r)!; return r; };
      for (let i = 0; i < s.tri.length; i += 3) for (const q of [1, 2]) { const a = f(s.tri[i]), b = f(s.tri[i + q]); if (a !== b) root.set(Math.max(a, b), Math.min(a, b)); }
      const id = new Map<number, number>(), skip = names[s.p] === "brow" ? Math.min(3, every) : every; if (li > 1 && names[s.p] === "lash") continue;
      for (let i = 0; i < s.tri.length; i += 3) { const r = f(s.tri[i]); if (!id.has(r)) id.set(r, id.size); if (Math.floor(id.get(r)! / skip) * skip > id.get(r)! - 1) out.push(s.tri[i], s.tri[i + 1], s.tri[i + 2]); }
    }
    return Uint32Array.from(out);
  });
  const used = new Uint8Array(nv); for (const l of lods) for (const x of l) used[x] = 1;
  // order for the vertex cache inside the two groups (moving, rigid)
  const lm = lit ? (get("lm") as Float32Array) : null;   // what the light lacks in all clips
  const keep: number[] = [], seen = new Uint8Array(nv); for (const g of [0, 1]) for (const l of lods) for (const x of l) if (!seen[x] && (x < nd ? 0 : 1) === g) { seen[x] = 1; keep.push(x); }
  const map = new Int32Array(nv).fill(-1); let d = 0; keep.forEach((v, i) => { map[v] = i; if (v < nd) d++; }); const n = keep.length;
  let R = 0; for (const i of keep) for (let q = 0; q < 3; q++) R = Math.max(R, Math.abs(pos[i * 3 + q]));
  const rng = (a: Float32Array) => { const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const i of keep) for (let q = 0; q < 2; q++) { lo[q] = Math.min(lo[q], a[i * 2 + q]); hi[q] = Math.max(hi[q], a[i * 2 + q]); } return [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]]; }, ru = rng(uv), ru2 = rng(uv2);
  const vb = new ArrayBuffer(n * 32), i16 = new Int16Array(vb), i8 = new Int8Array(vb), u16 = new Uint16Array(vb), u8 = new Uint8Array(vb);
  keep.forEach((i, j) => {
    for (let q = 0; q < 3; q++) { i16[j * 16 + q] = Math.round((pos[i * 3 + q] / R) * 32767); i8[j * 32 + 8 + q] = c8(nrm[i * 3 + q]); } i8[j * 32 + 11] = c8(ao[i] + (lm && i < nd ? lm[i] : 0));
    for (let q = 0; q < 2; q++) { u16[j * 16 + 6 + q] = Math.round(((uv[i * 2 + q] - ru[q]) / (ru[q + 2] || 1)) * 65535); u16[j * 16 + 8 + q] = Math.round(((uv2[i * 2 + q] - ru2[q]) / (ru2[q + 2] || 1)) * 65535); }
    let s = 0; for (let q = 0; q < 4; q++) { u8[j * 32 + 20 + q] = wi[i * 4 + q]; const w = q < 3 ? Math.round(ww[i * 4 + q] * 255) : 255 - s; u8[j * 32 + 24 + q] = Math.max(0, w); s += w; } u8[j * 32 + 28] = mat[i]; u8[j * 32 + 29] = h.kind === "tool" ? 0 : deep(names, pid, pos, wi, ww, i, nape) + Math.round(12 * under[i]);
  });
  blocks.push({ n: h.name + ".vert", b: E.encodeVertexBuffer(new Uint8Array(vb), n, 32), count: n, stride: 32, kind: "ATTRIBUTES" });
  const sc: number[][] = []; if (K) {
    const none = new Float32Array(nd * 3), bp_ = get("bp"), bn_ = get("bn"), ba_ = get("ba"), lb = lit ? get("lb") : none;
    for (let k = 0; k < K; k++) {
      const { m, l } = order[k], of = (a: Float32Array, n: number, j: number): Float32Array => a.subarray(j * nd * n, (j + 1) * nd * n), bp = m === undefined ? none : of(bp_, 3, m), bn = m === undefined ? none : of(bn_, 3, m), ba = m === undefined ? of(lb, 1, l!) : of(ba_, 1, m);
      let a = 1e-9, b = 1e-9, c = 1e-9; for (let i = 0; i < d; i++) { const v = keep[i]; for (let q = 0; q < 3; q++) { a = Math.max(a, Math.abs(bp[v * 3 + q])); b = Math.max(b, Math.abs(bn[v * 3 + q])); } c = Math.max(c, Math.abs(ba[v])); }
      b = Math.min(b, 1); sc.push([a, b, c]); const bb = new Int8Array(d * 8);
      for (let i = 0; i < d; i++) { const v = keep[i]; for (let q = 0; q < 3; q++) { bb[i * 8 + q] = st8(bp[v * 3 + q], a, STEP[0]); bb[i * 8 + 4 + q] = st8(bn[v * 3 + q], b, STEP[1]); } bb[i * 8 + 3] = st8(ba[v], c, STEP[2]); }
      blocks.push({ n: `${h.name}.basis${k}`, b: E.encodeVertexBuffer(bytes(bb), d, 8), count: d, stride: 8, kind: "ATTRIBUTES" });
    }
  }
  // what each point of the face sees of its surroundings, 16 numbers of a byte each (crewheads.py `sight`), behind the movements of the part
  const see = !!man.files.vis; if (see) { const a = get("vis") as Float32Array, q = new Int8Array(d * 16); for (let i = 0; i < d; i++) for (let k = 0; k < 16; k++) q[i * 16 + k] = c8(a[keep[i] * 16 + k] / 3.6); blocks.push({ n: h.name + ".vis", b: E.encodeVertexBuffer(bytes(q), d, 16), count: d, stride: 16, kind: "ATTRIBUTES" }); }
  const ranges = lods.map((l, i) => { const I = l.map((x) => map[x]), big = n > 65535, r = [I_, I.length]; if (I.length) blocks.push({ n: `${h.name}.lod${i}`, b: E.encodeIndexBuffer(bytes(big ? I : Uint16Array.from(I)), I.length, big ? 4 : 2), count: I.length, stride: big ? 4 : 2, kind: "TRIANGLES" }); I_ += I.length; return r; });
  const all = K ? (get("w") as Float32Array) : null, lw = lit ? (get("lw") as Float32Array) : null, w = all ? Float32Array.from({ length: (all.length / KR) * K }, (_, i) => { const f = Math.floor(i / K), { m, l } = order[i % K]; return m === undefined ? lw![f * (K - MOVES) + l!] : all[f * KR + m]; }) : null; /* sorted by how much they move: the first ones count */ if (w) { const q = Int16Array.from(w, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767)), T = w.length / K; blocks.push({ n: h.name + ".w", b: E.encodeVertexBuffer(bytes(q), T, K * 2), count: T, stride: K * 2, kind: "ATTRIBUTES" }); }
  const p = { ...h, nv: n, nd: K ? d : 0, k: K, posR: R, uvR: ru, uv2R: ru2, basis: sc, lods: ranges, at: { v: V, b: B } }; V += n; B += (K ? d : 0) * K * 2 + (see ? d * 4 : 0); console.log(h.name.padEnd(12), `verts ${n} (moving ${K ? d : 0}) tris ${lods.map((l) => l.length / 3).join(" ")}`); return p;
}
/** Bone rows as a turn (quaternion) and a shift of 16 bits each; the viewer turns them back into matrices. */
function body(name: string, rows: Float32Array, frames: number, bones: number, clips: any, head: number[]) {
  let R = .1; for (let i = 0; i < rows.length; i += 4) R = Math.max(R, Math.abs(rows[i + 3])); const st = bones * 7 + (bones & 1), q = new Int16Array(frames * st);
  for (let f = 0; f < frames; f++) for (let b = 0; b < bones; b++) {
    const m = rows.subarray((f * bones + b) * 12, (f * bones + b) * 12 + 12), [a, , , , , e, , , , , i] = m, t = a + e + i; let v: number[];
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; v = [(m[9] - m[6]) / s, (m[2] - m[8]) / s, (m[4] - m[1]) / s, s / 4]; }
    else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; v = [s / 4, (m[1] + m[4]) / s, (m[2] + m[8]) / s, (m[9] - m[6]) / s]; }
    else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; v = [(m[1] + m[4]) / s, s / 4, (m[6] + m[9]) / s, (m[2] - m[8]) / s]; }
    else { const s = Math.sqrt(1 + i - a - e) * 2; v = [(m[2] + m[8]) / s, (m[6] + m[9]) / s, s / 4, (m[4] - m[1]) / s]; }
    const o = f * st + b * 7, l = Math.hypot(...v); let sg = 1; if (f) { let d = 0; for (let k = 0; k < 4; k++) d += v[k] * q[o - st + k]; if (d < 0) sg = -1; } else if (v[3] < 0) sg = -1;
    for (let k = 0; k < 4; k++) q[o + k] = Math.round((v[k] / l) * sg * 32767); for (let k = 0; k < 3; k++) q[o + 4 + k] = Math.round((m[k * 4 + 3] / R) * 32767);
  }
  wide(name + ".rows", bytes(q), frames, st * 2); return { name, clips, rowR: R, frames, head, stride: st * 2 };
}

const bodies: any[] = [], parts: any[] = []; let bones = 54;
  const crew = JSON.parse(readFileSync(resolve(RAW, "crew.json"), "utf8")); bones = crew.bones;
  for (const b of crew.bodies) { const r = read("body_" + b); bodies.push(body(b, r.get("rows"), r.man.frames, bones, r.man.clips, r.man.head)); }
  const count: Record<string, number> = { outfit: 0, head: 0 };   // map layers follow the parts that are in the file
  for (const p of crew.parts) if (existsSync(resolve(RAW, `part_${p.name}.json`)) && (p.kind === "tool" || existsSync(resolve(OUT, p.kind === "head" ? `${p.name}_nrm.webp` : `outfit_${p.name}_mac2.webp`)))) { p.layer = p.kind === "tool" ? 0 : count[p.kind]++; p.arm = p.kind === "head" ? p.layer : 0; const r = read("part_" + p.name); parts.push(part(r, { ...p, clips: r.man.clips ?? {} })); }
let o = 0; const dir = blocks.map((b) => { const r = [b.n, o, b.b.length, b.count, b.stride, b.kind]; o += (b.b.length + 3) & ~3; return r; });
const head = Buffer.from(JSON.stringify({ version: 2, bones, arms: crew.arms, legs: crew.legs, nv: V, ni: I_, nb: B, bodies, parts, blocks: dir })), pad = (4 - (head.length % 4)) % 4, f = Buffer.alloc(4 + head.length + pad + o, 32); f.writeUInt32LE(head.length + pad, 0); head.copy(f, 4); blocks.forEach((b, i) => f.set(b.b, 4 + head.length + pad + (dir[i][1] as number)));
if (f.readUInt16LE(0) === 0x8b1f) throw new Error("crowd.bin begins like a gzip file: add a blank to its header"); writeFileSync(resolve(OUT, "crowd.bin"), f); writeFileSync(resolve(OUT, "crowd.bin.gz"), gzipSync(f, { level: 9 })); const sum = (re: RegExp) => (blocks.filter((b) => re.test(b.n)).reduce((a, b) => a + b.b.length, 0) / 1e6).toFixed(2);
console.log(`file ${(f.length / 1e6).toFixed(2)} MB, gzip ${(gzipSync(f).length / 1e6).toFixed(2)} | vertices ${sum(/vert$/)} basis ${sum(/basis/)} index ${sum(/lod/)} clips ${sum(/rows/)} weights ${sum(/\.w$/)}`);
