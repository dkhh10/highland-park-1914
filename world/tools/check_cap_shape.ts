// Crowd r31: does the per-man cap shape (workerVariant.ts capShape, capFrame.ts deformCapPoint) let the head show
// through the crown? For every body (lod0 and the far mesh) and every flat-cap piece, each hair-shell and scalp vertex
// under the crown is tested with a ray from the band axis out through it against the cap's triangles (deformed by
// the shape): the vertex pokes through when the ray leaves the cap nearer the axis than the vertex. Counted for the
// built cap (identity) and for the extreme corners of the shape ranges and 120 sample ids; the check fails when a
// shape adds pokes over the identity count of that mesh and piece (the built caps have a few of their own).
//   npx tsx world/tools/check_cap_shape.ts [--verbose]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { capFrames, deformCapPoint, type CapFrame, type CapShapeParams } from "../src/capFrame";
import { CAP_SHAPE, capShape, capSlumpCode, capSlumpDecode, FLAT_CAP_PIECES } from "../src/workerVariant";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const V = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.variants.json"), "utf8"));
const R = (k: string) => V.regions.indexOf(k) as number;
const PIECES = FLAT_CAP_PIECES.map((p) => V.pieces.indexOf(p) as number);

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });

// Exact test: from the band axis at the head vertex's height, a ray out through the vertex; the vertex pokes through
// when the ray leaves the cap's triangles (deformed by the shape) nearer the axis than the vertex. Only head vertices
// whose ray meets the cap at all (built cap) and that lie under the built crown (h from 6 mm to the crown top - 4 mm)
// are tested; the same set for every shape.
function pokes(pos: Float32Array, cnt: number, idx: ArrayLike<number>, region: (i: number) => number, piece: (i: number) => number, pc: number, fr: CapFrame, s: CapShapeParams | null, set?: number[]) {
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tris: number[][][] = [];
  const P = (i: number) => { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; return s ? deformCapPoint(p, fr, s, WS_MIN, WS_MIN > 0) : p; };
  const cache = new Map<number, number[]>();
  const Q = (i: number) => { let v = cache.get(i); if (!v) { v = P(i); cache.set(i, v); } return v; };
  let top = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]];
    if (piece(v[0]) !== pc) continue;
    if (!v.every((i) => region(i) === R("cap") || region(i) === R("cap_band"))) continue;
    const tri = v.map(Q);
    tris.push(tri);
    for (const q of tri) top = Math.max(top, dot([q[0] - fr.c[0], q[1] - fr.c[1], q[2] - fr.c[2]], fr.n));
  }
  const hit = (o: number[], d: number[]) => {
    let best = Infinity;
    for (const [a, b, c] of tris) {
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const pv = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
      const det = dot(e1, pv);
      if (Math.abs(det) < 1e-14) continue;
      const tv = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
      const u = dot(tv, pv) / det;
      if (u < -1e-6 || u > 1 + 1e-6) continue;
      const qv = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
      const w = dot(d, qv) / det;
      if (w < -1e-6 || u + w > 1 + 1e-6) continue;
      const tt = dot(e2, qv) / det;
      if (tt > 1e-6 && tt < best) best = tt;
    }
    return best;
  };
  const chosen: number[] = [];
  let n = 0, worst = 0;
  const cand = set ?? [...Array(cnt).keys()].filter((i) => piece(i) === 0 && (region(i) === R("hair") || region(i) === R("skin_head")));
  for (const i of cand) {
    const d0 = [pos[i * 3] - fr.c[0], pos[i * 3 + 1] - fr.c[1], pos[i * 3 + 2] - fr.c[2]];
    const h = dot(d0, fr.n);
    if (!set && (h < 0.006 || h > top - 0.004)) continue;
    const rv = [d0[0] - fr.n[0] * h, d0[1] - fr.n[1] * h, d0[2] - fr.n[2] * h];
    const rl = Math.hypot(rv[0], rv[1], rv[2]);
    if (rl < 1e-4) continue;
    const dir = rv.map((x) => x / rl);
    const o = [fr.c[0] + fr.n[0] * h, fr.c[1] + fr.n[1] * h, fr.c[2] + fr.n[2] * h];
    const t = hit(o, dir);
    if (!set) { if (!Number.isFinite(t)) continue; chosen.push(i); }
    if (rl > t + 0.001) { n++; worst = Math.max(worst, rl - t); }
  }
  return { n, worst, set: set ?? chosen };
}

const corners: [string, CapShapeParams][] = [
  ["narrow+longpeak", { ws: CAP_SHAPE.ws[0], hs: 1, pl: CAP_SHAPE.pl[0] }],
  ["tall+wide", { ws: 1, hs: CAP_SHAPE.hs[1] * (1 + CAP_SHAPE.jitter), pl: 1 }],
  ["narrow+tall", { ws: CAP_SHAPE.ws[0], hs: CAP_SHAPE.hs[1] * (1 + CAP_SHAPE.jitter), pl: CAP_SHAPE.pl[0] * (1 + CAP_SHAPE.jitter) }],
  // crowd r32: the crown's slump at its extremes (forward and to either side) with the narrowest and the tallest crown
  ...([1, -1] as const).flatMap((sg) => [
    [`narrow+slump${sg > 0 ? "L" : "R"}`, { ws: CAP_SHAPE.ws[0], hs: 1, pl: CAP_SHAPE.pl[0], fx: CAP_SHAPE.slump.fx, sx: sg * CAP_SHAPE.slump.sx }],
    [`wide+tall+slump${sg > 0 ? "L" : "R"}`, { ws: 1, hs: CAP_SHAPE.hs[1] * (1 + CAP_SHAPE.jitter), pl: 1, fx: CAP_SHAPE.slump.fx, sx: sg * CAP_SHAPE.slump.sx }],
  ] as [string, CapShapeParams][]),
];
// crowd r32: the slump as the shader decodes it (quantised in the piece texel)
const samples: CapShapeParams[] = Array.from({ length: 120 }, (_, i) => { const c = capShape(`check.cap.${i}`); return { ...c, ...capSlumpDecode(capSlumpCode(c)) }; });
let fail = 0;
// crowd r39: the far meshes' bulge floor, passed to deformCapPoint with the piece's fit limits (crowd.ts does the same)
let WS_MIN = 0;
const verbose = process.argv.includes("--verbose");
for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
  for (const file of [`assets/char/char.worker.${b}.glb`, `assets/char/char.worker.${b}.far.glb`]) {
    const doc = await io.read(resolve(REPO, file));
    for (const mesh of doc.getRoot().listMeshes()) {
      if (/lod[12]$/.test(mesh.getName())) continue; // the runtime draws lod0 (near) and the far file
      const prim = mesh.listPrimitives()[0];
      // getElement de-quantises (normalised integer attributes); getArray would not
      const flat = (k: string, size: number) => { const a = prim.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
      const pos = flat("POSITION", 3), u0 = flat("TEXCOORD_0", 2), u1 = flat("TEXCOORD_1", 2);
      const cnt = prim.getAttribute("POSITION")!.getCount();
      const region = (i: number) => Math.floor(u0[i * 2] * 16), piece = (i: number) => Math.round(u1[i * 2 + 1]);
      // crowd r39: with the head under the cap, for the fit limits (capFrame.ts capFit), as crowd.ts computes them
      const frames = capFrames(pos, cnt, region, piece, PIECES, R("cap_band"), R("cap"), (i) => piece(i) === 0 && (region(i) === R("hair") || region(i) === R("skin_head")));
      for (const pc of PIECES) {
        const fr = frames.get(pc);
        if (!fr) { console.log(`${mesh.getName()} ${V.pieces[pc]}: no band`); fail++; continue; }
        const idx = prim.getIndices()!.getArray()!;
        const base = pokes(pos, cnt, idx, region, piece, pc, fr, null);
        // the far meshes take the crown bulge no lower than wsFarMin (crowd.ts does the same)
        const far = mesh.getName().endsWith(".far");
        WS_MIN = far ? CAP_SHAPE.wsFarMin : 0;
        const lim = (s: CapShapeParams) => (far ? { ...s, ws: Math.max(s.ws, CAP_SHAPE.wsFarMin) } : s);
        const res = corners.map(([k, s]) => [k, pokes(pos, cnt, idx, region, piece, pc, fr, lim(s), base.set)] as const);
        let sampleMax = 0;
        for (const s of samples) sampleMax = Math.max(sampleMax, pokes(pos, cnt, idx, region, piece, pc, fr, lim(s), base.set).n);
        const worse = res.filter(([, r]) => r.n > base.n).map(([k, r]) => `${k} ${r.n} (+${((r.worst) * 1000).toFixed(1)} mm)`);
        const bad = worse.length > 0 || sampleMax > base.n;
        if (bad) fail++;
        if (bad || verbose) console.log(`${mesh.getName().padEnd(24)} ${V.pieces[pc].padEnd(14)} built ${base.n}  corners ${res.map(([k, r]) => `${k}:${r.n}`).join(" ")}  ids max ${sampleMax}  rf ${fr.rf.toFixed(3)} tanS ${fr.tanS.toFixed(2)} n [${fr.n.map((v) => v.toFixed(2))}]${bad ? "  WORSE: " + worse.join(", ") : ""}`);
      }
    }
  }
}
console.log(fail ? `check_cap_shape: ${fail} mesh/piece pairs where a cap shape lets the head through more than the built cap` : "check_cap_shape: OK (no cap shape lets the head through more than the built cap)");
process.exit(fail ? 1 : 0);
