// Crowd r39 (D235 ruling 4): the relaxed-hand limit (world/src/handPose.ts) on the shipped near clips. Per body and
// clip: the largest middle-joint excess over the knuckle (deg, relative to the bind pose) before and after, and the
// frames changed. Clips not matched by HAND_RELAX_CLIPS are reported unchanged.
//   npx tsx world/tools/hand_relax_report.ts
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as THREE from "three/webgpu";
import { HAND_RELAX_CLIPS, limitMidCurl } from "../src/handPose";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export interface HandRow { body: string; clip: string; before: number; after: number; frames: number }

function excess(k: ArrayLike<number>, p: ArrayLike<number>, rk: THREE.Quaternion, rp: THREE.Quaternion): number {
  const ang = (x: ArrayLike<number>, i: number, r: THREE.Quaternion) => { const q = r.clone().invert().multiply(new THREE.Quaternion(x[i * 4], x[i * 4 + 1], x[i * 4 + 2], x[i * 4 + 3])).normalize(); return (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI; };
  let w = -1e9;
  for (let i = 0; i < p.length / 4; i++) w = Math.max(w, ang(p, i, rp) - ang(k, Math.min(i, k.length / 4 - 1), rk));
  return w;
}

export async function handRelaxReport(bodies = ["b1", "b2", "b3", "b4", "b5"]): Promise<HandRow[]> {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const rows: HandRow[] = [];
  for (const b of bodies) {
    const doc = await io.read(resolve(REPO, `assets/char/char.worker.${b}.glb`));
    const rest = new Map<string, THREE.Quaternion>();
    for (const n of doc.getRoot().listNodes()) { const m = /(fingers2?_[LR])$/.exec(n.getName()); if (m) rest.set(m[1], new THREE.Quaternion(...(n.getRotation() as [number, number, number, number]))); }
    for (const a of doc.getRoot().listAnimations()) {
      const tr: Record<string, Float32Array> = {};
      for (const ch of a.listChannels()) { const m = /(fingers2?_[LR])$/.exec(ch.getTargetNode()?.getName() ?? ""); if (m && ch.getTargetPath() === "rotation") tr[m[1]] = Float32Array.from(ch.getSampler()!.getOutput()!.getArray()!); }
      let before = -1e9, after = -1e9, frames = 0;
      for (const s of ["L", "R"]) {
        const k = tr[`fingers_${s}`], p = tr[`fingers2_${s}`], rk = rest.get(`fingers_${s}`), rp = rest.get(`fingers2_${s}`);
        if (!k || !p || !rk || !rp) continue;
        before = Math.max(before, excess(k, p, rk, rp));
        if (HAND_RELAX_CLIPS.test(a.getName())) frames += limitMidCurl(k, p, rk, rp);
        after = Math.max(after, excess(k, p, rk, rp));
      }
      rows.push({ body: b, clip: a.getName(), before: +before.toFixed(1), after: +after.toFixed(1), frames });
    }
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  for (const r of await handRelaxReport()) if (r.frames) console.log(r.body, r.clip.padEnd(20), `excess ${r.before} -> ${r.after} deg, ${r.frames} frames`);
}
