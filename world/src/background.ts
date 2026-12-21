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

import { backgroundPostureClasses, departmentOf, quotaPostureClasses, type PostureClass } from "./crowdPosture";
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
import { BG_LATE_ASSETS, BG_LOD0_ASSETS, BG_NO_SHADOW_ASSETS, checkLateHashes, hashesBeforeFirstView, splitBaked } from "./bgLate";
import { bakedWheelAt, bakedWheelTone, wheelTilt, wheelTone } from "./stackVary";
import type { ClutterItem, ClutterKind, ClutterZone } from "./clutter";
import type { FarFieldMan, FarFieldRules } from "./farfield";

/** mach-clutter: zones and kinds of the clutter layer by id, filled when the layer loads (inspector provenance). */
const CLUTTER_ZONES = new Map<string, ClutterZone>();
const CLUTTER_KINDS = new Map<string, ClutterKind>();

/**
 * mach-stacks (QA round 18: the stacks of finished flywheels pale and identical at R004, W06, W08). The racks
 * (STACK_RACK, its file in the bake) get a per-wheel tone on their wheel mesh: a vertex colour computed here from the
 * vertex positions (stackVary.bakedWheelAt), drawn through their own runtime material STACK_RACK_MAT (library alias,
 * vertexColors on), so the .glb and its hash stay as baked. The loose wheels (STACK_WHEEL, one per placement) get the
 * tilt and tone of their placement id (stackVary.wheelTilt, wheelTone) as instance matrix and instance colour.
 */
export const STACK_RACK = "prop.bg.rack_flywheel";
export const STACK_WHEEL = "prop.bg.flywheel_stock";
const STACK_RACK_MAT = "mat.cast_iron_machined_stock";
const STACK_WHEEL_GLTF_MAT = "mat.cast_iron_machined";
/**
 * Not drawn on the low tier, as the one-mesh fill they replace was not (2 placements, under CLUTTER_MAX): the low
 * tier's draw-call budget is unchanged.
 */
const BG_LOW_TIER_OFF: ReadonlySet<string> = new Set([STACK_WHEEL]);

/**
 * Adds the per-wheel tone as a vertex colour to the rack's wheel mesh at every level (once per geometry; also on the
 * stand-in, so the warm-up builds the same vertex layout). Positions are taken through the piece's transform to the
 * asset frame (glTF metres, Y up) and read in plant feet (X, -Z, Y).
 */
function toneRackWheels(a: LoadedAsset): void {
  const v = new THREE.Vector3();
  for (const lod of a.lods) {
    for (const p of lod ?? []) {
      if (p.material.name !== STACK_WHEEL_GLTF_MAT || p.geometry.hasAttribute("color")) continue;
      const pos = p.geometry.getAttribute("position");
      const col = new Float32Array(pos.count * 3).fill(1);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(p.local);
        const w = bakedWheelAt(v.x / 0.3048, v.y / 0.3048);
        if (!w) continue;
        const t = bakedWheelTone(w.shelf, w.stack, w.j);
        col.set(t, i * 3);
      }
      p.geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
  }
}

const tiltAxis = new THREE.Vector3();
const tiltM = new THREE.Matrix4();

/** A loose wheel's tilt (stackVary.wheelTilt) about a horizontal axis through its base centre, in the asset frame. */
function wheelTiltMatrix(id: string, out: THREE.Matrix4): THREE.Matrix4 {
  const t = wheelTilt(id);
  if (!t.deg) return out.identity();
  const az = (t.azDeg * Math.PI) / 180;
  // local X = glTF X, local Y = glTF -Z
  return out.makeRotationAxis(tiltAxis.set(Math.cos(az), 0, -Math.sin(az)), (t.deg * Math.PI) / 180);
}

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
/** mach-clutter: the clutter layer's props (clutterLayer.ts), filled by loadLate() after the late part. */
const CLUTTER_ITEMS = new Map<string, ClutterItem>();
/** mach-farfield: the far-field layer's props and men (farfieldLayer.ts) and its rules, filled by loadLate(). */
const FARFIELD_ITEMS = new Map<string, ClutterItem>();
const FARFIELD_MEN = new Map<string, FarFieldMan>();
let FARFIELD_RULES_LOADED: FarFieldRules | null = null;

/** mach-farfield: what the inspector shows for a far-field prop or man: the rule of its section, with its source. */
function farFieldInfo(id: string): BgItemInfo | null {
  const r = FARFIELD_RULES_LOADED;
  const p = FARFIELD_ITEMS.get(id);
  const m = FARFIELD_MEN.get(id);
  if (!r || (!p && !m)) return null;
  const section = p ? p.zone.replace(/^ff\./, "") : m!.group.replace(/^ff_/, "");
  const rule = section === "machines" ? (m ? r.operators : r.machines) : section === "block_test" ? r.testers : r.motorBenches;
  const why = [rule.src.source, rule.src.locator, rule.src.quote ? `"${rule.src.quote}"` : "", rule.src.reason].filter(Boolean).join("; ");
  const group: BgGroup = { id: `farfield.${section}`, photo: [], confidence: rule.src.confidence ?? "low", state: (p ?? m)!.state, what: `far-field layer, ${section} (world/layout/farfield_se.json)`, why };
  if (p) return { id, kind: "placement", name: assetName(p.asset), asset: p.asset, state: p.state, photo: [], confidence: group.confidence, group, note: null, clip: null };
  return { id, kind: "man", name: "workman (illustrative)", asset: `char.worker.${m!.body}`, state: m!.state, photo: [], confidence: group.confidence, group, note: `works at ${m!.at}`, clip: m!.clip };
}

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
  const c = CLUTTER_ITEMS.get(id);
  if (c) {
    // mach-clutter: provenance of a clutter prop is its zone's and kind's (world/layout/clutter_se.json)
    const z = CLUTTER_ZONES.get(c.zone);
    const k = CLUTTER_KINDS.get(c.kind);
    const group: BgGroup | null = z ? { id: `clutter.${z.id}`, photo: z.photo ?? [], confidence: "low", state: z.state, what: `clutter layer zone ${z.id} (${z.surface})`, why: z.src.reason ?? z.src.source } : null;
    return { id, kind: "placement", name: assetName(c.asset), asset: c.asset, state: c.state, photo: z?.photo ?? [], confidence: "low", group, note: k ? k.src.reason ?? k.src.source : null, clip: null };
  }
  const ff = farFieldInfo(id);
  if (ff) return ff;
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
  /** lowOff: not drawn on the low tier whatever its size (BG_LOW_TIER_OFF). lod0: drawn by the tier's own bands (BG_LOD0_ASSETS). */
  sets: { tag: BgState; set: CulledInstances; lowOff?: boolean; lod0?: boolean }[];
  /** Men with their world placement (feet) and crowd yaw (the asset faces +Z; rotZ 0 faces plant -Y = world +Z). */
  men: (BgMan & { pos: [number, number, number]; yaw: number; phaseS: number; posture: { A?: PostureClass; B?: PostureClass } })[];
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
  // mach-stacks: the rack's wheel mesh takes its own runtime material with vertex colours (STACK_RACK_MAT).
  // mach-wheels: and the probes in both lightings, as the loose wheels on it (light_pass.py BG_PROBE_LIT rule: a bg
  // texel must be under half the period of the repeated feature; the rack's is 5.4 cm, 12.39 x 1.5 texels/m, against
  // the 6.4 cm wheel pitch, so the bake sampled about one texel per wheel and per facet island, and its seams drew the
  // facets back onto the smooth-shaded wheels). The boards and posts keep the bg atlas. Same draw calls.
  const stackRackMat = (p: Piece, _mode: "bg" | "probe") => {
    if (!lit || p.material.name !== STACK_WHEEL_GLTF_MAT) return null;
    const m = lit.bind(p.material, "probe", undefined, STACK_RACK_MAT);
    m.vertexColors = true;
    return m;
  };
  if (A[STACK_RACK]) toneRackWheels(A[STACK_RACK]);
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
        // mach-stacks: the rack's wheel mesh in its own material (both lightings); the loose wheels with a colour each.
        const rackMat = (mode: "bg" | "probe", base?: (p: Piece) => THREE.Material) => (id === STACK_RACK && lit ? { materialFor: (p: Piece) => stackRackMat(p, mode) ?? (base ? base(p) : p.material) } : {});
        const colour = id === STACK_WHEEL ? { colour: true } : {};
        const parts: [BgPlacement[], InstanceOpts | null, string][] = [
          [withST, bakedOpts && { ...bakedOpts, ...noCast, ...colour, ...rackMat("bg", bakedOpts.materialFor) }, ".lm"],
          [without, { pick: "background", ...noCast, ...colour, ...rackMat("probe") }, ""],
        ];
        for (const [part, opts, suffix] of parts) {
          if (!part.length || !opts) continue;
          const set = new CulledInstances(a, parent, `bg.${tag}.${id}${suffix}`, opts);
          for (const p of part) {
            instanceMatrix({ X: p.at.X, Y: p.at.Y, Z: p.at.Z ?? 0, rotZ: p.rotZ, sx: 1, sy: 1, sz: 1 }, m);
            if (id === STACK_WHEEL) m.multiply(wheelTiltMatrix(p.id, tiltM));
            set.add(m, p.id, suffix ? BG_BAKE!.placements[p.id].lightmapST : undefined, false, id === STACK_WHEEL ? wheelTone(p.id) : undefined);
          }
          sets.push({ tag, set, lowOff: BG_LOW_TIER_OFF.has(id), lod0: BG_LOD0_ASSETS.has(id) });
        }
        baked.placements += withST.length;
        baked.probe += without.length;
        count[tag] += list.length;
      }
    }
  };
  addSets(BACKGROUND.placements);
  /**
   * mach-clutter (D215 ruling 2 item 2): the clutter layer's props (world/layout/clutter_se.json), one culled set per
   * (state tag, asset), probe-lit (in no bake: never a lightmap rect), a tone per prop as instance colour, not drawn on
   * the low tier (lowOff). Loaded after the late part: module, rules and any asset not yet in come after the first view.
   */
  const addClutter = async (bgPlacements: readonly BgPlacement[]): Promise<ClutterItem[]> => {
    try {
      const L = await import("./clutterLayer");
      for (const z of L.CLUTTER_RULES.zones) CLUTTER_ZONES.set(z.id, z);
      for (const k of L.CLUTTER_RULES.kinds) CLUTTER_KINDS.set(k.id, k);
      const items = L.runtimeClutter({ placements: [...bgPlacements], men: BACKGROUND.men }, errors);
      const need = [...new Set(items.map((i) => i.asset))].filter((id) => !A[id]);
      const got = await Promise.all(need.map((id) => loadAsset(id, errors)));
      need.forEach((id, k) => {
        if (got[k]) A[id] = got[k]!;
      });
      const shadowOf = new Map(L.CLUTTER_RULES.kinds.map((k) => [k.asset, k.shadow]));
      for (const tag of ["AB", "A", "B"] as const) {
        const byAsset = new Map<string, ClutterItem[]>();
        for (const i of items) if (i.state === tag) (byAsset.get(i.asset) ?? byAsset.set(i.asset, []).get(i.asset)!).push(i);
        for (const [id, list] of byAsset) {
          const a = A[id];
          if (!a) {
            gaps.push(`clutter asset ${id} missing (${list.length} props not drawn)`);
            continue;
          }
          const set = new CulledInstances(a, parent, `bg.clutter.${tag}.${id}`, { pick: "background", colour: true, castShadow: shadowOf.get(id) ?? false });
          for (const i of list) {
            set.add(L.clutterMatrix(i, m), i.id, undefined, false, i.tone);
            CLUTTER_ITEMS.set(i.id, i);
          }
          sets.push({ tag, set, lowOff: true });
          baked.probe += list.length;
          count[tag] += list.length;
        }
      }
      return items;
    } catch (e) {
      gaps.push(`clutter layer not drawn: ${(e as Error).message}`);
      return [];
    }
  };
  /**
   * mach-farfield (D229 ruling 3a): the far-field layer (world/layout/farfield_se.json, farfield.ts): machines, their
   * work pieces, one culled set per (state tag, asset), probe-lit, no key shadow, not drawn on the low tier; its men
   * join the layer's men (FF_MEN below; not on the low tier either). After the clutter layer, whose props it keeps
   * clear of.
   */
  const addFarField = async (bgPlacements: readonly BgPlacement[], clutter: ClutterItem[]) => {
    try {
      const L = await import("./farfieldLayer");
      const r = L.runtimeFarField({ placements: [...bgPlacements], men: BACKGROUND.men }, clutter, errors);
      if (!r) return;
      FARFIELD_RULES_LOADED = L.FARFIELD_RULES;
      const need = [...new Set(r.props.map((i) => i.asset))].filter((id) => !A[id]);
      const got = await Promise.all(need.map((id) => loadAsset(id, errors)));
      need.forEach((id, k) => {
        if (got[k]) A[id] = got[k]!;
      });
      for (const tag of ["AB", "A", "B"] as const) {
        const byAsset = new Map<string, ClutterItem[]>();
        for (const i of r.props) if (i.state === tag) (byAsset.get(i.asset) ?? byAsset.set(i.asset, []).get(i.asset)!).push(i);
        for (const [id, list] of byAsset) {
          const a = A[id];
          if (!a) {
            gaps.push(`far-field asset ${id} missing (${list.length} props not drawn)`);
            continue;
          }
          const set = new CulledInstances(a, parent, `bg.farfield.${tag}.${id}`, { pick: "background", castShadow: false });
          for (const i of list) {
            set.add(instanceMatrix({ X: i.X, Y: i.Y, Z: i.Z, rotZ: i.rotZ, sx: 1, sy: 1, sz: 1 }, m), i.id, undefined, false);
            FARFIELD_ITEMS.set(i.id, i);
          }
          sets.push({ tag, set, lowOff: true });
          baked.probe += list.length;
          count[tag] += list.length;
        }
      }
      // posture classes of the layer's own men only (the background men keep the classes they had: their quotas are
      // not reshuffled by men added after them)
      const pA = quotaPostureClasses(r.men.filter((x) => x.state !== "B").map((x) => ({ id: x.id, dept: departmentOf(x.id) })));
      const pB = quotaPostureClasses(r.men.filter((x) => x.state !== "A").map((x) => ({ id: x.id, dept: departmentOf(x.id) })));
      for (const x of r.men) {
        FARFIELD_MEN.set(x.id, x);
        const rz = (x.rotZ * Math.PI) / 180;
        const w = plantToWorld({ X: x.X, Y: x.Y, Z: 0 });
        FF_MEN.push({ id: x.id, at: { X: x.X, Y: x.Y, Z: 0 }, rotZ: x.rotZ, body: x.body, clip: x.clip, state: x.state, simulated: false, illustrative: true, photo: [], confidence: "low", group: x.group, pos: [w.x, 0, w.z], yaw: rz, phaseS: hash01(x.id) * 60 + (x.clip.length % 7), posture: { A: pA.get(x.id), B: pB.get(x.id) } } as BackgroundResult["men"][number]);
      }
    } catch (e) {
      gaps.push(`far-field layer not drawn: ${(e as Error).message}`);
    }
  };
  // crowd r37 (D205): posture classes by quota per state and department (crowdPosture.ts backgroundPostureClasses)
  const postureA = backgroundPostureClasses(BACKGROUND.men, "A");
  const postureB = backgroundPostureClasses(BACKGROUND.men, "B");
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
    return { ...x, pos: [w.x, 0, w.z] as [number, number, number], yaw: rz + j.yaw, phaseS: hash01(x.id) * 60 + (clip.length % 7), posture: { A: postureA.get(x.id), B: postureB.get(x.id) } };
  });
  /** mach-farfield: the far-field layer's men (filled by loadLate); drawn with the layer's men except on the low tier. */
  const FF_MEN: BackgroundResult["men"] = [];
  let menAll: BackgroundResult["men"] = men;
  let st = initial.state;
  let vis = initial.visible;
  let low = false;
  const apply = () => {
    for (const s of sets) s.set.enabled = vis && inState(s.tag, st) && !(low && (s.set.size <= CLUTTER_MAX || s.lowOff));
  };
  apply();
  let late: Promise<void> | null = null;
  let lateSettled = false;
  return {
    sets,
    get men() {
      return low ? men : menAll;
    },
    instances: count,
    baked,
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
        const clutter = await addClutter([...BACKGROUND.placements, ...LATE_PLACEMENTS]);
        apply();
        await addFarField([...BACKGROUND.placements, ...LATE_PLACEMENTS], clutter);
        menAll = [...men, ...FF_MEN];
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
