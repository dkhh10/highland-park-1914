// fe-held-standins (D133 ruling 1): the stand-in man drawn for line men whose body has not arrived
// (world/src/crowdStandIn.ts standInManGeometry). Built in code from the body files' region and
// piece tables; checked here for the conventions the crowd's look nodes read.
// fe-dissolve (D137 ruling 3): three generic poses in one geometry (standInPose), placed per clip.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { standInPosesModule, STANDIN_POSES_MODULE_PATH } from "../tools/gen_standin_poses";
import * as THREE from "three/webgpu";
import { standInManGeometry, standInPlacement, STANDIN_STATURE_M } from "../src/crowdStandIn";
import { STANDIN_CLIPS, STANDIN_PLACE, STANDIN_POSES } from "../src/crowdStandInPoses";
import animCat from "../../assets/char/char.worker.anim.json";
import variants from "../../assets/char/char.worker.variants.json";

describe("stand-in man", () => {
  const g = standInManGeometry(animCat.regions, variants.pieces, 16, STANDIN_POSES);
  it("has position, normal, uv (region, AO), uv1 (wear, piece) and standInPose, Uint16 index", () => {
    expect(Object.keys(g.attributes).sort()).toEqual(["normal", "position", "standInPose", "uv", "uv1"]);
    expect(g.index?.array).toBeInstanceOf(Uint16Array);
    expect(g.getAttribute("position").count).toBeLessThan(65536);
  });
  it("uses only known regions and pieces, wear 1, AO in (0, 1]", () => {
    const uv = g.getAttribute("uv");
    const uv1 = g.getAttribute("uv1");
    const regions = new Set<string>();
    for (let i = 0; i < uv.count; i++) {
      const r = Math.floor(uv.getX(i) * 16);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(animCat.regions.length);
      regions.add(animCat.regions[r]);
      expect(uv.getY(i)).toBeGreaterThan(0);
      expect(uv.getY(i)).toBeLessThanOrEqual(1);
      expect(uv1.getX(i)).toBe(1);
      expect(variants.pieces[uv1.getY(i)]).toBeDefined();
    }
    for (const r of ["skin_head", "skin_hands", "torso_upper", "trousers", "boots", "cap"]) expect(regions.has(r)).toBe(true);
  });
  it("has the poses bench, brace, upright; each stands on the floor, below the modelled stature, facing +Z", () => {
    expect(STANDIN_POSES.map((p) => p.name)).toEqual(["bench", "brace", "upright"]);
    const P = g.getAttribute("position");
    const pose = g.getAttribute("standInPose");
    for (let k = 0; k < STANDIN_POSES.length; k++) {
      const b = new THREE.Box3();
      const v = new THREE.Vector3();
      let n = 0;
      for (let i = 0; i < P.count; i++) if (pose.getX(i) === k) (b.expandByPoint(v.fromBufferAttribute(P, i)), n++);
      expect(n).toBeGreaterThan(500);
      expect(b.min.y).toBeGreaterThanOrEqual(-0.001);
      expect(b.max.y).toBeGreaterThan(1.3);
      expect(b.max.y).toBeLessThanOrEqual(STANDIN_STATURE_M + 0.05);
      expect(b.max.z).toBeGreaterThan(k === 2 ? 0.1 : 0.3);
    }
    // the working poses bend: hips and head lower than upright
    expect(STANDIN_POSES[0].pos.head[1]).toBeLessThan(STANDIN_POSES[2].pos.head[1] - 0.1);
  });
  it("places every catalogue clip for every body; walk, carry and idle upright, brace clips in the brace pose", () => {
    const T = { clips: STANDIN_CLIPS, place: STANDIN_PLACE };
    expect([...STANDIN_CLIPS].sort()).toEqual(Object.keys(animCat.clips).sort());
    for (const b of Object.keys(animCat.bodies)) {
      expect(STANDIN_PLACE[b].length).toBe(STANDIN_CLIPS.length * 4);
      for (const c of STANDIN_CLIPS) {
        const e = standInPlacement(T, b, c, -1);
        expect(e.pose).toBeGreaterThanOrEqual(0);
        expect(e.pose).toBeLessThan(STANDIN_POSES.length);
        expect(Math.hypot(e.x, e.z), `${b} ${c}`).toBeLessThan(0.5);
        if (/^(walk\.loop|carry\.loop|idle\.stand)$/.test(c)) expect(e.pose).toBe(2);
        if (c.startsWith("fasten.brace.")) expect(e.pose).toBe(1);
      }
    }
    expect(standInPlacement(T, "b1", "no.such.clip", 2)).toEqual({ pose: 2, x: 0, z: 0, yaw: 0 });
    expect(standInPlacement(T, "b9", "work.generic.h27", 2)).toEqual({ pose: 2, x: 0, z: 0, yaw: 0 });
    expect(standInPlacement(T, "b1", null, 2).pose).toBe(2);
    expect(standInPlacement(T, "b1", "work.generic.h27.v9", 2)).toEqual(standInPlacement(T, "b1", "work.generic.h27", 2));
  });

  it("the committed pose table matches the shipped clips (re-run world/tools/gen_standin_poses.ts when clips change)", () => {
    const { body } = standInPosesModule();
    expect(readFileSync(STANDIN_POSES_MODULE_PATH, "utf8") === body, "world/src/crowdStandInPoses.ts is stale: run npx tsx world/tools/gen_standin_poses.ts").toBe(true);
  });
});
