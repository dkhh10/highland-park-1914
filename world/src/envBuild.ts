// Building shell at runtime (world_scene.md §12 "assembled building files"): the shell asset
// (floor, perimeter, rails) plus the instanced components placed by expandEnvInstances() from
// world/layout/plant.json, the same function the Blender preview and the packer use. Nothing
// here is tuned to a particular shell: a corrected plant.json or component asset changes the
// result without code changes.

import * as THREE from "three/webgpu";
import plantRaw from "../layout/plant.json";
import { loadAsset, MANIFEST_BY_ID, piecesAt, type Piece } from "./assets";
import { CulledInstances, type InstanceOpts } from "./instancing";
import { lightmapSTArray } from "./lighting/lightmap";
import { LIGHTING, LIGHTMAP_META, type Lighting } from "./lit/lit";
import { expandEnvInstances, type Instance } from "./instances";
import { loadPlant } from "./layout";
import { plantRotZToWorldQuat, plantScaleToWorld, plantToWorld } from "./frame";

export const SHELL_ID = "env.bldg.shop_se.shell";

export interface EnvResult {
  sets: CulledInstances[];
  shell: THREE.Object3D[];
  bounds: { min: [number, number]; max: [number, number] } | null;
  instances: number;
}

const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const scl = new THREE.Vector3();

export function instanceMatrix(i: Instance, out = new THREE.Matrix4()): THREE.Matrix4 {
  const p = plantToWorld({ X: i.X, Y: i.Y, Z: i.Z });
  const q = plantRotZToWorldQuat(i.rotZ);
  const s = plantScaleToWorld({ sx: i.sx, sy: i.sy, sz: i.sz });
  return out.compose(pos.set(p.x, p.y, p.z), quat.set(q[0], q[1], q[2], q[3]), scl.set(s[0], s[1], s[2]));
}

/** Lamp bulb height above the pendant asset's origin (manifest bbox of env.shop.lamp_pendant: lamp glass at the bottom). */
const LAMP_BULB_UP_M = 2.55;

export async function buildEnv(parent: THREE.Object3D, errors: string[], lit?: Lighting, gaps?: string[]): Promise<EnvResult> {
  const plant = loadPlant(plantRaw);
  const set = expandEnvInstances(plant);
  const ids = Object.keys(set.assets);
  const [shellAsset, ...assets] = await Promise.all([loadAsset(SHELL_ID, errors), ...ids.map((id) => loadAsset(id, errors))]);
  const sets: CulledInstances[] = [];
  let n = 0;
  const m = new THREE.Matrix4();
  const lamps: THREE.Vector3[] = [];
  ids.forEach((id, k) => {
    const a = assets[k];
    if (!a) return;
    const list = set.assets[id];
    // Baked instances: per-instance lightmapST in expandEnvInstances order (lightmap.ts).
    let st: Float32Array | null = null;
    if (lit && LIGHTMAP_META.instances[id]) {
      try {
        st = lightmapSTArray(LIGHTMAP_META, id, list.length);
      } catch (e) {
        gaps?.push(`lighting: ${(e as Error).message}; ${id} lit by the probes`);
      }
    }
    const opts: InstanceOpts = { castShadow: true, receiveShadow: true };
    if (lit && st) Object.assign(opts, { attr4: "lightmapST", materialFor: (p: Piece) => lit.bind(p.material, "inst") });
    const inst = new CulledInstances(a, parent, `env.${id}`, opts);
    list.forEach((i, j) => inst.add(instanceMatrix(i, m), undefined, st ? st.subarray(j * 4, j * 4 + 4) : undefined));
    if (id === LIGHTING.lamps.asset) for (const i of list) lamps.push(new THREE.Vector3(0, LAMP_BULB_UP_M, 0).applyMatrix4(instanceMatrix(i, m)));
    sets.push(inst);
    n += list.length;
  });
  lit?.setLampPositions(lamps);
  const shell: THREE.Object3D[] = [];
  if (shellAsset) {
    for (const p of piecesAt(shellAsset, 0)) {
      // Shell: floor faces take the planar floor lightmap; its own atlas covers 0.4 % (gap), so
      // the other faces take the probes.
      const mat = lit ? lit.bind(p.material, "floor") : p.material;
      const mesh = new THREE.Mesh(p.geometry, mat);
      mesh.name = `env.shell|${p.name}`;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(p.local);
      mesh.receiveShadow = true;
      mesh.castShadow = !/glass/i.test(p.material.name);
      parent.add(mesh);
      shell.push(mesh);
    }
  }
  const bb = MANIFEST_BY_ID[SHELL_ID]?.bbox_m;
  const bounds = bb && !Array.isArray(bb) ? { min: [bb.min[0], bb.min[2]] as [number, number], max: [bb.max[0], bb.max[2]] as [number, number] } : null;
  return { sets, shell, bounds, instances: n };
}
