// StageModule "cars": Model T chassis in every stage, stands, trucks, lines, chains, hoists, parts and piles.
import * as THREE from "three/webgpu";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { HALL, B as LINES } from "../core/plan";
import type { StageContext, StageFrame, StageModule, WalkBlocker, Year } from "../contract";
import { Batch, CarPool, readParts, type Part, type View } from "./batch";
import { AXLE_Z, GIVE, GROUPS, Shares, HUB_Y, arrivals, groupsOf, rolls, spinning, stand, standOn, wheelMatrix, wheelsArriving } from "./car";
import { CAP } from "./caps";
import { Carry } from "./carry";
import { Contacts } from "./contact";
import { Loads, Plant, STARTER_S } from "./plant";
import { surfaces, type SurfaceSet } from "./surface";

const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** ?set=carstats writes the cost of this module to the console. */
const REPORT = typeof location !== "undefined" && location.search.includes("carstats");

export function createModule(): StageModule {
  let ctx: StageContext, mats: SurfaceSet, year: Year = "1913", frameNo = 0, cut = true, plant: Plant;
  const root = new THREE.Group(); root.name = "cars";
  const batches = new Map<string, Batch>();
  let pool: CarPool;
  const view: View = { frustum: new THREE.Frustum(), eye: new THREE.Vector3(), focal: 1000, shadowFar: 60, shadowX: -Infinity, bias: 1 };
  const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), PV = new THREE.Matrix4(), size = new THREE.Vector2(), eul = new THREE.Euler();
  const shares = new Shares();
  const roll = new Map<number, number>(), spin = new Map<number, number>();
  let blockers: WalkBlocker[] = [], contacts: Contacts;
  const on = stand(), W = new THREE.Vector3();
  const put = (part: string, key: string | number, m: THREE.Matrix4, seed: number, dirt = 1, old?: THREE.Matrix4): void => batches.get(part)?.put(key, m, view, frameNo, seed, dirt, cut, old);
  let carry: Carry;
  function cars(f: StageFrame): void {
    const dt = f.paused ? 0 : f.dt * f.speed;
    for (const c of f.cars) {
      const seed = hash(c.id), has = groupsOf(f.year, c.stage, c.fitted), dirt = 0.75 + 0.6 * hash(c.id + 0.5);
      const r = ((roll.get(c.id) ?? seed * 6.28) + (f.year === "1913" || rolls(c, LINES.southZ - c.z, LINES.chainEndM) ? c.rolled / HUB_Y : 0)) % (Math.PI * 2000); roll.set(c.id, r);
      M.copy(standOn(c, f.year, has.has("wheels"), on).m);
      if (c.stage === "started") { const t = f.t / 1000; A.makeTranslation(0.0004 * Math.sin(t * 71 + seed * 9), 0.0005 * Math.sin(t * 83), 0); if (!f.paused) M.multiply(A); }
      for (const g of GROUPS) if (has.has(g)) { const m = carry.toCar(f, c, g, M); if (m) put(g, c.id, m, seed, dirt); }
      carry.seen(c.id, has);
      for (const a of arrivals(c, has)) { B.makeRotationFromEuler(eul.set(a.rx, 0, a.rz)).setPosition(a.x, a.y, a.z).premultiply(M); put(a.group, c.id, B, seed, dirt); }
      const wa = has.has("wheels") ? null : wheelsArriving(c);
      if (has.has("wheels") || wa) for (let i = 0; i < 4; i++) {
        const d = wa ? wa[i] : 0; if (!Number.isFinite(d)) continue;
        let s = spin.get(c.id) ?? 0; if (i === 2 && spinning(c, LINES.southZ - c.z - AXLE_Z, STARTER_S)) spin.set(c.id, (s += Math.min(0.5, dt) * 9));
        put(i < 2 ? "wheel_f" : "wheel_r", c.id * 4 + i, wheelMatrix(i, r * (1 + 0.003 * i) + i * 1.7 + seed * 5 + (i > 1 ? s : 0), d, B, on.lift[i]).premultiply(M), hash(c.id * 4 + i + 0.25), dirt);
        if (on.on && !wa) { W.setFromMatrixPosition(B); contacts.put(W.x, W.y - HUB_Y + GIVE, W.z, c.heading, view.eye); }
      }
      const h = Math.abs(Math.sin(c.heading)) > 0.7 ? [1.75, 0.8] : [0.8, 1.75];
      if (c.y < 1.2) blockers.push({ minX: c.x - h[0], maxX: c.x + h[0], minZ: c.z - h[1], maxZ: c.z + h[1] });
    }
  }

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
      const parts = new Map([...readParts(car), ...readParts(gear)]);
      plant = new Plant(new Loads(parts), put);
      carry = new Carry(parts, plant, put);
      pool = new CarPool(parts.values(), mats, (ctx.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend === true);
      for (const [n, p] of parts) batches.set(n, new Batch(p, pool, CAP[n] ?? 220));
      contacts = new Contacts();
      root.add(pool.draw.group, contacts.mesh);
      ctx.scene.add(root);
    },
    setYear(y) { year = y; cut = true; roll.clear(); spin.clear(); carry.forget(); plant.forget(); shares.forget(); for (const b of batches.values()) b.forget(); mats.blueWheels.value = y === "1913" ? 1 : 0; },
    update(frame) {
      if (frame.year !== year) return;
      const f: StageFrame = { ...frame, cars: shares.apply(frame) };
      frameNo++;
      const cam = ctx.camera; cam.updateMatrixWorld();
      view.frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
      view.eye.setFromMatrixPosition(cam.matrixWorld); ctx.renderer.getDrawingBufferSize(size); view.focal = (size.y / 2) * cam.projectionMatrix.elements[5];
      const d = ctx.sun.direction; view.shadowX = d.x > 0.05 && d.y > 0.02 ? HALL.maxX - (3.7 * d.x) / d.y - 1 : -Infinity;
      blockers = [];
      for (const b of batches.values()) b.begin();
      contacts.begin();
      carry.hands(f);
      cars(f);
      if (f.year === "1913") plant.year1913(f, blockers); else { plant.eyeZ = view.eye.z; plant.year1914(f, blockers); }
      contacts.end();
      pool.draw.begin();
      for (const b of batches.values()) b.end(frameNo);
      pool.draw.end();
      if (REPORT && frameNo % 20 === 0) {
        const all = [...batches].map(([n, b]) => [n, b.cost()] as const), sum = [0, 1, 2, 3].map((k) => all.reduce((a, q) => a + q[1][k], 0));
        console.info(`cars ${f.year}: triangles ${sum[0]} + shadow ${sum[1]}, draws ${sum[2]} + ${sum[3]}; ${all.sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 16).map(([n, c]) => `${n} ${Math.round(c[0] / 1000)}k+${Math.round(c[1] / 1000)}k`).join(", ")}`);
      }
      cut = false;
    },
    blockers: () => blockers,
    dev: { view, batches, root, get pool() { return pool; }, get mats() { return mats; }, get plant() { return plant; } }, // for dev/cost.ts
    dispose() { pool?.draw.dispose(); contacts?.dispose(); mats?.dispose(); root.removeFromParent(); },
  };
  return module;
}
export type { Part };
