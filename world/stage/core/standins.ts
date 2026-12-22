// Plain stand-ins for hall, men and cars until the real modules arrive. Boxes with the right
// size, place and motion: enough to judge choreography, light and timing, nothing more.

import * as THREE from "three/webgpu";
import type { StageContext, StageFrame, StageModule, WalkBlocker, Year } from "../contract";
import { B, CAR, COLUMN_HALF, COLUMN_X, COLUMN_Z, FT, HALL, JOHN_R, SHAFTS_FT, carYOnRail, wx, wz } from "./plan";

const UP = new THREE.Vector3(0, 1, 0);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Instanced boxes: every part of a figure is one InstancedMesh, so velocity comes from three itself. */
class Parts {
  readonly meshes: THREE.InstancedMesh[] = [];
  private readonly m = new THREE.Matrix4();
  constructor(scene: THREE.Object3D, readonly max: number, parts: { g: THREE.BufferGeometry; c: number; rough?: number; metal?: number }[]) {
    for (const p of parts) {
      const mesh = new THREE.InstancedMesh(p.g, new THREE.MeshStandardNodeMaterial({ color: p.c, roughness: p.rough ?? 0.85, metalness: p.metal ?? 0 }), max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      this.meshes.push(mesh);
    }
  }
  begin(): void { for (const m of this.meshes) m.count = 0; }
  put(part: number, base: THREE.Matrix4, local?: THREE.Matrix4): void {
    const m = this.meshes[part];
    if (m.count >= this.max) return;
    m.setMatrixAt(m.count++, local ? this.m.multiplyMatrices(base, local) : base);
  }
  end(): void { for (const m of this.meshes) m.instanceMatrix.needsUpdate = true; }
}
const pose = (x: number, y: number, z: number, h: number, out = new THREE.Matrix4()) => out.makeRotationAxis(UP, h).setPosition(x, y, z);

export function standInHall(): StageModule {
  const both = new THREE.Group(), g1914 = new THREE.Group();
  const blockers: WalkBlocker[] = [];
  return {
    id: "hall",
    async init(ctx: StageContext) {
      const lam = (c: number, r = 0.9) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: r });
      const concrete = lam(0xa9a59b), paint = lam(0xd9d4c6), dado = lam(0x3d3b36), steel = lam(0x2b2c2a, 0.6);
      const floor = lam(0x4a463f, 0.42);
      const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = both) => {
        const o = new THREE.Mesh(g, m);
        o.castShadow = o.receiveShadow = true;
        parent.add(o);
        return o;
      };
      const W = HALL.maxX - HALL.minX, D = HALL.southZ - HALL.northZ, cx = (HALL.minX + HALL.maxX) / 2, cz = (HALL.southZ + HALL.northZ) / 2, H = JOHN_R.clearHeight * FT;
      add(box(W + 1, 0.3, D + 1, cx, -0.15, cz), floor);
      add(box(60, 0.3, D + 80, HALL.maxX + 30.6, -0.2, cz), lam(0x6d675c));
      add(box(W + 1, 0.3, D + 1, cx, H + 0.15, cz), paint);
      add(box(0.4, H, D, HALL.minX - 0.2, H / 2, cz), paint);
      add(box(W, H, 0.4, cx, H / 2, HALL.southZ + 0.2), paint);
      add(box(W, H, 0.4, cx, H / 2, HALL.northZ - 0.2), paint);
      for (const x of COLUMN_X) for (const z of COLUMN_Z) {
        add(new THREE.CylinderGeometry(COLUMN_HALF, COLUMN_HALF, H, 20).translate(x, H / 2, z), paint);
        add(new THREE.CylinderGeometry(COLUMN_HALF * 1.02, COLUMN_HALF * 1.02, 1.2, 20).translate(x, 0.6, z), dado);
        add(new THREE.CylinderGeometry(0.95, COLUMN_HALF, 0.75, 20).translate(x, H - 0.37, z), paint);
      }
      // east wall: piers, sill, sash bars, door D
      const ew = HALL.maxX + 0.19, bay = 20 * FT, sill = 0.95, top = H - 0.35;
      const bars: THREE.Matrix4[] = [];
      for (const y of JOHN_R.facadeY) {
        const z = wz(y);
        if (z > HALL.southZ + 1 || z < HALL.northZ - 1) continue;
        add(box(0.38, H, 0.9, ew, H / 2, z), concrete);
        const mid = z - bay / 2;
        if (mid < HALL.northZ || Math.abs(mid - HALL.door.z) < bay / 2) continue;
        add(box(0.38, sill, bay, ew, sill / 2, mid), concrete);
        add(box(0.38, H - top, bay, ew, (H + top) / 2, mid), concrete);
        for (let i = 0; i <= 15; i++) bars.push(new THREE.Matrix4().makeScale(0.04, top - sill, 0.028).setPosition(ew, (top + sill) / 2, mid - (bay - 0.9) / 2 + (i / 15) * (bay - 0.9)));
        for (let i = 0; i <= 5; i++) bars.push(new THREE.Matrix4().makeScale(0.04, 0.028, bay - 0.9).setPosition(ew, sill + (i / 5) * (top - sill), mid));
      }
      const sash = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, bars.length);
      bars.forEach((m, i) => sash.setMatrixAt(i, m));
      sash.castShadow = sash.receiveShadow = true;
      both.add(sash);
      for (const s of SHAFTS_FT) {
        const x0 = wx(s.X[0]), x1 = wx(s.X[1]), z0 = wz(s.Y[1]), z1 = wz(s.Y[0]);
        add(box(x1 - x0, H, z1 - z0, (x0 + x1) / 2, H / 2, (z0 + z1) / 2), paint);
        blockers.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
      }
      for (const x of COLUMN_X) for (const z of COLUMN_Z) blockers.push({ minX: x - COLUMN_HALF, maxX: x + COLUMN_HALF, minZ: z - COLUMN_HALF, maxZ: z + COLUMN_HALF });
      // sky light through the sash, bounced: a plain fill, in the stage's units (klx, see pipeline.ts)
      const sky = new THREE.HemisphereLight(0xcfdcf2, 0x9a8a74, 0.45);
      both.add(sky);
      // the street outside, bright: a gradient card for the windows
      ctx.scene.add(both, g1914);
      ctx.gap("stand-in hall: box model, no baked light");
      // rails of the three lines
      B.lineX.forEach((x, i) => {
        for (const s of [-0.45, 0.45]) add(box(0.09, 0.16, B.chainEndM, x + s, B.railTop[i] - 0.08, B.southZ - B.chainEndM / 2), steel, g1914);
        for (let q = 0; q < B.chainEndM; q += 2.44) add(box(1, 0.06, 0.06, x, B.railTop[i] - 0.2, B.southZ - q), steel, g1914), add(box(0.08, B.railTop[i] - 0.16, 0.08, x - 0.45, (B.railTop[i] - 0.16) / 2, B.southZ - q), steel, g1914), add(box(0.08, B.railTop[i] - 0.16, 0.08, x + 0.45, (B.railTop[i] - 0.16) / 2, B.southZ - q), steel, g1914);
      });
    },
    setYear(y: Year) { g1914.visible = y === "1914"; },
    update() {},
    blockers: () => blockers,
    dispose() { both.removeFromParent(); g1914.removeFromParent(); },
  };
}

export function standInMen(): StageModule {
  let P: Parts, C: Parts;
  const I = new THREE.Matrix4(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), phase = new Map<string, number>();
  const wear = [0x2f3a4a, 0x57534a, 0x3a3733, 0x6a6253, 0x23272e];
  return {
    id: "men",
    async init(ctx) {
      const leg = box(0.13, 0.84, 0.15, 0, -0.42, 0), arm = box(0.09, 0.62, 0.1, 0, -0.29, 0);
      C = new Parts(ctx.scene, 700, wear.map((c) => ({ g: box(0.42, 0.6, 0.24, 0, 0.3, 0), c })));
      P = new Parts(ctx.scene, 1400, [{ g: leg, c: 0x2c2a28 }, { g: arm, c: 0xb9b1a0 }, { g: new THREE.SphereGeometry(0.115, 12, 9).translate(0, 0.76, 0.01), c: 0xb98a6c }, { g: new THREE.CylinderGeometry(0.13, 0.125, 0.07, 12).translate(0, 0.86, 0.02), c: 0x35302a }, { g: box(0.34, 0.26, 0.3), c: 0x4b443b }]);
      ctx.gap("stand-in men: boxes");
    },
    setYear() { phase.clear(); },
    update(f: StageFrame) {
      P.begin(); C.begin();
      const dt = f.paused ? 0 : f.dt * f.speed;
      for (const m of f.men) {
        const sit = m.op === "stage.drive" && m.action === "rest";
        const seed = m.id.length * 7 + Number(m.id.slice(1));
        let ph = phase.get(m.id) ?? seed;
        ph += m.speed > 0.2 ? (m.speed * dt * Math.PI * 2) / 1.45 : 0;
        phase.set(m.id, ph);
        const t = f.t / 1000 + seed, walk = m.speed > 0.2, work = m.action === "work" && !walk;
        const crouch = work && (m.reach === "floor" || m.reach === "low") ? 0.34 : 0, lean = work ? 0.55 + 0.08 * Math.sin(t * 2.1) + crouch * 0.6 : m.action === "push_truck" ? 0.35 : 0.03;
        pose(m.x, m.y + (sit ? -0.02 : 0.86 - crouch), m.z, m.heading, M);
        M.multiply(T.makeRotationX(lean));
        C.put(seed % wear.length, M);
        P.put(2, M); P.put(3, M);
        const swing = walk ? Math.sin(ph) * 0.5 : 0;
        const reachA = work ? -1.25 - 0.35 * Math.sin(t * 3.1) : m.action === "push_truck" || m.action === "carry" ? -1.2 : 0;
        for (const s of [-1, 1]) {
          T.makeRotationX((work ? reachA + s * 0.25 * Math.sin(t * 4.3) : reachA || -swing * s)).setPosition(s * 0.26, 0.55, 0);
          P.put(1, M, T);
          pose(m.x, m.y + (sit ? 0 : 0.86 - crouch), m.z, m.heading, I);
          T.makeRotationX(sit ? -1.35 : swing * s - (crouch ? 0.7 * s : 0)).setPosition(s * 0.1, 0, 0);
          P.put(0, I, T);
        }
        if (m.carrying) { T.makeTranslation(0, 0.25, 0.42); P.put(4, M, T); }
      }
      P.end(); C.end();
    },
    dispose() { for (const m of [...P.meshes, ...C.meshes]) m.removeFromParent(); },
  };
}

const STAGES = ["brackets", "springs", "axles", "front_guards", "frame", "tank", "motor", "dash", "muffler", "pans", "wheels", "components", "radiator", "started", "driven_off"];
export function standInCars(): StageModule {
  let P: Parts, K: Parts;
  let blockers: WalkBlocker[] = [];
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), roll = new Map<string | number, number>();
  return {
    id: "cars",
    async init(ctx) {
      const rail = box(0.06, 0.1, 3.05, 0.26, 0.58, 0), rail2 = box(0.06, 0.1, 3.05, -0.26, 0.58, 0);
      const wheel = new THREE.CylinderGeometry(0.381, 0.381, 0.07, 28).rotateZ(Math.PI / 2);
      const spokes = new THREE.CylinderGeometry(0.31, 0.31, 0.075, 12).rotateZ(Math.PI / 2);
      P = new Parts(ctx.scene, 600, [
        { g: rail, c: 0x1f2224, rough: 0.45, metal: 0.6 }, { g: rail2, c: 0x1f2224, rough: 0.45, metal: 0.6 }, { g: box(1.42, 0.07, 0.07, 0, 0.381, 1.27), c: 0x2a2d2e, metal: 0.6, rough: 0.5 }, { g: box(1.42, 0.1, 0.1, 0, 0.381, -1.27), c: 0x2a2d2e, metal: 0.6, rough: 0.5 },
        { g: box(0.36, 0.55, 0.75, 0, 0.72, 0.95), c: 0x4c5051, metal: 0.5, rough: 0.5 }, { g: box(0.62, 0.52, 0.09, 0, 1.0, 1.55), c: 0xa98b45, metal: 0.8, rough: 0.35 }, { g: box(1.0, 0.5, 0.05, 0, 0.95, 0.42), c: 0x4a3524 }, { g: new THREE.CylinderGeometry(0.16, 0.16, 0.95, 16).rotateZ(Math.PI / 2).translate(0, 0.8, -0.35), c: 0x6b1f1a, rough: 0.5 },
        { g: wheel, c: 0xd8d2c2 }, { g: spokes, c: 0x6d5236 }, { g: new THREE.TorusGeometry(0.19, 0.014, 6, 20).rotateX(-0.9).translate(0.3, 1.35, -0.12), c: 0x1b1410 },
      ]);
      K = new Parts(ctx.scene, 1200, [{ g: box(0.72, 0.06, 1.7, 0, 0.42, 0), c: 0x6f583c }, { g: new THREE.CylinderGeometry(0.17, 0.17, 0.06, 14).rotateZ(Math.PI / 2), c: 0x2b2a28 }, { g: box(0.42, 0.42, 0.42, 0, 0.21, 0), c: 0x5b5850, metal: 0.3 }, { g: box(0.5, 0.35, 0.8, 0, 0.64, 0), c: 0x57584f }]);
      ctx.gap("stand-in cars: boxes");
    },
    setYear() { roll.clear(); },
    update(f: StageFrame) {
      P.begin(); K.begin();
      blockers = [];
      for (const c of f.cars) {
        const s = c.stage === null ? -1 : STAGES.indexOf(c.stage), fit = new Set(c.fitted ?? []);
        const r = (roll.get(c.id) ?? c.id) + c.rolled / CAR.wheelR;
        roll.set(c.id, r);
        pose(c.x, c.y, c.z, c.heading, M);
        const a = f.year === "1913";
        if (!a || s >= 4) { P.put(0, M); P.put(1, M); }
        if (a || s >= 2) { P.put(2, M); P.put(3, M); }
        if (a ? s >= 11 || fit.has("motor") : s >= 6) P.put(4, M);
        if (a ? s >= 11 || fit.has("radiator") : s >= 12) P.put(5, M);
        if (a ? s >= 11 || fit.has("dash") : s >= 7) { P.put(6, M); P.put(10, M); }
        if (a ? s >= 11 || fit.has("tank") : s >= 5) P.put(7, M);
        if (s >= 10) for (const [x, z] of [[0.71, 1.27], [-0.71, 1.27], [0.71, -1.27], [-0.71, -1.27]]) {
          T.makeRotationX(r).setPosition(x, 0.381, z);
          P.put(8, M, T); P.put(9, M, T);
        }
        const h = Math.abs(Math.sin(c.heading)) > 0.7 ? [1.75, 0.8] : [0.8, 1.75];
        if (c.y < 1.2) blockers.push({ minX: c.x - h[0], maxX: c.x + h[0], minZ: c.z - h[1], maxZ: c.z + h[1] });
      }
      for (const t of f.trucks) {
        pose(t.x, t.y, t.z, t.heading, M);
        const r = (roll.get(t.id) ?? 0) + t.rolled / 0.17;
        roll.set(t.id, r);
        K.put(0, M);
        if (t.load > 0) K.put(3, M);
        for (const [x, z] of [[0.3, 0.6], [-0.3, 0.6], [0.3, -0.6], [-0.3, -0.6]]) { T.makeRotationX(r).setPosition(x, 0.17, z); K.put(1, M, T); }
      }
      for (const p of f.piles) {
        const n = Math.min(6, Math.ceil(p.count / Math.max(1, p.capacity / 6)));
        for (let i = 0; i < n; i++) K.put(2, pose(p.x + (i % 2 ? 0.44 : 0) * (p.capacity > 1 ? 1 : 0), Math.floor(i / 2) * 0.42, p.z, p.heading, M));
      }
      P.end(); K.end();
    },
    blockers: () => blockers,
    dispose() { for (const m of [...P.meshes, ...K.meshes]) m.removeFromParent(); },
  };
}
void carYOnRail;
