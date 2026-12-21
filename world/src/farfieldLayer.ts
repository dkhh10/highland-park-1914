// Machinery pass mach-farfield: the runtime side of the far-field layer (world/layout/farfield_se.json,
// world/src/farfield.ts). Imported dynamically by background.ts loadLate() after the clutter layer, so neither this
// module nor the rules file is among the first view's downloads. The inputs are the same files the node tools read
// (world/tools/farfield_inventory.ts nodeFarField), so the runtime and the tests expand the same props and men
// (world/test/farfield.test.ts holds the two to one list).
//
// In no bake scene and outside the bake's layout digest (world/src/lit/layoutDigest.ts reads plant.json,
// dressing_se.json and background_se.json only): the props are probe-lit, the men are crowd instances like the
// background men.

import rulesRaw from "../layout/farfield_se.json";
import tourRaw from "../cameras/tour.json";
import plantRaw from "../layout/plant.json";
import dressingRaw from "../layout/dressing_se.json";
import variantsRaw from "../../assets/char/char.worker.variants.json";
import { MANIFEST } from "./assets";
import type { ClutterItem } from "./clutter";
import type { DressingRules } from "./dressing";
import { expandFarField, farFieldInputsFrom, validateFarField, type FarFieldResult, type FarFieldRules, type FarFieldSources, type FfManifestEntry } from "./farfield";
import { loadPlant } from "./layout";

const cameraFiles = import.meta.glob("../cameras/R*.json", { eager: true, import: "default" }) as Record<string, { position: { X: number; Y: number; Z: number } }>;

export const FARFIELD_RULES = rulesRaw as unknown as FarFieldRules;

/** The layer from the background layer the runtime holds (early and late placements, men) and the clutter props. */
export function runtimeFarField(background: FarFieldSources["background"], clutter: ClutterItem[], errors?: string[]): FarFieldResult | null {
  const v = validateFarField(FARFIELD_RULES);
  if (v.length) {
    errors?.push(`farfield_se.json: ${v.join("; ")}`);
    return null;
  }
  const cameras: FarFieldSources["cameras"] = [];
  for (const [path, c] of Object.entries(cameraFiles).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) cameras.push({ id: path.replace(/^.*\/(R\d+)\.json$/, "$1"), position: c.position });
  for (const w of (tourRaw as { waypoints: { id: string; position: { X: number; Y: number } }[] }).waypoints) cameras.push({ id: w.id, position: w.position });
  return expandFarField(
    FARFIELD_RULES,
    farFieldInputsFrom({
      plant: loadPlant(plantRaw),
      dressing: dressingRaw as unknown as DressingRules,
      background,
      clutter,
      manifest: MANIFEST as unknown as FfManifestEntry[],
      cameras,
      bodies: (variantsRaw as unknown as { bodies: [string, number][] }).bodies,
    }),
  );
}
