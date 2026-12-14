// Slice 2 (frontend): picking chassis units by the stage assets' own pick proxies (world/src/unitPick.ts)
// and the per-stage seat on the side line. Reads the pick proxy and the 'pick' socket of every State B
// stage asset from its .glb, places the units of a chassis_B simulation view as the runtime does
// (chassisLayout.unitPlace + unitPick.unitMatrix), and aims a ray from a standing eye at the 'pick'
// socket of a bare-frame unit, a mid-stage unit and a late-stage unit: the nearest box hit must be
// the unit aimed at. Positions and ids only; no simulation output figure is read or asserted.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import { loadPlant } from "../src/layout";
import { johnRDerived } from "../src/johnR";
import { FT, SIDE_SEAT_FT, SIDE_SEAT_LIFT_IN, stageAssetId, stageAssetIds, unitPlace } from "../src/chassisLayout";
import { instanceMatrix } from "../src/envPlace";
import { FRAME_PICK_FALLBACK, nearestUnit, rayBox, rayUnitBox, unitMatrix, unitPoint, type PickBox, type PickableUnit, type V3 } from "../src/unitPick";
import { createSim } from "../../sim/src/index";
import { loadScenarioFiles, SCENARIO_DIR } from "../../sim/node/files";

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const manifest: { assets: { id: string; file: string; bbox_m: { min: V3; max: V3 } }[] } = JSON.parse(readFileSync(repo("assets/manifest.json"), "utf8"));
const plant = loadPlant(JSON.parse(readFileSync(repo("world/layout/plant.json"), "utf8")));
const tables = [JSON.parse(readFileSync(repo("sim/params/chassis_B.json"), "utf8"))];
const d = johnRDerived(plant, tables);
const files = loadScenarioFiles("chassis_B", join(SCENARIO_DIR, "slice2"));
const scenario = files.scenario as unknown as { milestones: { id: string }[] };
const STAGES = stageAssetIds(scenario.milestones);

interface StageData {
  box: PickBox;
  pick: V3;
  frameSeat: number;
  minY: number;
}
const stage: Record<string, StageData> = {};

beforeAll(async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  for (const id of STAGES) {
    const a = manifest.assets.find((x) => x.id === id)!;
    const doc = await io.read(repo(a.file));
    let box: PickBox | null = null;
    let pick: V3 | null = null;
    let frameSeat = NaN;
    for (const n of doc.getRoot().listNodes()) {
      // the asset root carries no transform (assets are authored at the origin); children are in its frame
      if (n.getName() === `${id}_pick`) {
        const t = n.getTranslation();
        const s = n.getScale();
        const mn: V3 = [Infinity, Infinity, Infinity];
        const mx: V3 = [-Infinity, -Infinity, -Infinity];
        const v = [0, 0, 0];
        for (const p of n.getMesh()!.listPrimitives()) {
          const pos = p.getAttribute("POSITION")!;
          for (let i = 0; i < pos.getCount(); i++) {
            pos.getElement(i, v);
            for (let k = 0; k < 3; k++) {
              mn[k] = Math.min(mn[k], t[k] + s[k] * v[k]);
              mx[k] = Math.max(mx[k], t[k] + s[k] * v[k]);
            }
          }
        }
        box = { min: mn, max: mx };
      }
      if (n.getName() === `${id}_socket_pick`) pick = [...n.getTranslation()] as V3;
      if (n.getName() === `${id}_socket_frame_seat`) frameSeat = n.getTranslation()[1];
    }
    expect(box, `${id}: pick proxy`).not.toBeNull();
    expect(pick, `${id}: socket 'pick'`).not.toBeNull();
    stage[id] = { box: box!, pick: pick!, frameSeat, minY: a.bbox_m.min[1] };
  }
});

describe("ray and box", () => {
  const b: PickBox = { min: [-1, -1, -1], max: [1, 1, 1] };
  it("enters, misses and starts inside", () => {
    expect(rayBox([-5, 0, 0], [1, 0, 0], b)).toBeCloseTo(4, 9);
    expect(rayBox([-5, 2, 0], [1, 0, 0], b)).toBeNull();
    expect(rayBox([5, 0, 0], [1, 0, 0], b)).toBeNull();
    expect(rayBox([0, 0, 0], [0, 0, 1], b)).toBe(0);
  });
  it("a turned and moved box is hit at the world distance", () => {
    const m = unitMatrix({ X: 10 / FT, Y: 0, Z: 0, rotZ: 90 }, 0); // turned: the box's long local x runs along world -z
    const long: PickBox = { min: [-2, -0.5, -0.5], max: [2, 0.5, 0.5] };
    expect(rayUnitBox([10, 0, 10], [0, 0, -1], m, long)).toBeCloseTo(8, 6);
    expect(rayUnitBox([10 + 1.5, 0, 10], [0, 0, -1], m, long)).toBeNull();
  });
  it("unitMatrix agrees with envPlace.instanceMatrix (unit scale) with its height replaced by Z - seat", () => {
    for (const rotZ of [0, 90, 37, -120]) {
      const pl = { X: 801.3, Y: 412.7, Z: 1.75, rotZ };
      const ref = instanceMatrix({ X: pl.X, Y: pl.Y, Z: 0, rotZ, sx: 1, sy: 1, sz: 1 }, new THREE.Matrix4()).elements.slice();
      ref[13] = pl.Z * FT - 0.1905;
      const got = unitMatrix(pl, 0.1905);
      for (let i = 0; i < 16; i++) expect(got[i], `rotZ ${rotZ} element ${i}`).toBeCloseTo(ref[i], 9);
    }
  });
});

describe("stage assets' pick proxies", () => {
  it("every State B stage has a proxy that holds its 'pick' socket and its whole lod0 box (manifest bbox)", () => {
    expect(STAGES.length).toBeGreaterThan(5);
    for (const id of STAGES) {
      const s = stage[id];
      const a = manifest.assets.find((x) => x.id === id)!;
      for (let k = 0; k < 3; k++) {
        expect(s.pick[k], `${id} pick socket axis ${k}`).toBeGreaterThanOrEqual(s.box.min[k]);
        expect(s.pick[k], `${id} pick socket axis ${k}`).toBeLessThanOrEqual(s.box.max[k]);
        expect(s.box.min[k], `${id} proxy min ${k}`).toBeLessThanOrEqual(a.bbox_m.min[k] + 1e-3);
        expect(s.box.max[k], `${id} proxy max ${k}`).toBeGreaterThanOrEqual(a.bbox_m.max[k] - 1e-3);
      }
    }
  });
  it("the fallback box is the frame's proxy (lod0 box plus 1 in)", () => {
    const f = stage["part.chassis.frame"].box;
    for (let k = 0; k < 3; k++) {
      expect(FRAME_PICK_FALLBACK.min[k]).toBeCloseTo(f.min[k], 3);
      expect(FRAME_PICK_FALLBACK.max[k]).toBeCloseTo(f.max[k], 3);
    }
  });
});

describe("clicking a unit selects that unit (frame, mid and late stage)", () => {
  const sim = createSim(files.scenario, files.tables, { seed: 1 });
  const L = sim.layout();
  let tMs = 2 * 3600 * 1000;
  sim.step(tMs);
  // a moment with a bare frame in the view (a frame is bare only until op 1 ends), at most an hour on
  let v = sim.view();
  for (let k = 0; k < 120 && !v.units.some((u) => u.stage === null); k++) {
    tMs += 30 * 1000;
    sim.step(tMs);
    v = sim.view();
  }

  /** Units placed as chassisArea.update does. */
  const placed = (): (PickableUnit & { asset: string; transport: string })[] =>
    v.units.map((u) => {
      const pl = unitPlace(d, u as never, L, v.t)!;
      const asset = stageAssetId(u.stage);
      const s = stage[asset];
      const seat = pl.seat === "frame_seat" ? s.frameSeat : 0;
      return { id: u.id, m: unitMatrix(pl, seat), box: s.box, asset, transport: u.place.kind === "transport" ? u.place.transport : u.transport };
    });

  const groups: Record<string, string[]> = {
    frame: ["part.chassis.frame"],
    mid: ["part.chassis.axles", "part.chassis.front_guards", "part.chassis.tank", "part.chassis.motor", "part.chassis.dash"],
    late: ["part.chassis.wheels", "part.chassis.radiator"],
  };
  for (const [g, assets] of Object.entries(groups)) {
    it(`${g} stage: a ray from a standing eye beside the unit to its 'pick' socket selects it`, () => {
      const units = placed();
      const cands = units.filter((u) => assets.includes(u.asset));
      expect(cands.length, `no ${g}-stage unit in the view`).toBeGreaterThan(0);
      let checked = 0;
      for (const u of cands) {
        const target = unitPoint(u.m, stage[u.asset].pick);
        // eye 1.65 m above the floor, 1.6 m to the unit's right (world +x: plant east) and 1.5 m behind it (world +z: plant south)
        const eye: V3 = [u.m[12] + 1.6, 1.65, u.m[14] + 1.5];
        const dir = target.map((t, k) => t - eye[k]) as V3;
        const len = Math.hypot(...dir);
        const hit = nearestUnit(eye, dir.map((x) => x / len) as V3, units);
        expect(hit?.id, `unit ${u.id} (${u.asset})`).toBe(u.id);
        expect(hit!.distance).toBeLessThanOrEqual(len + 1e-6);
        checked++;
      }
      expect(checked).toBe(cands.length);
    });
  }
  it("the old test point (origin + 0.45 m) lies above a bare frame's proxy: the reason the browser check missed", () => {
    const f = stage["part.chassis.frame"];
    expect(0.45).toBeGreaterThan(f.box.max[1]);
  });
});

describe("side line: per-stage seat", () => {
  const sim = createSim(files.scenario, files.tables, { seed: 1 });
  const L = sim.layout();
  const side = L.stations.find((s) => s.transport === "chassis.B.side1")!;
  const at = (stageId: string | null) => unitPlace(d, { transport: side.transport, stage: stageId, place: { kind: "station", station: side.id } }, L, 0)!;
  it("each side-line stage rests on the rail caps: its lowest point over the caps at the rail top (within 3 mm), never below", async () => {
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
    const verts = async (file: string, lod0Only: boolean): Promise<[number, number][]> => {
      const doc = await io.read(repo(file));
      const out: [number, number][] = [];
      const v = [0, 0, 0];
      for (const n of doc.getRoot().listNodes()) {
        const mesh = n.getMesh();
        if (!mesh || n.getName().endsWith("_pick") || (lod0Only && !n.getName().endsWith("_lod0"))) continue;
        const w = n.getWorldMatrix();
        for (const p of mesh.listPrimitives()) {
          const pos = p.getAttribute("POSITION")!;
          for (let i = 0; i < pos.getCount(); i++) {
            pos.getElement(i, v);
            out.push([w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13], w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]]);
          }
        }
      }
      return out;
    };
    // the caps' top face: the track's vertices at its top, their |z| span
    const track = await verts("assets/mach/mach.chassis.side_track.glb", true);
    const top = Math.max(...track.map((p) => p[0]));
    expect(top).toBeCloseTo(SIDE_SEAT_FT * FT, 3);
    const capZ = track.filter((p) => p[0] > top - 0.001).map((p) => Math.abs(p[1]));
    const z0 = Math.min(...capZ);
    const z1 = Math.max(...capZ);
    expect(z0).toBeGreaterThan(0.2); // two caps, off the axis
    for (const [id, st] of [["part.chassis.frame", null], ["part.chassis.brackets", "brackets"], ["part.chassis.springs", "springs"]] as const) {
      const a = manifest.assets.find((x) => x.id === id)!;
      const s = stage[id];
      if (!s) continue; // a stage the scenario does not show
      const over = (await verts(a.file, true)).filter((p) => Math.abs(p[1]) >= z0 - 1e-4 && Math.abs(p[1]) <= z1 + 1e-4);
      const lowest = at(st).Z * FT - s.frameSeat + Math.min(...over.map((p) => p[0]));
      expect(lowest - top, `${id}: lowest point over the caps against the rail top (m)`).toBeGreaterThanOrEqual(-0.001);
      expect(lowest - top, `${id}: lowest point over the caps against the rail top (m)`).toBeLessThanOrEqual(0.003);
    }
    expect(at("springs").Z - SIDE_SEAT_FT).toBeCloseTo(SIDE_SEAT_LIFT_IN.springs / 12, 9);
  });
});
