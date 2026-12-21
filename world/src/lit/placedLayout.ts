// Light pass 46 (D204 ruling 3): the layout digest of what the runtime places, for the bake check
// (Lighting.verifyBake via envBuild.ts). The env and dressing sets are expanded here from the bundled
// layout files with the bake's own function (layoutDigest.ts bakeLayoutSets); the background part is
// the build's value over every placement of background_se.json, placement fields only (ui/build/background_split_plugin.ts;
// light pass 47: men and metadata are not bake inputs), because
// the late placements are not in memory before the first view.

import backgroundRaw, { bgLayoutSha } from "virtual:hp-background-layout";
import { sha256Hex } from "../assets";
import type { DressingRules } from "../dressing";
import type { PlacedThing } from "../beltDrops";
import type { PlantLayout } from "../layout";
import { bakeLayoutSets, layoutDigest, layoutLines } from "./layoutDigest";

const shaText = async (t: string): Promise<string> => {
  const h = await sha256Hex(new TextEncoder().encode(t).buffer as ArrayBuffer);
  if (!h) throw new Error("SHA-256 not available");
  return h;
};

/** SHA-256 of the placed layout, or null when it cannot be computed (no WebCrypto, no build value). */
export async function placedLayoutSha(plant: PlantLayout, dress: DressingRules): Promise<string | null> {
  try {
    const bg = typeof bgLayoutSha === "string" && /^[0-9a-f]{64}$/.test(bgLayoutSha) ? bgLayoutSha : null;
    if (!bg) return null;
    const s = bakeLayoutSets(plant, dress, (backgroundRaw as { placements: PlacedThing[] }).placements);
    return await layoutDigest(layoutLines(s.env, s.dressing, []), shaText, bg);
  } catch {
    return null;
  }
}

/** SHA-256 (hex) of a text, WebCrypto; null when not available. */
export async function textSha(t: string): Promise<string | null> {
  return shaText(t).catch(() => null);
}
