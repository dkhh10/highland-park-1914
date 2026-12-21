/// <reference types="vite/client" />
// Crowd r39 (D234 r3): per-man view culling of the far crowd (world/src/crowdCull.ts, used by Crowd.update).
import * as THREE from "three/webgpu";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cameraFrustum, drawFarMan, farManInView, FAR_CULL_CENTRE_Y_M, FAR_CULL_RADIUS_M, FAR_CULL_TOOL_M } from "../src/crowdCull";
import { MATCHED_CAMERAS } from "../src/cameras";
import { cullEstimate, MATCHED_VIEWS, poseOf } from "../tools/crowd_cull_estimate";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

function camAt(pos: [number, number, number], yaw = 0, pitch = 0, hfovDeg = 50, aspect = 1.5): THREE.PerspectiveCamera {
  const vfov = (2 * Math.atan(Math.tan((hfovDeg * Math.PI) / 360) / aspect) * 180) / Math.PI;
  const c = new THREE.PerspectiveCamera(vfov, aspect, 0.05, 2000);
  c.rotation.order = "YXZ";
  c.position.set(...pos);
  c.rotation.set(pitch, yaw, 0);
  c.updateMatrixWorld(true);
  c.updateProjectionMatrix();
  return c;
}

describe("far crowd view culling (crowd r39, D234 r3)", () => {
  // camera at eye height looking down -Z (yaw 0)
  const fr = cameraFrustum(camAt([0, 1.6, 0]));

  it("draws a man inside the frustum", () => {
    expect(farManInView(fr, [0, 0, -10])).toBe(true);
    expect(farManInView(fr, [3, 0, -40])).toBe(true);
    expect(drawFarMan(farManInView(fr, [0, 0, -10]), false)).toBe(true);
  });

  it("does not draw a man outside the frustum (behind, far to the side)", () => {
    expect(farManInView(fr, [0, 0, 10])).toBe(false);
    expect(farManInView(fr, [40, 0, -5])).toBe(false);
    expect(farManInView(fr, [-40, 0, -5])).toBe(false);
    expect(drawFarMan(farManInView(fr, [0, 0, 10]), false)).toBe(false);
  });

  it("keeps a man whose reach, not his root, crosses the frustum edge", () => {
    // hfov 50: the left edge at depth 10 m lies 10 tan 25 = 4.66 m to the side; a root 1.2 m beyond it is kept
    // because his arm can reach in (cull radius FAR_CULL_RADIUS_M, edge distance 1.2 cos 25 = 1.09 m)
    const edge = 10 * Math.tan((25 * Math.PI) / 180);
    expect(farManInView(fr, [-(edge + 1.2), 0, -10])).toBe(true);
    // and dropped once even his reach is out (edge distance > radius)
    expect(farManInView(fr, [-(edge + FAR_CULL_RADIUS_M / Math.cos((25 * Math.PI) / 180) + 0.05), 0, -10])).toBe(false);
  });

  it("never culls a man holding a carried unit (the unit's drawn-once check counts it in his hands)", () => {
    expect(drawFarMan(false, true)).toBe(true);
    expect(drawFarMan(true, true)).toBe(true);
  });

  it("is a pure function of camera and position (deterministic, no sim input)", () => {
    const a = [...Array(50).keys()].map((i) => farManInView(fr, [Math.sin(i) * 30, 0, Math.cos(i * 1.3) * 30]));
    const b = [...Array(50).keys()].map((i) => farManInView(fr, [Math.sin(i) * 30, 0, Math.cos(i * 1.3) * 30]));
    expect(a).toEqual(b);
  });

  it("the cull radius covers the measured body reach plus the tool margin", () => {
    // world/tools/crowd_cull_bound.ts, r39: largest skinned lod2 vertex distance from the centre over all
    // bodies, clips and variants is 1.307 m (b2, place.small_part.magnet.h27). Re-run the tool after a clip rebuild.
    const measured = 1.307;
    expect(FAR_CULL_CENTRE_Y_M).toBe(0.9);
    expect(FAR_CULL_RADIUS_M).toBeGreaterThanOrEqual(measured + FAR_CULL_TOOL_M);
  });

  it("Crowd.update skips the far instance through drawFarMan and still adds occluder spheres", () => {
    const src = readFileSync(resolve(REPO, "world/src/crowd.ts"), "utf8");
    const at = src.indexOf("if (!drawFarMan(farIn, isCarry && !!propAsset))");
    expect(at).toBeGreaterThan(0);
    const block = src.slice(at, src.indexOf("const set = body.far[mirror ? 1 : 0];", at));
    expect(block).toMatch(/addSpheres/);
    expect(block).toMatch(/st\.culled\+\+/);
    expect(block).toMatch(/continue;/);
  });

  it("the near in-view test uses the same 1.7 m sphere (D235 ruling 1; was 1.2 m, under the measured reach)", () => {
    const src = readFileSync(resolve(REPO, "world/src/crowd.ts"), "utf8");
    const at = src.indexOf("private inView(pos: [number, number, number]): boolean {");
    expect(at).toBeGreaterThan(0);
    const body = src.slice(at, src.indexOf("}", at));
    expect(body).toMatch(/return farManInView\(this\.frustum, pos\);/);
    expect(src).not.toMatch(/sphere\.radius = 1\.2/);
    // a man whose root is 1.5 m outside the left edge (beyond the old 1.2 m sphere) can still reach in: he stays near-eligible
    const edge = 10 * Math.tan((25 * Math.PI) / 180);
    expect(farManInView(fr, [-(edge + 1.5), 0, -10])).toBe(true);
  });

  it("the estimate's camera equals the runtime's matched camera", () => {
    for (const v of MATCHED_VIEWS) {
      const file = JSON.parse(readFileSync(resolve(REPO, `world/cameras/${v}.json`), "utf8"));
      const a = poseOf(file);
      const b = MATCHED_CAMERAS[v];
      expect(b).toBeDefined();
      expect(a.position).toEqual(b.position);
      expect(a.yaw).toBeCloseTo(b.yaw, 12);
      expect(a.pitch).toBeCloseTo(b.pitch, 12);
      expect(a.hfovDeg).toBeCloseTo(b.hfovDeg, 12);
      expect(a.aspect).toBe(b.aspect);
    }
  });

  it("culls far men in every matched view (layer men; triangle saving by computation)", () => {
    const est = cullEstimate();
    expect(est.map((e) => e.view)).toEqual(MATCHED_VIEWS);
    for (const e of est) {
      expect(e.culled).toBeGreaterThan(100);
      expect(e.saved).toBeGreaterThan(150_000);
      expect(e.drawn + e.culled).toBe(e.men);
    }
  });
});
