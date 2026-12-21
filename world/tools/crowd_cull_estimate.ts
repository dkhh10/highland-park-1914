// Crowd r39 (D234 r3): the far-crowd triangles the per-man view culling (world/src/crowdCull.ts) saves in each
// matched view, by computation (no render). Men counted: the background layer (world/layout/background_se.json,
// with the runtime's seeded shift, bgJitter.ts) and the far-field layer's men (world/layout/farfield_se.json,
// expanded as the runtime does, nodeFarField), in the camera's state. The sim's line men are not counted: they
// stand along the line the matched cameras look at, so few of them are culled; the estimate is a lower bound.
// Triangles per far man: the body's lod2 triangle count (char.worker.anim.json bodies.*.farTriangles), the
// garment alternatives included (the far mesh draws all of them; the unworn ones collapse).
//
//   npx tsx world/tools/crowd_cull_estimate.ts
import * as THREE from "three/webgpu";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { MatchedCameraFile } from "../src/cameras";
import { plantToWorld } from "../src/frame";
import { bgJitter } from "../src/bgJitter";
import { farManInView } from "../src/crowdCull";
import { nodeFarField } from "./farfield_inventory";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const MATCHED_VIEWS = ["R001", "R002", "R003", "R004", "R108", "R110", "R111", "R112"];

export interface CullEstimate {
  view: string;
  state: string;
  men: number;
  drawn: number;
  culled: number;
  trianglesBefore: number;
  trianglesAfter: number;
  saved: number;
}

const inState = (s: string, st: string) => s === "AB" || s === st;

export function layerMen(repo = REPO): { id: string; state: string; body: string; pos: [number, number, number] }[] {
  const bg = JSON.parse(readFileSync(resolve(repo, "world/layout/background_se.json"), "utf8")) as { men: { id: string; at: { X: number; Y: number }; rotZ: number; body: string; state: string; group: string }[] };
  const out: { id: string; state: string; body: string; pos: [number, number, number] }[] = [];
  for (const x of bg.men) {
    const j = bgJitter(x.id, x.group);
    const rz = (x.rotZ * Math.PI) / 180;
    const w = plantToWorld({ X: x.at.X + (Math.cos(rz) * j.along) / 0.3048, Y: x.at.Y + (Math.sin(rz) * j.along) / 0.3048, Z: 0 });
    out.push({ id: x.id, state: x.state, body: x.body, pos: [w.x, 0, w.z] });
  }
  for (const x of nodeFarField(repo).men) {
    const w = plantToWorld({ X: x.X, Y: x.Y, Z: 0 });
    out.push({ id: x.id, state: x.state, body: x.body, pos: [w.x, 0, w.z] });
  }
  return out;
}

/** cameras.ts toMatched, repeated here because cameras.ts globs its files through vite (the test checks they agree). */
export function poseOf(c: MatchedCameraFile): { position: [number, number, number]; yaw: number; pitch: number; hfovDeg: number; aspect: number } {
  const p = plantToWorld(c.position);
  const t = plantToWorld(c.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  const hfov = c.hfov_deg ?? (c.focalLength_mm_35eq ? (2 * Math.atan(36 / (2 * c.focalLength_mm_35eq)) * 180) / Math.PI : 55);
  return { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: hfov, aspect: c.sensorAspect ?? 1.5 };
}

/** The runtime camera of a matched view (camera.ts: YXZ rotation, near 0.05 m, far 2000 m), aspect of the plate. */
export function matchedCamera(file: MatchedCameraFile): THREE.PerspectiveCamera {
  const m = poseOf(file);
  const vfov = (2 * Math.atan(Math.tan((m.hfovDeg * Math.PI) / 360) / m.aspect) * 180) / Math.PI;
  const cam = new THREE.PerspectiveCamera(vfov, m.aspect, 0.05, 2000);
  cam.rotation.order = "YXZ";
  cam.position.set(...m.position);
  cam.rotation.set(m.pitch, m.yaw, 0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

export function cullEstimate(repo = REPO): CullEstimate[] {
  const anim = JSON.parse(readFileSync(resolve(repo, "assets/char/char.worker.anim.json"), "utf8")) as { bodies: Record<string, { farTriangles: number }> };
  const men = layerMen(repo);
  const files = readdirSync(resolve(repo, "world/cameras")).filter((f) => /^R\d+\.json$/.test(f));
  const out: CullEstimate[] = [];
  for (const view of MATCHED_VIEWS) {
    const f = files.find((x) => x === `${view}.json`);
    if (!f) continue;
    const file = JSON.parse(readFileSync(resolve(repo, "world/cameras", f), "utf8")) as MatchedCameraFile;
    const cam = matchedCamera(file);
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const mine = men.filter((x) => inState(x.state, file.state));
    let before = 0, after = 0, drawn = 0;
    for (const x of mine) {
      const t = anim.bodies[x.body]?.farTriangles ?? 0;
      before += t;
      if (farManInView(fr, x.pos)) {
        after += t;
        drawn++;
      }
    }
    out.push({ view, state: file.state, men: mine.length, drawn, culled: mine.length - drawn, trianglesBefore: before, trianglesAfter: after, saved: before - after });
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) console.log(JSON.stringify(cullEstimate(), null, 1));
