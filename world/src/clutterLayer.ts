// Machinery pass mach-clutter: the runtime side of the clutter layer (world/layout/clutter_se.json, world/src/clutter.ts).
// Imported dynamically by background.ts loadLate(), after the first view (World gate "bglate"), so neither this module
// nor the rules file is among the first view's downloads. The inputs are the same files the node tools read
// (world/tools/clutter_report.ts nodeLayoutSources), so the runtime and the tests expand the same props
// (world/test/clutter.test.ts holds the two to one list).
//
// Drawn by the probes only: the layer is in no bake scene and outside the bake's layout digest, so it can never stale
// the bake (world/src/lit/layoutDigest.ts reads plant.json, dressing_se.json and background_se.json only).

import * as THREE from "three/webgpu";
import rulesRaw from "../layout/clutter_se.json";
import tourRaw from "../cameras/tour.json";
import plantRaw from "../layout/plant.json";
import dressingRaw from "../layout/dressing_se.json";
import { MANIFEST } from "./assets";
import { BG_ROW_JITTER_M } from "./bgJitter";
import { clutterInputsFrom, expandClutter, validateClutter, type ClutterItem, type ClutterRules, type LayoutSources } from "./clutter";
import { instanceMatrix } from "./envPlace";
import { expandEnvInstances } from "./instances";
import { loadPlant } from "./layout";

const cameraFiles = import.meta.glob("../cameras/R*.json", { eager: true, import: "default" }) as Record<string, { state: string; position: { X: number; Y: number; Z: number } }>;

/** Env assets the layer reads (world/tools/clutter_report.ts CLUTTER_ENV_ASSETS: keep in step). */
export const CLUTTER_ENV_ASSETS = ["env.shop.column", "env.shop.tarpaulin", "env.shop.tarpaulin_band"];

export const CLUTTER_RULES = rulesRaw as unknown as ClutterRules;

/** The layer's props from the background placements the runtime holds (early and late parts together). */
export function runtimeClutter(background: LayoutSources["background"], errors?: string[]): ClutterItem[] {
  const v = validateClutter(CLUTTER_RULES);
  if (v.length) {
    errors?.push(`clutter_se.json: ${v.join("; ")}`);
    return [];
  }
  const env = expandEnvInstances(loadPlant(plantRaw)).assets;
  const cameras: LayoutSources["cameras"] = [];
  for (const [path, c] of Object.entries(cameraFiles).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    cameras.push({ id: path.replace(/^.*\/(R\d+)\.json$/, "$1"), state: c.state, position: c.position });
  }
  for (const w of (tourRaw as { waypoints: { id: string; state: string; position: { X: number; Y: number; Z: number } }[] }).waypoints) cameras.push({ id: w.id, state: w.state, position: w.position });
  const src: LayoutSources = {
    background,
    dressing: dressingRaw as unknown as LayoutSources["dressing"],
    env: Object.fromEntries(CLUTTER_ENV_ASSETS.map((a) => [a, env[a] ?? []])),
    cameras,
    manifest: MANIFEST as unknown as LayoutSources["manifest"],
    manJitterFt: BG_ROW_JITTER_M / 0.3048,
  };
  return expandClutter(CLUTTER_RULES, clutterInputsFrom(src));
}

const leanAxis = new THREE.Vector3();
const leanM = new THREE.Matrix4();
const tiltM = new THREE.Matrix4();

/**
 * World matrix of a prop: the plant placement (instanceMatrix: position, turn, uniform scale), then in the asset frame
 * (glTF, Y up) the lean about a horizontal axis at leanAzDeg and the pose's tilt about local X (glTF x = plant X; a
 * turn about glTF x by t is a turn about plant X by t).
 */
export function clutterMatrix(i: ClutterItem, out = new THREE.Matrix4()): THREE.Matrix4 {
  instanceMatrix({ X: i.X, Y: i.Y, Z: i.Z, rotZ: i.rotZ, sx: i.scale, sy: i.scale, sz: i.scale }, out);
  if (i.leanDeg) {
    const az = (i.leanAzDeg * Math.PI) / 180;
    out.multiply(leanM.makeRotationAxis(leanAxis.set(Math.cos(az), 0, -Math.sin(az)), (i.leanDeg * Math.PI) / 180));
  }
  if (i.tiltXDeg) out.multiply(tiltM.makeRotationX((i.tiltXDeg * Math.PI) / 180));
  return out;
}
