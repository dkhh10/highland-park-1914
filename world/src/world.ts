// The 3D world as a view of the simulation (world_scene.md §1, §5, §7). Scene root children in
// the interface order: env, mach, flow, crowd, fx, light, dbg. Everything the simulation
// models is drawn from the sim's view() frame plus interpolation between event times; nothing
// moves without a sim state behind it.
//
// Assets (assets/manifest.json): the building shell and its instanced components (envBuild.ts),
// the line's machinery and props placed by world/layout/<line>_<state>.json, units drawn as the
// visual stage after their last completed operation (stage table in the layout file), the
// flywheel stock on the skid sockets from the parts buffer level, chain segments and sprockets
// moved by the chain's odometer. Workers are the char.worker assets (crowd.ts): skinned near the
// camera, GPU-skinned from the bone textures further out; capsules only until a body has loaded.
// When an asset is missing, a proxy sized from the parameters is drawn and the gap is listed.

import * as THREE from "three/webgpu";
import { Fn, float, length, smoothstep, uv, vec3 } from "three/tsl";
import type { Layout, UnitView, ViewState, WorkerView } from "../../sim/src/index";
import { CameraRig, EYE_HEIGHT, type Waypoint } from "./camera";
import { pointAlong, stageFor, type LineGeometry, type StationGeom, type TransportGeom, type V3 } from "./lineLayout";
import { loadAsset, MANIFEST, piecesAt, setMaterialBinder, type LoadedAsset } from "./assets";
import { AssetInstances, CulledInstances, inShadowRegion, instanceCap, type LodBands } from "./instancing";
import { SHADOW_ONLY_LAYER } from "./lit/lit";
import { assembleDressing, buildDressing, buildEnv, dressingAssetIds, envInstanceMatrices, mergeDressing, type DressingPart, type DressingResult, type EnvResult } from "./envBuild";
import { tierSettings, type Tier, type TierSettings } from "./renderer";
import { PostPass } from "./photo1914";
import { MATCHED_CAMERAS } from "./cameras";
import { printMediumFor, sceneLinearForDisplay } from "./photo1914.constants";
import { Lighting, LIGHTMAP_META, loadTilingTexture, pendingTextures } from "./lit/lit";
import { CLAMPED_ALBEDO, OWN_VARIANT } from "./crowd";
import { Crowd, CLIPS, ANIM_MAP, setCrowdDetailLoader, type CrowdWorker } from "./crowd";
import { chooseClip, lineKeyFor } from "./workerAnim";
import type { FirstViewGateKind } from "./firstViewGate";
import { prof } from "./perf";
import { WarmBuildBudget } from "./warmDefer";
import { assembleBackground, backgroundAssetIds, buildBackground, inState, type BackgroundResult } from "./background";
import { standInAsset } from "./standIn";
import { openTexGate, texGate } from "./lit/texGate";
import { BG_BAKE } from "./lit/lit";
import { bindStocks, fillsOf, RACK_ASSET, StockParts, stockPartsOf, withoutParts, type StockBinding } from "./stocks";
import staggerRaw from "../layout/crowd_stagger.json";
import { followAlong } from "./followPos";
import { carryPhase, type CarryPhase } from "./carry";
import { OCCLUDER_TIERS, Occluders, assetSpheres, type AssetSphere } from "./lighting/occluders";

/** D015 per-station posture variants (crowd builder, world/layout/crowd_stagger.json). */
const STAGGER = staggerRaw as unknown as { lines: Record<string, { pattern: string[] }> };
/** States whose men do not take the station stagger pattern (each body plays its own posture variant). */
const STAGGER_OFF_STATES: string[] = ["A"];
/** Crowd r34 follow-up (D196 ruling 2): states whose line men take the department posture rule (crowdPosture.ts), not the D015 pattern. State A keeps its own variants (the low rail of S001 p.111 bends the men; D196 ruling 4). */
const POSTURE_RULE_STATES: string[] = ["B"];
/** Least distance along the line between two men who follow units (coordinator request; shoulder width about 0.5 m). */
export const FOLLOW_GAP_M = 0.55;

/** Instance transform of a warm-up draw: 1 km below the floor, outside every view and shadow box. */
const WARM_FAR = new THREE.Matrix4().makeTranslation(0, -1000, 0);

/**
 * What decides a mesh's GPU pipelines (colour and shadow pass), as far as the world can tell
 * without asking the renderer: material, vertex layout, instancing and its capacity (three
 * declares the instance matrices as a uniform array of that size), skinning, shadow casting and
 * the mirrored winding. One signature per mesh under `o`; objects sharing one cost almost nothing
 * to warm once the first has been drawn.
 */
function warmSignatures(o: THREE.Object3D): { sigs: string[]; renderObjects: number } {
  const out: string[] = [];
  let renderObjects = 0;
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const g = m.geometry;
    let k = mats.map((t) => t.uuid).join("+") + "|";
    for (const n of Object.keys(g.attributes).sort()) k += `${n}${g.attributes[n].itemSize},`;
    k += g.index ? "i" : "n";
    const im = m as unknown as THREE.InstancedMesh;
    if (im.isInstancedMesh) k += `|inst${im.instanceMatrix.count}${im.instanceColor ? "c" : ""}`;
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) k += "|skin";
    const casts = m.castShadow || m.userData.baseCastShadow === true;
    if (casts) k += "|cast";
    if (m.matrixWorld.determinant() < 0) k += "|mirror";
    out.push(k);
    renderObjects += mats.length * (casts ? 2 : 1);
  });
  return { sigs: out, renderObjects };
}

export type HeatKind = "off" | "utilisation" | "blocked" | "starved";
/** "background": an item of the background layer (D014, not simulated; world/src/background.ts). */
export type PickKind = "station" | "worker" | "unit" | "transport" | "buffer" | "background";

/** Second-stage downloads that can wait for the first view (World.FIRST_VIEW_GATE); the kinds are listed in firstViewGate.ts. */
export type { FirstViewGateKind } from "./firstViewGate";

/** An extra streaming area (slice 2: world/src/chassisArea.ts): updated after culling, picked and ringed with the line. */
export interface WorldAreaHook {
  update(u: { camera: THREE.Camera; frustum: THREE.Frustum; lod: LodBands }): void;
  pick(r: THREE.Raycaster): { kind: PickKind; id: string; distance: number } | null;
  selectionPoint(kind: string, id: string): THREE.Vector3 | null;
}

export interface FrameInput {
  view: ViewState | null;
  /** Simulated time being displayed (ms): view.t plus the extrapolation allowed by §7. */
  t: number;
  speed: number;
  running: boolean;
  dt: number; // wall seconds since the last frame
  /** Completed operation ids per unit, in order (from op.end events; restored with snapshots). */
  unitOps?: Record<number, readonly string[]>;
  /** Last op.end per station (op.end events; restored with snapshots). */
  lastEnd?: Readonly<Record<string, { t: number; unit: number }>>;
}

/** Thinning rules of world_scene.md §7 by time scale. */
export function motionMode(speed: number): "clip" | "pooled" | "pose" {
  if (speed > 200) return "pose";
  if (speed > 20) return "pooled";
  return "clip";
}

const WORKER_STATE_COLOUR: Record<string, number> = {
  working: 0x4caf50, blocked: 0xe53935, starved: 0x1e88e5, waiting_part: 0xfb8c00,
  resting: 0x9e9d24, idle: 0x9e9e9e, walking: 0x8e24aa, off: 0x424242,
};
// Period work clothing proxies: dark cloth tones (appearance only, hashed from the worker id).
const CLOTH = [0x3b3a36, 0x4a4033, 0x2f3540, 0x50483c, 0x3d3d3d, 0x5a5246, 0x2b2b30];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Instanced primitive geometry (worker capsules, fallback proxies). */
class Instances {
  mesh: THREE.InstancedMesh;
  count = 0;
  constructor(private readonly geometry: THREE.BufferGeometry, private readonly material: THREE.Material, private cap: number, private readonly parent: THREE.Object3D, name: string, castShadow = true) {
    this.cap = instanceCap(cap);
    this.mesh = this.make(name, castShadow);
  }
  private make(name: string, castShadow: boolean): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geometry, this.material, this.cap);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.count = 0;
    this.parent.add(m);
    return m;
  }
  begin(): void {
    this.count = 0;
  }
  push(mat: THREE.Matrix4, color?: THREE.Color): number {
    if (this.count >= this.cap) {
      const old = this.mesh;
      this.cap *= 2;
      this.mesh = this.make(old.name, old.castShadow);
      this.mesh.userData = old.userData;
      this.mesh.receiveShadow = old.receiveShadow;
      this.mesh.renderOrder = old.renderOrder;
      this.mesh.layers.mask = old.layers.mask;
      for (let i = 0; i < old.count; i++) {
        old.getMatrixAt(i, tmpM);
        this.mesh.setMatrixAt(i, tmpM);
        if (old.instanceColor) {
          old.getColorAt(i, tmpC);
          this.mesh.setColorAt(i, tmpC);
        }
      }
      this.parent.remove(old);
      old.dispose();
    }
    const i = this.count++;
    this.mesh.setMatrixAt(i, mat);
    if (color) this.mesh.setColorAt(i, color);
    return i;
  }
  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose(): void {
    this.parent.remove(this.mesh);
    this.mesh.dispose();
  }
}

const tmpM = new THREE.Matrix4();
const tmpM2 = new THREE.Matrix4();
const sphTmp = new THREE.Sphere();
const tmpC = new THREE.Color();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3(1, 1, 1);
const tmpP = new THREE.Vector3();
const tmpV = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

function mat(color: number, rough = 0.8, metal = 0): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.color = new THREE.Color(color);
  m.roughness = rough;
  m.metalness = metal;
  return m;
}

/** A prop drawn as its own object because parts of it move (spin) with the simulation. */
interface AnimatedProp {
  id: string;
  group: THREE.Group;
  /** base: the pivot (or the mesh when untagged) relative to the prop; inPivot: the mesh relative to the pivot. */
  spins: { mesh: THREE.Mesh; base: THREE.Matrix4; inPivot: THREE.Matrix4 | null; axis: THREE.Vector3; rate: number; transport: string }[];
}

export class World {
  readonly scene = new THREE.Scene();
  readonly roots: Record<"env" | "mach" | "flow" | "crowd" | "fx" | "light" | "dbg", THREE.Group>;
  readonly rig: CameraRig;
  geom: LineGeometry | null = null;
  layout: Layout | null = null;
  tier: Tier = "high";
  settings: TierSettings = tierSettings("high");
  heat: HeatKind = "off";
  heatValues: Record<string, number> = {};
  selection: { kind: PickKind; id: string } | null = null;
  labelsOn = false;
  assetErrors: string[] = [];
  /** Gaps the binding knows about (asset missing, no sim state behind a visual), for the QA round. */
  gaps: string[] = [];
  stats = { drawCalls: 0, triangles: 0 };
  readonly lit: Lighting;
  private env: EnvResult | null = null;
  private envPromise: Promise<void> | null = null;
  private stageSets: Record<string, AssetInstances> = {};
  private stageAssets: Record<string, LoadedAsset> = {};
  private stock: AssetInstances | null = null;
  private chain: AssetInstances | null = null;
  private chainDrop = 0.019; // rail top to chain line (m); replaced by the assets' sockets when present
  private chainReturnDrop = 0.2; // chain line to return strand (m); replaced by the sprocket size when present
  private staticSets: CulledInstances[] = [];
  private animated: AnimatedProp[] = [];
  private propMatrix: Record<string, THREE.Matrix4> = {};
  private propAsset: Record<string, LoadedAsset> = {};
  private fallbackUnits: Instances | null = null;
  /** Stock child parts (trough heaps, magnet boards) per asset, drawn from the sim's buffer fills (stocks.ts). */
  private stockParts: Record<string, StockParts> = {};
  private stockBind: StockBinding | null = null;
  /** Finished units on the rack seats (line-exit buffer level), lod1 near and lod2 far. */
  private rackSets: [AssetInstances, AssetInstances] | null = null;
  private stockWarmed = new Set<object>();
  /**
   * Key-light shadow of the units: one flat disc per unit in the shadow region, drawn only in the
   * shadow pass (layer SHADOW_ONLY_LAYER). The stage sets themselves do not cast: drawn exactly
   * they cost one shadow draw per piece per stage (about 50 in State A). Their own small parts
   * (magnets, bolts, clamps) therefore cast no key-light shadow onto the flywheel.
   */
  private unitShadow: Instances | null = null;
  private unitShadowY = 0;
  private bodies!: Instances;
  private heads!: Instances;
  private arms!: Instances;
  private discs!: Instances;
  /** Hidden capsules at every drawn worker: ray picking, selection ring and screenOf (crowd meshes are skinned on the GPU). */
  private pickBodies!: Instances;
  readonly crowd: Crowd;
  private crowdLoading = false;
  private workerIds: string[] = [];
  private unitPos = new Map<number, THREE.Vector3>();
  /** Reused position vectors per unit id (no per-frame allocation); pruned to the units in process. */
  private unitPosPool = new Map<number, THREE.Vector3>();
  private heatMeshes: Record<string, THREE.Mesh> = {};
  private selMarker: THREE.Mesh;
  private labelsEl: HTMLDivElement;
  private labelEls: Record<string, HTMLDivElement> = {};
  private animClock = 0;
  private lastView: ViewState | null = null;
  /** Last op.end per station (FrameInput.lastEnd, driver stats): the step back of a State B man (followPos.ts). */
  private lastEnd: Readonly<Record<string, { t: number; unit: number }>> = {};
  /** Units carried in the hands this frame (D021): unit id -> carry phase of the man who holds it. */
  private carried = new Map<number, CarryPhase & { worker: string }>();
  private pickables: THREE.Object3D[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private buildSeq = 0;
  private post: PostPass;
  private lastDt = 0.016;
  private flashFor: string | null = null;
  /** Matched camera in use (the visitor's matched view), for the flash in photo mode. */
  matchedId: string | null = null;
  photoOn = false;
  /** True once the current scenario's assets are loaded and placed. */
  built = false;
  /** Dressing (dressing_se.json), streamed after the first view; kept across scenario switches. */
  private dressing: DressingResult | null = null;
  /** The parts built so far (fe-first-view-5mb: hung, then floor; or all); `dressing` merges them. */
  private readonly dressingParts: DressingResult[] = [];
  /** The floor part (or the whole dressing when the gate does not hold it). */
  private dressingPromise: Promise<void> | null = null;
  private dressingHungPromise: Promise<void> | null = null;
  private dressState: "A" | "B" = "B";
  /** Mach-class dressing lives here so a scenario rebuild (which clears `mach`) keeps it. */
  private readonly dressMach = new THREE.Group();
  /** Unit stage assets still streaming for the current scenario (deferred after the first view). */
  private pendingStages = 0;
  private crowdDone = false;
  /** Contact shadows under the men (all tiers; also in photo renders). */
  private contact!: Instances;
  /** Background layer (D014, world/layout/background_se.json): streamed after the first view, kept across scenario switches. */
  private background: BackgroundResult | null = null;
  private backgroundPromise: Promise<void> | null = null;
  private bgOn = true;
  /** Hidden pick capsules at the background men (their crowd meshes are skinned on the GPU). */
  private bgPick!: Instances;
  private bgPickIds: string[] = [];

  /**
   * `initialTier`: the tier the page loads with; it fixes the scene pass's multisampling (on for
   * high and medium, off for low). A later tier switch changes everything else but not MSAA: a new
   * sample count changes every render context, so every material would be rebuilt at once.
   */
  constructor(private readonly renderer: THREE.WebGPURenderer, canvas: HTMLCanvasElement, initialTier: Tier = "high") {
    this.roots = {} as World["roots"];
    for (const k of ["env", "mach", "flow", "crowd", "fx", "light", "dbg"] as const) {
      const g = new THREE.Group();
      g.name = k;
      this.scene.add(g);
      this.roots[k] = g;
    }
    // Baked overcast daylight (lit/lit.ts): lightmaps on the static shell, the probe grid for
    // everything else, emissive lamps plus a few real lamp lights near the camera, diffusing
    // glazing, height haze. No sun (overcast forenoon, shop_se.json), no environment map.
    const sky = LIGHTMAP_META.bake.sky;
    const horizon = sky.zenithRadiance * sky.horizonRatio;
    this.scene.background = new THREE.Color().setRGB(sky.color_linear[0] * horizon, sky.color_linear[1] * horizon, sky.color_linear[2] * horizon, THREE.LinearSRGBColorSpace);
    this.rig = new CameraRig(canvas, window.innerWidth / Math.max(1, window.innerHeight));
    this.lit = new Lighting("high", 8);
    // Light pass 14: the men as occluders of the probe light; built before any material, the same
    // node graph on every tier (the low tier switches it off: updateOccluders).
    this.occluders = new Occluders(OCCLUDER_TIERS.high!);
    this.lit.setOccluders(this.occluders);
    setMaterialBinder((m) => this.lit.bind(m, "probe"));
    // fe-first-view-5mb: the normal and ORM maps (and every map first bound by a background or
    // dressing stand-in) are fetched once the first view is shown; drawn meanwhile in their mean colour (texGate.ts).
    this.afterFirstView("tex", () => void openTexGate());
    this.scene.fogNode = this.lit.hazeFogNode();
    this.roots.light.add(this.lit.light, ...this.lit.lampLights, this.lit.flash, this.lit.flashSpot, this.lit.flashSpot.target, this.lit.flashShadow, this.lit.flashShadow.target, this.lit.key, this.lit.key.target);
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFShadowMap; // soft via shadow.radius (PCFSoftShadowMap is gone in WebGPURenderer)
    this.post = new PostPass(renderer, this.scene, this.rig.camera, tierSettings(initialTier).antialias && !World.diagNoMsaa ? undefined : 0);
    this.dressMach.name = "mach.dressing";
    this.roots.mach.add(this.dressMach);
    // fe-flash-clear (D178): the flash lamp keeps its clearance from the static scene (env and mach
    // roots: shell, dressing, machines, background); never the men or the moving units (flow), so the
    // lamp's place does not depend on sim time. The signature changes when that scene does.
    this.lit.flashClearRoots = [this.roots.env, this.roots.mach];
    this.lit.flashClearSignature = () => {
      let n = 0, k = 0;
      for (const r of [this.roots.env, this.roots.mach])
        r.traverse((o) => {
          n++;
          if (o.visible) k++;
          const im = o as THREE.InstancedMesh;
          if (im.isInstancedMesh) k += im.count * 7919;
        });
      return `${n}:${k}`;
    };

    this.selMarker = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 32), trueColourMaterial(0xffd54f));
    this.selMarker.rotation.x = -Math.PI / 2;
    this.selMarker.name = "dbg.selection";
    this.selMarker.visible = false;
    this.roots.dbg.add(this.selMarker);

    this.labelsEl = document.createElement("div");
    this.labelsEl.className = "world-labels";
    document.body.appendChild(this.labelsEl);
    this.makeWorkerMeshes();
    setCrowdDetailLoader(loadTilingTexture);
    this.crowd = new Crowd(this.roots.crowd);
    this.crowd.isWarmDraw = (o) => this.warmDrawing.has(o); // fe-first-view draw audit (crowd stats.hiddenDraws)
    this.crowd.occluders = this.occluders;
  }

  private makeWorkerMeshes(): void {
    // Capsule proxies for workers whose body glb has not loaded (or failed), and hidden pick capsules for all.
    const capsule = new THREE.CapsuleGeometry(0.19, 1.0, 4, 10);
    capsule.translate(0, 0.69, 0);
    const pickCapsule = new THREE.CapsuleGeometry(0.26, 1.2, 2, 8);
    pickCapsule.translate(0, 0.86, 0);
    this.pickBodies = new Instances(pickCapsule, pickMat, 64, this.roots.crowd, "crowd.pick", false);
    this.pickBodies.mesh.userData.pick = "worker";
    this.bgPick = new Instances(pickCapsule, pickMat, 64, this.roots.crowd, "crowd.bg.pick", false);
    this.bgPick.mesh.userData.pick = "background";
    const head = new THREE.SphereGeometry(0.11, 12, 8);
    head.translate(0, 1.6, 0);
    const arms = new THREE.BoxGeometry(0.46, 0.08, 0.55);
    arms.translate(0, 0, -0.27);
    const disc = new THREE.CircleGeometry(0.32, 20);
    disc.rotateX(-Math.PI / 2);
    this.bodies = new Instances(capsule, mat(0xffffff, 0.9), 64, this.roots.crowd, "crowd.bodies");
    this.heads = new Instances(head, mat(0xc89f7c, 0.7), 64, this.roots.crowd, "crowd.heads");
    this.arms = new Instances(arms, mat(0xffffff, 0.9), 64, this.roots.crowd, "crowd.arms");
    const discMat = trueColourMaterial(0xffffff, 0.75);
    this.discs = new Instances(disc, discMat, 64, this.roots.dbg, "dbg.worker_state", false);
    this.discs.mesh.receiveShadow = false;
    // Contact shadow: a soft dark ellipse on the floor under each man (estimate: about 55 %
    // darkening at the feet falling to nothing at 0.5 m; the probes cannot resolve it and the
    // key light's shadow is too soft and too far to the side to ground a standing figure).
    const cg = new THREE.PlaneGeometry(1, 1);
    cg.rotateX(-Math.PI / 2);
    const cm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    cm.fog = false;
    cm.colorNode = vec3(0, 0, 0);
    cm.opacityNode = Fn(() => {
      const r = length(uv().sub(0.5).mul(2));
      return float(1).sub(smoothstep(0.15, 1, r)).pow(1.6).mul(CONTACT_SHADOW_STRENGTH);
    })();
    cm.polygonOffset = true;
    cm.polygonOffsetFactor = -2;
    // fe-first-view: allocated at the far crowd's capacity (256), so it does not grow (64 -> 128 -> 256,
    // a node build each, `?diag=pipes`) while the men come in after the first view.
    this.contact = new Instances(cg, cm, 256, this.roots.crowd, "crowd.contact_shadow", false);
    this.contact.mesh.receiveShadow = false;
    this.contact.mesh.renderOrder = 1;
    // fe-first-view: its state built in the load-time warm-up, not when the first man stands (2 builds).
    this.queueWarm([this.contact.mesh]);
  }

  private lodLevel(): number {
    return this.tier === "low" ? 1 : 0;
  }

  /** The building is the same in both states: built once, kept across scenario switches. */
  private ensureEnv(): Promise<void> {
    this.envPromise ??= buildEnv(this.roots.env, this.assetErrors, this.lit, this.gaps).then((r) => {
      this.env = r;
      r.setState(this.dressState); // state-tagged env instances (tarpaulins)
      this.holdPlainMeshes(this.roots.env, true); // the shell: shown once warmed (first view; part of the room)
      if (r.bounds) this.rig.bounds = { min: [r.bounds.min[0] + 0.5, r.bounds.min[1] + 0.5], max: [r.bounds.max[0] - 0.5, r.bounds.max[1] - 0.5] };
      if (!r.shell.length) this.gaps.push("env: shell asset missing; no floor or perimeter");
      for (const e of this.lit.errors) this.gaps.push(`env: lighting data: ${e}`);
    });
    return this.envPromise;
  }

  /** (Re)builds line-bound content for a scenario. */
  async setGeometry(geom: LineGeometry, layout: Layout): Promise<void> {
    const seq = ++this.buildSeq;
    const tA = performance.now();
    this.built = false;
    this.geom = geom;
    this.layout = layout;
    for (const k of ["mach", "flow", "dbg"] as const) {
      for (const c of [...this.roots[k].children]) {
        if (c === this.selMarker || c === this.discs?.mesh || c === this.dressMach) continue;
        this.roots[k].remove(c);
      }
    }
    // The old line's sets are detached now but disposed only after the new line has been drawn
    // (retireAfterDraw): disposing them first released the last users of their pipelines, and
    // the identical sets of the new line compiled them again, a 200 to 250 ms frame per segment
    // rebuild in the check-5 script (QA round 06, 16 frames over 100 ms).
    // Unit stage sets depend only on their asset and level, not on the line: they are kept across
    // rebuilds (emptied every frame anyway). New sets cost a node build per mesh and pass, about
    // 100 to 150 ms for a magneto line's stages in the first frame after a state switch or a
    // segment rebuild (`?diag=pipes`, window.__nodeLog).
    const keepStages: Record<string, AssetInstances> = {};
    const lvlNow = this.lodLevel();
    for (const [id, s] of Object.entries(this.stageSets)) if (s.level === lvlNow) keepStages[id] = s;
    const old: { dispose(): void }[] = [...this.staticSets, ...Object.entries(this.stageSets).filter(([id]) => !keepStages[id]).map(([, s]) => s), ...Object.values(this.stockParts), ...(this.rackSets ?? [])];
    for (const o of [this.stock, this.chain, this.fallbackUnits, this.unitShadow]) if (o) old.push(o);
    for (const o of old) for (const m of (o as { meshes?: THREE.Object3D[] }).meshes ?? []) m.removeFromParent();
    for (const s of Object.values(keepStages)) for (const m of s.meshes) this.roots.flow.add(m);
    for (const o of [this.fallbackUnits, this.unitShadow]) o?.mesh.removeFromParent();
    this.retired.push({ frames: 3, list: old });
    this.unitShadow = null;
    this.stockParts = {};
    this.stockBind = null;
    this.rackSets = null;
    this.staticSets = [];
    this.stageSets = keepStages;
    this.stageAssets = {};
    this.stock = null;
    this.chain = null;
    this.fallbackUnits = null;
    this.animated = [];
    this.propMatrix = {};
    this.propAsset = {};
    this.unitPos.clear();
    this.unitPosPool.clear();
    this.pickables = [];
    this.heatMeshes = {};
    this.labelsEl.innerHTML = "";
    this.labelEls = {};
    this.rig.colliders = [];
    this.gaps = this.gaps.filter((g) => /^(env:|lighting:|dressing)/.test(g)); // scenario-independent gaps stay

    const clearMs = performance.now() - tA;
    const lvl = this.lodLevel();
    const stageIds = geom.stages ? [...new Set([geom.stages.initial, ...Object.values(geom.stages.afterOp)])] : [];
    // Progressive: the first view needs the structure, the line and the initial unit stage; the
    // later build stages stream in after it (units show the initial stage until theirs arrives).
    const firstStages = geom.stages ? [geom.stages.initial] : [];
    const laterStages = stageIds.filter((id) => !firstStages.includes(id));
    const propIds = [...new Set(geom.props.map((p) => p.asset))];
    const chainIds = Object.values(geom.transports).flatMap((t) => (t.chain ? [t.chain.asset] : []));
    const [, loaded] = await Promise.all([
      this.ensureEnv(),
      Promise.all([...firstStages, ...propIds, ...chainIds].map(async (id) => [id, await loadAsset(id, this.assetErrors)] as const)),
    ]);
    if (seq !== this.buildSeq) return; // a newer scenario was requested while loading
    const tB = performance.now();
    const A: Record<string, LoadedAsset> = {};
    for (const [id, a] of loaded) if (a) A[id] = a;

    this.buildProps(geom, A, lvl);
    for (const id of firstStages) if (A[id]) this.stageAssets[id] = A[id];
    for (const id of firstStages) if (!A[id]) this.gaps.push(`stage asset ${id} missing: units at that stage drawn as the nearest loaded stage`);
    this.pendingStages = laterStages.length;
    // fe-first-view: fetched once the first view is shown (FIRST_VIEW_GATE "stages").
    // fe-long-frames: and, like the full lightmaps, once the first worker body is in (8 s at most):
    // the line's men are held back (not drawn) until their body arrives, and the later stages
    // (about 3 MB) fetched beside it delayed it on a throttled link; a unit shows its nearest
    // loaded stage meanwhile.
    this.afterFirstView("stages", () => void Promise.race([this.crowd.firstBody, new Promise((ok) => setTimeout(ok, 8000))]).then(() => {
      if (seq !== this.buildSeq) return;
      for (const id of laterStages) {
        void loadAsset(id, this.assetErrors).then((a) => {
          if (seq !== this.buildSeq) return;
          this.pendingStages--;
          if (a) this.stageAssets[id] = a;
          else this.gaps.push(`stage asset ${id} missing: units at that stage drawn as the nearest loaded stage`);
        });
      }
    }));
    const initial = geom.stages ? A[geom.stages.initial] : undefined;
    if (initial) this.stock = new AssetInstances(initial, lvl, this.roots.flow, "flow.stock", 48);
    if (!Object.keys(this.stageAssets).length) {
      const r = geom.unitDiameterM / 2;
      const g = new THREE.CylinderGeometry(r, r, geom.unitThicknessM, 28);
      g.translate(0, geom.unitThicknessM / 2, 0);
      this.fallbackUnits = new Instances(g, mat(0x8a8a8a, 0.45, 0.6), 64, this.roots.flow, "flow.units.proxy");
      this.fallbackUnits.mesh.userData.pick = "unit";
      this.gaps.push("no unit stage assets: flywheels drawn as cylinders");
    }
    for (const t of Object.values(geom.transports)) {
      this.buildTransport(t);
      if (t.chain && A[t.chain.asset]) this.chain = new AssetInstances(A[t.chain.asset], lvl, this.roots.mach, `mach.${t.id}.chain`, 96, { castShadow: true });
    }
    for (const s of Object.values(geom.stations)) this.buildStation(s);
    for (const b of Object.values(geom.buffers)) this.buildBuffer(b);
    // Rail top to chain line from the machinery's own sockets (world_scene.md §5 sockets).
    for (const a of Object.values(A)) {
      if (a.sockets.railtop && a.sockets.chainline) {
        this.chainDrop = tmpV.setFromMatrixPosition(a.sockets.railtop).y - tmpP.setFromMatrixPosition(a.sockets.chainline).y;
        break;
      }
    }
    // Return strand: one sprocket diameter below the chain line (sprocket centre from the spin part).
    for (const a of Object.values(A)) {
      const sp = a.spins[0];
      const piece = sp ? a.lods[0]?.find((p) => p.part === sp.part) : undefined;
      if (piece && a.sockets.chainline) {
        this.chainReturnDrop = 2 * (tmpP.setFromMatrixPosition(a.sockets.chainline).y - tmpV.setFromMatrixPosition(piece.pivot ?? piece.local).y);
        break;
      }
    }
    // Line-side stocks (sim v0.5): trough heaps, magnet boards and finished racks follow view().buffers.
    this.stockBind = bindStocks(geom, layout, new Set(Object.values(this.stockParts).filter((sp) => sp.mode === "scale").map((sp) => sp.asset.id)));
    for (const u of this.unboundStocks()) this.gaps.push(`stock ${u.asset} drawn ${u.drawn}: ${u.why}`);
    this.setupCamera(geom);
    this.applyTier(this.tier);
    // First view: the line appears set by set as the warm-up reaches it (see heldPending). A
    // rebuild (state switch, segment) shows at once: holding would leave a gap where the old line was.
    if (!this.lineShownOnce) {
      this.lineShownOnce = true;
      const lvlH = this.settings.lod.minLevel;
      // fe-firstview-hold: the first line is part of the room the first view waits for (roomDrawn).
      for (const s of this.staticSets) this.queueHeld(s, s.prepareLevels(lvlH), false, true);
      for (const ai of [this.chain, this.stock]) if (ai) this.queueHeld(ai, ai.meshes, false, true);
      this.holdPlainMeshes(this.roots.mach, true);
      this.holdPlainMeshes(this.roots.flow, true);
    }
    this.built = true;
    this.startStreaming();
    this.buildTimes.push({ clearMs: Math.round(clearMs), buildMs: Math.round(performance.now() - tB) });
  }
  /** Sets of a replaced line, disposed once the new line has been drawn `frames` more times. */
  private readonly retired: { frames: number; list: { dispose(): void }[] }[] = [];
  private retireAfterDraw(): void {
    if (!this.built) return;
    for (const r of this.retired) r.frames--;
    while (this.retired.length && this.retired[0].frames <= 0) for (const o of this.retired.shift()!.list) o.dispose();
  }

  /** Main-thread time of each setGeometry: clearing the old line, building the new one after the loads (diagnosis). */
  readonly buildTimes: { clearMs: number; buildMs: number }[] = [];

  /**
   * Second stage of the progressive load, after the first view: full-resolution lightmaps (if the
   * bake passed its check) and the dressing. Worker bodies start from updateWorkers once the
   * line is built; later unit stages from setGeometry.
   */
  private startStreaming(): void {
    // Full-resolution lightmaps (12.6 MB on high and medium) wait for the first worker body, so the
    // first men are not queued behind them; the low tier stays on the quarter-resolution lossy set
    // (D037 item 6). A tier switch to medium or high fetches the full set then (applyTier).
    // fe-first-view: and, like the rest of this stage, the first view being shown (FIRST_VIEW_GATE).
    this.afterFirstView("fulllm", () => void Promise.race([this.crowd.firstBody, new Promise((ok) => setTimeout(ok, 8000))]).then(() => this.streamFullLightmaps()));
    // fe-first-view-5mb: the hung dressing (shafting, belts, pipes over the line) comes with the
    // first view; the floor dressing (machines, benches, stock around the line) after it (gate "dress").
    const dressingPart = (part: DressingPart) =>
      buildDressing(this.roots.env, this.dressMach, this.assetErrors, this.gaps, part)
        .then((d) => {
          d.setLowTier(this.tier === "low");
          d.setState(this.dressState);
          this.dressingParts.push(d);
          this.dressing = mergeDressing(this.dressingParts);
        })
        .catch((e: unknown) => {
          this.gaps.push(`dressing${part === "all" ? "" : ` (${part})`} not drawn: ${(e as Error).message}`);
        });
    if (World.firstViewGate.has("dress") && !World.preShowOff && !World.warmOff) {
      this.dressingHungPromise ??= dressingPart("hung").finally(() => (this.dressingHungSettled = true));
      this.afterFirstView("dress", () => {
        this.dressingPromise ??= dressingPart("floor").finally(() => (this.dressingSettled = true));
      });
    } else {
      this.dressingPromise ??= dressingPart("all").finally(() => {
        this.dressingSettled = true;
        this.dressingHungSettled = true;
      });
    }
    this.afterFirstView("bg", () => {
      this.backgroundPromise ??= buildBackground(this.roots.mach, this.assetErrors, this.gaps, { state: this.dressState, visible: this.bgOn }, this.lit)
        .then((b) => {
          this.background = b;
          b.setLowTier(this.tier === "low");
          b.setState(this.dressState);
          b.setVisible(this.bgOn && !this.bakedOnly);
          // fe-firstview-bytes: the layer asked for the low bg atlas; if the full lightmaps were
          // already due (the layer built after the "fulllm" gate fired), fetch the full one now.
          if (this.fullLightmapsDue && World.lightmapStage(this.tier) === "full") this.lit.loadBackgroundLightmap("full");
        })
        .catch((e: unknown) => {
          this.gaps.push(`background layer not drawn: ${(e as Error).message}`);
          this.backgroundFailed = true;
        });
    });
    // Machinery pass 29: the layer's late assets (background.ts BG_LATE_ASSETS) after the first view and, like the
    // full lightmaps, after the first worker body, so they never land in the first view's downloads.
    this.afterFirstView("bglate", () => void Promise.race([this.crowd.firstBody, new Promise((ok) => setTimeout(ok, 8000))])
      .then(() => this.backgroundPromise)
      .then(() => this.background?.loadLate()));
  }
  private backgroundFailed = false;
  private fullLightmapsDue = false;

  /** The lightmap set a tier draws: "low" (quarter resolution, lossy) on low, "full" elsewhere. */
  static lightmapStage(tier: Tier): "low" | "full" {
    return tier === "low" ? "low" : "full";
  }

  /** Fetches the full-resolution lightmaps when the tier draws them (once the first body is in). */
  private streamFullLightmaps(): void {
    this.fullLightmapsDue = true;
    if (World.lightmapStage(this.tier) !== "full") return;
    this.lit.loadLightmaps("full");
    this.lit.loadBackgroundLightmap("full");
  }

  /** Background layer (D014) on or off: UI toggle "Surrounding shop (not simulated)", URL ?bg=0. */
  setBackgroundVisible(on: boolean): void {
    this.bgOn = on;
    this.background?.setVisible(on && !this.bakedOnly);
  }

  get backgroundVisible(): boolean {
    return this.bgOn;
  }

  /** State-dependent dressing (dressing_se.json "A" and "B" sets) follows the state switch. */
  setDressingState(state: "A" | "B"): void {
    this.dressState = state;
    this.env?.setState(state);
    this.dressing?.setState(state);
    this.background?.setState(state);
    this.crowd.setState(state); // outfit and headwear weights per plant state (crowd r07, D037 item 1a)
    this.lit.setLineState(state); // per-state line AO on the floor (lightmap.json lineAO)
  }

  /**
   * "structure": loading the first view; "streaming": interactive, later content still arriving
   * (unit stages, lightmaps, dressing, worker bodies, textures); "complete": all of it is in.
   */
  get loadStage(): "structure" | "streaming" | "complete" {
    if (!this.built) return "structure";
    // The tier's lightmap set: full on high and medium, the quarter-resolution set on low.
    const want = World.lightmapStage(this.tier);
    const has = (k: "floor" | "inst" | "bg") => (want === "full" ? this.lit.lmState[k] === "full" : this.lit.lmState[k] !== "none");
    const lmPending = (this.lit.bakeUsable && (["floor", "inst"] as const).some((k) => !has(k))) || (this.lit.bgBaked && !has("bg"));
    const warming = this.warmQueue.length > 0 || this.warmAsyncPending > 0;
    const done = this.dressingSettled && this.dressingHungSettled && (!!this.background?.lateSettled || this.backgroundFailed) && this.pendingStages === 0 && pendingTextures.n === 0 && this.crowdDone && !lmPending && !warming;
    return done ? "complete" : "streaming";
  }

  private buildProps(geom: LineGeometry, A: Record<string, LoadedAsset>, lvl: number): void {
    const byAsset: Record<string, typeof geom.props> = {};
    for (const p of geom.props) (byAsset[p.asset] ??= []).push(p);
    for (const [assetId, list] of Object.entries(byAsset)) {
      const a = A[assetId];
      if (!a) {
        this.gaps.push(`prop asset ${assetId} missing (${list.length} placements not drawn)`);
        continue;
      }
      const mats = list.map((p) => {
        const m = new THREE.Matrix4().compose(new THREE.Vector3(...p.position), new THREE.Quaternion(...p.quaternion), new THREE.Vector3(...p.scale));
        this.propMatrix[p.id] = m;
        this.propAsset[p.id] = a;
        return { p, m };
      });
      if (a.spins.length) {
        // Spinning parts turn with the chain: one object per placement.
        for (const { p, m } of mats) {
          const g = new THREE.Group();
          g.name = p.id;
          g.matrixAutoUpdate = false;
          g.matrix.copy(m);
          const spins: AnimatedProp["spins"] = [];
          for (const piece of piecesAt(a, lvl)) {
            const mesh = new THREE.Mesh(piece.geometry, piece.material);
            mesh.name = piece.name;
            mesh.matrixAutoUpdate = false;
            mesh.matrix.copy(piece.local);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            g.add(mesh);
            const sp = a.spins.find((s) => s.part === piece.part);
            const tr = Object.values(geom.transports).find((t) => t.chain);
            // Turn about the pivot node (machinery pass 2: the mesh is a ".geom" child offset from the axis).
            if (sp && tr) spins.push({ mesh, base: (piece.pivot ?? piece.local).clone(), inPivot: piece.pivot && piece.inPivot ? piece.inPivot.clone() : null, axis: sp.axis, rate: sp.radiansPerChainMetre, transport: tr.id });
          }
          this.roots.mach.add(g);
          this.animated.push({ id: p.id, group: g, spins });
        }
      } else {
        // Stock child parts (a trough's heap, a board's magnets) are drawn per frame from the sim (stocks.ts).
        const sp = stockPartsOf(a);
        const set = new CulledInstances(withoutParts(a, sp.parts), this.roots.mach, `mach.${assetId}`);
        for (const { p, m } of mats) set.add(m, p.id);
        this.staticSets.push(set);
        if (sp.parts.length) this.stockParts[assetId] = new StockParts(a, sp.parts, sp.mode, this.roots.flow, `flow.stock.${assetId}`, list.length);
      }
    }
  }

  private buildTransport(t: TransportGeom): void {
    const L = t.lengthM;
    const yaw = Math.atan2(-t.dir[2], t.dir[0]);
    if (!this.geom!.props.length) {
      // No layout props: proxy rails so the line is visible.
      const railM = mat(0x2d2d2d, 0.55, 0.7);
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(L, 0.04, 0.05), railM);
        const p = pointAlong(t, L / 2, (s * t.gaugeM) / 2, t.railHeightM - 0.02);
        rail.position.set(p[0], p[1], p[2]);
        rail.rotation.y = yaw;
        rail.name = "mach.line.rail.proxy";
        this.roots.mach.add(rail);
      }
      this.gaps.push(`${t.id}: no props in the layout file; proxy rails`);
    }
    const lineBox = new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(...pointAlong(t, L / 2, 0, t.railHeightM / 2)),
      new THREE.Vector3(Math.abs(t.dir[0]) * L + Math.abs(t.dir[2]) * (t.gaugeM + 0.5), t.railHeightM, Math.abs(t.dir[2]) * L + Math.abs(t.dir[0]) * (t.gaugeM + 0.5)),
    );
    this.rig.colliders.push(lineBox);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(L, 0.12, t.gaugeM + 0.1), pickMat);
    const pp = pointAlong(t, L / 2, 0, t.railHeightM);
    pick.position.set(pp[0], pp[1], pp[2]);
    pick.rotation.y = yaw;
    pick.name = `${t.id}_pick`;
    pick.userData = { pick: "transport", id: t.id };
    this.roots.dbg.add(pick);
    this.pickables.push(pick);
  }

  private buildBuffer(b: LineGeometry["buffers"][string]): void {
    const t = this.geom!.transports[b.transport];
    let centre: THREE.Vector3;
    let size: THREE.Vector3;
    if (b.slots.length) {
      const box = new THREE.Box3();
      for (const s of b.slots) {
        const m = this.slotMatrix(s.prop, s.socket);
        if (m) box.expandByPoint(tmpV.setFromMatrixPosition(m));
      }
      centre = box.getCenter(new THREE.Vector3()).setY(0.4);
      size = box.getSize(new THREE.Vector3()).addScalar(0.5).setY(0.8);
    } else {
      const p = pointAlong(t, b.along, 0, b.kind === "parts" ? 0.5 : t.railHeightM + 0.1);
      centre = new THREE.Vector3(...p);
      size = new THREE.Vector3(b.kind === "parts" ? 0.9 : 0.4, b.kind === "parts" ? 1.0 : 0.2, b.kind === "parts" ? 0.9 : 0.4);
    }
    const box = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), pickMat);
    box.position.copy(centre);
    box.name = `${b.id}_pick`;
    box.userData = { pick: "buffer", id: b.id };
    this.roots.dbg.add(box);
    this.pickables.push(box);
  }

  private slotMatrix(prop: string, socket: string): THREE.Matrix4 | null {
    const pm = this.propMatrix[prop];
    const a = this.propAsset[prop];
    const sm = a?.sockets[socket];
    if (!pm || !sm) return null;
    return tmpM2.multiplyMatrices(pm, sm);
  }

  private buildStation(s: StationGeom): void {
    const t = this.geom!.transports[s.transport];
    const len = s.zone ? s.zone.endM - s.zone.startM : 0.5;
    const lateral = s.sideSign * s.standOffM;
    const p = pointAlong(t, s.along, lateral / 2, 0.9);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(len, 0.45), 1.8, Math.abs(lateral) + 0.4), pickMat);
    pick.position.set(p[0], p[1], p[2]);
    pick.rotation.y = Math.atan2(-t.dir[2], t.dir[0]);
    pick.name = `${s.id}_pick`;
    pick.userData = { pick: "station", id: s.id };
    this.roots.dbg.add(pick);
    this.pickables.push(pick);
    const hp = pointAlong(t, s.along, lateral * 0.6, 0.012);
    const heat = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(len, 0.45) * 0.95, Math.abs(lateral) + 0.8), trueColourMaterial(0xffffff, 0.85));
    heat.rotation.set(-Math.PI / 2, 0, Math.atan2(-t.dir[2], t.dir[0]));
    heat.position.set(hp[0], hp[1], hp[2]);
    heat.name = `dbg.heat.${s.id}`;
    heat.visible = false;
    this.roots.dbg.add(heat);
    this.heatMeshes[s.id] = heat;
    const label = document.createElement("div");
    label.className = "world-label";
    label.textContent = s.id.split(".").pop() ?? s.id;
    this.labelsEl.appendChild(label);
    this.labelEls[s.id] = label;
  }

  private setupCamera(geom: LineGeometry): void {
    const first = Object.values(geom.transports)[0];
    const lc = first ? pointAlong(first, first.lengthM / 2, 0, 0) : geom.centre;
    const tour: Waypoint[] = [];
    const R = 11;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const pos: V3 = [lc[0] + Math.sin(a) * R, i % 2 === 0 ? EYE_HEIGHT : 4.5, lc[2] + Math.cos(a) * R * 0.6];
      tour.push({ position: pos, yaw: a, pitch: i % 2 === 0 ? -0.1 : -0.35 });
    }
    this.rig.tour = tour;
  }

  defaultPose(): { position: [number, number, number]; yaw: number; pitch: number } {
    const g = this.geom!;
    const first = Object.values(g.transports)[0];
    const lc = pointAlong(first, first.lengthM / 2, 0, 0);
    // Inside the bay, on the men's side, looking across the line towards its middle.
    const s = first.side;
    const pos: [number, number, number] = [lc[0] - first.dir[0] * 6 + s[0] * 4.2, 3.0, lc[2] - first.dir[2] * 6 + s[2] * 4.2];
    const dx = lc[0] - pos[0];
    const dz = lc[2] - pos[2];
    return { position: pos, yaw: Math.atan2(-dx, -dz), pitch: -Math.atan2(pos[1] - first.railHeightM, Math.hypot(dx, dz)) };
  }

  /** Light pass 14: the probe-light occluders of this frame (crowd.update added the men's spheres). */
  readonly occluders: Occluders;
  /**
   * The occlusion term is OFF by default (D081): measured on main at 2560x1440 it raises the frame
   * time from 17 to 37 ms on the high tier and from 16.5 to 26 ms on medium, for about 0.1 on the
   * face ratio against the path trace. World.diag({ occluders: true }) turns it on for captures.
   */
  private occDiagOff = true;
  private updateOccluders(): void {
    const on = !this.occDiagOff && this.tier !== "low" && this.roots.crowd.visible;
    this.lit.uOccOn.value = on ? 1 : 0;
    this.crowd.occluders = on ? this.occluders : null;
    if (!on) return;
    // Diagnosis (bake 17 cost test): drop the men's spheres crowd.update added this frame.
    if (this.occMenOff) this.occluders.begin();
    const c = this.rig.camera.getWorldPosition(this.occCam);
    // Line occlusion (light pass 14): the static, lightmapped sets near the camera (benches,
    // machines, racks, dressing) as a few spheres per instance, from the live instance lists, so
    // a layout change moves them; they shade only probe-lit surfaces (men, moving parts).
    // The static list is rebuilt when the camera has moved 2 m or every 30 frames (a layout or
    // staffing change shows within half a second); added from the cache every frame.
    const sc0 = this.occStaticCache;
    const moved = Math.hypot(c.x - this.occStaticAt.x, c.z - this.occStaticAt.z) > 2;
    if (!this.occStaticOff && !moved && this.occStaticAge++ < 30 && sc0.length) {
      for (let i = 0; i < sc0.length; i += 5) this.occluders.add(sc0[i], sc0[i + 1], sc0[i + 2], sc0[i + 3], sc0[i + 4], -1);
    } else if (!this.occStaticOff) {
      this.occStaticAge = 0;
      this.occStaticAt.copy(c);
      sc0.length = 0;
      const R = 20;
      const sets = [...(this.env?.sets ?? []), ...(this.dressing?.sets.map((d) => d.set) ?? []), ...this.staticSets];
      const t = this.occTmp;
      for (const s of sets) {
        let sp = World.occAssetCache.get(s.asset);
        if (!sp) {
          sp = assetSpheres(piecesAt(s.asset, s.asset.lods.length - 1));
          World.occAssetCache.set(s.asset, sp);
        }
        if (!sp.length) continue;
        const list = sp;
        s.eachNear(c.x, c.z, R, (m) => {
          const sc = Math.cbrt(Math.abs(m.determinant()));
          for (const a of list) {
            t.copy(a.c).applyMatrix4(m);
            // Only the line furniture the 20 ft probe grid cannot resolve: spheres centred below
            // OCC_STATIC_TOP_M, radius under OCC_STATIC_RMAX_M. Overhead shafting, girders, lamps
            // and the roof stand over every probe as over every man: the probes carry them.
            if (t.y > this.occTopM || a.r * sc > World.OCC_STATIC_RMAX_M) continue;
            if (this.occNoShell && s.name.startsWith("env.env.")) continue;
            this.occluders.add(t.x, t.y, t.z, a.r * sc, a.albedo, -1);
            sc0.push(t.x, t.y, t.z, a.r * sc, a.albedo);
            if (this.occStats) {
              const e = (this.occStats[s.name] ??= { n: 0, rMax: 0, yMax: 0 });
              e.n++;
              e.rMax = Math.max(e.rMax, a.r * sc);
              e.yMax = Math.max(e.yMax, t.y);
            }
          }
        });
      }
    }
    this.occluders.end(c.x, c.z);
    this.lit.uOccOrigin.value.copy(this.occluders.origin);
  }
  private readonly occCam = new THREE.Vector3();
  private readonly occTmp = new THREE.Vector3();
  /**
   * Bake 17 step 3: the line-furniture spheres are off by default. The per-state line probes are
   * baked with the line and its furniture present, and the spheres moved no class by more than
   * 0.08 (runtime / path trace, R001, R112, R004, W02) while costing 0.9-1.3 ms CPU per frame;
   * diag({ occStatic: true }) brings them back for comparison. The men's spheres stay (they moved
   * faces 2.07 to 1.97 at R001 and 1.60 to 1.26 at W02).
   */
  private occStaticOff = true;
  private occMenOff = false;
  private shellNoShadow = false;
  /** Diagnosis: the light pass 14 workaround (no shadow maps on the shell while the flash shadow is drawn). */
  private shellNoShadowDiag = false;
  private readonly occStaticCache: number[] = [];
  private readonly occStaticAt = new THREE.Vector3(1e9, 0, 1e9);
  private occStaticAge = 0;
  /** Static occluder filter (light pass 14, estimates: head height 1.7 m rounded up; half the 20 ft probe step 3 m, halved). */
  static readonly OCC_STATIC_TOP_M = 2.0;
  static readonly OCC_STATIC_RMAX_M = 1.5;
  private occTopM = World.OCC_STATIC_TOP_M;
  private occNoShell = false;
  /** Diagnosis: static occluder spheres per set of the last frame (set to {} to collect). */
  occStats: Record<string, { n: number; rMax: number; yMax: number }> | null = null;
  private static readonly occAssetCache = new WeakMap<object, AssetSphere[]>();

  /** D171 1a: drawing-buffer ratio: the tier's pixelRatio, times liveScale unless the view is frozen (render=1). */
  private applyPixelRatio(): void {
    this.renderer.setPixelRatio(this.settings.pixelRatio * (this.post.frozen ? 1 : this.settings.liveScale));
  }

  applyTier(tier: Tier): void {
    this.tier = tier;
    this.settings = tierSettings(tier);
    this.applyPixelRatio();
    // One near-field key light casts (high, medium; lit.ts); the bake and the probes carry the rest.
    this.renderer.shadowMap.enabled = this.settings.keyShadowM > 0;
    this.lit.setTier(tier, this.settings.keyShadowM, this.settings.shadowMapSize);
    if (this.fullLightmapsDue && World.lightmapStage(tier) === "full") {
      this.lit.loadLightmaps("full");
      this.lit.loadBackgroundLightmap("full");
    }
    this.post.setAO(this.settings.gtao && !World.diagNoGtao);
    this.arms.mesh.visible = this.settings.workerDetail === "full";
    this.crowd.maxNear = World.diagNearWorkers ?? this.settings.nearWorkers;
    this.crowd.nearDistM = this.settings.nearWorkerM;
    this.crowd.farTools = this.tier !== "low";
    this.dressing?.setLowTier(this.tier === "low");
    this.background?.setLowTier(this.tier === "low");
    this.heads.mesh.visible = true;
  }

  resize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.rig.camera.aspect = w / Math.max(1, h);
    this.rig.camera.updateProjectionMatrix();
    this.rig.apply();
  }

  // ---------------------------------------------------------------- load-time warm-up

  /** Objects to draw once, off screen, before their first real use (check 6). */
  private warmQueue: THREE.Object3D[] = [];
  /** Warm-up frames and objects drawn, wall ms from the first to the last warm-up frame, slowest warm-up render (ms). */
  readonly warmStats = { frames: 0, objects: 0, ms: 0, maxRenderMs: 0 };
  private warmT0 = -1;

  /**
   * First use of a material on a new object (a unit's next build stage, a LOD level coming into
   * range, a tool picked up) builds its node material in the frame that draws it: 20 to 40 ms on
   * the main thread (measured, scorer/ui/perf_profile.ts), and on a cold GPU shader cache a
   * pipeline compile on top. Every set that can appear is therefore created as soon as its asset
   * is in, and drawn once with one instance far below the floor during the streaming load stage
   * (an adaptive number per frame, drawWarm); "complete" waits until the queue is empty. A real draw
   * (rather than renderer.compileAsync, which built under other cache keys here: the first real
   * draw still rebuilt) also covers the shadow pass and the post pass's render context.
   */
  private pumpWarm(): void {
    if (World.warmOff) return;
    const lvl = this.settings.lod.minLevel;
    // After the building, the line and the hung dressing: their materials' textures are not held back.
    if (!this.standInsMade && this.env && this.built && (this.dressingHungSettled || !this.dressingHungPromise)) this.makeStandIns(lvl);
    // The building's sets are held until warmed (first view, built once); the line's sets of the
    // first build are held in setGeometry, those of a rebuild show at once (the old line is gone).
    for (const s of this.env?.sets ?? []) this.queueHeld(s, s.prepareLevels(lvl), false, true);
    for (const s of this.staticSets) this.queueWarm(s.prepareLevels(lvl));
    // Dressing and background arrive after the first view: held back until warmed.
    for (const d of this.dressing?.sets ?? []) this.queueHeld(d.set, d.set.prepareLevels(lvl));
    for (const b of this.background?.sets ?? []) this.queueHeld(b.set, b.set.prepareLevels(b.lod0 ? lvl : Math.max(1, lvl)));
    // After the real sets above are queued: a set that arrived since the last call is pending now.
    if (this.standIns && this.standInsDone()) this.disposeStandIns();
    for (const o of [...Object.values(this.stockParts), ...(this.rackSets ?? [])]) {
      if (this.stockWarmed.has(o)) continue;
      this.stockWarmed.add(o);
      this.queueWarm(o.meshes);
    }
    if (this.built) for (const [id, a] of Object.entries(this.stageAssets)) if (this.stageSets[id]?.asset !== a) this.ensureStageSet(id);
    for (const g of this.crowd.takeWarm()) {
      // A worker body goes to the front of the warm-up queue: its men are held back until it is
      // warmed, and behind the building, line, dressing and background sets that took about 5 s
      // (QA round 07: first real man 6 s after navigation).
      // fe-firstview-hold: men queued while pre-show runs (the stand-ins; bodies too when the gate
      // does not hold them) are part of the room the first view waits for.
      if (g.holder) this.queueHeld(g.holder, g.objs, true, this.preShow);
      else this.queueWarm(g.objs);
    }
  }

  /**
   * fe-first-view-5mb (D121 ruling 2): the background layer and the dressing follow the first view
   * (FIRST_VIEW_GATE "bg", "dress"), so their files are not among its downloads. Their sets are built
   * here from stand-in assets (standIn.ts: each file's node tree, materials and vertex layout, one
   * triangle per primitive) with the same layout code, placement counts and options, kept disabled
   * (never drawn) and warmed like any set: during pre-show, so the node materials and pipelines the
   * real sets will ask for exist before the first view. Made once the building, the first line and
   * the hung dressing are built, so their materials are bound first: a texture first asked for by a stand-in's material
   * waits for the first view (texGate.deferAll), one of the building's or the line's does not.
   * Kept until the real sets are warmed (three drops a cached node state when its last user goes).
   */
  private makeStandIns(lvl: number): void {
    this.standInsMade = true;
    if (World.preShowOff || World.warmOff || !this.preShow) return;
    const wantDress = World.firstViewGate.has("dress") && !this.dressingPromise; // the floor part
    const wantBg = World.firstViewGate.has("bg") && !this.backgroundPromise;
    if (!wantDress && !wantBg) return;
    const A: Record<string, LoadedAsset> = {};
    const sets: { set: CulledInstances; minLevel: number }[] = [];
    texGate.deferAll = true;
    try {
      const ids = [...(wantDress ? dressingAssetIds("floor") : []), ...(wantBg ? backgroundAssetIds() : [])];
      for (const id of ids) {
        if (A[id]) continue;
        const a = standInAsset(id);
        if (a) A[id] = a;
      }
      if (wantDress) for (const d of assembleDressing(this.standInRoot, this.standInRoot, A, [], "floor").sets) sets.push({ set: d.set, minLevel: lvl });
      // As buildBackground decides for a bake that passes its check (the layer's real case).
      if (wantBg) for (const b of assembleBackground(this.standInRoot, A, [], [], { state: this.dressState, visible: false }, this.lit, !!BG_BAKE).sets) sets.push({ set: b.set, minLevel: b.lod0 ? lvl : Math.max(1, lvl) });
    } finally {
      texGate.deferAll = false;
    }
    for (const s of sets) s.set.enabled = false;
    this.standIns = sets.map((s) => s.set);
    for (const s of sets) this.queueWarm(s.set.prepareLevels(s.minLevel));
    this.standInStats = { assets: Object.keys(A).length, sets: sets.length, meshes: this.standIns.reduce((n, s) => n + s.meshes.length, 0), disposed: false };
  }
  private standInsMade = false;
  private standIns: CulledInstances[] | null = null;
  /** sceneInfo().warm.standIns: stand-in assets, sets and meshes made; whether they were disposed. */
  private standInStats: { assets: number; sets: number; meshes: number; disposed: boolean } | null = null;
  /** Parent of the stand-in sets: in the scene (the real frame's lights and context), never drawn. */
  private readonly standInRoot = (() => {
    const g = new THREE.Group();
    g.name = "standins";
    this.scene.add(g);
    return g;
  })();

  /** The real layers are in (or failed) and every set of theirs has been warmed. */
  private standInsDone(): boolean {
    if (World.firstViewGate.has("dress") && !this.dressingSettled) return false;
    if (World.firstViewGate.has("bg") && !this.background && !this.backgroundFailed) return false;
    for (const x of [...(this.dressing?.sets ?? []), ...(this.background?.sets ?? [])]) if (x.set.held || this.heldPending.has(x.set)) return false;
    const mine = new Set(this.standIns!.flatMap((s) => s.meshes as THREE.Object3D[]));
    return !this.warmQueue.some((o) => mine.has(o));
  }

  private disposeStandIns(): void {
    for (const s of this.standIns ?? []) {
      const geoms = new Set(s.meshes.map((m) => m.geometry));
      s.dispose(); // never the materials: they are the library's, shared with the real sets
      for (const g of geoms) g.dispose();
    }
    for (const o of [...this.standInRoot.children]) this.standInRoot.remove(o);
    this.standIns = null;
    if (this.standInStats) this.standInStats.disposed = true;
  }

  private queueWarm(objs: readonly THREE.Object3D[]): void {
    for (const o of objs) this.warmQueue.push(o);
  }

  /**
   * Holders kept from drawing until the warm-up has drawn their meshes: instanced sets (`held`)
   * and plain meshes (hidden). Content that arrives while the visitor looks (dressing, background)
   * and the first view itself (building, line) then appear set by set, each set within the warm-up
   * budget, instead of building every node material and pipeline in the one frame that first shows
   * them (`?diag=pipes`: 28 node builds and 15 pipelines, 180 ms, for the building; 38 and 16,
   * 230 ms, for the line).
   */
  private readonly heldPending = new Map<{ held: boolean }, Set<THREE.Object3D>>();
  /** Set once the first line build has been queued for its held first view. */
  private lineShownOnce = false;
  private readonly heldOwner = new WeakMap<THREE.Object3D, { held: boolean }>();

  /** A plain mesh hidden until warmed: `held` maps to its visibility. */
  private static meshHolder(m: THREE.Object3D): { held: boolean } {
    return {
      get held() {
        return !m.visible;
      },
      set held(v: boolean) {
        m.visible = !v;
      },
    };
  }

  /** Holds the plain meshes under `root` that no instanced set manages (first view); `room`: see roomHolders. */
  private holdPlainMeshes(root: THREE.Object3D, room = false): void {
    if (World.warmOff) return;
    const list: THREE.Object3D[] = [];
    root.traverse((x) => {
      if ((x as THREE.Mesh).isMesh && x.visible && !x.userData.instances && !this.heldOwner.has(x)) list.push(x);
    });
    for (const m of list) this.queueHeld(World.meshHolder(m), [m], false, room);
  }

  /**
   * Queues a holder's meshes and keeps it from drawing until the warm-up has drawn them all.
   * `room`: the holder belongs to the set the first view may not be shown without (roomDrawn).
   */
  private queueHeld(set: { held: boolean }, objs: readonly THREE.Object3D[], front = false, room = false): void {
    if (!objs.length) return;
    if (World.warmOff) {
      set.held = false; // no warm-up: drawn at once, as before
      return;
    }
    if (room) this.roomHolders.add(set);
    let p = this.heldPending.get(set);
    if (!p) this.heldPending.set(set, (p = new Set()));
    for (const o of objs) {
      p.add(o);
      this.heldOwner.set(o, set);
    }
    set.held = true;
    if (front) {
      // Worker bodies: few, and the men wait for them; their node builds are not capped (warmDefer.ts).
      for (const o of objs) this.warmSync.add(o);
      this.warmQueue.unshift(...objs);
    } else this.queueWarm(objs);
  }

  /** A warm-up object was drawn (or dropped): releases its set when it was the last one pending. */
  private warmDone(o: THREE.Object3D): void {
    const set = this.heldOwner.get(o);
    if (!set) return;
    this.heldOwner.delete(o);
    const p = this.heldPending.get(set);
    if (!p) return;
    p.delete(o);
    if (p.size === 0) {
      this.heldPending.delete(set);
      set.held = false;
      if (this.roomHolders.has(set)) this.roomReleasedAtRender = this.renderCount;
    }
  }

  /**
   * fe-firstview-hold (D141 ruling 2): the holders that make the room: the building (shell, floor,
   * columns, roof and every env set), the first line build (its sets, chain, stock and plain meshes)
   * and the men queued while pre-show runs. The first view is never shown before all of them have
   * been released and drawn, deadline or not (roomDrawn).
   */
  private readonly roomHolders = new Set<{ held: boolean }>();
  /** Render count at which the last room holder was released (it shows from the next frame). */
  private roomReleasedAtRender = -1;

  /**
   * The room is drawn: the building has been built, the first line has been built and queued, no
   * room holder is still held, and two frames have been rendered since the last one was released
   * (a release shows from the next frame). Always true without the warm-up (`?warm=0`: nothing is held).
   */
  roomDrawn(): boolean {
    if (World.warmOff) return true;
    if (!this.env || !this.built || !this.lineShownOnce) return false;
    for (const h of this.roomHolders) if (this.heldPending.has(h)) return false;
    return this.renderCount - this.roomReleasedAtRender >= 2;
  }

  /** What of the room is not drawn yet (the loading box names it while the first view waits past the deadline). */
  roomMissing(): string[] {
    const out: string[] = [];
    if (World.warmOff) return out;
    let env = !this.env;
    let line = !this.built || !this.lineShownOnce;
    let men = false;
    for (const h of this.roomHolders) {
      const p = this.heldPending.get(h);
      if (!p) continue;
      const o = p.values().next().value as THREE.Object3D | undefined;
      let root: THREE.Object3D | null = o ?? null;
      while (root && root.parent && root.parent !== this.scene) root = root.parent;
      if (root === this.roots.env) env = true;
      else if (root === this.roots.crowd) men = true;
      else line = true;
    }
    if (env) out.push("the building");
    if (line) out.push("the line");
    if (men) out.push("the men");
    return out;
  }

  /**
   * First view prepared behind the loading screen (fe-first-draws): from construction until
   * whenFirstViewWarmed() resolves, the warm-up draws larger batches with no build cap, so the
   * node builds and pipelines of the building and the line happen before the visitor sees a
   * frame, not one every seventh visible frame after (warmDefer.ts FORCE_AFTER_FRAMES). Ends at
   * PRESHOW_DEADLINE_MS after navigation at the latest, so a page that never asks still gets the
   * capped warm-up.
   */
  /**
   * Pre-show ends at this time after navigation at the latest (performance.now() origin), settled
   * or not: the first interactive view stays well inside check 6's 8 s load budget (about 0.5 to
   * 1.7 s before pre-show; a busy machine's WebGL2 load needed more than 5 s of builds). What is
   * not built by then is built after it as before (capped warm-up).
   */
  static readonly PRESHOW_DEADLINE_MS = 4500;
  /** The deadline in use: PRESHOW_DEADLINE_MS, or `?preshowms=` (diagnosis only: tools/fe_checks/warm_hidden.ts shortens it). */
  static preShowDeadlineMs = World.PRESHOW_DEADLINE_MS;
  private preShow = true;
  /** Diagnosis A/B (`?preshow=0`): no pre-show; the first view's states are built after ready, capped, as before fe-first-draws. */
  static preShowOff = false;
  private readonly preShowUntil = World.preShowDeadlineMs;
  /** Estimated build ms per pre-show frame: frames stay well under 100 ms (check 5 counts load frames too). */
  private static readonly PRESHOW_BUDGET_MS = 40;
  private static readonly PRESHOW_MAX_OBJECTS = 64;
  private static readonly PRESHOW_NEW_SIGS = 2;
  /** Renders so far and the render count when the first build completed (pre-show end needs a few frames after it). */
  private renderCount = 0;
  private builtAtRender = -1;
  /**
   * ms spent in pre-show (0 until it ended), and whether it ended by timeout (sceneInfo().warm).
   * roomWaitMs: how long pre-show ran past its deadline because the room was not drawn yet
   * (fe-firstview-hold; 0 when the room was drawn by the deadline).
   */
  readonly preShowStats = { ms: 0, timedOut: false, objects: 0, roomWaitMs: 0 };

  /**
   * Diagnosis only (`?preshowhold=1`, tools/fe_checks/warm_hidden.ts): pre-show stays open, deadline
   * or not, until releasePreShowHold() is called; from then on it ends by the normal rule (queue
   * settled, or the deadline already passed). False in every visitor build path without the flag.
   */
  static preShowHeld = false;

  /** Ends a diagnosis hold (see preShowHeld); a no-op otherwise. */
  static releasePreShowHold(): void {
    World.preShowHeld = false;
  }

  private preShowActive(): boolean {
    // fe-firstview-hold: the deadline ends pre-show only once the room is drawn (roomDrawn).
    if (this.preShow && (World.preShowOff || (!World.preShowHeld && performance.now() > this.preShowUntil && this.roomDrawn()))) this.preShow = false;
    if (!this.preShow) this.openFirstViewGate();
    return this.preShow;
  }

  /**
   * fe-first-view (D120 ruling 3): second-stage downloads can be held until the first view is
   * shown. Pre-show (whenFirstViewWarmed) waits for whatever arrives while it builds, so on a slow
   * line everything fetched meanwhile lands before the first view (QA round 12: 13.6 MB, a worker
   * body of 3.7 MB the largest). Kinds: "crowd" (tools, textures and bodies of the men; they fade
   * in), "bodies" (body files only; tools and textures still before), "stages" (later unit build
   * stages: units show the initial stage until theirs arrives), "fulllm" (full-resolution
   * lightmaps: the first view draws the low set), "dress", "bg" (dressing, background layer).
   *
   * Held back by default: "bodies", "stages", "fulllm", the kinds that bring no render state of
   * their own after the first view (D121 ruling 2). The body files' states are built during pre-show
   * on stand-ins of their layout (crowd.ts preallocate, crowdStandIn.ts) and the near men's texture
   * files come with them; later unit stages and full lightmaps fill objects already drawn. Not held:
   * "dress" and "bg", whose library materials and layouts (about 9 and 20 node builds) would need
   * a layout table and deferred material textures to warm on stand-ins (not done); "crowd", whose
   * tools are small and build theirs during pre-show. `?fvgate=` selects kinds for A/B runs.
   * "bglate" (machinery pass 29): the background layer's late assets (background.ts BG_LATE_ASSETS), held by default.
   * fe-first-view-5mb (D120 ruling 3, D121 ruling 2): "dress" (the floor dressing; the hung part, over
   * the line, stays in the first view: envBuild.ts dressingPartOf) and "bg" are held too, their render states
   * built during pre-show on stand-ins (makeStandIns, standIn.ts), and "tex": the normal and ORM maps,
   * drawn in their mean colour until they arrive (lit/texGate.ts). The first view is the building, the
   * line, its men and the hung dressing; the floor dressing and the background layer appear once their files are in and warmed.
   */
  static readonly FIRST_VIEW_GATE: readonly FirstViewGateKind[] = ["bodies", "stages", "fulllm", "bglate", "bg", "dress", "tex"];
  /** The kinds in use: FIRST_VIEW_GATE, or `?fvgate=` (diagnosis A/B only: a comma list, "none" for none). */
  static firstViewGate: ReadonlySet<FirstViewGateKind> = new Set(World.FIRST_VIEW_GATE);
  private firstViewGateOpen = false;
  private readonly firstViewWaiters: (() => void)[] = [];
  /** Navigation ms at which the gate opened (null while closed); sceneInfo().warm.gateOpenedMs. */
  private gateOpenedMs: number | null = null;

  /**
   * Runs `fn` now, or once the first view is shown when `kind` is held back. fe-load-race: the
   * worker body files ("bodies") wait longer than the other kinds: until the first view has been
   * drawn and FIRST_VIEW_SETTLE_FRAMES more frames after it (see shownWaiters).
   */
  private afterFirstView(kind: FirstViewGateKind, fn: () => void): void {
    if (World.preShowOff || World.warmOff || !World.firstViewGate.has(kind)) fn();
    else if (World.AFTER_SHOWN.has(kind)) {
      if (this.framesSinceGate > World.FIRST_VIEW_SETTLE_FRAMES) fn();
      else this.shownWaiters.push(fn);
    } else if (this.firstViewGateOpen) fn();
    else this.firstViewWaiters.push(fn);
  }

  /**
   * fe-load-race (docs/research/fe_load_race.md): the gate opens when pre-show ends, which is
   * before the loading box closes and before the first view's frame is drawn. The body files
   * (2.3 MB for the first, the largest second-stage download) were requested at that moment, so on
   * a fast line they sometimes finished before the first view was counted as shown (the scorer's
   * request list at first view held char.worker.b1.glb in 4 of 5 unthrottled runs). The first view
   * needs none of them (the men are warmed on stand-ins, D121 ruling 2), so they now start after the
   * first frame drawn with the gate open plus this many frames: a fixed point in the frame
   * sequence, not a timer, and one body's delay of a few frames.
   */
  static readonly FIRST_VIEW_SETTLE_FRAMES = 10;
  /**
   * Kinds that start FIRST_VIEW_SETTLE_FRAMES frames after the first view is drawn (the rest start
   * when the gate opens). fe-first-view-5mb: the background layer, the dressing and the waiting
   * texture maps follow the bodies' rule: the first view needs none of them (their render states are
   * built during pre-show on stand-ins, makeStandIns), so they are requested once it has been drawn.
   */
  static readonly AFTER_SHOWN: ReadonlySet<FirstViewGateKind> = new Set<FirstViewGateKind>(["bodies", "bg", "dress", "tex"]);
  /** Frames rendered with the gate already open (0 while closed); see FIRST_VIEW_SETTLE_FRAMES. */
  private framesSinceGate = 0;
  private readonly shownWaiters: (() => void)[] = [];

  private openFirstViewGate(): void {
    if (this.firstViewGateOpen) return;
    this.firstViewGateOpen = true;
    this.gateOpenedMs = Math.round(performance.now());
    for (const f of this.firstViewWaiters.splice(0)) f();
  }

  /**
   * What the first view draws besides the building and the line, fetched during pre-show: the
   * low-resolution lightmaps (else instances light from the probes and brighten when theirs
   * arrive), and, when the gate holds anything back, the dressing and background layer unless
   * held themselves (with nothing held, pre-show ends as before: when its queue is empty).
   */
  private firstViewInputsIn(): boolean {
    const lm = this.lit.lmState;
    if (this.lit.bakeUsable && (lm.floor === "none" || lm.inst === "none" || (this.lit.shellBaked && lm.shell === "none"))) return false;
    if (World.firstViewGate.size === 0) return true;
    if (!this.dressingHungSettled && (this.dressingHungPromise || (this.dressingPromise && !World.firstViewGate.has("dress")))) return false;
    if (!World.firstViewGate.has("bg") && this.backgroundPromise && !this.background && !this.backgroundFailed) return false;
    return true;
  }
  private dressingSettled = false;
  private dressingHungSettled = false;

  /**
   * Resolves once the first view's warm-up queue is empty (building, line and whatever else has
   * arrived meanwhile drawn once off screen), or at PRESHOW_DEADLINE_MS after navigation; then ends pre-show. The caller
   * keeps the loading screen up until then (ui actions: first load only).
   */
  /**
   * fe-firstview-hold (D141 ruling 2): the deadline is no longer a cut. Past it, pre-show ends as
   * soon as the room (roomDrawn: building, first line, the men queued during pre-show) is drawn,
   * whatever else is still queued; until then the loading box stays up and `onWait` is told, about
   * every half second, what is missing and how long the first view has waited, so the visitor sees
   * an honest loading state, never a room without walls. There is no second deadline: loadAsset
   * settles on every failed fetch (null, reported in assetErrors), so only a connection that stalls
   * forever keeps the box up, and the box then says what it is waiting for.
   */
  whenFirstViewWarmed(deadlineMs = World.preShowDeadlineMs, onWait?: (missing: string[], waitedMs: number) => void): Promise<void> {
    const t0 = performance.now();
    if (World.warmOff || World.preShowOff || !this.preShow) {
      this.preShow = false;
      this.openFirstViewGate();
      return Promise.resolve();
    }
    let lastWaitNote = -Infinity;
    return new Promise((ok) => {
      const tick = () => {
        if (World.preShowHeld && this.preShow) {
          setTimeout(tick, 30);
          return;
        }
        const settled = this.built && this.builtAtRender >= 0 && this.renderCount - this.builtAtRender >= 3 && this.heldPending.size === 0 && this.warmQueue.length === 0 && this.warmAsyncPending === 0 && this.firstViewInputsIn();
        const now = performance.now();
        const late = now > deadlineMs;
        const room = settled || this.roomDrawn();
        if (settled || (late && room) || !this.preShow) {
          this.preShow = false;
          this.openFirstViewGate();
          this.preShowStats.ms = Math.round(now - t0);
          this.preShowStats.timedOut = !settled && late;
          this.preShowStats.objects = this.warmStats.objects;
          this.preShowStats.roomWaitMs = late ? Math.max(0, Math.round(now - Math.max(deadlineMs, t0))) : 0;
          ok();
        } else {
          if (late && onWait && now - lastWaitNote >= 500) {
            lastWaitNote = now;
            onWait(this.roomMissing(), Math.round(now - t0));
          }
          setTimeout(tick, 30);
        }
      };
      tick();
    });
  }

  /** Diagnosis only (`?diag=perf&msaa=0`, scorer/ui/perf_passes.ts): scene pass without MSAA. */
  static diagNoMsaa = false;
  /** Diagnosis only (`?diag=perf&gtao=0`, fe-hitch-ab): GTAO off on every tier. */
  static diagNoGtao = false;
  /** Diagnosis only (`?diag=perf&near=N`, fe-hitch-ab): near-rig count instead of the tier's; null = the tier's. */
  static diagNearWorkers: number | null = null;

  /** Diagnosis only (`?warm=0`, scorer/ui/perf_profile.ts A/B runs): no load-time warm-up. */
  static warmOff = false;

  /**
   * Warm-up cost model (measured with `?diag=pipes`, window.__nodeLog): every new mesh costs a
   * node build per pass it is drawn in (colour, and shadow when it casts), 5 to 15 ms each on this
   * Mac and more on a busy one, because three's instanced meshes build object-specific nodes and
   * share no node state; a new pipeline signature adds a GPU pipeline compile that the NEXT frame
   * waits for. A warm-up frame takes objects until their estimated cost reaches WARM_BUDGET_MS, and
   * at most WARM_NEW_SIGS new signatures. The ms per render object is learned from the frames.
   */
  private static readonly WARM_BUDGET_MS = 30;
  /** Objects per warm-up frame at most. */
  private static readonly WARM_MAX_OBJECTS = 32;
  /** New pipeline signatures (warmSignatures) admitted per warm-up frame. */
  private static readonly WARM_NEW_SIGS = 1;
  /** Learned node-build cost per new render object (ms, moving average). */
  private warmMsPerRO = 10;
  /** Render objects and new signatures in the warm-up batch being drawn. */
  private warmBatchRO = 0;
  private warmBatchFresh = 0;
  /** Pipeline signatures already drawn (by the warm-up or a real frame of a warmed object). */
  private readonly warmSeen = new Set<string>();
  /** Objects of the warm-up batch being drawn this frame (their new pipelines compile asynchronously). */
  private readonly warmDrawing = new Set<THREE.Object3D>();
  /** Asynchronous pipeline compiles started by the warm-up and not finished yet. */
  private warmAsyncPending = 0;
  private asyncInstalled = false;

  /**
   * A new pipeline of a warm-up object is created asynchronously: createRenderPipelineAsync on
   * WebGPU, KHR_parallel_shader_compile on WebGL2 (three's compileAsync path; `?diag=pipes` on
   * WebGL2 medium: a synchronous program link cost 350 to 500 ms per new pipeline on a busy
   * machine, one long frame per warm-up frame). The object is drawn once the pipeline is ready;
   * nothing waits for it. Real draws of other objects stay synchronous.
   */
  private installAsyncPipelines(): void {
    if (this.asyncInstalled) return;
    this.asyncInstalled = true;
    const p = (this.renderer as unknown as { _pipelines?: { getForRender: (ro: { object?: THREE.Object3D }, promises?: Promise<unknown>[] | null) => unknown } })._pipelines;
    if (!p) return;
    // A pipeline released while its asynchronous compile is still pending (its render object was
    // updated or disposed meanwhile) is destroyed only once the compile has finished. three's
    // WebGL2 backend deletes the program at once and its completion poll then never sees the link
    // finish (getProgramParameter on a deleted program: "attempt to use a deleted object", one
    // warning per frame, forever), so the compile's promise never settled and warmAsyncPending
    // never returned to 0: the load stage stayed "streaming" (frontend r09, about one load in
    // five on WebGL2 render pages).
    const be = (this.renderer as unknown as { backend?: { createRenderPipeline?: (ro: { pipeline?: object }, promises: Promise<unknown>[] | null) => void; destroyPipeline?: (pl: object) => void } }).backend;
    if (be?.createRenderPipeline && be.destroyPipeline) {
      const pending = new WeakMap<object, Promise<unknown>>();
      const create = be.createRenderPipeline.bind(be);
      const destroy = be.destroyPipeline.bind(be);
      be.createRenderPipeline = (ro, promises) => {
        const n = promises?.length ?? 0;
        create(ro, promises);
        if (promises && promises.length > n && ro.pipeline) {
          const pl = ro.pipeline;
          const q = promises[promises.length - 1];
          pending.set(pl, q);
          void q.finally(() => pending.delete(pl));
        }
      };
      be.destroyPipeline = (pl) => {
        const q = pending.get(pl);
        if (q) void q.finally(() => destroy(pl));
        else destroy(pl);
      };
    }
    const orig = p.getForRender.bind(p);
    p.getForRender = (ro, promises = null) => {
      if (promises || !ro.object || !this.warmDrawing.has(ro.object)) return orig(ro, promises);
      const list: Promise<unknown>[] = [];
      const r = orig(ro, list);
      for (const q of list) {
        this.warmAsyncPending++;
        void q.finally(() => this.warmAsyncPending--);
      }
      return r;
    };
  }

  /** Node builds of warm-up draws capped per frame by the frame's age (warmDefer.ts); null until installed or when unavailable. */
  private defer: WarmBuildBudget | null = null;
  private deferTried = false;
  /** Warm-up objects whose node builds are never capped (worker bodies, queued at the front: the men wait for them). */
  private readonly warmSync = new WeakSet<THREE.Object3D>();
  /** Diagnosis (`?warmdefer=0`, A/B runs): the warm-up builds without a cap, as before. */
  static warmDeferOff = false;

  private installDeferredBuilds(): void {
    if (this.deferTried) return;
    this.deferTried = true;
    if (World.warmDeferOff) return;
    const d = new WarmBuildBudget(this.renderer as unknown as THREE.WebGPURenderer);
    if (d.install()) this.defer = d;
  }

  /** Render pipelines the renderer holds (three's pipeline cache; 0 when not exposed). */
  private pipelineCount(): number {
    return (this.renderer as unknown as { _pipelines?: { caches?: Map<unknown, unknown> } })._pipelines?.caches?.size ?? 0;
  }

  /** Called after a warm-up frame's render with its duration (ms). */
  private warmCost(renderMs: number, newPipelines: number): void {
    // Frames without a new pipeline measure the node builds alone (a pipeline's JS side would
    // inflate the estimate). A floor of 3 ms is the scene's own render.
    if (this.warmBatchRO > 0 && newPipelines <= 0 && this.warmBatchFresh === 0) {
      const per = Math.max(0, renderMs - 3) / this.warmBatchRO;
      this.warmMsPerRO = Math.min(60, Math.max(0.5, 0.6 * this.warmMsPerRO + 0.4 * per));
    }
    if (renderMs > this.warmStats.maxRenderMs) this.warmStats.maxRenderMs = Math.round(renderMs);
  }

  /**
   * Makes the next warm-up objects drawable for this frame only: instanced meshes get one instance
   * 1 km below the floor, other meshes (templates kept for this purpose) and their hidden
   * ancestors are shown. Returns the function that restores what was changed.
   */
  private drawWarm(): (() => void) | null {
    if (!this.warmQueue.length) return null;
    if (this.warmT0 < 0) this.warmT0 = performance.now();
    const undo: (() => void)[] = [];
    // Admission by estimated cost (see WARM_BUDGET_MS) and by new pipeline signatures (check 5:
    // a batch of 32 objects with 13 new pipelines and 43 node builds made one 570 ms frame).
    const batch: THREE.Object3D[] = [];
    let fresh = 0;
    let ro = 0;
    let ms = 0;
    // Before the first view is shown (preShow, behind the loading screen) the batches are larger and
    // the build cap is off: the states are built there instead of in visible frames.
    const pre = this.preShowActive();
    const maxObjects = pre ? World.PRESHOW_MAX_OBJECTS : World.WARM_MAX_OBJECTS;
    const budgetMs = pre ? World.PRESHOW_BUDGET_MS : World.WARM_BUDGET_MS;
    const newSigs = pre ? World.PRESHOW_NEW_SIGS : World.WARM_NEW_SIGS;
    for (let i = 0, scanned = 0; i < this.warmQueue.length && batch.length < maxObjects && scanned < 256; scanned++) {
      const o = this.warmQueue[i];
      const w = warmSignatures(o);
      const unseen = w.sigs.filter((s) => !this.warmSeen.has(s));
      const cost = w.renderObjects * this.warmMsPerRO;
      if (batch.length > 0 && (ms + cost > budgetMs || (unseen.length > 0 && fresh + unseen.length > newSigs))) {
        i++; // stays queued for a later frame; cheaper objects behind it may still go now
        continue;
      }
      for (const s of unseen) this.warmSeen.add(s);
      fresh += unseen.length;
      ro += w.renderObjects;
      ms += cost;
      batch.push(o);
      this.warmQueue.splice(i, 1);
    }
    this.warmBatchRO = ro;
    this.warmBatchFresh = fresh;
    this.installAsyncPipelines();
    this.installDeferredBuilds();
    this.warmDrawing.clear();
    const deferred: THREE.Object3D[] = [];
    for (const o of batch) {
      // Hidden on the way to the scene, judged before the release below (a held plain mesh is
      // shown again by warmDone): held by the warm-up, or hidden on purpose by a caller (a mode, a
      // test page, a tier). Such an object is drawn this frame from the warm root, never by showing
      // its ancestors, so nothing hidden reaches the presented frame.
      let hidden = false;
      for (let x: THREE.Object3D | null = o; x && x !== this.scene; x = x.parent) if (!x.visible) hidden = true;
      const m = o as THREE.InstancedMesh;
      // Its draw shows nothing (drawn from the warm root, or only its one far-away warm-up
      // instance): its node builds are capped by the frame's age (warmDefer.ts); a draw the cap
      // skips keeps it held for a later warm-up frame. Otherwise released now, as before (it shows
      // from the next frame).
      const deferrable = !pre && !!this.defer && !!o.parent && !this.warmSync.has(o) && (hidden || (m.isInstancedMesh && m.count === 0));
      if (deferrable) deferred.push(o);
      else this.warmDone(o); // released after this frame's draw: the set shows from the next frame
      if (!o.parent) continue; // disposed meanwhile (scenario rebuild)
      o.traverse((x) => void this.warmDrawing.add(x));
      if (deferrable) o.traverse((x) => void this.defer!.owner.set(x, o));
      if (m.isInstancedMesh) {
        const c = m.count;
        if (c === 0) {
          m.setMatrixAt(0, WARM_FAR);
          m.instanceMatrix.needsUpdate = true;
          m.count = 1;
        }
        undo.push(() => {
          m.count = c;
        });
        // A set that casts only while inside the key light's box (CulledInstances) is warmed as a
        // caster too, so its shadow-pass pipeline exists before it first enters the box.
        if (m.userData.baseCastShadow === true && !m.castShadow) {
          m.castShadow = true;
          undo.push(() => {
            m.castShadow = false;
          });
        }
      }
      if (hidden) undo.push(this.lendToWarmRoot(o));
      else undo.push(World.uncull(o)); // in place: drawn by both passes even outside their frusta (clipped, nothing shows)
      this.warmStats.objects++;
    }
    this.warmStats.frames++;
    this.warmStats.ms = Math.round(performance.now() - this.warmT0);
    return () => {
      // Reverse order: objects lent from one parent go back to their own child indices.
      for (let i = undo.length - 1; i >= 0; i--) undo[i]();
      this.warmDrawing.clear();
      if (this.defer) {
        this.defer.endWarmFrame();
        this.defer.owner.clear();
        // A draw skipped by the build cap: still held, drawn again in a later warm-up frame (front
        // of the queue, in its order); else released after this frame's draw.
        const again = deferred.filter((o) => this.defer!.skipped.has(o));
        for (const o of deferred) if (!this.defer.skipped.has(o)) this.warmDone(o);
        if (again.length) this.warmQueue.unshift(...again);
        this.defer.skipped.clear();
      }
    };
  }

  /**
   * Draw-only parent of the warm-up objects whose own chain is hidden: 10 km below the floor and
   * scaled by 1e-6, so whatever is drawn from it covers no pixel and stays outside the key light's
   * shadow box. The scale is positive, so a mirrored mesh keeps its negative determinant (its front
   * face, part of the pipeline key). Lives in the scene (lights, fog and render context are those of
   * the real frame, so the pipelines are the ones the real draw will ask for).
   */
  private readonly warmRoot = (() => {
    const g = new THREE.Group();
    g.name = "warm";
    g.matrixAutoUpdate = false;
    g.matrix.makeTranslation(0, -10000, 0).multiply(new THREE.Matrix4().makeScale(1e-6, 1e-6, 1e-6));
    g.matrixWorldNeedsUpdate = true;
    this.scene.add(g);
    return g;
  })();

  /** Turns frustum culling off for the meshes under `o` for one frame; returns the restore. */
  private static uncull(o: THREE.Object3D): () => void {
    const culled: THREE.Object3D[] = [];
    o.traverse((x) => {
      if ((x as THREE.Mesh).isMesh && x.frustumCulled) {
        x.frustumCulled = false;
        culled.push(x);
      }
    });
    return () => {
      for (const x of culled) x.frustumCulled = true;
    };
  }

  /**
   * Moves `o` under the warm root for one frame, keeping its world transform (times the warm root's),
   * shows it and draws its meshes uncull'd. Ancestors are not touched. Returns the restore.
   */
  private lendToWarmRoot(o: THREE.Object3D): () => void {
    const parent = o.parent!;
    o.updateWorldMatrix(true, false);
    const idx = parent.children.indexOf(o);
    const matrix = o.matrix.clone();
    const auto = o.matrixAutoUpdate;
    const vis = o.visible;
    const recull = World.uncull(o);
    o.matrix.copy(o.matrixWorld);
    o.matrixAutoUpdate = false;
    o.visible = true;
    parent.children.splice(idx, 1);
    o.parent = this.warmRoot;
    this.warmRoot.children.push(o);
    o.matrixWorldNeedsUpdate = true;
    return () => {
      const k = this.warmRoot.children.indexOf(o);
      if (k >= 0) this.warmRoot.children.splice(k, 1);
      o.parent = parent;
      parent.children.splice(Math.min(idx, parent.children.length), 0, o);
      o.matrix.copy(matrix);
      o.matrixAutoUpdate = auto;
      o.visible = vis;
      recull();
      o.matrixWorldNeedsUpdate = true;
      o.updateWorldMatrix(false, true);
    };
  }

  // ---------------------------------------------------------------- per frame

  update(f: FrameInput): void {
    // The frame's age is counted from here for the warm-up build cap (sim tick and camera rig come before, about 1 ms).
    this.defer?.beginFrame();
    const g = this.geom;
    if (!g) return;
    if (f.running) this.animClock += f.dt; // decorative motion stops when paused (§1)
    this.lastDt = f.dt;
    const v = f.view;
    this.lastView = v;
    const mode = motionMode(f.speed);
    const T = mode === "pose" || !v ? (v ? v.t : 0) : f.t;
    this.lastEnd = f.lastEnd ?? {};
    prof.time("upd.carry", () => this.updateCarry(v, T, mode, f.unitOps ?? {}));
    prof.time("upd.units", () => this.updateUnits(v, T, mode, f.unitOps ?? {}));
    prof.time("upd.workers", () => this.updateWorkers(v, T, mode));
    prof.time("upd.stock", () => this.updateStock(v));
    prof.time("upd.chain", () => this.updateChain(v, T, mode));
    this.updateHeat();
    this.updateSelection();
    // Warm-up queue first: sets created now are held (queueHeld) before culling could draw them.
    prof.time("warm", () => this.pumpWarm());
    prof.time("upd.cull", () => this.updateCulling());
    // Streaming areas beyond the line (slice 2: chassisArea.ts), after culling has set the frustum.
    for (const a of this.areas) a.update({ camera: this.rig.camera, frustum: this.frustum, lod: this.settings.lod });
  }

  /** Extra areas drawn beside the line (slice 2 John R room, chassisArea.ts); empty on the default load. */
  readonly areas: WorldAreaHook[] = [];

  /** Hides (pred) or shows again (null) instances of a building component; returns how many are hidden. */
  setEnvHidden(assetId: string, pred: ((m: THREE.Matrix4) => boolean) | null): number {
    let n = 0;
    for (const s of this.env?.sets ?? []) if (s.asset.id === assetId) n += s.setHidden(pred);
    return n;
  }

  private readonly frustum = new THREE.Frustum();
  private readonly projView = new THREE.Matrix4();

  /** Frustum culling and distance LOD of the static instanced sets (re-bucketed only when the camera moved). */
  private updateCulling(): void {
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    this.projView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView, cam.coordinateSystem);
    // Light pass 35c diagnosis (diag envLod): every environment and static set drawn at one level.
    const envB = this.diagEnvLod === null ? this.settings.lod : { ...this.settings.lod, minLevel: this.diagEnvLod, lod1M: Infinity, lod2M: Infinity };
    for (const s of this.env?.sets ?? []) s.update(cam, this.frustum, envB);
    for (const s of this.staticSets) s.update(cam, this.frustum, envB);
    const farB = this.farDressingBands();
    for (const d of this.dressing?.sets ?? []) d.set.update(cam, this.frustum, this.settings.lod, farB);
    // Background layer (D014): from lod1 up on every tier (surrounding context, never the subject;
    // one level less per set keeps its draw calls within the high-tier budget in State A).
    const bgLod = { ...this.settings.lod, minLevel: Math.max(1, this.settings.lod.minLevel) };
    // mach-clutter: assets of BG_LOD0_ASSETS (bgLate.ts) take the tier's own bands, as Blender's copy of the scene does.
    for (const b of this.background?.sets ?? []) b.set.update(cam, this.frustum, b.lod0 ? this.settings.lod : bgLod);
  }

  private chainOdometer(v: ViewState, id: string, T: number, mode: string): number | null {
    const tv = v.transports.find((x) => x.id === id);
    if (!tv || tv.odometerM === null) return null;
    let odo = tv.odometerM;
    if (mode !== "pose" && tv.running && tv.speedMps) odo += tv.speedMps * Math.max(0, (T - v.t) / 1000);
    return odo;
  }

  private unitAlong(u: UnitView, T: number, v: ViewState, mode: string): { t: TransportGeom; along: number; up: number } | null {
    const g = this.geom!;
    const p = u.place;
    if (p.kind === "transport") {
      const t = g.transports[p.transport];
      if (!t) return null;
      const tv = v.transports.find((x) => x.id === p.transport);
      let along = p.distanceM;
      if (mode !== "pose" && tv?.running && tv.speedMps) along = Math.min(t.lengthM, along + tv.speedMps * Math.max(0, (T - v.t) / 1000));
      return { t, along, up: 0 };
    }
    if (p.kind === "station") {
      const s = g.stations[p.station];
      if (!s) return null;
      const t = g.transports[s.transport];
      let along = s.along;
      if (p.motion && mode !== "pose") {
        const to = p.motion.to === "exit" ? t.lengthM : g.stations[p.motion.to]?.along ?? g.buffers[p.motion.to]?.along ?? s.along;
        const span = Math.max(1, p.motion.endT - p.motion.startT);
        const x = Math.max(0, Math.min(1, (T - p.motion.startT) / span));
        along = s.along + (to - s.along) * x;
      }
      return { t, along, up: 0 };
    }
    const b = g.buffers[p.buffer];
    if (!b) return null;
    const t = g.transports[b.transport];
    return { t, along: b.along - p.index * 0.05, up: p.index * this.geom!.unitThicknessM };
  }

  /** Shadow-only discs under the units inside the key light's region (stage sets cast no shadow). */
  private updateUnitShadow(at: THREE.Vector3[]): void {
    const g = this.geom;
    const a = g?.stages ? this.stageAssets[g.stages.initial] : undefined;
    if (!this.unitShadow && a) {
      const box = new THREE.Box3();
      const b = new THREE.Box3();
      for (const p of piecesAt(a, 0)) {
        if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
        box.union(b.copy(p.geometry.boundingBox!).applyMatrix4(p.local));
      }
      const r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
      const h = Math.min(0.03, box.max.y - box.min.y);
      const geo = new THREE.CylinderGeometry(r, r, h, 24).translate(0, h / 2, 0);
      this.unitShadowY = box.min.y;
      this.unitShadow = new Instances(geo, new THREE.MeshBasicNodeMaterial(), 32, this.roots.flow, "flow.units.shadow", true);
      this.unitShadow.mesh.layers.set(SHADOW_ONLY_LAYER);
      this.unitShadow.mesh.receiveShadow = false;
    }
    const s = this.unitShadow;
    if (!s) return;
    s.begin();
    for (const p of at) s.push(tmpM.compose(tmpP.set(p.x, p.y + this.unitShadowY, p.z), tmpQ.identity(), ONE));
    s.end();
  }

  private readonly unitTodo: { id: number; p: THREE.Vector3; stage: string | null; m: THREE.Matrix4 | null }[] = [];
  /** Carried units drawn in a hand this frame, by stage (sceneInfo: they are drawn, at their stage, by the crowd). */
  private carriedInHands: Record<string, number> = {};

  /**
   * D021: which units are being loaded or unloaded and where each is drawn (carry.ts). Before
   * the pick of a load the unit is still on the stock skid, in the hand from pick to place, on
   * the line after; for an unload on the line, in the hand, then on the rack of finished units.
   * The crowd draws the in-hand unit at the clip's prop joint (Crowd.carry).
   */
  private updateCarry(v: ViewState | null, T: number, mode: "clip" | "pooled" | "pose", unitOps: Record<number, readonly string[]>): void {
    this.carried.clear();
    this.crowd.carry.clear();
    const g = this.geom;
    if (!v || !g?.stages) return;
    for (const w of v.workers) {
      if (w.state !== "working" || !w.op || w.unit === null || !w.transport) continue;
      const choice = chooseClip({ id: w.id, state: w.state, op: w.op, transport: w.transport }, T, mode, this.animClock, ANIM_MAP, CLIPS);
      const ph = carryPhase(choice, CLIPS, mode);
      if (!ph) continue;
      const stage = stageFor(g.stages, unitOps[w.unit]);
      if (!stage) continue;
      this.crowd.prepareCarry(stage);
      if (ph.where === "hands") {
        // Until the asset can be drawn in a hand, the unit stays where the sim puts it.
        if (!this.crowd.carryReady(stage)) continue;
        this.crowd.carry.set(w.id, stage);
      }
      this.carried.set(w.unit, { ...ph, worker: w.id });
    }
  }

  /** Where a unit in the stock (next skid place) or on the rack (next seat) is drawn during a carry; null = no free place (then on the line). */
  private carryPlace(unit: UnitView, where: "stock" | "rack", v: ViewState): THREE.Matrix4 | null {
    const g = this.geom!;
    if (where === "stock") {
      const t = g.transports[unit.transport];
      const b = Object.values(g.buffers).find((x) => x.kind === "parts" && x.transport === t?.id && x.slots.length);
      const level = b ? v.buffers.find((x) => x.id === b.id)?.level ?? 0 : 0;
      if (!b || level >= b.slots.length) return null;
      const m = this.slotMatrix(b.slots[level].prop, b.slots[level].socket);
      return m ? m.clone() : null;
    }
    const bind = this.stockBind;
    if (!bind?.racks.buffer) return null;
    let n = v.buffers.find((x) => x.id === bind.racks.buffer)?.level ?? 0;
    for (const prop of bind.racks.props) {
      for (let k = 0; ; k++) {
        const m = this.slotMatrix(prop, `slot_${String(k).padStart(2, "0")}`);
        if (!m) break;
        if (n === 0) return m.clone();
        n--;
      }
    }
    return null;
  }

  /**
   * The set drawing units at stage `id`, or null while it cannot draw: asset not loaded yet, or
   * set new and not yet drawn by the warm-up (units then show the initial stage, as for a stage
   * still loading; `?diag=pipes`: a dozen stage sets first drawn for real cost 18 to 21 node
   * builds, 100 to 120 ms, in one frame).
   */
  private stageSet(id: string): AssetInstances | null {
    const s = this.ensureStageSet(id);
    return s && !s.held ? s : null;
  }

  /** Creates the stage set when its asset is in (held for the warm-up), or returns the existing one. */
  private ensureStageSet(id: string): AssetInstances | null {
    const s = this.stageSets[id];
    const a = this.stageAssets[id];
    // A set kept from the previous line (setGeometry) serves once this line's asset is in.
    if (s && a === s.asset) return s;
    if (!a) return null;
    if (s) {
      for (const m of s.meshes) m.removeFromParent();
      this.retired.push({ frames: 3, list: [s] });
    }
    prof.add("new.stageSet", 1);
    const n = (this.stageSets[id] = new AssetInstances(a, this.lodLevel(), this.roots.flow, `flow.unit.${id}`, 16, { pick: "unit" }));
    this.queueHeld(n, n.meshes, true); // first in the queue: units show their real stage soon
    return n;
  }

  private updateUnits(v: ViewState | null, T: number, mode: string, unitOps: Record<number, readonly string[]>): void {
    for (const s of Object.values(this.stageSets)) s.begin();
    this.fallbackUnits?.begin();
    this.unitPos.clear();
    const g = this.geom!;
    const todo = this.unitTodo;
    todo.length = 0;
    this.carriedInHands = {};
    if (v) {
      for (const u of v.units) {
        const a = this.unitAlong(u, T, v, mode);
        if (!a) continue;
        const p = pointAlong(a.t, a.along, 0, a.t.railHeightM + a.up);
        const keep = this.unitPosPool.get(u.id) ?? new THREE.Vector3();
        this.unitPosPool.set(u.id, keep);
        this.unitPos.set(u.id, keep.set(p[0], p[1], p[2]));
        const stage = stageFor(g.stages, unitOps[u.id]);
        // D021 carry: in a hand (drawn by the crowd, once), on the skid before the pick, on the rack after the place.
        const c = this.carried.get(u.id);
        if (c && c.where === "hands" && stage) {
          this.carriedInHands[stage] = (this.carriedInHands[stage] ?? 0) + 1;
          continue;
        }
        const m = c && (c.where === "stock" || c.where === "rack") ? this.carryPlace(u, c.where, v) : null;
        if (m) keep.setFromMatrixPosition(m);
        todo.push({ id: u.id, p: keep, stage, m });
      }
    }
    // Every unit is drawn at its own stage in the simulation (stageFor over its done operations),
    // on every tier: each stage of the stage table has its own asset, with LOD levels for distance.
    // Until frontend r09 units beyond a tier distance, or beyond a few distinct stages, drew a
    // coarse stage (initial, middle or last at or before theirs): QA round 08 saw bare flywheels
    // at W03 in front of men who had placed magnets. The cost is one draw call per piece per stage
    // shown (no shadow pass: stage sets cast none), at most the stage table's 19 stages.
    const shaded: THREE.Vector3[] = [];
    for (const e of todo) {
      const stage = e.stage;
      if (e.m) tmpM.copy(e.m);
      else tmpM.compose(e.p, tmpQ.identity(), ONE);
      const set = stage ? this.stageSet(stage) ?? this.stageSet(g.stages!.initial) : null;
      if (set) {
        set.push(tmpM, e.id);
        if (inShadowRegion(e.p.x, e.p.z, 0.3)) shaded.push(e.p);
      } else this.fallbackUnits?.push(tmpM);
    }
    for (const s of Object.values(this.stageSets)) s.setCastShadow(false);
    this.updateUnitShadow(shaded);
    for (const s of Object.values(this.stageSets)) s.end();
    this.fallbackUnits?.end();
    if (this.unitPosPool.size > this.unitPos.size + 64) for (const id of [...this.unitPosPool.keys()]) if (!this.unitPos.has(id)) this.unitPosPool.delete(id);
  }

  /**
   * Distance from the line centre to a man's root. Stand-off is defined (char.worker.anim.json
   * `standOffDefinition`, anim_map.json `frame`) as the horizontal distance from the line centre
   * to the midpoint of his ankle joints, which is the asset root; the layout's station stand-off
   * uses the same definition, so the root (and the proxy and pick capsules) go straight to it.
   * A clip set authored for another stand-off is listed in `bindingMismatches`, not hidden.
   */
  private standOffFor(s: StationGeom): number {
    return s.standOffM;
  }

  /** Station index along its line (0 = first from the entry), per geometry; D015 stagger pattern. */
  private stationIndexOf(id: string): number {
    const g = this.geom!;
    if (this.stationIdxGeom !== g) {
      this.stationIdxGeom = g;
      this.stationIdx.clear();
      const byT: Record<string, StationGeom[]> = {};
      for (const s of Object.values(g.stations)) (byT[s.transport] ??= []).push(s);
      for (const list of Object.values(byT)) list.sort((a, b) => a.along - b.along).forEach((s, i) => this.stationIdx.set(s.id, i));
    }
    return this.stationIdx.get(id) ?? -1;
  }
  private stationIdx = new Map<string, number>();
  private stationIdxGeom: LineGeometry | null = null;
  /** Where each man was drawn this frame (sceneInfo.placements): his station, the unit he follows, along before and after the spacing rule. */
  private placements: { id: string; station: string; stationAlong: number; unit: number | null; follow: boolean; alongBeforeSpacing: number; along: number; state: string; side: 1 | -1; lateral: number; xz: [number, number]; yaw: number }[] = [];
  /** Follower spacing this frame (sceneInfo): men moved, largest move (m), pairs still closer than the minimum. */
  private spacing = { moved: 0, maxShiftM: 0, unresolved: 0 };

  /**
   * Men who follow units keep at least FOLLOW_GAP_M between neighbours on the same side of a
   * line (State B: at the 18 in unit pitch two followers would stand inside each other). Rule:
   * walking from the downstream end, a pair closer than the gap is resolved by the man of the
   * earlier station (lower station index; same station: the later man in the station's list keeps
   * his place) giving way, away from his neighbour along the line; a man who does not follow a
   * unit (anchored at his place) never moves, his neighbour gives way instead. Three passes.
   */
  private separateFollowers(placed: { w: WorkerView; pos: NonNullable<ReturnType<World["workerPos"]>> }[]): void {
    const GAP = FOLLOW_GAP_M;
    const groups = new Map<string, typeof placed>();
    for (const x of placed) {
      const key = `${x.pos.t.id}|${x.pos.station.sideSign}`;
      let a = groups.get(key);
      if (!a) groups.set(key, (a = []));
      a.push(x);
    }
    let moved = 0;
    let maxShift = 0;
    let unresolved = 0;
    const orig = new Map(placed.map((x) => [x, x.pos.along]));
    for (const list of groups.values()) {
      if (list.length < 2 || !list.some((x) => x.pos.follow)) continue;
      const rank = (x: (typeof placed)[number]) => this.stationIndexOf(x.pos.station.id) * 64 + x.pos.k;
      for (let pass = 0; pass < 3; pass++) {
        list.sort((a, b) => b.pos.along - a.pos.along); // downstream first
        for (let i = 0; i + 1 < list.length; i++) {
          const a = list[i]; // downstream of b
          const b = list[i + 1];
          if (a.pos.along - b.pos.along >= GAP - 1e-6) continue;
          // Who gives way: the earlier station (lower rank), unless he is anchored.
          let mover = rank(b) <= rank(a) ? b : a;
          if (!mover.pos.follow) mover = mover === a ? b : a;
          if (!mover.pos.follow) continue;
          if (mover === b) b.pos.along = a.pos.along - GAP;
          else a.pos.along = b.pos.along + GAP;
        }
      }
      list.sort((a, b) => b.pos.along - a.pos.along);
      for (let i = 0; i + 1 < list.length; i++) if (list[i].pos.along - list[i + 1].pos.along < GAP - 1e-3) unresolved++;
      for (const x of list) {
        const d = Math.abs(x.pos.along - orig.get(x)!);
        if (d < 1e-6) continue;
        moved++;
        maxShift = Math.max(maxShift, d);
        x.pos.p = pointAlong(x.pos.t, x.pos.along, x.pos.lateral, 0);
      }
    }
    this.spacing = { moved, maxShiftM: maxShift, unresolved };
  }

  private workerPos(w: WorkerView, v: ViewState, T: number, mode: string): { p: V3; yaw: number; flow: [number, number]; t: TransportGeom; along: number; lateral: number; follow: boolean; k: number; station: StationGeom } | null {
    const g = this.geom!;
    if (!w.station) return null;
    const s = g.stations[w.station];
    if (!s) return null;
    const t = g.transports[s.transport];
    const lateral = s.sideSign * this.standOffFor(s);
    let along = s.along;
    const sv = v.stations.find((x) => x.id === w.station);
    const k = sv ? sv.workers.indexOf(w.id) : 0;
    const nMen = sv ? sv.workers.length : 1;
    along += (k - (nMen - 1) / 2) * 0.55;
    let follow = false;
    if (s.zone && nMen === 1) {
      // Paced chain (D021): continuous position, a step to each unit and back (followPos.ts).
      const tv = v.transports.find((x) => x.id === s.transport);
      const r = followAlong({
        zone: s.zone, T, unit: w.unit, opStartT: w.op?.startT ?? null, speedMps: mode === "pose" ? 0 : tv?.running ? tv.speedMps ?? 0 : 0,
        unitAlong: (id) => {
          const u = v.units.find((x) => x.id === id);
          const a = u ? this.unitAlong(u, T, v, mode) : null;
          return a && a.t === t ? a.along : null;
        },
        lastEnd: this.lastEnd[s.id] ?? null,
      });
      along = r.along;
      follow = r.follow;
    } else if (w.unit !== null && (s.zone || w.following)) {
      const u = v.units.find((x) => x.id === w.unit);
      if (u) {
        const a = this.unitAlong(u, T, v, mode);
        if (a && a.t === t) {
          along = a.along + (k - (nMen - 1) / 2) * 0.55;
          follow = true;
        }
      }
    }
    const p = pointAlong(t, along, lateral, 0);
    // Face the line: forward (-Z local) points from the man towards the rail.
    const fx = -t.side[0] * s.sideSign;
    const fz = -t.side[2] * s.sideSign;
    return { p, yaw: Math.atan2(-fx, -fz), flow: [t.dir[0], t.dir[2]], t, along, lateral, follow, k: Math.max(0, k), station: s };
  }

  /** Where the worker assets and the layout disagree (for the crowd builder; also in sceneInfo). */
  bindingMismatches(): string[] {
    const out: string[] = [];
    const g = this.geom;
    if (!g) return out;
    const seen = new Set<string>();
    for (const s of Object.values(g.stations)) {
      const t = g.transports[s.transport];
      const key = lineKeyFor(t.id, ANIM_MAP);
      const lh = key ? CLIPS.lineHeights[key] : undefined;
      if (!lh) {
        if (!seen.has(t.id)) out.push(`${t.id}: no clip line height for this transport; men stand at the layout stand-off with clips made for another line`);
        seen.add(t.id);
        continue;
      }
      const tag = `${t.id}|${s.standOffM.toFixed(3)}`;
      if (Math.abs(lh.standOff_m - s.standOffM) > 0.01 && !seen.has(tag)) {
        seen.add(tag);
        out.push(`${t.id}: clips (${key}) are authored for a stand-off of ${lh.standOff_m} m (line centre to ankle midpoint), the layout gives ${s.standOffM.toFixed(4)} m (station ${s.id}); men placed at the layout value, so their hands miss the work by about ${Math.abs(s.standOffM - lh.standOff_m).toFixed(3)} m`);
      }
      if (Math.abs(lh.rail_m - t.railHeightM) > 0.01 && !seen.has(`${t.id}|rail`)) {
        seen.add(`${t.id}|rail`);
        out.push(`${t.id}: clip rail height ${lh.rail_m} m, layout rail height ${t.railHeightM.toFixed(4)} m`);
      }
    }
    return out;
  }

  private updateWorkers(v: ViewState | null, T: number, mode: "clip" | "pooled" | "pose"): void {
    this.bodies.begin();
    this.heads.begin();
    this.arms.begin();
    this.discs.begin();
    this.contact.begin();
    this.pickBodies.begin();
    this.bgPick.begin();
    this.bgPickIds = [];
    this.workerIds = [];
    // fe-first-view: once the first view is shown (FIRST_VIEW_GATE "crowd"); its men fade in.
    if (v && !this.crowdLoading && (this.firstViewGateOpen || World.preShowOff || World.warmOff || !World.firstViewGate.has("crowd"))) {
      // Progressive: the bodies load as soon as the line's men are known, beside the first view's
      // assets, the most-used body first (QA round 07: the first men were capsules for 3 to 6 s
      // while the bodies queued behind the full lightmaps).
      this.crowdLoading = true;
      // "bodies": the tools and textures now, the body files once the first view is shown.
      const bodiesAfter = new Promise<void>((ok) => this.afterFirstView("bodies", ok));
      void this.crowd.load(v.workers.map((w) => w.id), bodiesAfter).finally(() => (this.crowdDone = true));
    }
    const list: CrowdWorker[] = [];
    if (v) {
      const placed: { w: WorkerView; pos: NonNullable<ReturnType<World["workerPos"]>> }[] = [];
      for (const w of v.workers) {
        const pos = this.workerPos(w, v, T, mode);
        if (pos) placed.push({ w, pos });
      }
      const before = new Map(placed.map((x) => [x.w.id, x.pos.along]));
      this.separateFollowers(placed);
      this.placements = placed.map((x) => ({
        id: x.w.id, station: x.pos.station.id, stationAlong: +x.pos.station.along.toFixed(3), unit: x.w.unit, follow: x.pos.follow,
        alongBeforeSpacing: +(before.get(x.w.id) ?? NaN).toFixed(3), along: +x.pos.along.toFixed(3), state: x.w.state,
        // Side of the line (station sideSign: +1 along the transport's side vector), lateral offset, root and facing (yaw as drawn).
        side: x.pos.station.sideSign, lateral: +x.pos.lateral.toFixed(3), xz: [+x.pos.p[0].toFixed(3), +x.pos.p[2].toFixed(3)], yaw: +x.pos.yaw.toFixed(4),
      }));
      // Worker-state discs on the floor are an analysis aid: drawn only with the labels or the
      // heatmap on (QA round 07 N7.5), never in the plain view.
      const discsOn = this.labelsOn || this.heat !== "off";
      this.discs.mesh.visible = discsOn;
      for (const { w, pos } of placed) {
        tmpM.compose(tmpP.set(pos.p[0], 0, pos.p[2]), tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), pos.yaw), ONE);
        this.pickBodies.push(tmpM);
        this.workerIds.push(w.id);
        if (discsOn) {
          tmpM.compose(tmpP.set(pos.p[0], 0.01, pos.p[2]), tmpQ.identity(), ONE);
          this.discs.push(tmpM, trueColour(tcTmp.setHex(WORKER_STATE_COLOUR[w.state] ?? 0xffffff), this.post.exposure.value, tmpC));
        }
        // Contact shadow: ellipse 0.9 m across the shoulders, 0.7 m front to back, at the feet;
        // none under a man not drawn (fe-held-standins: until his body is ready he is drawn as the
        // stand-in man once that is warmed; Crowd.drawsManOf).
        if (this.crowd.drawsManOf(this.crowd.lookOf(w.id).body)) {
          tmpM.compose(tmpP.set(pos.p[0], 0.004, pos.p[2]), tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), pos.yaw), tmpS.set(0.9, 1, 0.7));
          this.contact.push(tmpM);
        }
        // The asset faces +Z; the capsule's forward is -Z.
        // D015 stagger: the variant of his station index on the line (crowd_stagger.json); else the hash rule.
        // Not in State A (coordinator ruling 2026-12-10: on the 22 in pitch the pattern doubled the
        // neighbour collisions, 91 pairs against 35): there every man plays his body's own variant.
        // Crowd r34 follow-up (D196 ruling 2): in the states of POSTURE_RULE_STATES the line men take the variant of
        // their posture class (department shares, world/src/crowdPosture.ts; variant undefined here) instead of the
        // D015 pattern, which was read off the scored plates R001 and R108.
        const pat = STAGGER_OFF_STATES.includes(this.dressState) || POSTURE_RULE_STATES.includes(this.dressState) ? undefined : STAGGER.lines[pos.t.id]?.pattern;
        const si = this.stationIndexOf(pos.station.id);
        const variant = pat && pat.length && si >= 0 ? pat[si % pat.length] : STAGGER_OFF_STATES.includes(this.dressState) ? OWN_VARIANT : undefined;
        list.push({ w: { id: w.id, state: w.state, op: w.op, transport: pos.t.id }, pos: [pos.p[0], 0, pos.p[2]], yaw: pos.yaw + Math.PI, flow: pos.flow, variant });
      }
      // Background men (D014): placed by the layer file, never linked to the sim; far crowd only.
      const bg = this.background;
      if (bg && bg.visible) {
        for (const m of bg.men) {
          if (!inState(m.state, bg.state)) continue;
          tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), m.yaw);
          tmpM.compose(tmpP.set(m.pos[0], 0, m.pos[2]), tmpQ, ONE);
          this.bgPick.push(tmpM);
          this.bgPickIds.push(m.id);
          if (this.crowd.bodyReady(m.body)) {
            tmpM.compose(tmpP.set(m.pos[0], 0.004, m.pos[2]), tmpQ, tmpS.set(0.9, 1, 0.7));
            this.contact.push(tmpM);
          }
          list.push({ w: { id: m.id, state: "idle", op: null, transport: null }, pos: m.pos, yaw: m.yaw, flow: [1, 0], fixed: { clip: m.clip, phaseS: m.phaseS, body: m.body, posture: m.posture[bg.state] } });
        }
      }
      prof.time("upd.crowd", () => this.crowd.update(list, T, mode, this.animClock, this.rig.camera));
      prof.time("upd.occluders", () => this.updateOccluders());
      // Men whose body has not loaded yet are held back (not drawn) and fade in when it arrives
      // (Crowd.update); the capsule stand-ins of earlier passes are gone (QA round 07 N7.3).
    }
    this.pickBodies.end();
    this.bgPick.end();
    this.bodies.end();
    this.heads.end();
    this.arms.end();
    this.discs.end();
    this.contact.end();
  }

  /**
   * Parts stock: the line-entry buffer level fills the layout's stock slots (skid sockets) in
   * order; trough heaps and magnet boards follow their buffers' fill; the line-exit buffer level
   * fills the racks' unit seats (sim v0.5 stocks; stocks.ts).
   */
  private updateStock(v: ViewState | null): void {
    if (this.stock) {
      this.stock.begin();
      if (v && this.geom) {
        for (const b of v.buffers) {
          if (b.kind !== "parts") continue;
          const bg = this.geom.buffers[b.id];
          if (!bg || !bg.slots.length) continue;
          const n = Math.min(b.level, bg.slots.length);
          for (let i = 0; i < n; i++) {
            const m = this.slotMatrix(bg.slots[i].prop, bg.slots[i].socket);
            if (m) this.stock.push(m);
          }
        }
      }
      this.stock.end();
    }
    const bind = this.stockBind;
    if (!bind) return;
    const fills = fillsOf(v);
    const cam = this.rig.camera;
    const bands = this.settings.lod;
    for (const sp of Object.values(this.stockParts)) sp.begin();
    // Troughs: mean fill of the bound compartments; unbound troughs keep the authored (full) heap.
    for (const t of bind.troughs) {
      const sp = this.stockParts[t.asset];
      const m = this.propMatrix[t.prop];
      if (!sp || !m) continue;
      let f = 1;
      if (t.buffers.length) {
        f = 0;
        for (const id of t.buffers) f += fills.get(id)?.fill ?? 0;
        f /= t.buffers.length;
      }
      sp.push(m, f, cam, bands);
    }
    // Magnet boards: the first ceil(fill x boards) show their magnets.
    const sb = bind.boards.asset ? this.stockParts[bind.boards.asset] : undefined;
    if (sb) {
      const n = bind.boards.props.length;
      const shown = bind.boards.buffer ? Math.ceil((fills.get(bind.boards.buffer)?.fill ?? 0) * n - 1e-9) : n;
      bind.boards.props.forEach((id, k) => {
        const m = this.propMatrix[id];
        if (m && k < shown) sb.push(m, 1, cam, bands);
      });
    }
    for (const sp of Object.values(this.stockParts)) sp.end();
    this.updateRacks(bind, fills);
  }

  /** Finished units on the rack seats: the line-exit buffer level, nearest rack to the line end first. */
  private updateRacks(bind: StockBinding, fills: ReturnType<typeof fillsOf>): void {
    const st = this.geom?.stages;
    if (!st || !bind.racks.buffer || !bind.racks.props.length) return;
    if (!this.rackSets) {
      const order = [...new Set([st.initial, ...Object.values(st.afterOp)])];
      const a = this.stageAssets[order[order.length - 1]];
      if (!a) return; // the finished stage streams in after the first view
      this.rackSets = [new AssetInstances(a, 1, this.roots.flow, "flow.rack.lod1", 16, { pick: "buffer" }), new AssetInstances(a, 2, this.roots.flow, "flow.rack.lod2", 16, { pick: "buffer" })];
    }
    const [near, far] = this.rackSets;
    near.begin();
    far.begin();
    let n = fills.get(bind.racks.buffer)?.level ?? 0;
    const cam = this.rig.camera.position;
    const lod2M = this.settings.lod.lod2M;
    for (const prop of bind.racks.props) {
      for (let k = 0; n > 0; k++) {
        const m = this.slotMatrix(prop, `slot_${String(k).padStart(2, "0")}`);
        if (!m) break;
        tmpV.setFromMatrixPosition(m);
        (tmpV.distanceTo(cam) < lod2M ? near : far).push(m, bind.racks.buffer);
        n--;
      }
    }
    near.end();
    far.end();
  }

  /** Chain segments (top and return strand) and sprockets follow the chain's odometer. */
  private updateChain(v: ViewState | null, T: number, mode: string): void {
    if (v) {
      for (const a of this.animated) {
        for (const s of a.spins) {
          const odo = this.chainOdometer(v, s.transport, T, mode);
          s.mesh.matrix.copy(s.base).multiply(tmpM.makeRotationAxis(s.axis, odo === null ? 0 : (odo * s.rate) % (Math.PI * 2)));
          if (s.inPivot) s.mesh.matrix.multiply(s.inPivot);
        }
      }
    }
    if (!this.chain) return;
    this.chain.begin();
    if (v && this.geom && this.settings.maxChainLinks > 0) {
      for (const t of Object.values(this.geom.transports)) {
        if (!t.chain) continue;
        const odo = this.chainOdometer(v, t.id, T, mode);
        if (odo === null) continue;
        const pitch = t.chain.pitchM;
        const phase = ((odo % pitch) + pitch) % pitch;
        const n = Math.min(this.settings.maxChainLinks / 2, Math.ceil(t.lengthM / pitch) + 1);
        const yaw = Math.atan2(-t.dir[2], t.dir[0]);
        const yTop = t.railHeightM - this.chainDrop;
        for (let i = 0; i < n; i++) {
          // Top strand: a segment's unit seat sits at a multiple of the pitch from the chain's phase.
          const along = phase + i * pitch;
          if (along > t.lengthM + 1e-6) break;
          const p = pointAlong(t, along, 0, yTop);
          tmpM.compose(tmpP.set(p[0], p[1], p[2]), tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), yaw), ONE);
          this.chain.push(tmpM);
        }
        // Return strand under the sprocket centres, running back (segment turned 180 deg about the line axis).
        const yRet = yTop - this.chainReturnDrop;
        for (let i = 0; i < n; i++) {
          const along = t.lengthM - phase - i * pitch;
          if (along < -1e-6) break;
          const p = pointAlong(t, along, 0, yRet);
          tmpQ.setFromEuler(tmpE.set(Math.PI, yaw + Math.PI, 0, "YXZ"));
          tmpM.compose(tmpP.set(p[0], p[1], p[2]), tmpQ, ONE);
          this.chain.push(tmpM);
        }
      }
    }
    this.chain.end();
  }

  private updateHeat(): void {
    for (const [id, m] of Object.entries(this.heatMeshes)) {
      m.visible = this.heat !== "off";
      if (!m.visible) continue;
      const x = this.heatValues[id];
      // True colours: the heat scale must read the same at any exposure.
      trueColour(heatColour(x), this.post.exposure.value, (m.material as THREE.MeshBasicNodeMaterial).color);
    }
  }

  private updateSelection(): void {
    const s = this.selection;
    let p: THREE.Vector3 | null = null;
    if (s && this.geom) {
      if (s.kind === "station" && this.geom.stations[s.id]) {
        const st = this.geom.stations[s.id];
        const t = this.geom.transports[st.transport];
        p = new THREE.Vector3(...pointAlong(t, st.along, st.sideSign * st.standOffM, 0.03));
      } else if (s.kind === "worker") {
        const i = this.workerIds.indexOf(s.id);
        if (i >= 0) {
          this.pickBodies.mesh.getMatrixAt(i, tmpM);
          p = new THREE.Vector3().setFromMatrixPosition(tmpM).setY(0.03);
        }
      } else if (s.kind === "unit") {
        const u = this.unitPos.get(Number(s.id));
        if (u) p = u.clone().add(new THREE.Vector3(0, 0.1, 0));
      } else if (s.kind === "buffer" && this.geom.buffers[s.id]) {
        const b = this.geom.buffers[s.id];
        p = new THREE.Vector3(...pointAlong(this.geom.transports[b.transport], b.along, 0, 0.03));
      } else if (s.kind === "transport" && this.geom.transports[s.id]) {
        const t = this.geom.transports[s.id];
        p = new THREE.Vector3(...pointAlong(t, 0, 0, 0.03));
      }
    }
    if (s && !p) for (const a of this.areas) p ??= a.selectionPoint(s.kind, s.id);
    this.selMarker.visible = !!p;
    if (p) {
      this.selMarker.position.copy(p);
      const sm = this.selMarker.material as THREE.MeshBasicNodeMaterial;
      trueColour(tcTmp.setHex(sm.userData.displayHex as number), this.post.exposure.value, sm.color);
    }
  }

  /** Positions station labels over the canvas (overlays.labels). */
  updateLabels(width: number, height: number): void {
    this.labelsEl.style.display = this.labelsOn ? "block" : "none";
    if (!this.labelsOn || !this.geom) return;
    const v = new THREE.Vector3();
    for (const [id, el] of Object.entries(this.labelEls)) {
      const s = this.geom.stations[id];
      const t = this.geom.transports[s.transport];
      v.set(...pointAlong(t, s.along, s.sideSign * s.standOffM, 2.0)).project(this.rig.camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      el.style.display = vis ? "block" : "none";
      if (vis) el.style.transform = `translate(${((v.x + 1) / 2) * width}px, ${((1 - v.y) / 2) * height}px) translate(-50%, -100%)`;
    }
  }

  /** Nearest pickable under a screen point (the `_pick` proxies and the instanced workers and units). */
  pick(x: number, y: number, width: number, height: number): { kind: PickKind; id: string } | null {
    const ndc = new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.rig.camera);
    this.pickBodies.mesh.computeBoundingSphere();
    const unitMeshes = Object.values(this.stageSets).flatMap((s) => s.meshes.filter((m) => m.count > 0));
    for (const m of unitMeshes) m.computeBoundingSphere();
    // Background layer (D014): its instanced sets and the pick capsules of its men.
    const bgMeshes = this.background?.visible ? this.background.sets.flatMap((b) => (b.set.enabled ? b.set.meshes.filter((m) => m.visible && m.count > 0) : [])) : [];
    for (const m of bgMeshes) m.computeBoundingSphere();
    if (this.bgPick.count) this.bgPick.mesh.computeBoundingSphere();
    const hits = this.raycaster.intersectObjects([this.pickBodies.mesh, ...unitMeshes, ...this.pickables, ...bgMeshes, ...(this.bgPick.count ? [this.bgPick.mesh] : [])], false);
    // Streaming areas (slice 2): their nearest hit wins when it is nearer than the line's.
    for (const a of this.areas) {
      const ah = a.pick(this.raycaster);
      if (ah && (!hits.length || ah.distance < hits[0].distance)) return { kind: ah.kind, id: ah.id };
    }
    // A man stands inside his station's pick volume: a hit on his body within 1.5 m of the first
    // hit wins over the station, transport or buffer volume around him (QA round 04, C3).
    const d0 = hits[0]?.distance ?? 0;
    const man = hits.find((h) => h.object === this.pickBodies.mesh && h.instanceId !== undefined && h.distance <= d0 + 1.5);
    if (man) return { kind: "worker", id: this.workerIds[man.instanceId!] };
    for (const h of hits) {
      const o = h.object;
      if (o === this.pickBodies.mesh && h.instanceId !== undefined) return { kind: "worker", id: this.workerIds[h.instanceId] };
      if (o === this.bgPick.mesh && h.instanceId !== undefined) return { kind: "background", id: this.bgPickIds[h.instanceId] };
      const set = o.userData.instances as AssetInstances | undefined;
      if (set && h.instanceId !== undefined && set.ids[h.instanceId] !== undefined) return { kind: (o.userData.pick as PickKind | undefined) ?? "unit", id: String(set.ids[h.instanceId]) };
      if (o.userData.pick && o.userData.id) return { kind: o.userData.pick as PickKind, id: o.userData.id as string };
    }
    return null;
  }

  /** Screen position of an entity (used by the test script to click real pixels). */
  screenOf(kind: PickKind, id: string, width: number, height: number): [number, number] | null {
    let p: THREE.Vector3 | null = null;
    if (kind === "station" && this.geom?.stations[id]) {
      const s = this.geom.stations[id];
      const t = this.geom.transports[s.transport];
      p = new THREE.Vector3(...pointAlong(t, s.along, (s.sideSign * s.standOffM) / 2, 0.9));
    } else if (kind === "worker") {
      const i = this.workerIds.indexOf(id);
      if (i < 0) return null;
      this.pickBodies.mesh.getMatrixAt(i, tmpM);
      p = new THREE.Vector3().setFromMatrixPosition(tmpM).setY(1.0);
    }
    if (!p) return null;
    p.project(this.rig.camera);
    if (p.z > 1) return null;
    return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
  }

  /** "1914 photo" mode (world_scene.md §9): the post-process of photo1914.ts on the final image. */
  setPhoto(on: boolean): void {
    this.photoOn = on;
    this.roots.dbg.visible = !on; // never in photo renders (§5)
    this.labelsEl.style.visibility = on ? "hidden" : "";
    this.post.setMode(on);
    if (this.post.frozen) this.post.remeasure();
  }

  /**
   * Deterministic renders (render entry, QA rounds): grain seed fixed at the params' seed,
   * exposure set straight from the near-field key. `seed` is the simulation seed and does not
   * change the grain (photo1914.params.json fixes it).
   */
  freezePhotoGrain(seed = 0): void {
    void seed;
    this.post.frozen = true;
    this.applyPixelRatio(); // D171: frozen renders at the tier's full pixelRatio (no live scale)
    this.post.seed.value = this.post.C.grainSeed;
  }

  /** Visitor's camera flash in the 1914 photo mode (shop_se.json flash.photoMode); returns the new state. */
  setPhotoFlash(on: boolean): boolean {
    this.lit.photoFlash = on;
    if (this.post.frozen) this.post.remeasure();
    return on;
  }

  get photoFlash(): boolean {
    return this.lit.photoFlash;
  }

  /** Matched-camera render: the photographer's flash of that photo (shop_se.json flash), else none. */
  setFlash(cameraId: string | null): void {
    this.flashFor = cameraId;
  }

  /** Exposure state of the post pass (tests, render sidecars). */
  exposureInfo() {
    const k = this.lit.key;
    return {
      exposure: this.post.exposure.value, key: { ...this.post.key }, photo: this.post.photoInfo(), settled: this.post.settled, pendingTextures: pendingTextures.n,
      flashIntensity: this.lit.flash.visible ? this.lit.flash.intensity : this.lit.flashShadow.visible ? this.lit.flashShadow.intensity : this.lit.flashSpot.visible ? this.lit.flashSpot.intensity : 0, lightmapScale: this.lit.lightmapScale,
      lampLights: this.lit.lampLights.filter((l) => l.visible).length, mode: this.photoOn ? "photo1914" : "colour",
      /** fe-flash-clear (D178): where the flash lamp is (world m), its nominal place by the pan rule, and both clearances. */
      flashLamp: this.lit.flashLamp && (this.lit.flash.visible || this.lit.flashShadow.visible || this.lit.flashSpot.visible) ? flashLampInfo(this.lit.flashLamp) : null,
      /** Bake check (lit/bakeCheck.ts): verified, rejected (probes only) or forced; reasons and per-asset hash results. */
      bake: this.lit.bake ? { ...this.lit.bake } : null,
      /** Light pass 46: the floor reflection table against the inputs it records (ok false: the table is off). */
      floorRefl: this.lit.floorReflCheck ? { ...this.lit.floorReflCheck, on: this.lit.uFloorRefl.value === 1 } : null,
      lightmaps: { ...this.lit.lmState, shellBaked: this.lit.shellBaked, bgBaked: this.lit.bgBaked },
      /** Light pass 35e: the per-state floor-line atlas drawn inside the line rect (null: floor atlas there). */
      floorLine: this.lit.floorLineBound ? { ...this.lit.floorLineBound } : null,
      /** Background-layer bake check (Lighting.verifyBackground) and the placements drawn with the bg atlas. */
      bgBake: this.lit.bgBake ? { ...this.lit.bgBake, placements: this.background?.baked ?? null } : null,
      keyLight: k.visible
        ? { on: true, source: this.lit.keySource, dirToLight: k.position.clone().sub(k.target.position).normalize().toArray().map((x) => +x.toFixed(4)), irradiance: this.lit.uKeyE.value.toArray().map((x) => +x.toFixed(5)), shadowMap: k.shadow.mapSize.x, boxHalfM: k.shadow.camera.right }
        : { on: false },
      gtao: this.settings.gtao,
      /** Bake 17: the active state's line probes drawn (1) or the coarse grid only (0). */
      lineProbes: this.lit.uLineProbes.value,
      loadStage: this.loadStage,
    };
  }

  private savedBackground: THREE.Color | null = null;
  private savedFog: unknown = null;
  private bakedOnly = false;

  /**
   * Test hook (scorer/ui/check_photo.ts fixed points): `bakedOnly` shows what the Blender baked
   * preview shows (light_pass.py preview_baked): the static shell with its decoded lightmaps,
   * the rest of the environment with the probes; machinery, units, men, dressing, haze, lamp
   * lights, key light, flash and GTAO off. false restores the normal view.
   */
  lightTest(o: { bakedOnly: boolean; white?: boolean; rectIds?: boolean; bakedL?: boolean; atlasUV?: boolean; preview?: boolean; bakedAO?: boolean; texUV?: boolean; albedo?: boolean }): void {
    this.lit.uDebugWhite.value = o.white ? 1 : 0;
    // Debug outputs (lit.ts rectDebugOutput), drawn unmapped: rect codes or the decoded baked light;
    // texUV (6) and albedo (7): slot-texture UV and final albedo (light pass 7d diagnosis).
    this.lit.uDebugRect.value = o.rectIds ? 1 : o.bakedL ? 2 : o.atlasUV ? 3 : o.bakedAO ? 5 : o.texUV ? 6 : o.albedo ? 7 : o.preview ? 4 : 0;
    this.post.setRaw(!!(o.rectIds || o.bakedL || o.atlasUV || o.bakedAO || o.texUV || o.albedo));
    if (this.post.frozen) this.post.remeasure();
    if (o.bakedOnly === this.bakedOnly) return;
    this.bakedOnly = o.bakedOnly;
    for (const k of ["mach", "flow", "crowd", "dbg"] as const) this.roots[k].visible = !o.bakedOnly && (k !== "dbg" || !this.photoOn);
    this.dressing?.setVisible(!o.bakedOnly);
    this.background?.setVisible(this.bgOn && !o.bakedOnly);
    if (o.bakedOnly) {
      this.savedFog = this.scene.fogNode;
      this.scene.fogNode = null;
    } else this.scene.fogNode = this.savedFog as typeof this.scene.fogNode;
    this.lit.setDebugBakedOnly(o.bakedOnly);
    this.post.setAO(!o.bakedOnly && this.settings.gtao && !World.diagNoGtao);
    if (this.post.frozen) this.post.remeasure();
  }

  /**
   * Test hook: for world points, the screen position (fractions, y from the top), whether the
   * point is the first visible surface along its pixel's ray (within 3 cm), and that surface's
   * material name. `pick` instead casts rays at screen fractions and returns the hit points.
   */
  lightPoints(o: { points?: [number, number, number][]; pick?: [number, number][] }): { screen?: [number, number]; visible?: boolean; point?: [number, number, number]; material: string | null; distance: number | null; instAtlasUV?: [number, number] | null }[] {
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    const roots = [this.roots.env, this.roots.mach, this.roots.flow, this.roots.crowd].filter((r) => r.visible);
    const shown = (ob: THREE.Object3D | null): boolean => {
      for (let x = ob; x; x = x.parent) if (!x.visible) return false;
      return true;
    };
    const first = (ndc: THREE.Vector2) => {
      this.raycaster.setFromCamera(ndc, cam);
      const hits = this.raycaster.intersectObjects(roots, true).filter((h) => shown(h.object) && !(h.object as THREE.Mesh).userData?.pick && (h.object as THREE.Mesh).material && !((h.object as THREE.Mesh).material as THREE.Material).transparent);
      return hits[0] ?? null;
    };
    const name = (h: THREE.Intersection) => {
      const m = (h.object as THREE.Mesh).material as THREE.Material | THREE.Material[];
      return (Array.isArray(m) ? m[h.face?.materialIndex ?? 0] : m)?.name ?? null;
    };
    if (o.pick) {
      return o.pick.map(([fx, fy]) => {
        const h = first(new THREE.Vector2(fx * 2 - 1, 1 - fy * 2));
        return h ? { point: [h.point.x, h.point.y, h.point.z] as [number, number, number], material: name(h), distance: h.distance } : { material: null, distance: null };
      });
    }
    return (o.points ?? []).map((p) => {
      const v = new THREE.Vector3(...p).project(cam);
      const screen: [number, number] = [(v.x + 1) / 2, (1 - v.y) / 2];
      const h = first(new THREE.Vector2(v.x, v.y));
      const d = cam.position.distanceTo(new THREE.Vector3(...p));
      // Instance-atlas UV of the hit (TEXCOORD_1 x lightmapST.xy + .zw), for the CPU decode check.
      let instAtlasUV: [number, number] | null = null;
      const st = h && h.instanceId !== undefined ? ((h.object as THREE.Mesh).geometry.getAttribute("lightmapST") as THREE.BufferAttribute | undefined) : undefined;
      const uv1 = (h as unknown as { uv1?: THREE.Vector2 } | null)?.uv1;
      if (h && st && uv1) {
        const i = h.instanceId!;
        instAtlasUV = [uv1.x * st.getX(i) + st.getZ(i), uv1.y * st.getY(i) + st.getW(i)];
      }
      return { screen, visible: !!h && Math.abs(h.distance - d) < 0.03, material: h ? name(h) : null, distance: h ? h.distance : null, instAtlasUV };
    });
  }

  /**
   * Test hook (scorer/ui/rect_debug.ts): for a grid of screen fractions, the instanced env
   * surface a CPU ray hits and two instance-atlas rects for it, as top-left texels (x, y):
   * `attr`, the lightmapST the runtime holds for that drawn instance (what the GPU should
   * sample), and `bake`, the rect the bake wrote for the same object, found independently of
   * the runtime's ordering: the instance of expandEnvInstances() whose transform equals the
   * drawn one, looked up in the lightmap JSON by its instance key (lightmap.ts).
   */
  rectProbe(o: { grid: [number, number] }): { screen: [number, number]; asset: string | null; lod: number | null; attr: [number, number] | null; bake: [number, number] | null; bakeIndex: number | null; matchErr: number | null }[] {
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    const [W, H] = LIGHTMAP_META.atlases.inst.px;
    const roots = [this.roots.env].filter((r) => r.visible);
    const out: ReturnType<World["rectProbe"]> = [];
    const m = new THREE.Matrix4();
    this.rectRef ??= envInstanceMatrices();
    for (let j = 0; j < o.grid[1]; j++)
      for (let i = 0; i < o.grid[0]; i++) {
        const f: [number, number] = [(i + 0.5) / o.grid[0], (j + 0.5) / o.grid[1]];
        this.raycaster.setFromCamera(new THREE.Vector2(f[0] * 2 - 1, 1 - f[1] * 2), cam);
        const h = this.raycaster.intersectObjects(roots, true).find((x) => {
          for (let p: THREE.Object3D | null = x.object; p; p = p.parent) if (!p.visible) return false;
          return true;
        });
        const rec = { screen: f, asset: null, lod: null, attr: null, bake: null, bakeIndex: null, matchErr: null } as ReturnType<World["rectProbe"]>[number];
        out.push(rec);
        const mesh = h?.object as THREE.InstancedMesh | undefined;
        const st = mesh?.geometry.getAttribute("lightmapST") as THREE.BufferAttribute | undefined;
        if (!h || h.instanceId === undefined || !st) continue;
        const nm = /^env\.(.+)@lod(\d)\|/.exec(mesh!.name);
        if (!nm) continue;
        rec.asset = nm[1];
        rec.lod = Number(nm[2]);
        rec.attr = [Math.round(st.getZ(h.instanceId) * W), Math.round(st.getW(h.instanceId) * H)];
        (mesh!.userData.instances as AssetInstances).matrixAt(h.instanceId, m);
        const list = this.rectRef[rec.asset] ?? [];
        let best = -1;
        let bestErr = Infinity;
        list.forEach((mm, k) => {
          let e = 0;
          for (let q = 0; q < 16; q++) e = Math.max(e, Math.abs(mm.elements[q] - m.elements[q]));
          if (e < bestErr) {
            bestErr = e;
            best = k;
          }
        });
        const stB = LIGHTMAP_META.instances[rec.asset]?.lightmapST[best];
        if (best >= 0 && stB) {
          rec.bakeIndex = best;
          rec.matchErr = +bestErr.toExponential(2);
          rec.bake = [Math.round(stB[2] * W), Math.round(stB[3] * H)];
        }
      }
    return out;
  }
  private rectRef: Record<string, THREE.Matrix4[]> | null = null;

  /**
   * Test hook (scorer/ui/check_photo.ts): a fixed exposure instead of the key, grain on or off,
   * and optionally a uniform field of one scene-linear colour (every root hidden, the background
   * set to it) so reference pixels can be compared with photo1914ref.ts. field null restores.
   */
  private printMediumSet = false;

  /** Test hook (check:photo): a fixed exposure and a uniform field; the print stage is off while it runs (the curve test describes the curve before it). */
  photoTest(o: { exposure: number; grain: boolean; field?: [number, number, number] | null }): void {
    this.post.fixedExposure = o.exposure;
    this.post.printOn.value = o.exposure > 0 || o.field ? 0 : 1;
    this.post.grainOn.value = o.grain ? 1 : 0;
    if (o.field) {
      this.savedBackground ??= (this.scene.background as THREE.Color).clone();
      for (const g of Object.values(this.roots)) g.visible = g === this.roots.light;
      this.scene.background = new THREE.Color().setRGB(o.field[0], o.field[1], o.field[2], THREE.LinearSRGBColorSpace);
    } else if (o.field === null && this.savedBackground) {
      for (const g of Object.values(this.roots)) g.visible = g !== this.roots.dbg || !this.photoOn;
      this.scene.background = this.savedBackground;
      this.savedBackground = null;
    }
  }

  /**
   * Diagnosis only (`?diag=perf`, scorer/ui/perf_passes.ts): switches one GPU cost off or back on
   * to measure it by difference. Never used by the visitor app or a scored run.
   */
  diag(o: { lamps?: boolean; key?: boolean; gtaoScale?: number; gtaoSamples?: number; gtaoRadius?: number; gtao?: boolean; shadow?: boolean; haze?: boolean; crowd?: boolean; crowdNear?: boolean; bg?: boolean; env?: boolean; mach?: boolean; flow?: boolean; flashScale?: number; flashUp?: number | null; flashHeight?: number | null; flashFore?: number | null; flashSide?: number | null; flashCutoff?: number | null; flashSoft?: number | null; flashCharge?: number | null; hazeScale?: number | null; glassView?: boolean; glassScale?: number; lampGlobeScale?: number; specLm?: number; specProbe?: number; floorLineDebug?: number; floorLineW?: number; specOcc?: number; lineOcc?: number; lineDir?: number; lineDirMin?: number; lineDirMode?: number; shClamp?: number; farLod2M?: number; farMaxM?: number; farThinFromM?: number; farThinKeep?: number; occluders?: boolean; occSelf?: number; occStatic?: boolean; occTopM?: number; occNoShell?: boolean; flashNoShadow?: boolean; flashNoClear?: boolean; shellNoShadow?: boolean; occMen?: boolean; envLod?: number | null; floorRefl?: number; glassStraight?: number; openSet?: number; openVal?: number }): void {
    if (o.envLod !== undefined) this.diagEnvLod = o.envLod;
    // Far-dressing bands (D027 item 5): a value <= 0 removes the override.
    const far = (k: "lod2M" | "maxM" | "thinFromM" | "thinKeep", v: number | undefined) => {
      if (v === undefined) return;
      if (v > 0) this.farDiag[k] = v;
      else delete this.farDiag[k];
    };
    far("lod2M", o.farLod2M);
    far("maxM", o.farMaxM);
    far("thinFromM", o.farThinFromM);
    far("thinKeep", o.farThinKeep);
    // Lighting diagnosis (archived: archive/plate_fits/tools/light_zone_variants.ts, D223): flash strength multiplier and height above the lens.
    if (o.flashScale !== undefined) this.lit.diagFlash.scale = o.flashScale;
    if (o.flashUp !== undefined) this.lit.diagFlash.up = o.flashUp;
    if (o.flashSide !== undefined) this.lit.diagFlash.side = o.flashSide;
    if (o.flashHeight !== undefined) this.lit.diagFlash.height = o.flashHeight;
    if (o.flashFore !== undefined) this.lit.diagFlash.fore = o.flashFore;
    if (o.flashCutoff !== undefined) this.lit.diagFlash.cutoff = o.flashCutoff;
    if (o.flashSoft !== undefined) this.lit.diagFlash.soft = o.flashSoft;
    if (o.flashCharge !== undefined) this.lit.diagFlash.charge = o.flashCharge;
    if (o.flashNoShadow !== undefined) this.lit.diagFlash.noShadow = o.flashNoShadow;
    if (o.flashNoClear !== undefined) this.lit.diagFlash.noClear = o.flashNoClear;
    // Haze density multiplier of matched renders (light pass 7d fit); null = shop_se.json haze.perCamera.
    if (o.hazeScale !== undefined) this.lit.diagHazeScale = o.hazeScale;
    // Frame cost of the glass view (light pass 7b): geometry-driven far-side light, or the open-sky constant.
    if (o.glassView !== undefined) this.lit.setGlassView(o.glassView);
    // Zone split (light pass 11, archived: archive/plate_fits/tools/light_zone_split.ts, D223): glazing and lamp-globe radiance multipliers.
    if (o.glassScale !== undefined) this.lit.uDiagGlass.value = o.glassScale;
    if (o.lampGlobeScale !== undefined) this.lit.uDiagLampGlobe.value = o.lampGlobeScale;
    if (o.floorLineDebug !== undefined) this.lit.uDiagFloorLine.value = o.floorLineDebug; // light pass 35e
    if (o.floorLineW !== undefined) this.lit.uFloorLine.value = o.floorLineW; // light pass 35e (diagnosis: forced weight)
    if (o.specLm !== undefined) this.lit.uDiagSpecLm.value = o.specLm; // light pass 21 floor terms (needs ?floorterms=1)
    if (o.specProbe !== undefined) this.lit.uDiagSpecProbe.value = o.specProbe; // light pass 42: probe-lit specular (needs ?floorterms=1)
    if (o.glassStraight !== undefined) this.lit.uGlassStraight.value = o.glassStraight; // light pass 38: sawtooth glass straight share
    if (o.floorRefl !== undefined) this.lit.uDiagFloorRefl.value = o.floorRefl; // light pass 38: floor reflection table weight
    if (o.specOcc !== undefined) this.lit.uDiagSpecOcc.value = o.specOcc; // light pass 31: specular occlusion weight (needs ?floorterms=1)
    if (o.lineOcc !== undefined) this.lit.uDiagLineOcc.value = o.lineOcc; // light pass 41: line reflection occlusion weight (needs ?floorterms=1)
    if (o.openSet !== undefined) this.lit.uDiagOpenSet.value = o.openSet; // light pass 44: floor table fade forced (needs ?floorterms=1)
    if (o.openVal !== undefined) this.lit.uDiagOpenVal.value = o.openVal; // light pass 44
    if (o.lineDir !== undefined) this.lit.uDiagLineDir.value = o.lineDir; // light pass 42 (needs ?floorterms=1)
    if (o.lineDirMin !== undefined) this.lit.uDiagLineDirMin.value = o.lineDirMin; // light pass 42 (needs ?floorterms=1)
    if (o.lineDirMode !== undefined) this.lit.uDiagLineDirMode.value = o.lineDirMode; // light pass 42 (needs ?floorterms=1)
    if (o.shClamp !== undefined) this.lit.uDiagSHClamp.value = o.shClamp; // light pass 32: mark where the SH clamp acts (needs ?floorterms=1)
    if (o.gtao !== undefined) this.post.setAO(o.gtao && this.settings.gtao);
    if (o.gtaoScale !== undefined || o.gtaoSamples !== undefined || o.gtaoRadius !== undefined) this.post.diagAO(o.gtaoScale, o.gtaoSamples, o.gtaoRadius);
    if (o.shadow !== undefined) {
      this.renderer.shadowMap.enabled = o.shadow && this.settings.keyShadowM > 0;
      this.lit.key.castShadow = o.shadow;
    }
    if (o.haze !== undefined) {
      this.diagHaze ??= this.scene.fogNode;
      this.scene.fogNode = o.haze ? this.diagHaze : null;
    }
    if (o.lamps !== undefined) this.lit.lampLights.forEach((l, i) => (l.visible = o.lamps! && i < Lighting.lampCount(this.tier)));
    if (o.key !== undefined) this.lit.key.visible = o.key && this.settings.keyShadowM > 0;
    if (o.crowd !== undefined) this.roots.crowd.visible = o.crowd;
    if (o.occluders !== undefined) this.occDiagOff = !o.occluders;
    if (o.occSelf !== undefined) this.lit.uOccSelfMode.value = o.occSelf;
    if (o.shellNoShadow !== undefined) this.shellNoShadowDiag = o.shellNoShadow;
    if (o.occMen !== undefined) this.occMenOff = !o.occMen;
    if (o.occStatic !== undefined) this.occStaticOff = !o.occStatic;
    if (o.occTopM !== undefined) this.occTopM = o.occTopM;
    if (o.occNoShell !== undefined) this.occNoShell = o.occNoShell;
    if (o.crowdNear !== undefined) this.crowd.maxNear = o.crowdNear ? this.settings.nearWorkers : 0;
    if (o.bg !== undefined) this.background?.setVisible(o.bg && this.bgOn);
    if (o.env !== undefined) this.roots.env.visible = o.env;
    if (o.mach !== undefined) this.roots.mach.visible = o.mach;
    if (o.flow !== undefined) this.roots.flow.visible = o.flow;
  }
  private diagHaze: THREE.Scene["fogNode"] | undefined;
  /** Diagnosis overrides of the far-dressing bands (perf_passes.ts toggles farLod2M, farThinFromM, ...). */
  /** Light pass 35c diagnosis: one LOD level for every environment and static set (null = the tier's bands). */
  private diagEnvLod: number | null = null;
  private farDiag: { lod2M?: number; maxM?: number; thinFromM?: number; thinKeep?: number } = {};
  private farBandsCache: { key: string; bands: LodBands } | null = null;

  /** Bands of the far.* dressing: the tier's `lod` with its farDress overrides and the diagnosis overrides. */
  farDressingBands(): LodBands {
    const o = { ...(this.settings.farDress ?? {}), ...this.farDiag };
    const key = `${JSON.stringify(this.settings.lod)}|${JSON.stringify(o)}`;
    if (this.farBandsCache?.key !== key) {
      const b: LodBands = { ...this.settings.lod };
      if (o.lod2M !== undefined) b.lod2M = o.lod2M;
      if (o.maxM !== undefined) b.maxM = o.maxM;
      if (o.thinFromM !== undefined && o.thinFromM < b.maxM) {
        b.thinFromM = o.thinFromM;
        b.thinKeep = o.thinKeep ?? 0.5;
      }
      this.farBandsCache = { key, bands: b };
    }
    return this.farBandsCache.bands;
  }

  render(): void {
    const info = this.renderer.info as unknown as { render: { drawCalls?: number; calls?: number; triangles: number } };
    this.rig.camera.updateMatrixWorld();
    prof.time("lit", () => this.lit.update(this.rig.camera));
    // Flash: matched-camera renders (that photograph's flash) and the visitor's photo mode (the
    // matched camera's flash, or shop_se.json flash.perCamera.photoMode / flash.default for a
    // free camera, if present); never in the colour view.
    this.lit.setFlash({ matched: this.flashFor, photo: this.photoOn, view: this.matchedId }, this.rig.camera);
    // Light pass 15: the photo mode exposes a frame with flash by the dose chain (photo1914.params.json exposure.flash).
    this.post.flashE = this.photoOn ? this.lit.flashSubjectE : 0;
    // Bake 17: the shell (floor) material was at WebGPU's 16-texture limit, so light pass 14 took
    // its shadow maps away while the flash shadow was drawn. The probe grids now take two texture
    // bindings instead of six (lit.ts makePackedProbeTexture), and the floor receives the flash
    // shadow; shellNoShadow stays false unless diag({ shellNoShadow }) asks for the old behaviour.
    const fsOn = this.lit.flashShadow.visible && this.shellNoShadowDiag;
    if (fsOn !== this.shellNoShadow) {
      this.shellNoShadow = fsOn;
      for (const m of this.env?.shell ?? []) (m as THREE.Mesh).receiveShadow = !fsOn;
    }
    this.lit.setPhotoHaze(this.flashFor);
    this.lit.uExposure.value = this.post.exposure.value;
    // light pass 22: colour exposure keyed on incident light at the camera (lit.update set tmpV);
    // John R materials pass: within the light set's adaptation range (rangeLimit).
    this.post.meter = this.lit.exposureMeterAt(this.lit.tmpV);
    // Print stage of the 1914 mode: the medium of the matched camera's photograph, else the default.
    // Light pass 8: and that photograph's page black and exposure key (photo1914.params.json).
    const camId = this.matchedId ?? this.flashFor ?? null;
    const photoFile = MATCHED_CAMERAS[camId ?? ""]?.photoFile;
    const pf = `${camId && MATCHED_CAMERAS[camId] ? camId : ""}|${photoFile ?? ""}`;
    if (pf !== this.post.photoFor || !this.printMediumSet) {
      this.post.setPhoto(camId && MATCHED_CAMERAS[camId] ? camId : null, photoFile, MATCHED_CAMERAS[camId ?? ""]?.photoFrameW_px ?? null);
      this.printMediumSet = true;
    }
    this.renderCount++;
    if (this.built && this.builtAtRender < 0) this.builtAtRender = this.renderCount;
    this.preShowActive(); // opens the first-view gate once pre-show has ended (deadline included)
    const unwarm = this.drawWarm();
    const r0 = performance.now();
    const p0 = this.pipelineCount();
    prof.time("render", () => this.post.render(this.lastDt));
    if (unwarm) {
      unwarm();
      this.warmCost(performance.now() - r0, this.pipelineCount() - p0);
      prof.add("warm.frame", 1);
    }
    this.retireAfterDraw();
    // fe-load-race: count the frames drawn since the gate opened; the body files start after the
    // first of them plus FIRST_VIEW_SETTLE_FRAMES.
    if (this.firstViewGateOpen && this.framesSinceGate <= World.FIRST_VIEW_SETTLE_FRAMES) {
      this.framesSinceGate++;
      if (this.framesSinceGate > World.FIRST_VIEW_SETTLE_FRAMES) for (const f of this.shownWaiters.splice(0)) f();
    }
    this.stats.drawCalls = info.render.drawCalls ?? info.render.calls ?? 0;
    this.stats.triangles = info.render.triangles;
  }

  /**
   * Triangles submitted by the camera pass, counted from the scene graph: visible meshes whose
   * bounds meet the camera frustum (three's own culling for plain meshes; instanced sets count
   * all their drawn instances). renderer.info.render.triangles also counts the shadow-map pass,
   * which renders the casters once more from the sun; the difference is that pass.
   */
  cameraPassTriangles(): { triangles: number; drawCalls: number; castersTriangles: number } {
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    this.projView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView, cam.coordinateSystem);
    let tris = 0;
    let calls = 0;
    let casters = 0;
    const walk = (o: THREE.Object3D) => {
      if (!o.visible) return;
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material && (m.material as THREE.Material).visible !== false) {
        const g = m.geometry;
        let per = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
        const im = o as THREE.InstancedMesh;
        if (im.isInstancedMesh) per *= im.count;
        let inView = true;
        if (o.frustumCulled && !im.isInstancedMesh) {
          if (!g.boundingSphere) g.computeBoundingSphere();
          sphTmp.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld);
          inView = this.frustum.intersectsSphere(sphTmp);
        }
        if (per > 0 && inView) {
          tris += per;
          calls++;
        }
        if (per > 0 && o.castShadow) casters += per;
      }
      for (const c of o.children) walk(c);
    };
    walk(this.scene);
    return { triangles: Math.round(tris), drawCalls: calls, castersTriangles: Math.round(casters) };
  }

  /** Camera-pass draw calls and triangles grouped by set name (debugging the budgets). */
  drawList(): Record<string, { calls: number; triangles: number }> {
    const out: Record<string, { calls: number; triangles: number }> = {};
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    this.projView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView, cam.coordinateSystem);
    const walk = (o: THREE.Object3D) => {
      if (!o.visible) return;
      const m = o as THREE.InstancedMesh;
      if (m.isMesh && m.material && (m.material as THREE.Material).visible !== false) {
        const g = m.geometry;
        let per = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
        if (m.isInstancedMesh) per *= m.count;
        let inView = true;
        if (o.frustumCulled && !m.isInstancedMesh) {
          if (!g.boundingSphere) g.computeBoundingSphere();
          sphTmp.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld);
          inView = this.frustum.intersectsSphere(sphTmp);
        }
        if (per > 0 && inView) {
          const k = o.name.split("|")[0] || o.parent?.name || "?";
          const e = (out[k] ??= { calls: 0, triangles: 0 });
          e.calls++;
          e.triangles += Math.round(per);
        }
      }
      for (const c of o.children) walk(c);
    };
    walk(this.scene);
    return out;
  }

  /** Read-only summary for tests: drawn instance counts, a sample unit position, line geometry. */
  sceneInfo(): {
    units: number; workers: number; chainDogs: number; stock: number; unitIds: number[]; workerIds: string[]; unitPositions: [number, number, number][];
    unitStages: Record<string, number>; transports: { id: string; start: V3; dir: V3; side: V3; lengthM: number; gaugeM: number }[];
    fromLayoutFile: boolean; estimates: string[]; gaps: string[]; built: boolean; stationAlong: Record<string, number>; trianglesBySet: Record<string, number>; assetErrors: string[]; envInstances: number; envStateSets: { name: string; tag: "A" | "B"; size: number; enabled: boolean; drawn: number }[]; props: number; sprocketAngles: number[];
    geometryVersion: number; added: LineGeometry["added"]; stations: number; crowd: Crowd["stats"]; workerDiscs: { visible: boolean; instances: number }; spacing: { moved: number; maxShiftM: number; unresolved: number }; bindingMismatches: string[];
    placements: World["placements"];
    cameraPass: { triangles: number; drawCalls: number; castersTriangles: number };
    materials: { bound: Record<string, string>; unbound: string[]; clampedAlbedo: string[] };
    loadStage: "structure" | "streaming" | "complete";
    /** Load-time warm-up (pumpWarm, drawWarm): frames, objects drawn, ms, slowest warm-up render, objects still queued. */
    warm: { frames: number; objects: number; ms: number; maxRenderMs: number; queued: number; buildCap: { built: number; skipped: number; forced: number; maxBuildMs: number } | null; preShow: { ms: number; timedOut: boolean; objects: number; roomWaitMs: number }; room: { drawn: boolean; missing: string[] }; gate: { kinds: string[]; openedMs: number | null }; standIns: { assets: number; sets: number; meshes: number; disposed: boolean } | null };
    dressing: { state: "A" | "B"; instances: Record<string, number>; farInstances: number; farBands: LodBands; drawn: Record<string, number> } | null;
    /** Background layer (D014): on/off, state, placements per state tag, instances drawn per set, men drawn. */
    background: { visible: boolean; state: "A" | "B"; instances: Record<string, number>; drawn: Record<string, number>; men: number; menPending: number } | null;
    unboundStocks: { asset: string; drawn: string; why: string }[];
    stocks: ReturnType<World["stockInfo"]>;
    /** D021: units being loaded or unloaded this frame and where each is drawn (stock, hands, line, rack). */
    carried: { unit: number; worker: string; kind: string; where: string; clip: string; t: number; hand: "near" | "far" | "none" | null; drawn: number }[];
  } {
    const pos: [number, number, number][] = [];
    const ids: number[] = [];
    for (const [id, v] of this.unitPos) {
      ids.push(id);
      pos.push([+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)]);
    }
    const stages: Record<string, number> = {};
    for (const [k, s] of Object.entries(this.stageSets)) if (s.count) stages[k] = s.count;
    // D021: a unit in a hand is drawn at its stage by the crowd (prop joint), not by a stage set.
    for (const [k, n] of Object.entries(this.carriedInHands)) stages[k] = (stages[k] ?? 0) + n;
    const angles: number[] = [];
    for (const a of this.animated) for (const s of a.spins) {
      tmpM.copy(s.base).invert().multiply(s.mesh.matrix);
      if (s.inPivot) tmpM.multiply(tmpM2.copy(s.inPivot).invert());
      tmpQ.setFromRotationMatrix(tmpM);
      angles.push(+(2 * Math.acos(Math.min(1, Math.abs(tmpQ.w)))).toFixed(4));
    }
    return {
      units: ids.length, workers: this.pickBodies.count, chainDogs: this.chain?.count ?? 0, stock: this.stock?.count ?? 0,
      unitIds: ids, unitPositions: pos, unitStages: stages, workerIds: [...this.workerIds],
      transports: Object.values(this.geom?.transports ?? {}).map((t) => ({ id: t.id, start: t.start, dir: t.dir, side: t.side, lengthM: t.lengthM, gaugeM: t.gaugeM })),
      fromLayoutFile: this.geom?.fromLayoutFile ?? false, estimates: this.geom?.estimates ?? [], gaps: [...this.gaps], assetErrors: [...this.assetErrors],
      stationAlong: Object.fromEntries(Object.values(this.geom?.stations ?? {}).map((s) => [s.id, +s.along.toFixed(4)])),
      trianglesBySet: Object.fromEntries(
        [...(this.env?.sets ?? []), ...(this.dressing?.sets.map((d) => d.set) ?? []), ...(this.background?.sets.map((b) => b.set) ?? []), ...this.staticSets, ...Object.values(this.stageSets), ...Object.values(this.stockParts), ...(this.rackSets ?? []), ...(this.stock ? [this.stock] : []), ...(this.chain ? [this.chain] : [])]
          .map((x) => [x.name, Math.round(x.triangles())] as [string, number]).filter(([, n]) => n > 0).sort((p, q) => q[1] - p[1]),
      ),
      built: this.built, envInstances: this.env?.instances ?? 0,
      envStateSets: (this.env?.stateSets ?? []).map((s) => ({ name: s.set.name, tag: s.tag, size: s.set.size, enabled: s.set.enabled, drawn: s.set.enabled ? s.set.drawn : 0 })),
      props: this.geom?.props.length ?? 0, sprocketAngles: angles,
      geometryVersion: this.geom?.geometryVersion ?? 0, added: this.geom?.added ?? [], stations: Object.keys(this.geom?.stations ?? {}).length,
      crowd: this.crowd.stats, workerDiscs: { visible: this.discs.mesh.visible, instances: this.discs.count }, spacing: { ...this.spacing }, placements: this.placements.map((x) => ({ ...x })), bindingMismatches: this.bindingMismatches(), cameraPass: this.cameraPassTriangles(),
      materials: { bound: { ...this.lit.report.bound }, unbound: [...this.lit.report.unbound], clampedAlbedo: [...CLAMPED_ALBEDO] },
      loadStage: this.loadStage,
      warm: { ...this.warmStats, queued: this.warmQueue.length, buildCap: this.defer ? { ...this.defer.stats } : null, preShow: { ...this.preShowStats }, room: { drawn: this.roomDrawn(), missing: this.roomMissing() }, gate: { kinds: [...World.firstViewGate], openedMs: this.gateOpenedMs }, standIns: this.standInStats ? { ...this.standInStats } : null },
      dressing: this.dressing
        ? { state: this.dressState, instances: { ...this.dressing.instances }, farInstances: this.dressing.farInstances, farBands: { ...this.farDressingBands() }, drawn: Object.fromEntries(this.dressing.sets.map((d) => [`${d.tag}:${d.set.asset.id}`, d.set.enabled ? d.set.drawn : 0])) }
        : null,
      background: this.background
        ? { visible: this.background.visible, state: this.background.state, instances: { ...this.background.instances }, drawn: Object.fromEntries(this.background.sets.map((b) => [`${b.tag}:${b.set.asset.id}`, b.set.enabled ? b.set.drawn : 0])), men: this.crowd.stats.background, menPending: this.crowd.stats.backgroundPending }
        : null,
      // Stocks the layout shows but the sim does not expose (sim/params/magneto_stocks.json is
      // not loaded by the sim today): drawn as a fixed picture, listed here and in gaps.
      unboundStocks: this.unboundStocks(),
      stocks: this.stockInfo(),
      // drawn: how many times the unit is drawn this frame (1 expected): on the stock, line or rack
      // (where it is not "hands"), plus in the hand as the crowd drew it (Crowd.stats.carryDrawn).
      carried: [...this.carried].map(([unit, c]) => {
        const hand = this.crowd.stats.carryDrawn[c.worker];
        return { unit, worker: c.worker, kind: c.kind, where: c.where, clip: c.clip, t: +c.t.toFixed(3), hand: hand ?? null, drawn: (c.where === "hands" ? 0 : 1) + (hand === "near" || hand === "far" ? 1 : 0) };
      }),
    };
  }

  /** Stocks the layout shows that no sim buffer stands behind (drawn as the authored picture). */
  private unboundStocks(): { asset: string; drawn: string; why: string }[] {
    const out: { asset: string; drawn: string; why: string }[] = [];
    const b = this.stockBind;
    if (!b) return out;
    const unbound = b.troughs.filter((t) => !t.buffers.length);
    if (unbound.length) out.push({ asset: unbound[0].asset, drawn: "full", why: `${unbound.length} trough(s) with no station-stock buffer in the sim (${unbound.map((t) => t.prop).join(", ")})` });
    if (b.boards.props.length && !b.boards.buffer) out.push({ asset: b.boards.asset ?? "boards", drawn: "full", why: "no magnet-tray buffer in the sim" });
    if (b.boards.props.length && b.boards.buffer) out.push({ asset: b.boards.asset ?? "boards", drawn: "from the tray stock", why: `all ${b.boards.props.length} boards show the one tray buffer ${b.boards.buffer} (each board = 1/${b.boards.props.length} of its capacity); the boards at other stations have no buffer of their own` });
    if (this.geom?.props.some((p) => p.asset === RACK_ASSET) && !b.racks.buffer) out.push({ asset: RACK_ASSET, drawn: "empty", why: "no line-exit buffer in the sim" });
    if (b.unplaced.length) out.push({ asset: "trough", drawn: "not drawn", why: `station stocks with no trough prop: ${b.unplaced.join(", ")}` });
    return out;
  }

  /** Stock binding as drawn (tests): trough fills, boards shown, units on the racks. */
  stockInfo(): { troughs: { prop: string; buffers: string[]; xz: [number, number] | null }[]; boards: { props: string[]; buffer: string | null }; racks: { props: string[]; buffer: string | null }; drawn: Record<string, number>; rackUnits: number } | null {
    const b = this.stockBind;
    if (!b) return null;
    return {
      troughs: b.troughs.map((t) => {
        const m = this.propMatrix[t.prop];
        return { prop: t.prop, buffers: [...t.buffers], xz: m ? ([+m.elements[12].toFixed(3), +m.elements[14].toFixed(3)] as [number, number]) : null };
      }), boards: { props: [...b.boards.props], buffer: b.boards.buffer }, racks: { props: [...b.racks.props], buffer: b.racks.buffer },
      drawn: Object.fromEntries(Object.entries(this.stockParts).map(([k, sp]) => [k, sp.drawn])),
      rackUnits: (this.rackSets?.[0].count ?? 0) + (this.rackSets?.[1].count ?? 0),
    };
  }

  get lastViewTime(): number {
    return this.lastView ? this.lastView.t : -1;
  }

  assetStatus(): string {
    return MANIFEST.length ? `${MANIFEST.length} manifest entries` : "no assets/manifest.json: proxy geometry";
  }
}

const pickMat = new THREE.MeshBasicNodeMaterial({ color: 0xff00ff });
pickMat.visible = false;

/** Render sidecars and tools/flash_lamp.ts: the flash lamp placement, plain numbers (mm precision). */
function flashLampInfo(f: NonNullable<Lighting["flashLamp"]>) {
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const pl = (p: { side: number; fore: number; up: number }) => ({ side: r3(p.side), fore: r3(p.fore), up: r3(p.up) });
  const hit = (h: { d: number; name: string; instance: number }) => ({ d: Number.isFinite(h.d) ? r3(h.d) : null, name: h.name, instance: h.instance });
  return {
    world: f.world.map(r3), nominalWorld: f.nominalWorld.map(r3), nominal: pl(f.nominal), placed: pl(f.placed),
    clearanceNominal: hit(f.dNominal), clearancePlaced: hit(f.dPlaced), moved: f.moved, blocked: f.blocked, candidates: f.candidates, triangles: f.triangles, ms: Math.round(f.ms * 10) / 10,
  };
}

/** Peak darkening of the contact shadow under a man (estimate, see makeWorkerMeshes). */
const CONTACT_SHADOW_STRENGTH = 0.55;

/**
 * Material for debug overlays whose colour must reach the screen unchanged: unlit, no haze,
 * colour set per frame through trueColour() against the post pass's exposure.
 */
function trueColourMaterial(hex: number, opacity = 1): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ color: hex, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  m.fog = false;
  m.userData.displayHex = hex;
  return m;
}

/** Scene-linear colour that the colour mapping shows as the sRGB colour `src` at this exposure. */
function trueColour(src: THREE.Color, exposure: number, out: THREE.Color): THREE.Color {
  // THREE.Color holds linear values (ColorManagement): those are the display-linear targets.
  return out.setRGB(sceneLinearForDisplay(src.r, exposure), sceneLinearForDisplay(src.g, exposure), sceneLinearForDisplay(src.b, exposure), THREE.LinearSRGBColorSpace);
}
const tcTmp = new THREE.Color();

const HEAT_STOPS = [new THREE.Color(0x2c7bb6), new THREE.Color(0xffffbf), new THREE.Color(0xd7191c)];
export function heatColour(x: number | undefined): THREE.Color {
  if (x === undefined || !Number.isFinite(x)) return new THREE.Color(0x777777);
  const v = Math.max(0, Math.min(1, x));
  return v < 0.5 ? HEAT_STOPS[0].clone().lerp(HEAT_STOPS[1], v * 2) : HEAT_STOPS[1].clone().lerp(HEAT_STOPS[2], (v - 0.5) * 2);
}
