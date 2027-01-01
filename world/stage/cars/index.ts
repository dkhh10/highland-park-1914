// StageModule "cars": Model T chassis in every stage, stands, trucks, lines, chains, hoists, parts and piles.
import { hyp } from "../core/hyp";
import * as THREE from "three/webgpu";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { HALL } from "../core/plan";
import type { StageContext, StageFrame, StageModule, Year } from "../contract";
import { Batch, CarPool, readParts, type Part, type View } from "./batch";
import { EYESIGHT } from "../eyes";
import { CAP } from "./caps";
import { Contacts } from "./contact";
import { Show } from "./show";
import { makeNut, splitSteering } from "./steering";
import { surfaces, type SurfaceSet } from "./surface";

/** ?set=carstats writes the cost of this module to the console. */
const REPORT = typeof location !== "undefined" && location.search.includes("carstats");

export function createModule(): StageModule {
  let ctx: StageContext, mats: SurfaceSet, year: Year = "1913", frameNo = 0, cut = true;
  const root = new THREE.Group(); root.name = "cars";
  const batches = new Map<string, Batch>();
  let pool: CarPool;
  const spot = new THREE.Sphere(new THREE.Vector3(), 1.6);
  const view: View = { frustum: new THREE.Frustum(), eye: new THREE.Vector3(), focal: 1000, shadowFar: 60, shadowX: -Infinity, bias: 1 };
  const PV = new THREE.Matrix4(), size = new THREE.Vector2();
  let contacts: Contacts;
  const put = (part: string, key: string | number, m: THREE.Matrix4, seed: number, dirt = 1, old?: THREE.Matrix4): void => batches.get(part)?.put(key, m, view, frameNo, seed, dirt, cut, old);
  let show: Show;
  const module: StageModule & { dev: unknown } = {
    id: "cars",
    async init(c) {
      ctx = c;
      view.bias = { high: 2, medium: 1.4, low: 0.8 }[c.tier]; view.shadowFar = { high: 60, medium: 40, low: 0 }[c.tier]; // bigger = finer meshes
      const q = /carbias([\d.]+)/.exec(typeof location === "undefined" ? "" : location.search); if (q) view.bias = Number(q[1]); // ?set=carbias1.4, for comparing
      const ktx = new KTX2Loader().setTranscoderPath(ctx.assetUrl("basis/")).detectSupport(ctx.renderer as never);
      const tex = async (n: string) => { const t = await ktx.loadAsync(ctx.assetUrl(`stage/cars/${n}.ktx2`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t as unknown as THREE.Texture; };
      const [detail, marks, car, gear] = await Promise.all([tex("detail"), tex("marks"), ctx.loadGlb("stage/cars/car.glb"), ctx.loadGlb("stage/cars/plant.glb")]);
      ktx.dispose();
      mats = surfaces(detail, marks);
      const parts = new Map([...readParts(car), ...readParts(gear)]); splitSteering(parts); makeNut(parts);
      pool = new CarPool(parts.values(), mats, (ctx.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend === true);
      for (const [n, p] of parts) batches.set(n, new Batch(p, pool, CAP[n] ?? 220));
      contacts = new Contacts();
      show = new Show(parts, put, (x, y, z, h) => contacts.put(x, y, z, h, view.eye));
      root.add(pool.draw.group, contacts.mesh);
      ctx.scene.add(root);
    },
    setYear(y) { year = y; cut = true; show.forget(); for (const b of batches.values()) b.forget(); mats.blueWheels.value = y === "1913" ? 1 : 0; },
    update(frame) {
      if (frame.year !== year) return;
      frameNo++;
      const cam = ctx.camera; cam.updateMatrixWorld();
      view.frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
      view.eye.setFromMatrixPosition(cam.matrixWorld); ctx.renderer.getDrawingBufferSize(size); view.focal = (size.y / 2) * cam.projectionMatrix.elements[5];
      const d = ctx.sun.direction; view.shadowX = d.x > 0.05 && d.y > 0.02 ? HALL.maxX - (3.7 * d.x) / d.y - 1 : -Infinity;
      for (const b of batches.values()) b.begin();
      contacts.begin();
      show.frame(frame, view.eye.z, (x, z, y = 0.4) => { spot.center.set(x, y, z); return hyp(x - view.eye.x, z - view.eye.z) < EYESIGHT && view.frustum.intersectsSphere(spot); }, view.eye);
      contacts.end();
      pool.draw.begin();
      for (const b of batches.values()) b.end(frameNo);
      pool.draw.end();
      if (REPORT && frameNo % 20 === 0) {
        const all = [...batches].map(([n, b]) => [n, b.cost()] as const), sum = [0, 1, 2, 3].map((k) => all.reduce((a, q) => a + q[1][k], 0));
        console.info(`cars ${year}: triangles ${sum[0]} + shadow ${sum[1]}, draws ${sum[2]} + ${sum[3]}; ${all.sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 16).map(([n, c]) => `${n} ${Math.round(c[0] / 1000)}k+${Math.round(c[1] / 1000)}k`).join(", ")}`);
      }
      cut = false;
    },
    blockers: () => show?.blockers ?? [],
    dev: { view, batches, root, get pool() { return pool; }, get mats() { return mats; }, get plant() { return show.plant; } }, // for dev/cost.ts
    dispose() { pool?.draw.dispose(); contacts?.dispose(); mats?.dispose(); root.removeFromParent(); },
  };
  return module;
}
export type { Part };
