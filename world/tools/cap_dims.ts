// Crowd r39 (D233 item 1, caps): the worn size of every headwear piece of every body, in its band frame (capFrame.ts),
// against the head under it, for the built cap and for the per-man shapes the runtime applies (workerVariant.ts
// capShape: the corners of the ranges and the given ids). Dimensions in cm:
//   bandW / bandL      band ellipse, side to side / front to back (2 rs; front reach + back reach)
//   crownW / crownL    the crown's widest outline seen from above (all cap-region vertices above the band plane)
//   crownH             the crown's top over the band plane
//   overW / overL      crown outline beyond the head under it (crown minus head width / length at the band)
//   peak               the peak's reach beyond the band front
//   headW / headL      the head (hair and scalp) at the band plane
//   headTop / clear    the head's top over the band plane; the crown's top over the head's top
//
//   npx tsx world/tools/cap_dims.ts [--json]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { capFrames, deformCapPoint, type CapFrame, type CapShapeParams } from "../src/capFrame";
import { CAP_SHAPE, FLAT_CAP_PIECES } from "../src/workerVariant";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const V = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.variants.json"), "utf8"));
const R = (k: string) => V.regions.indexOf(k) as number;
const HW = ["cap_flat", "cap_flat_low", "cap_flat_back", "cap_knit", "hat_felt", "hat_bowler"].map((p) => V.pieces.indexOf(p) as number);
// --built: the caps as built and shaped before crowd r39 (no fit limits)
const FIT = !process.argv.includes("--nofit");
const FLAT = FLAT_CAP_PIECES.map((p) => V.pieces.indexOf(p) as number);

export interface CapDims { bandW: number; bandL: number; crownW: number; crownL: number; crownH: number; overW: number; overL: number; peak: number; headW: number; headL: number; headTop: number; clear: number }

const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function dimsOf(pos: Float32Array, cnt: number, region: (i: number) => number, piece: (i: number) => number, pc: number, fr: CapFrame, s: CapShapeParams | null): CapDims {
  const side = [fr.n[1] * fr.f[2] - fr.n[2] * fr.f[1], fr.n[2] * fr.f[0] - fr.n[0] * fr.f[2], fr.n[0] * fr.f[1] - fr.n[1] * fr.f[0]];
  let headTop = 0, cs0 = 0, cs1 = 0, cf0 = 0, cf1 = 0, top = 0, bf0 = 0, bf1 = 0, bs = 0, hs0 = 0, hs1 = 0, hf0 = 0, hf1 = 0, peak = 0;
  for (let i = 0; i < cnt; i++) {
    let p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const reg = region(i);
    if (piece(i) === 0 && (reg === R("hair") || reg === R("skin_head"))) {
      const d = sub(p, fr.c);
      const h = dot(d, fr.n);
      headTop = Math.max(headTop, h);
      if (Math.abs(h) < 0.006) {
        const f = dot(d, fr.f), sd = dot(d, side);
        hs0 = Math.min(hs0, sd); hs1 = Math.max(hs1, sd); hf0 = Math.min(hf0, f); hf1 = Math.max(hf1, f);
      }
      continue;
    }
    if (piece(i) !== pc || (reg !== R("cap") && reg !== R("cap_band"))) continue;
    if (s) p = deformCapPoint(p, fr, s);
    const d = sub(p, fr.c);
    const h = dot(d, fr.n), f = dot(d, fr.f), sd = dot(d, side);
    if (reg === R("cap_band")) {
      bf0 = Math.min(bf0, f); bf1 = Math.max(bf1, f); bs = Math.max(bs, Math.abs(sd));
      continue;
    }
    top = Math.max(top, h);
    if (h > 0.012) {
      cs0 = Math.min(cs0, sd); cs1 = Math.max(cs1, sd); cf0 = Math.min(cf0, f); cf1 = Math.max(cf1, f);
    } else if (f > fr.rf) peak = Math.max(peak, f - fr.rf);
  }
  const cm = (x: number) => +(x * 100).toFixed(1);
  return { bandW: cm(2 * bs), bandL: cm(bf1 - bf0), crownW: cm(cs1 - cs0), crownL: cm(cf1 - cf0), crownH: cm(top), overW: cm(cs1 - cs0 - (hs1 - hs0)), overL: cm(cf1 - cf0 - (hf1 - hf0)), peak: cm(peak), headW: cm(hs1 - hs0), headL: cm(hf1 - hf0), headTop: cm(headTop), clear: cm(top - headTop) };
}

export async function measureCaps(shapes: Record<string, CapShapeParams | null>) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const out: Record<string, Record<string, Record<string, CapDims>>> = {};
  for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
    const doc = await io.read(resolve(REPO, `assets/char/char.worker.${b}.glb`));
    for (const mesh of doc.getRoot().listMeshes()) {
      if (!/lod[02]$/.test(mesh.getName())) continue;
      const prim = mesh.listPrimitives()[0];
      const flat = (k: string, size: number) => { const a = prim.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
      const pos = flat("POSITION", 3), u0 = flat("TEXCOORD_0", 2), u1 = flat("TEXCOORD_1", 2);
      const cnt = prim.getAttribute("POSITION")!.getCount();
      const region = (i: number) => Math.floor(u0[i * 2] * 16), piece = (i: number) => Math.round(u1[i * 2 + 1]);
      const frames = capFrames(pos, cnt, region, piece, HW, R("cap_band"), R("cap"), FIT ? (i) => piece(i) === 0 && (region(i) === R("hair") || region(i) === R("skin_head")) : undefined);
      const m: Record<string, Record<string, CapDims>> = (out[mesh.getName()] = {});
      for (const pc of HW) {
        const fr = frames.get(pc);
        if (!fr) continue;
        const row: Record<string, CapDims> = {};
        for (const [k, s] of Object.entries(shapes)) {
          if (s && !FLAT.includes(pc)) continue; // only the flat caps are shaped per man
          row[k] = dimsOf(pos, cnt, region, piece, pc, fr, s);
        }
        m[V.pieces[pc]] = row;
      }
    }
  }
  return out;
}

const lerp = (r: readonly number[], x: number) => r[0] + (r[1] - r[0]) * x;
const at = (t: number): CapShapeParams => ({ ws: lerp(CAP_SHAPE.ws, t), hs: lerp(CAP_SHAPE.hs, t * t), pl: lerp(CAP_SHAPE.pl, t), fx: CAP_SHAPE.slump.fx * (0.4 + 0.6 * t), sx: CAP_SHAPE.slump.sx });

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const res = await measureCaps({ built: null, t0: at(0), t05: at(0.5), t1: at(1) });
  if (process.argv.includes("--json")) console.log(JSON.stringify(res, null, 1));
  else for (const [mesh, ps] of Object.entries(res)) for (const [p, row] of Object.entries(ps)) for (const [k, d] of Object.entries(row)) console.log(`${mesh.padEnd(20)} ${p.padEnd(14)} ${k.padEnd(6)} ${Object.entries(d).map(([a, v]) => `${a} ${v}`).join("  ")}`);
}
