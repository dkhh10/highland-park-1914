// Background layer around the magneto line (decision D014): world/layout/background_se.json.
// NOT simulated: nothing here has a station id or any link to the simulation, it changes no KPI
// and is never part of utilisation or the heatmap. Placements are drawn as culled instanced sets
// (distance LOD, frustum culling) by state tag; the men are drawn by the crowd (crowd.ts) from
// their placement only, with a looping idle-safe clip on the decorative clock and a phase offset.
// The layer is switchable as a whole (UI toggle, URL ?bg=0) and streams in after the first view.
// Baked light (light pass 3): placements listed in lightmap.json background.placements take the
// `bg` atlas through their lightmapST (TEXCOORD_1 x st.xy + st.zw), once the loaded assets'
// hashes match background.assets (Lighting.verifyBackground); the rest (totes, hand trucks,
// the platform truck: no UV2) and every placement of a rejected bake take the probes.

import * as THREE from "three/webgpu";
// D171 second part B: the layout file without the late assets' placements (bundled); those are fetched in loadLate().
import backgroundRaw, { lateUrl } from "virtual:hp-background-layout";
import { loadAsset, type LoadedAsset } from "./assets";
import { CulledInstances, type InstanceOpts } from "./instancing";
import { BG_BAKE, type Lighting } from "./lit/lit";
import type { Piece } from "./assets";
import { CLUTTER_MAX, instanceMatrix } from "./envBuild";
import { plantToWorld } from "./frame";
import { bgJitter } from "./bgJitter";
import { BG_LATE_ASSETS, BG_NO_SHADOW_ASSETS, checkLateHashes, hashesBeforeFirstView, splitBaked } from "./bgLate";

export type BgState = "A" | "B" | "AB";

export interface BgPlacement {
  id: string;
  asset: string;
  at: { X: number; Y: number; Z: number };
  rotZ: number;
  state: BgState;
  simulated: false;
  photo: string[];
  confidence: string;
  group: string;
  note?: string;
}

export interface BgMan {
  id: string;
  at: { X: number; Y: number; Z: number };
  rotZ: number;
  body: string;
  clip: string;
  state: BgState;
  simulated: false;
  illustrative: true;
  photo: string[];
  confidence: string;
  group: string;
}

export interface BgGroup {
  id: string;
  photo: string[];
  confidence: string;
  state: BgState;
  what: string;
  why: string;
  period?: string;
}

export interface BgAsset {
  id: string;
  file: string;
  simulated: false;
  own: boolean;
  photo: string[];
  confidence: string;
  note?: string;
}

export interface BackgroundFile {
  schema: "background/0.1";
  rules: { simulated: false; idleSafeClips: string[] };
  assets: BgAsset[];
  groups: BgGroup[];
  placements: BgPlacement[];
  men: BgMan[];
}

/**
 * The layer as bundled: world/layout/background_se.json WITHOUT the placements of BG_LATE_ASSETS, the groups
 * only they use and those assets' entries (ui/build/background_split_plugin.ts). loadLate() fetches that part.
 */
export const BACKGROUND = backgroundRaw as unknown as BackgroundFile;
type LatePart = Pick<BackgroundFile, "placements" | "groups" | "assets">;
/** Placements of BG_LATE_ASSETS, filled by loadLate() (empty until then). */
const LATE_PLACEMENTS: BgPlacement[] = [];

/** Fetches the late part (the plugin's emitted JSON); a failure is an error and draws none of it. */
async function fetchLatePart(errors: string[]): Promise<LatePart> {
  try {
    const r = await fetch(lateUrl);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as LatePart;
  } catch (e) {
    errors.push(`background: late part (${lateUrl}) not loaded: ${(e as Error).message}`);
    return { placements: [], groups: [], assets: [] };
  }
}

/** What the inspector shows for a layer item (a placement or a man): provenance only, no live figures. */
export interface BgItemInfo {
  id: string;
  kind: "placement" | "man";
  name: string;
  asset: string | null;
  state: BgState;
  photo: string[];
  confidence: string;
  group: BgGroup | null;
  note: string | null;
  clip: string | null;
}

const groupsById = new Map(BACKGROUND.groups.map((g) => [g.id, g]));
const assetsById = new Map(BACKGROUND.assets.map((a) => [a.id, a]));

/** A readable name of an asset id ("mach.bg.drill_press" -> "drill press"). */
function assetName(id: string): string {
  const last = id.replace(/^(mach|prop|env)\.(bg\.)?/, "").split(".");
  return last.join(" ").replace(/_/g, " ");
}

export function backgroundItem(id: string): BgItemInfo | null {
  const p = BACKGROUND.placements.find((x) => x.id === id) ?? LATE_PLACEMENTS.find((x) => x.id === id);
  if (p) {
    const a = assetsById.get(p.asset);
    return { id, kind: "placement", name: assetName(p.asset), asset: p.asset, state: p.state, photo: p.photo, confidence: p.confidence, group: groupsById.get(p.group) ?? null, note: p.note ?? a?.note ?? null, clip: null };
  }
  const m = BACKGROUND.men.find((x) => x.id === id);
  if (m) return { id, kind: "man", name: "workman (illustrative)", asset: `char.worker.${m.body}`, state: m.state, photo: m.photo, confidence: m.confidence, group: groupsById.get(m.group) ?? null, note: null, clip: m.clip };
  return null;
}

/** Shown in state `s` ("A" or "B")? */
export const inState = (tag: BgState, s: "A" | "B") => tag === "AB" || tag === s;

/** Validation of the rules the frontend relies on (world/test/background.test.ts checks the file itself). */
export function validateBackground(f: BackgroundFile): string[] {
  const e: string[] = [];
  if (f.schema !== "background/0.1") e.push(`schema ${String(f.schema)} (expected background/0.1)`);
  for (const x of [...f.placements, ...f.men]) if (x.simulated !== false) e.push(`${x.id}: not marked simulated: false`);
  for (const m of f.men) if (!f.rules.idleSafeClips.includes(m.clip)) e.push(`${m.id}: clip ${m.clip} is not idle-safe`);
  return e;
}

export interface BackgroundResult {
  sets: { tag: BgState; set: CulledInstances }[];
  /** Men with their world placement (feet) and crowd yaw (the asset faces +Z; rotZ 0 faces plant -Y = world +Z). */
  men: (BgMan & { pos: [number, number, number]; yaw: number; phaseS: number })[];
  instances: Record<BgState, number>;
  /** Shows the A or B items; AB stays. */
  setState(state: "A" | "B"): void;
  /** The whole layer on or off (UI toggle, URL ?bg=0, World.lightTest bakedOnly). */
  setVisible(on: boolean): void;
  /** Placements drawn with the bg atlas (verified bake) and with the probes. */
  baked: { placements: number; probe: number };
  /** Low tier (draw-call budget, as the dressing): sets of at most CLUTTER_MAX placements are not drawn; the men stay. */
  setLowTier(low: boolean): void;
  readonly visible: boolean;
  readonly state: "A" | "B";
  /** Fetches and adds the placements of BG_LATE_ASSETS (world.ts calls it after the first view, gate "bglate"). */
  loadLate(): Promise<void>;
  /** True once loadLate has finished (drawn or reported missing). */
  readonly lateSettled: boolean;
}

export { BG_LATE_ASSETS } from "./bgLate";

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/**
 * Builds the layer: one culled instanced set per (state tag, asset) under `parent` (mach-class
 * objects, world_scene.md §5), ids = placement ids for picking. Missing assets are reported in
 * `errors` and `gaps` and skipped; the rest is drawn.
 */
export async function buildBackground(parent: THREE.Object3D, errors: string[], gaps: string[], initial: { state: "A" | "B"; visible: boolean }, lit?: Lighting): Promise<BackgroundResult> {
  const v = validateBackground(BACKGROUND);
  if (v.length) gaps.push(`background_se.json: ${v.join("; ")}`);
  const ids = backgroundAssetIds();
  const loaded = await Promise.all(ids.map((id) => loadAsset(id, errors)));
  const A: Record<string, LoadedAsset> = {};
  ids.forEach((id, k) => {
    if (loaded[k]) A[id] = loaded[k]!;
  });
  // Does the bg atlas belong to these files? Decided before any material is bound.
  let bakedOn = false;
  if (lit && BG_BAKE) {
    // D171 1d: late ids take their recorded hash here (never fetched before the first view);
    // loadLate() checks the real one and draws a mismatched asset by the probes.
    const hashes = await hashesBeforeFirstView(BG_BAKE.assets, BG_LATE_ASSETS, async (id) => (A[id] ?? (await loadAsset(id, errors)))?.sha256 ?? null);
    const r = lit.verifyBackground(hashes);
    bakedOn = r.status !== "rejected";
    if (!bakedOn) gaps.push(`lighting: background layer lit by the probes: ${r.reasons.join("; ")}`);
    // fe-firstview-bytes: the layer is built before the first view (World.FIRST_VIEW_GATE does not
    // hold "bg"), so this request went out before it: the full atlas (2.88 MB) was among the bytes
    // before the first view in QA rounds 14 and 15. The first view takes the quarter-resolution
    // atlas (212 kB), as the env atlases do; the full one comes with them after the first view
    // (World.streamFullLightmaps, the "fulllm" gate; World.startStreaming when the layer is built after that).
    else lit.loadBackgroundLightmap("low");
  }
  return assembleBackground(parent, A, errors, gaps, initial, lit, bakedOn);
}

/** Asset ids of the layer drawn from the start (BG_LATE_ASSETS excluded: loadLate() fetches those). */
export function backgroundAssetIds(): string[] {
  return [...new Set(BACKGROUND.placements.map((p) => p.asset))].filter((id) => !BG_LATE_ASSETS.has(id));
}

/**
 * The layer's sets from loaded assets (synchronous: fe-first-view-5mb builds the same sets from
 * stand-in assets, standIn.ts, to warm their render states before the first view). `bakedOn`: the
 * bg atlas belongs to these files (verified by the caller).
 */
export function assembleBackground(parent: THREE.Object3D, A: Record<string, LoadedAsset>, errors: string[], gaps: string[], initial: { state: "A" | "B"; visible: boolean }, lit: Lighting | undefined, bakedOn: boolean): BackgroundResult {
  const bakedOpts: InstanceOpts | null = lit && bakedOn ? { pick: "background", attr4: "lightmapST", materialFor: (p: Piece) => lit.bind(p.material, "bg") } : null;
  const baked = { placements: 0, probe: 0 };
  const sets: BackgroundResult["sets"] = [];
  const count: Record<BgState, number> = { AB: 0, A: 0, B: 0 };
  const m = new THREE.Matrix4();
  /** Late assets whose loaded file is not the baked one (loadLate): drawn by the probes. */
  const probeOnly = new Set<string>();
  // One culled set per (state tag, asset), split by baked or not; called for the layer and again for BG_LATE_ASSETS.
  const addSets = (placements: readonly BgPlacement[]) => {
    for (const tag of ["AB", "A", "B"] as const) {
      const byAsset = new Map<string, BgPlacement[]>();
      for (const p of placements) if (p.state === tag) (byAsset.get(p.asset) ?? byAsset.set(p.asset, []).get(p.asset)!).push(p);
      for (const [id, list] of byAsset) {
        const a = A[id];
        if (!a) {
          gaps.push(`background asset ${id} missing (${list.length} placements not drawn)`);
          continue;
        }
        // Split by baked or not: one material per set (the bg-atlas variant needs a lightmapST per instance).
        const { withST, without } = splitBaked(list, !!bakedOpts, BG_BAKE?.placements ?? {}, probeOnly);
        // D171 C: BG_NO_SHADOW_ASSETS cast no key shadow (castShadow undefined lets CulledInstances decide by height).
        const noCast = BG_NO_SHADOW_ASSETS.has(id) ? { castShadow: false } : {};
        const parts: [BgPlacement[], InstanceOpts | null, string][] = [[withST, bakedOpts && { ...bakedOpts, ...noCast }, ".lm"], [without, { pick: "background", ...noCast }, ""]];
        for (const [part, opts, suffix] of parts) {
          if (!part.length || !opts) continue;
          const set = new CulledInstances(a, parent, `bg.${tag}.${id}${suffix}`, opts);
          for (const p of part) set.add(instanceMatrix({ X: p.at.X, Y: p.at.Y, Z: p.at.Z ?? 0, rotZ: p.rotZ, sx: 1, sy: 1, sz: 1 }, m), p.id, suffix ? BG_BAKE!.placements[p.id].lightmapST : undefined);
          sets.push({ tag, set });
        }
        baked.placements += withST.length;
        baked.probe += without.length;
        count[tag] += list.length;
      }
    }
  };
  addSets(BACKGROUND.placements);
  const men = BACKGROUND.men.map((x) => {
    // crowd r07 (QA round 07: bench men evenly spaced, all square to the bench): a seeded shift
    // along the row (perpendicular to his facing; bench rows +-BG_ROW_JITTER_M, other groups
    // +-BG_JITTER_M) and a seeded turn of +-BG_YAW_JITTER_DEG. The layer file stays the truth; the
    // shift keeps his hands on the bench top (along the bench, no change of depth).
    const j = bgJitter(x.id, x.group);
    const rz = (x.rotZ * Math.PI) / 180;
    const ft = 0.3048;
    const w = plantToWorld({ X: x.at.X + (Math.cos(rz) * j.along) / ft, Y: x.at.Y + (Math.sin(rz) * j.along) / ft, Z: 0 });
    const clip = x.clip;
    return { ...x, pos: [w.x, 0, w.z] as [number, number, number], yaw: rz + j.yaw, phaseS: hash01(x.id) * 60 + (clip.length % 7) };
  });
  let st = initial.state;
  let vis = initial.visible;
  let low = false;
  const apply = () => {
    for (const s of sets) s.set.enabled = vis && inState(s.tag, st) && !(low && s.set.size <= CLUTTER_MAX);
  };
  apply();
  let late: Promise<void> | null = null;
  let lateSettled = false;
  return {
    sets, men, instances: count, baked,
    loadLate() {
      late ??= (async () => {
        const part = await fetchLatePart(errors);
        const placements = part.placements.filter((p) => BG_LATE_ASSETS.has(p.asset));
        LATE_PLACEMENTS.push(...placements);
        for (const g of part.groups) groupsById.set(g.id, g);
        for (const a of part.assets) assetsById.set(a.id, a);
        const lateIds = [...new Set(placements.map((p) => p.asset))];
        const got = await Promise.all(lateIds.map((id) => loadAsset(id, errors)));
        lateIds.forEach((id, k) => {
          if (got[k]) A[id] = got[k]!;
        });
        if (bakedOpts && BG_BAKE) {
          const chk = checkLateHashes(BG_BAKE.assets, Object.fromEntries(lateIds.map((id, k) => [id, got[k]?.sha256 ?? null])));
          for (const id of chk.mismatched) probeOnly.add(id);
          for (const g of chk.gaps) {
            gaps.push(g);
            console.warn(`[lighting] ${g}`);
          }
        }
        addSets(placements);
        apply();
      })().finally(() => {
        lateSettled = true;
      });
      return late;
    },
    get lateSettled() {
      return lateSettled;
    },
    setState(s) {
      st = s;
      apply();
    },
    setVisible(on) {
      vis = on;
      apply();
    },
    setLowTier(l) {
      low = l;
      apply();
    },
    get visible() {
      return vis;
    },
    get state() {
      return st;
    },
  };
}
