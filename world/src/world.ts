// The 3D world as a view of the simulation (world_scene.md §1, §5, §7). Scene root children in
// the interface order: env, mach, flow, crowd, fx, light, dbg. Everything the simulation
// models is drawn from the sim's view() frame plus interpolation between event times; nothing
// moves without a sim state behind it. Proxy geometry (boxes, cylinders, capsules sized from the
// parameters) stands in for assets until assets/manifest.json provides them.

import * as THREE from "three/webgpu";
import type { Layout, UnitView, ViewState, WorkerView } from "../../sim/src/index";
import { CameraRig, EYE_HEIGHT, type Waypoint } from "./camera";
import { pointAlong, type LineGeometry, type StationGeom, type TransportGeom, type V3 } from "./binding/geometry";
import { loadInstanceSource, MANIFEST } from "./binding/assets_local";
import { tierSettings, type Tier, type TierSettings } from "./renderer";

export type HeatKind = "off" | "utilisation" | "blocked" | "starved";
export type PickKind = "station" | "worker" | "unit" | "transport" | "buffer";

export interface FrameInput {
  view: ViewState | null;
  /** Simulated time being displayed (ms): view.t plus the extrapolation allowed by §7. */
  t: number;
  speed: number;
  running: boolean;
  dt: number; // wall seconds since the last frame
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

class Instances {
  mesh: THREE.InstancedMesh;
  count = 0;
  constructor(private readonly geometry: THREE.BufferGeometry, private readonly material: THREE.Material, private cap: number, private readonly parent: THREE.Object3D, name: string, castShadow = true) {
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
const tmpC = new THREE.Color();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3(1, 1, 1);
const tmpP = new THREE.Vector3();

function mat(color: number, rough = 0.8, metal = 0): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.color = new THREE.Color(color);
  m.roughness = rough;
  m.metalness = metal;
  return m;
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
  stats = { drawCalls: 0, triangles: 0 };
  private sun: THREE.DirectionalLight;
  private units!: Instances;
  private magnets!: Instances;
  private stock!: Instances;
  private bodies!: Instances;
  private heads!: Instances;
  private arms!: Instances;
  private discs!: Instances;
  private links!: Instances;
  private workerIds: string[] = [];
  private unitIds: number[] = [];
  private heatMeshes: Record<string, THREE.Mesh> = {};
  private selMarker: THREE.Mesh;
  private labelsEl: HTMLDivElement;
  private labelEls: Record<string, HTMLDivElement> = {};
  private animClock = 0;
  private lastView: ViewState | null = null;
  private pickables: THREE.Object3D[] = [];
  private readonly raycaster = new THREE.Raycaster();

  constructor(private readonly renderer: THREE.WebGPURenderer, canvas: HTMLCanvasElement) {
    this.roots = {} as World["roots"];
    for (const k of ["env", "mach", "flow", "crowd", "fx", "light", "dbg"] as const) {
      const g = new THREE.Group();
      g.name = k;
      this.scene.add(g);
      this.roots[k] = g;
    }
    this.scene.background = new THREE.Color(0xbfb8a8);
    this.scene.fog = new THREE.Fog(0xbfb8a8, 40, 160);
    this.rig = new CameraRig(canvas, window.innerWidth / Math.max(1, window.innerHeight));

    const hemi = new THREE.HemisphereLight(0xf4efe4, 0x5c5246, 1.6);
    hemi.name = "light.sky";
    this.roots.light.add(hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
    this.sun.name = "light.sun";
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0005;
    this.roots.light.add(this.sun, this.sun.target);

    this.selMarker = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 32), new THREE.MeshBasicNodeMaterial({ color: 0xffd54f }));
    this.selMarker.rotation.x = -Math.PI / 2;
    this.selMarker.name = "dbg.selection";
    this.selMarker.visible = false;
    this.roots.dbg.add(this.selMarker);

    this.labelsEl = document.createElement("div");
    this.labelsEl.className = "world-labels";
    document.body.appendChild(this.labelsEl);
    this.makeEntityMeshes();
  }

  private makeEntityMeshes(): void {
    const capsule = new THREE.CapsuleGeometry(0.19, 1.0, 4, 10);
    capsule.translate(0, 0.69, 0);
    const head = new THREE.SphereGeometry(0.11, 12, 8);
    head.translate(0, 1.6, 0);
    const arms = new THREE.BoxGeometry(0.46, 0.08, 0.55);
    arms.translate(0, 0, -0.27);
    const disc = new THREE.CircleGeometry(0.32, 20);
    disc.rotateX(-Math.PI / 2);
    this.bodies = new Instances(capsule, mat(0xffffff, 0.9), 64, this.roots.crowd, "crowd.bodies");
    this.bodies.mesh.userData.pick = "worker";
    this.heads = new Instances(head, mat(0xc89f7c, 0.7), 64, this.roots.crowd, "crowd.heads");
    this.arms = new Instances(arms, mat(0xffffff, 0.9), 64, this.roots.crowd, "crowd.arms");
    this.discs = new Instances(disc, new THREE.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), 64, this.roots.dbg, "dbg.worker_state", false);
  }

  /** (Re)builds line-bound geometry for a scenario: proxies first, assets replace them when present. */
  async setGeometry(geom: LineGeometry, layout: Layout): Promise<void> {
    this.geom = geom;
    this.layout = layout;
    for (const k of ["env", "mach", "flow", "dbg"] as const) {
      for (const c of [...this.roots[k].children]) {
        if (c === this.selMarker || c === this.discs?.mesh) continue;
        this.roots[k].remove(c);
      }
    }
    this.units?.dispose();
    this.magnets?.dispose();
    this.stock?.dispose();
    this.links?.dispose();
    this.pickables = [];
    this.heatMeshes = {};
    this.labelsEl.innerHTML = "";
    this.labelEls = {};
    this.rig.colliders = [];

    this.buildEnv(geom);
    const r = geom.unitDiameterM / 2;
    const unitGeo = new THREE.CylinderGeometry(r, r, geom.unitThicknessM, 28);
    unitGeo.translate(0, geom.unitThicknessM / 2, 0);
    const unitSrc = (await loadInstanceSource("part.flywheel.magnets16", this.assetErrors)) ?? (await loadInstanceSource("part.flywheel.bare", this.assetErrors));
    this.units = new Instances(unitSrc?.geometry ?? unitGeo, unitSrc?.material ?? mat(0xffffff, 0.45, 0.6), 64, this.roots.flow, "flow.units");
    this.units.mesh.userData.pick = "unit";
    const ring = new THREE.TorusGeometry(r * 0.72, r * 0.09, 6, 24);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, geom.unitThicknessM + r * 0.05, 0);
    this.magnets = new Instances(ring, mat(0x2a2522, 0.6, 0.3), 64, this.roots.flow, "flow.magnets");
    this.stock = new Instances(unitGeo, mat(0x5b5b5b, 0.5, 0.6), 64, this.roots.flow, "flow.stock");
    const link = new THREE.BoxGeometry(0.06, 0.03, 0.05);
    this.links = new Instances(link, mat(0x1d1d1d, 0.5, 0.8), 64, this.roots.mach, "mach.chain_dogs", false);

    for (const t of Object.values(geom.transports)) this.buildTransport(t, layout);
    for (const s of Object.values(geom.stations)) this.buildStation(s);
    for (const b of Object.values(geom.buffers)) {
      const t = geom.transports[b.transport];
      const p = pointAlong(t, b.along, 0, 0);
      const box = new THREE.Mesh(new THREE.BoxGeometry(b.kind === "parts" ? 0.9 : 0.4, b.kind === "parts" ? 1.0 : 0.2, b.kind === "parts" ? 0.9 : 0.4), pickMat);
      box.position.set(p[0], b.kind === "parts" ? 0.5 : t.railHeightM + 0.1, p[2]);
      box.name = `${b.id}_pick`;
      box.userData = { pick: "buffer", id: b.id };
      this.roots.dbg.add(box);
      this.pickables.push(box);
      if (b.kind === "parts") {
        const bin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.95), mat(0x6d5a43, 0.9));
        bin.position.set(p[0], 0.06, p[2]);
        bin.name = `prop.bin.${b.id}`;
        bin.receiveShadow = true;
        this.roots.mach.add(bin);
      }
    }
    this.setupCamera(geom);
    this.applyTier(this.tier);
  }

  private buildEnv(geom: LineGeometry): void {
    const [x0, z0] = geom.bay.min;
    const [x1, z1] = geom.bay.max;
    const w = x1 - x0;
    const d = z1 - z0;
    const H = 4.3; // wall height to the sawtooth springing: placeholder estimate (not in the sources read so far)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w + 30, d + 30), mat(0x6e675c, 0.95));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    floor.receiveShadow = true;
    floor.name = "env.floor.proxy";
    this.roots.env.add(floor);
    const wallM = mat(0x8a6f5a, 0.95);
    const glass = new THREE.MeshBasicNodeMaterial({ color: 0xf2efe6 });
    const walls: [number, number, number, number][] = [
      [x0 + w / 2, z0, w, 0.25], [x0 + w / 2, z1, w, 0.25], [x0, z0 + d / 2, 0.25, d], [x1, z0 + d / 2, 0.25, d],
    ];
    for (const [cx, cz, sx, sz] of walls) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(sx, H, sz), wallM);
      wall.position.set(cx, H / 2, cz);
      wall.receiveShadow = true;
      wall.name = "env.wall.proxy";
      this.roots.env.add(wall);
      const win = new THREE.Mesh(new THREE.BoxGeometry(Math.max(sx * 0.92, 0.27), 1.6, Math.max(sz * 0.92, 0.27)), glass);
      win.position.set(cx, 2.4, cz);
      win.name = "env.window.proxy";
      this.roots.env.add(win);
    }
    // Sawtooth roof proxies (the bay is a one-storey sawtooth bay, architecture.md §3); pitch and height are placeholders.
    const roofM = mat(0x9a948a, 0.9);
    roofM.side = THREE.DoubleSide;
    const teeth = Math.max(2, Math.round(w / 6.1));
    for (let i = 0; i < teeth; i++) {
      const tooth = new THREE.Mesh(new THREE.PlaneGeometry(w / teeth, d), roofM);
      tooth.rotation.set(-Math.PI / 2, -0.4, 0);
      tooth.position.set(x0 + (i + 0.5) * (w / teeth), H + 1.0, (z0 + z1) / 2);
      tooth.name = "env.roof.proxy";
      this.roots.env.add(tooth);
    }
    this.rig.bounds = { min: [x0 - 12, z0 - 12], max: [x1 + 12, z1 + 12] };
    this.sun.position.set(geom.centre[0] + 25, 40, geom.centre[2] + 18);
    this.sun.target.position.set(geom.centre[0], 0, geom.centre[2]);
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 120;
    sc.updateProjectionMatrix();
  }

  private buildTransport(t: TransportGeom, layout: Layout): void {
    const L = t.lengthM;
    const yaw = Math.atan2(-t.dir[2], t.dir[0]);
    const railM = mat(0x2d2d2d, 0.55, 0.7);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(L, 0.04, 0.05), railM);
      const p = pointAlong(t, L / 2, (s * t.gaugeM) / 2, t.railHeightM - 0.02);
      rail.position.set(p[0], p[1], p[2]);
      rail.rotation.y = yaw;
      rail.castShadow = true;
      rail.name = `mach.line.rail.proxy`;
      this.roots.mach.add(rail);
    }
    const legs = Math.max(2, Math.round(L / 1.68) + 1); // pipe-leg spacing 5.5 ft (magneto.A.line.pipe_leg_spacing, estimate)
    const legM = mat(0x3a3a3a, 0.6, 0.6);
    for (let i = 0; i < legs; i++) {
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, t.railHeightM, 8), legM);
        const p = pointAlong(t, (i * L) / (legs - 1), (s * t.gaugeM) / 2, t.railHeightM / 2);
        leg.position.set(p[0], p[1], p[2]);
        leg.castShadow = true;
        leg.name = "mach.line.leg.proxy";
        this.roots.mach.add(leg);
      }
    }
    // Parts troughs under the near rail (magneto.A.parts.bin_layout, estimate): one long proxy.
    const trough = new THREE.Mesh(new THREE.BoxGeometry(L * 0.95, 0.12, 0.25), mat(0x55493b, 0.9, 0.2));
    const tp = pointAlong(t, L / 2, t.gaugeM / 2 + 0.15, t.railHeightM * 0.55);
    trough.position.set(tp[0], tp[1], tp[2]);
    trough.rotation.y = yaw;
    trough.name = "prop.parts_trough.proxy";
    this.roots.mach.add(trough);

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
    if (t.kind === "paced_chain") {
      const drive = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mat(0x34312c, 0.6, 0.5));
      const dp = pointAlong(t, L + 0.5, 0, t.railHeightM - 0.3);
      drive.position.set(dp[0], dp[1], dp[2]);
      drive.name = "mach.magneto.chain_drive.proxy";
      drive.castShadow = true;
      this.roots.mach.add(drive);
    }
    void layout;
  }

  private buildStation(s: StationGeom): void {
    const t = this.geom!.transports[s.transport];
    const len = s.zone ? s.zone.endM - s.zone.startM : 0.5;
    const lateral = s.sideSign * (t.gaugeM / 2 + s.standOffM);
    const p = pointAlong(t, s.along, lateral / 2, 0.9);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(len, 0.45), 1.8, Math.abs(lateral) + 0.4), pickMat);
    pick.position.set(p[0], p[1], p[2]);
    pick.rotation.y = Math.atan2(-t.dir[2], t.dir[0]);
    pick.name = `${s.id}_pick`;
    pick.userData = { pick: "station", id: s.id };
    this.roots.dbg.add(pick);
    this.pickables.push(pick);
    const hp = pointAlong(t, s.along, lateral * 0.6, 0.012);
    const heat = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(len, 0.45) * 0.95, Math.abs(lateral) + 0.8), new THREE.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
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
    const c = geom.centre;
    const first = Object.values(geom.transports)[0];
    const lc = first ? pointAlong(first, first.lengthM / 2, 0, 0) : c;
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

  applyTier(tier: Tier): void {
    this.tier = tier;
    this.settings = tierSettings(tier);
    this.renderer.setPixelRatio(this.settings.pixelRatio);
    this.renderer.shadowMap.enabled = this.settings.shadows;
    this.sun.castShadow = this.settings.shadows;
    this.sun.shadow.mapSize.set(this.settings.shadowMapSize, this.settings.shadowMapSize);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      (this.sun.shadow as unknown as { map: unknown }).map = null;
    }
    this.arms.mesh.visible = this.settings.workerDetail === "full";
    this.heads.mesh.visible = true;
  }

  resize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.rig.camera.aspect = w / Math.max(1, h);
    this.rig.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- per frame

  update(f: FrameInput): void {
    const g = this.geom;
    if (!g) return;
    if (f.running) this.animClock += f.dt; // decorative motion stops when paused (§1)
    const v = f.view;
    this.lastView = v;
    const mode = motionMode(f.speed);
    const T = mode === "pose" || !v ? (v ? v.t : 0) : f.t;
    this.updateUnits(v, T, mode);
    this.updateWorkers(v, T, mode);
    this.updateStock(v);
    this.updateChain(v, T, mode);
    this.updateHeat();
    this.updateSelection();
  }

  private unitAlong(u: UnitView, T: number, v: ViewState, mode: string): { t: TransportGeom; along: number; up: number; stage: number } | null {
    const g = this.geom!;
    const p = u.place;
    if (p.kind === "transport") {
      const t = g.transports[p.transport];
      if (!t) return null;
      const tv = v.transports.find((x) => x.id === p.transport);
      let along = p.distanceM;
      if (mode !== "pose" && tv?.running && tv.speedMps) along = Math.min(t.lengthM, along + tv.speedMps * Math.max(0, (T - v.t) / 1000));
      const zones = this.layout!.stations.filter((s) => s.transport === p.transport && s.zone);
      const done = zones.filter((s) => s.zone!.endM <= along).length;
      const stage = zones.length ? Math.max(0, done - u.incompleteOps) / zones.length : 0;
      return { t, along, up: 0, stage };
    }
    if (p.kind === "station") {
      const s = g.stations[p.station];
      if (!s) return null;
      const t = g.transports[s.transport];
      const ls = this.layout!.stations.find((x) => x.id === p.station);
      const n = this.layout!.transports.find((x) => x.id === s.transport)?.stations.length ?? 1;
      const stage = ls && ls.ordinal >= 0 ? (ls.ordinal + (p.state === "done" || p.motion ? 1 : 0)) / n : 1;
      let along = s.along;
      if (p.motion && mode !== "pose") {
        const to = p.motion.to === "exit" ? t.lengthM : g.stations[p.motion.to]?.along ?? g.buffers[p.motion.to]?.along ?? s.along;
        const span = Math.max(1, p.motion.endT - p.motion.startT);
        const x = Math.max(0, Math.min(1, (T - p.motion.startT) / span));
        along = s.along + (to - s.along) * x;
      }
      return { t, along, up: 0, stage };
    }
    const b = g.buffers[p.buffer];
    if (!b) return null;
    const t = g.transports[b.transport];
    const lb = this.layout!.buffers.find((x) => x.id === p.buffer);
    const a = lb?.between ? this.layout!.stations.find((s) => s.id === lb.between![0]) : null;
    const n = this.layout!.transports.find((x) => x.id === b.transport)?.stations.length ?? 1;
    return { t, along: b.along - p.index * 0.05, up: p.index * this.geom!.unitThicknessM, stage: a ? (a.ordinal + 1) / n : 0 };
  }

  private updateUnits(v: ViewState | null, T: number, mode: string): void {
    this.units.begin();
    this.magnets.begin();
    this.unitIds = [];
    if (v) {
      const bare = new THREE.Color(0x9a9a9a);
      const done = new THREE.Color(0xc9a25a);
      for (const u of v.units) {
        const a = this.unitAlong(u, T, v, mode);
        if (!a) continue;
        const p = pointAlong(a.t, a.along, 0, a.t.railHeightM + a.up);
        tmpP.set(p[0], p[1], p[2]);
        tmpM.compose(tmpP, tmpQ.identity(), tmpS.set(1, 1, 1));
        tmpC.copy(bare).lerp(done, a.stage);
        this.units.push(tmpM, tmpC);
        this.unitIds.push(u.id);
        if (a.stage > 0) {
          const k = 0.35 + 0.65 * a.stage;
          tmpM.compose(tmpP, tmpQ.identity(), tmpS.set(k, 1, k));
          this.magnets.push(tmpM);
        }
      }
    }
    this.units.end();
    this.magnets.end();
  }

  private workerPos(w: WorkerView, i: number, v: ViewState, T: number, mode: string): { p: V3; yaw: number } | null {
    const g = this.geom!;
    if (!w.station) return null;
    const s = g.stations[w.station];
    if (!s) return null;
    const t = g.transports[s.transport];
    const lateral = s.sideSign * (t.gaugeM / 2 + s.standOffM);
    let along = s.along;
    const sv = v.stations.find((x) => x.id === w.station);
    const k = sv ? sv.workers.indexOf(w.id) : 0;
    const nMen = sv ? sv.workers.length : 1;
    along += (k - (nMen - 1) / 2) * 0.55;
    if (w.unit !== null && (s.zone || w.following)) {
      const u = v.units.find((x) => x.id === w.unit);
      if (u) {
        const a = this.unitAlong(u, T, v, mode);
        if (a && a.t === t) along = a.along + (k - (nMen - 1) / 2) * 0.55;
      }
    }
    const p = pointAlong(t, along, lateral, 0);
    // Face the line: forward (-Z local) points from the man towards the rail.
    const fx = -t.side[0] * s.sideSign;
    const fz = -t.side[2] * s.sideSign;
    void i;
    return { p, yaw: Math.atan2(-fx, -fz) };
  }

  private updateWorkers(v: ViewState | null, T: number, mode: "clip" | "pooled" | "pose"): void {
    this.bodies.begin();
    this.heads.begin();
    this.arms.begin();
    this.discs.begin();
    this.workerIds = [];
    if (v) {
      v.workers.forEach((w, i) => {
        const pos = this.workerPos(w, i, v, T, mode);
        if (!pos) return;
        const h = hash(w.id);
        const busy = w.state === "working";
        let armPitch = -1.25; // arms down
        let lean = 0;
        if (busy) {
          if (mode === "pose") armPitch = -0.25;
          else if (mode === "pooled") armPitch = -0.35 + 0.22 * Math.sin(this.animClock * 7.5 + (h % 628) / 100);
          else if (w.op) {
            // Per-operation clip proxy: a reach-and-turn cycle time-warped to the sampled duration.
            const dur = Math.max(1, w.op.endT - w.op.startT);
            const x = Math.max(0, Math.min(1, (T - w.op.startT) / dur));
            const cycles = Math.max(1, Math.round(dur / 2500));
            armPitch = -0.4 + 0.3 * Math.sin(x * cycles * Math.PI * 2);
          }
          lean = 0.12;
        } else if (w.state === "blocked" || w.state === "waiting_part") armPitch = -0.9;
        tmpP.set(pos.p[0], 0, pos.p[2]);
        tmpQ.setFromEuler(tmpE.set(lean, pos.yaw, 0, "YXZ"));
        tmpM.compose(tmpP, tmpQ, tmpS.set(1, 0.94 + ((h >> 4) % 13) / 100, 1));
        this.bodies.push(tmpM, tmpC.setHex(CLOTH[h % CLOTH.length]));
        this.workerIds.push(w.id);
        this.heads.push(tmpM);
        const shoulder = new THREE.Vector3(0, 1.36, -0.05).applyQuaternion(tmpQ).add(tmpP);
        tmpQ.setFromEuler(tmpE.set(armPitch, pos.yaw, 0, "YXZ"));
        tmpM.compose(shoulder, tmpQ, tmpS.set(1, 1, 1));
        this.arms.push(tmpM, tmpC.setHex(CLOTH[h % CLOTH.length]).multiplyScalar(0.85));
        tmpM.compose(tmpP.set(pos.p[0], 0.01, pos.p[2]), tmpQ.identity(), tmpS.set(1, 1, 1));
        this.discs.push(tmpM, tmpC.setHex(WORKER_STATE_COLOUR[w.state] ?? 0xffffff));
      });
    }
    this.bodies.end();
    this.heads.end();
    this.arms.end();
    this.discs.end();
  }

  private updateStock(v: ViewState | null): void {
    this.stock.begin();
    if (v && this.geom) {
      for (const b of v.buffers) {
        if (b.kind !== "parts") continue;
        const bg = this.geom.buffers[b.id];
        if (!bg) continue;
        const t = this.geom.transports[bg.transport];
        const n = Math.min(b.level, 80);
        const r = this.geom.unitDiameterM / 2;
        for (let i = 0; i < n; i++) {
          const col = Math.floor(i / 10);
          const row = i % 10;
          const p = pointAlong(t, bg.along + ((col % 2) - 0.5) * r * 1.05, (Math.floor(col / 2) - 0.5) * r * 2.1, 0.12 + row * this.geom.unitThicknessM);
          tmpM.compose(tmpP.set(p[0], p[1], p[2]), tmpQ.identity(), tmpS.set(1, 1, 1));
          this.stock.push(tmpM);
        }
      }
    }
    this.stock.end();
  }

  private updateChain(v: ViewState | null, T: number, mode: string): void {
    this.links.begin();
    if (v && this.geom && this.settings.maxChainLinks > 0) {
      for (const tv of v.transports) {
        if (tv.kind !== "paced_chain" || tv.odometerM === null) continue;
        const t = this.geom.transports[tv.id];
        const lt = this.layout!.transports.find((x) => x.id === tv.id);
        if (!t || !lt?.pitchM) continue;
        let odo = tv.odometerM;
        if (mode !== "pose" && tv.running && tv.speedMps) odo += tv.speedMps * Math.max(0, (T - v.t) / 1000);
        const n = Math.min(this.settings.maxChainLinks, Math.floor(t.lengthM / lt.pitchM));
        const phase = odo % lt.pitchM;
        for (let i = 0; i < n; i++) {
          const along = i * lt.pitchM + phase;
          if (along > t.lengthM) continue;
          const p = pointAlong(t, along, 0, t.railHeightM - 0.035);
          tmpM.compose(tmpP.set(p[0], p[1], p[2]), tmpQ.identity(), tmpS.set(1, 1, 1));
          this.links.push(tmpM);
        }
      }
    }
    this.links.end();
  }

  private updateHeat(): void {
    for (const [id, m] of Object.entries(this.heatMeshes)) {
      m.visible = this.heat !== "off";
      if (!m.visible) continue;
      const x = this.heatValues[id];
      (m.material as THREE.MeshBasicNodeMaterial).color.copy(heatColour(x));
    }
  }

  private updateSelection(): void {
    const s = this.selection;
    let p: THREE.Vector3 | null = null;
    if (s && this.geom) {
      if (s.kind === "station" && this.geom.stations[s.id]) {
        const st = this.geom.stations[s.id];
        const t = this.geom.transports[st.transport];
        p = new THREE.Vector3(...pointAlong(t, st.along, st.sideSign * (t.gaugeM / 2 + st.standOffM), 0.03));
      } else if (s.kind === "worker") {
        const i = this.workerIds.indexOf(s.id);
        if (i >= 0) {
          this.bodies.mesh.getMatrixAt(i, tmpM);
          p = new THREE.Vector3().setFromMatrixPosition(tmpM).setY(0.03);
        }
      } else if (s.kind === "unit") {
        const i = this.unitIds.indexOf(Number(s.id));
        if (i >= 0) {
          this.units.mesh.getMatrixAt(i, tmpM);
          p = new THREE.Vector3().setFromMatrixPosition(tmpM).add(new THREE.Vector3(0, 0.1, 0));
        }
      } else if (s.kind === "buffer" && this.geom.buffers[s.id]) {
        const b = this.geom.buffers[s.id];
        p = new THREE.Vector3(...pointAlong(this.geom.transports[b.transport], b.along, 0, 0.03));
      } else if (s.kind === "transport" && this.geom.transports[s.id]) {
        const t = this.geom.transports[s.id];
        p = new THREE.Vector3(...pointAlong(t, 0, 0, 0.03));
      }
    }
    this.selMarker.visible = !!p;
    if (p) this.selMarker.position.copy(p);
  }

  /** Positions station labels over the canvas (overlays.labels). */
  updateLabels(width: number, height: number): void {
    this.labelsEl.style.display = this.labelsOn ? "block" : "none";
    if (!this.labelsOn || !this.geom) return;
    const v = new THREE.Vector3();
    for (const [id, el] of Object.entries(this.labelEls)) {
      const s = this.geom.stations[id];
      const t = this.geom.transports[s.transport];
      v.set(...pointAlong(t, s.along, s.sideSign * (t.gaugeM / 2 + s.standOffM), 2.0)).project(this.rig.camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      el.style.display = vis ? "block" : "none";
      if (vis) el.style.transform = `translate(${((v.x + 1) / 2) * width}px, ${((1 - v.y) / 2) * height}px) translate(-50%, -100%)`;
    }
  }

  /** Nearest pickable under a screen point (the `_pick` proxies and the instanced workers and units). */
  pick(x: number, y: number, width: number, height: number): { kind: PickKind; id: string } | null {
    const ndc = new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.rig.camera);
    this.bodies.mesh.computeBoundingSphere();
    this.units.mesh.computeBoundingSphere();
    const hits = this.raycaster.intersectObjects([this.bodies.mesh, this.units.mesh, ...this.pickables], false);
    for (const h of hits) {
      const o = h.object;
      if (o === this.bodies.mesh && h.instanceId !== undefined) return { kind: "worker", id: this.workerIds[h.instanceId] };
      if (o === this.units.mesh && h.instanceId !== undefined) return { kind: "unit", id: String(this.unitIds[h.instanceId]) };
      if (o.userData.pick) return { kind: o.userData.pick as PickKind, id: o.userData.id as string };
    }
    return null;
  }

  /** Screen position of an entity (used by the test script to click real pixels). */
  screenOf(kind: PickKind, id: string, width: number, height: number): [number, number] | null {
    let p: THREE.Vector3 | null = null;
    if (kind === "station" && this.geom?.stations[id]) {
      const s = this.geom.stations[id];
      const t = this.geom.transports[s.transport];
      p = new THREE.Vector3(...pointAlong(t, s.along, (s.sideSign * (t.gaugeM / 2 + s.standOffM)) / 2, 0.9));
    } else if (kind === "worker") {
      const i = this.workerIds.indexOf(id);
      if (i < 0) return null;
      this.bodies.mesh.getMatrixAt(i, tmpM);
      p = new THREE.Vector3().setFromMatrixPosition(tmpM).setY(1.0);
    }
    if (!p) return null;
    p.project(this.rig.camera);
    if (p.z > 1) return null;
    return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
  }

  render(): void {
    const info = this.renderer.info as unknown as { render: { drawCalls?: number; calls?: number; triangles: number } };
    this.renderer.render(this.scene, this.rig.camera);
    this.stats.drawCalls = info.render.drawCalls ?? info.render.calls ?? 0;
    this.stats.triangles = info.render.triangles;
  }

  /** Read-only summary for tests: drawn instance counts, a sample unit position, line geometry. */
  sceneInfo(): { units: number; workers: number; chainDogs: number; stock: number; unitIds: number[]; workerIds: string[]; unitPositions: [number, number, number][]; transports: { id: string; start: V3; dir: V3; side: V3; lengthM: number; gaugeM: number }[]; fromLayoutFile: boolean; estimates: string[] } {
    const pos: [number, number, number][] = [];
    for (let i = 0; i < this.units.count; i++) {
      this.units.mesh.getMatrixAt(i, tmpM);
      const v = new THREE.Vector3().setFromMatrixPosition(tmpM);
      pos.push([+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)]);
    }
    return {
      units: this.units.count, workers: this.bodies.count, chainDogs: this.links.count, stock: this.stock.count,
      unitIds: [...this.unitIds], unitPositions: pos, workerIds: [...this.workerIds],
      transports: Object.values(this.geom?.transports ?? {}).map((t) => ({ id: t.id, start: t.start, dir: t.dir, side: t.side, lengthM: t.lengthM, gaugeM: t.gaugeM })),
      fromLayoutFile: this.geom?.fromLayoutFile ?? false, estimates: this.geom?.estimates ?? [],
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

const HEAT_STOPS = [new THREE.Color(0x2c7bb6), new THREE.Color(0xffffbf), new THREE.Color(0xd7191c)];
export function heatColour(x: number | undefined): THREE.Color {
  if (x === undefined || !Number.isFinite(x)) return new THREE.Color(0x777777);
  const v = Math.max(0, Math.min(1, x));
  return v < 0.5 ? HEAT_STOPS[0].clone().lerp(HEAT_STOPS[1], v * 2) : HEAT_STOPS[1].clone().lerp(HEAT_STOPS[2], (v - 0.5) * 2);
}
