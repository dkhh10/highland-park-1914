// fe-first-view: the body stand-ins (world/src/crowdStandIn.ts) carry the exact vertex layout of
// every shipped body file, so the render states built on them during pre-show are the ones the
// real bodies use. A body file with another layout fails here.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { BODY_FAR_LAYOUT, BODY_INDEX_TYPE, BODY_NEAR_LAYOUT, GLTF_TO_THREE, standInGeometry, standInNearMan, type StandInAttr } from "../src/crowdStandIn";
import animCat from "../../assets/char/char.worker.anim.json";

const CHAR = resolve(__dirname, "../../assets/char");
const glbJson = (f: string) => {
  const b = readFileSync(resolve(CHAR, f));
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString()) as {
    meshes: { name: string; primitives: { attributes: Record<string, number>; indices: number }[] }[];
    accessors: { componentType: number; type: string; normalized?: boolean }[];
    skins?: { joints: number[] }[];
  };
};
const ITEM: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const bodies = readdirSync(CHAR).filter((f) => /^char\.worker\.b\d+\.glb$/.test(f));
const layoutOf = (j: ReturnType<typeof glbJson>, mesh: string): StandInAttr[] => {
  const m = j.meshes.find((x) => x.name.endsWith(mesh));
  if (!m) throw new Error(`no mesh ${mesh}`);
  return Object.entries(m.primitives[0].attributes)
    .filter(([k]) => k !== "_COVER") // per-vertex cover mask, dropped before the first draw (crowd.ts wornGeometry)
    .map(([k, i]) => ({ name: GLTF_TO_THREE[k] ?? k, componentType: j.accessors[i].componentType as StandInAttr["componentType"], itemSize: ITEM[j.accessors[i].type], normalized: !!j.accessors[i].normalized }))
    .sort((a, b) => a.name.localeCompare(b.name));
};
const sorted = (l: readonly StandInAttr[]) => [...l].sort((a, b) => a.name.localeCompare(b.name));

describe("worker body stand-ins", () => {
  it("covers all five bodies", () => {
    expect(bodies.length).toBe(Object.keys(animCat.bodies).length);
  });
  for (const f of bodies) {
    it(`${f}: lod0 is the near layout, lod2 the far layout, 16-bit indices, joints as the catalogue`, () => {
      const j = glbJson(f);
      expect(layoutOf(j, "_lod0")).toEqual(sorted(BODY_NEAR_LAYOUT));
      expect(layoutOf(j, "_lod2")).toEqual(sorted(BODY_FAR_LAYOUT));
      for (const m of j.meshes) expect(j.accessors[m.primitives[0].indices].componentType).toBe(BODY_INDEX_TYPE);
      expect(j.skins?.[0].joints.length).toBe(animCat.joints.length);
    });
  }
  it("builds the geometry three's render-object key sees", () => {
    const g = standInGeometry(BODY_NEAR_LAYOUT, "t");
    for (const a of BODY_NEAR_LAYOUT) {
      const x = g.getAttribute(a.name) as THREE.BufferAttribute;
      expect(x.itemSize).toBe(a.itemSize);
      expect(x.normalized).toBe(a.normalized);
      expect(x.count).toBe(3);
    }
    expect(g.index?.array).toBeInstanceOf(Uint16Array);
  });
  it("near stand-in is hidden, below the floor, skinned with the catalogue's joints", () => {
    const m = standInNearMan(new THREE.MeshStandardNodeMaterial(), animCat.joints.length, true, true);
    expect(m.visible).toBe(false);
    expect(m.position.y).toBeLessThan(-100);
    expect(m.skeleton.bones.length).toBe(animCat.joints.length);
    expect(m.scale.x).toBe(-1);
  });
});
