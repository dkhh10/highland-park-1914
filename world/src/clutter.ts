// Machinery pass mach-clutter (D215 ruling 2 item 2; docs/qa/ceiling_test.md: "tidy, sparse benches and regular
// repetition", about 20-30 % of the matched frames). A seeded dressing layer of small props: bench and shelf loads,
// floor clutter at bench ends and post-side clutter round the columns, placed irregularly from the rules in
// world/layout/clutter_se.json. Pure, no three.js and no DOM: the runtime (background.ts loadLate, through
// clutterLayer.ts) and the node tools and tests (world/tools/clutter_report.ts, world/test/clutter.test.ts) call the
// same expandClutter() with the same inputs, so every consumer sees one placement.
//
// Why a layer of its own and not more placements in background_se.json or dressing_se.json: those two files and the
// env expansion are hashed into the bake's layout digest (world/src/lit/layoutDigest.ts). One added placement there
// stales every bake part (all or nothing, D204 ruling 3). This layer is in no bake scene and no digest: it is lit by
// the probes like the background's props without a lightmap rect (totes, hand trucks), with the GTAO and contact
// shadows of the runtime. Nothing here moves or hides anything the simulation or a sourced layout fixes; the layer
// only adds props in free space, and it refuses space near men, cameras and the magneto line (see keepOut).
//
// Frame: plant feet (world_scene.md §2), rotZ degrees counter-clockwise from above, as world/src/instances.ts.
// Asset frame -> plant: glTF (x, y up, z) -> plant (X = x, Y = -z, Z = y).

export type ClutterState = "A" | "B" | "AB";

type Src = { source: string; reason?: string; locator?: string };

export interface ClutterKind {
  id: string;
  asset: string;
  /** Uniform scale (a nail keg from the parts barrel). Default 1. */
  scale?: number;
  /** Pose before the turn about Z: a tilt about the asset's local X (deg; -90 stands a lying piston on its crown). */
  tiltXDeg?: number;
  /** Lean of the posed prop about a random horizontal axis, uniform 0..max (deg). */
  leanMaxDeg?: number;
  /** "free": any turn; "axis": the zone's axis (0 or 180) plus yawJitterDeg; "square": 0/90/180/270 plus jitter. */
  yaw: "free" | "axis" | "square";
  yawJitterDeg?: number;
  /** Albedo multiplier range (clean to oily); a share `darkShare` takes `darkTone` (oil-blackened). */
  tone: [number, number];
  darkShare?: number;
  darkTone?: [number, number];
  /** Stack of n (weights of 1, 2, 3, ...), each level offset and turned a little. */
  stack?: { weights: number[]; jitterFt: number; yawJitterDeg: number };
  /** Casts a key-light shadow (false for bench-top smalls: background.ts BG_NO_SHADOW_ASSETS reasoning). */
  shadow: boolean;
  /** Hangs from its origin (a rag over an edge): no lift, its box reaches below the surface. */
  hang?: boolean;
  /** Departments whose benches may carry this kind (zone.dept must be one of them); "any" for general shop stock and tools. */
  depts: string[];
  src: Src;
}

export type ZoneSurface = "top" | "shelf" | "ends" | "edge" | "post";

export interface ClutterZone {
  id: string;
  state: ClutterState;
  /** Anchors: placements by id (background_se.json or dressing_se.json), or every env column inside `within`. */
  on: { ids?: string[]; envAsset?: string; within?: { X: [number, number]; Y: [number, number] } };
  surface: ZoneSurface;
  /** Surface height (ft) for "top" and "shelf". */
  z?: number;
  /** Inset of the usable rect from the anchor's footprint (ft, along local X and Y). */
  inset?: [number, number];
  /** "edge": which edges of the anchor's footprint (local +Y = n, -Y = s, +X = e, -X = w). Default n and s. */
  edges?: ("n" | "s" | "e" | "w")[];
  /** "ends": depth of the floor strip beyond each short end, and its gap from the end (ft). */
  endStrip?: { gap: number; depth: number };
  /** "post": ring round the column centre (ft). */
  ring?: [number, number];
  /** "post": the prop's origin is the anchor's (a hook strap round the column); the anchor is not an obstacle. */
  onAnchor?: boolean;
  /** Highest top on this surface (ft): under a bench top for its low shelf. Default keepOut.maxTopFt. */
  maxTopFt?: number;
  /** Props per anchor, uniform integer in [lo, hi]. */
  count: [number, number];
  /** Kind weights. */
  mix: Record<string, number>;
  /** The department of the anchor's work (mach-clutter fix 3, D219): only kinds of that department or "any". */
  dept: string;
  photo?: string[];
  src: Src;
}

export interface ClutterRules {
  schema: "clutter/0.1";
  seed: number;
  /** Space no floor prop may take (plant ft), each with its reason. */
  keepOut: {
    cameraFt: number;
    manFt: number;
    rects: { id: string; X: [number, number]; Y: [number, number]; src: Src }[];
    /** Highest top of any prop (ft): under the flash lamp's lowest place less its clearance (lit/flashClear.ts). */
    maxTopFt: number;
    /** Gap kept between props and from obstacles (ft). */
    marginFt: number;
    /** Assets whose bounding box is an open frame, not a solid (a pipe lattice over a bay): not obstacles. */
    openFrames: string[];
    src: Src;
  };
  kinds: ClutterKind[];
  zones: ClutterZone[];
}

/** A placed obstacle or anchor: plant position, turn, and its footprint in its own frame [x0, x1, y0, y1] (ft). */
export interface Placed {
  id: string;
  asset: string;
  state: ClutterState;
  X: number;
  Y: number;
  Z: number;
  rotZ: number;
}

export interface Box {
  /** Footprint [x0, x1, y0, y1] in the asset's plant-oriented frame (ft). */
  fp: [number, number, number, number];
  /** Height (ft) above its origin. */
  h: number;
  /** Lowest point (ft) relative to the origin (negative for props that sit on a lip, as rod_parts; positive for hung ones). */
  z0: number;
}

export interface ClutterInputs {
  /** Background and dressing placements (the anchors and the obstacles). */
  placements: Placed[];
  /** Env columns etc.: placements of env assets named by zones (expandEnvInstances), with ids "<asset>#<i>". */
  env: Placed[];
  /** Plan positions of every matched camera and tour waypoint (ft). */
  cameras: { id: string; X: number; Y: number; state: "A" | "B" }[];
  /** Background men as plan segments (the runtime's row jitter included). */
  men: { id: string; a: [number, number]; b: [number, number]; state: ClutterState }[];
  /** Asset box by id (from assets/manifest.json bbox_m); null when unknown. */
  boxOf: (asset: string) => Box | null;
}

export interface ClutterItem {
  id: string;
  kind: string;
  asset: string;
  zone: string;
  state: ClutterState;
  X: number;
  Y: number;
  /** Base height (ft): surface + the pose's lift. */
  Z: number;
  rotZ: number;
  tiltXDeg: number;
  leanDeg: number;
  leanAzDeg: number;
  scale: number;
  tone: [number, number, number];
  shadow: boolean;
}

// ---------------------------------------------------------------------------------------------------------------
// Seeded randomness (FNV-1a key hash, mulberry32 stream): the same in node and the browser.

export function hashKey(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** Places tried per slot before it is left empty. */
const TRIES = 60;
/**
 * A rag on an edge keeps its own size plus 0.25 ft from a man's root segment (estimate): the men stand about 1.2 ft
 * off the bench edge (background_se.json), so a rag between two men or beside one is free, one hung over a man's
 * own place at the edge is not; the vises are obstacles of their own.
 */
const EDGE_MAN_FT = 0.25;
const DEG = Math.PI / 180;
/** Height bands that only touch (a stack's levels, a prop on a shelf under a top) do not collide; 0.005 ft. Was 0.02, which let a
 * flat tool (0.017 ft high) share its place with a rod lying on the same top (mach-clutter fix 2, D219). */
const BAND_TOL = 0.005;

// ---------------------------------------------------------------------------------------------------------------
// Geometry: oriented rectangles in plan.

export interface Rect {
  cx: number;
  cy: number;
  /** Half sizes along the rect's own axes. */
  hx: number;
  hy: number;
  /** Turn (rad). */
  a: number;
}

/** The plan rect of footprint `fp` (own frame) placed at (X, Y) turned rotZ deg. */
export function rectOf(fp: [number, number, number, number], X: number, Y: number, rotZ: number): Rect {
  const a = rotZ * DEG;
  const lx = (fp[0] + fp[1]) / 2, ly = (fp[2] + fp[3]) / 2;
  const c = Math.cos(a), s = Math.sin(a);
  return { cx: X + c * lx - s * ly, cy: Y + s * lx + c * ly, hx: (fp[1] - fp[0]) / 2, hy: (fp[3] - fp[2]) / 2, a };
}

/** Separating-axis test of two rects, each grown by `m`. */
export function overlaps(p: Rect, q: Rect, m = 0): boolean {
  const axes = [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2];
  const dx = q.cx - p.cx, dy = q.cy - p.cy;
  for (const t of axes) {
    const ux = Math.cos(t), uy = Math.sin(t);
    const proj = (r: Rect) => Math.abs(r.hx * (Math.cos(r.a) * ux + Math.sin(r.a) * uy)) + Math.abs(r.hy * (-Math.sin(r.a) * ux + Math.cos(r.a) * uy));
    if (Math.abs(dx * ux + dy * uy) > proj(p) + proj(q) + 2 * m) return false;
  }
  return true;
}

/** Is rect `r` (grown by m) wholly inside the axis rect [x0, x1, y0, y1] of a frame at (X, Y) turned rotZ? */
function insideFrame(r: Rect, X: number, Y: number, rotZ: number, area: [number, number, number, number]): boolean {
  const a = rotZ * DEG, c = Math.cos(a), s = Math.sin(a);
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const px = r.cx + Math.cos(r.a) * r.hx * sx - Math.sin(r.a) * r.hy * sy - X;
    const py = r.cy + Math.sin(r.a) * r.hx * sx + Math.cos(r.a) * r.hy * sy - Y;
    const lx = c * px + s * py, ly = -s * px + c * py;
    if (lx < area[0] - 1e-9 || lx > area[1] + 1e-9 || ly < area[2] - 1e-9 || ly > area[3] + 1e-9) return false;
  }
  return true;
}

/** Plan distance from a point to a segment. */
function segDist(x: number, y: number, a: [number, number], b: [number, number]): number {
  const abx = b[0] - a[0], aby = b[1] - a[1];
  const L2 = abx * abx + aby * aby;
  const u = L2 > 1e-12 ? Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / L2)) : 0;
  return Math.hypot(x - a[0] - u * abx, y - a[1] - u * aby);
}

/** Radius of a rect's circumscribed circle. */
const radiusOf = (r: Rect) => Math.hypot(r.hx, r.hy);

// ---------------------------------------------------------------------------------------------------------------
// Pose: the posed box of a kind (its footprint and height after the tilt about local X, and the lift that puts its
// lowest point on the surface).

export function posedBox(k: ClutterKind, b: Box): { fp: [number, number, number, number]; lift: number; lo: number; hi: number } {
  const s = k.scale ?? 1;
  const t = (k.tiltXDeg ?? 0) * DEG;
  const fp: [number, number, number, number] = [b.fp[0] * s, b.fp[1] * s, b.fp[2] * s, b.fp[3] * s];
  // lo, hi: the posed prop's lowest and highest point above the surface, its lift included
  if (k.hang) return { fp, lift: 0, lo: b.z0 * s, hi: b.h * s };
  // a lean (leanMaxDeg) carries the top sideways by up to hi sin(lean): the footprint grows by that on every side,
  // so a leaning rod cannot reach into its neighbour (mach-clutter fix 2, D219: rod through a piston on the R110 bench)
  const grow = (r: { fp: [number, number, number, number]; lift: number; lo: number; hi: number }) => {
    const g = Math.max(0, r.hi) * Math.sin((k.leanMaxDeg ?? 0) * DEG);
    if (g > 0) r.fp = [r.fp[0] - g, r.fp[1] + g, r.fp[2] - g, r.fp[3] + g];
    return r;
  };
  if (!t) {
    const lift = -Math.min(0, b.z0) * s;
    return grow({ fp, lift, lo: b.z0 * s + lift, hi: b.h * s + lift });
  }
  // rotation about X: Y' = Y cos t - Z sin t, Z' = Y sin t + Z cos t, over the box corners
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const Y of [b.fp[2], b.fp[3]])
    for (const Z of [b.z0, b.h]) {
      const yy = Y * Math.cos(t) - Z * Math.sin(t), zz = Y * Math.sin(t) + Z * Math.cos(t);
      y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); z0 = Math.min(z0, zz); z1 = Math.max(z1, zz);
    }
  return grow({ fp: [b.fp[0] * s, b.fp[1] * s, y0 * s, y1 * s], lift: -z0 * s, lo: 0, hi: (z1 - z0) * s });
}

// ---------------------------------------------------------------------------------------------------------------

export function validateClutter(raw: unknown): string[] {
  const e: string[] = [];
  const r = raw as ClutterRules;
  if (!r || r.schema !== "clutter/0.1") return ["schema must be clutter/0.1"];
  const srcOk = (where: string, s: Src | undefined) => {
    if (!s || !s.source) e.push(`${where}: no src`);
    else if (/^estimate/i.test(s.source) && !s.reason) e.push(`${where}: estimate without reason`);
    else if (!/^estimate/i.test(s.source) && !s.locator) e.push(`${where}: source without locator`);
  };
  srcOk("keepOut", r.keepOut?.src);
  for (const k of r.keepOut?.rects ?? []) srcOk(`keepOut.${k.id}`, k.src);
  const kinds = new Set<string>();
  for (const k of r.kinds ?? []) {
    if (kinds.has(k.id)) e.push(`duplicate kind ${k.id}`);
    kinds.add(k.id);
    srcOk(`kind ${k.id}`, k.src);
    if (!(k.tone[0] > 0 && k.tone[1] <= 1.2 && k.tone[0] <= k.tone[1])) e.push(`kind ${k.id}: bad tone`);
  }
  const byKind = new Map((r.kinds ?? []).map((k) => [k.id, k]));
  for (const k of r.kinds ?? []) if (!Array.isArray(k.depts) || !k.depts.length) e.push(`kind ${k.id}: no depts`);
  const zones = new Set<string>();
  for (const z of r.zones ?? []) {
    if (zones.has(z.id)) e.push(`duplicate zone ${z.id}`);
    zones.add(z.id);
    srcOk(`zone ${z.id}`, z.src);
    if (!["A", "B", "AB"].includes(z.state)) e.push(`zone ${z.id}: bad state ${z.state}`);
    for (const k of Object.keys(z.mix)) if (!kinds.has(k)) e.push(`zone ${z.id}: unknown kind ${k}`);
    if (!z.dept) e.push(`zone ${z.id}: no dept`);
    for (const k of Object.keys(z.mix)) {
      const d = byKind.get(k)?.depts ?? [];
      if (byKind.has(k) && !d.includes("any") && !d.includes(z.dept)) e.push(`zone ${z.id} (${z.dept}): kind ${k} belongs to ${d.join(", ") || "no department"}`);
    }
    if ((z.surface === "top" || z.surface === "shelf") && typeof z.z !== "number") e.push(`zone ${z.id}: no surface height`);
    if (z.count[0] > z.count[1] || z.count[0] < 0) e.push(`zone ${z.id}: bad count`);
  }
  return e;
}

const stateMeets = (a: ClutterState, b: ClutterState) => a === "AB" || b === "AB" || a === b;

function pick(mix: [string, number][], u: number): string {
  const tot = mix.reduce((s, [, w]) => s + w, 0);
  let x = u * tot;
  for (const [k, w] of mix) {
    if (x < w) return k;
    x -= w;
  }
  return mix[mix.length - 1][0];
}

/** Every prop of the layer, deterministic in the rules' seed and the inputs. */
/** Why candidate places were refused, per zone (clutter_report.ts prints it). */
export type ClutterStats = Record<string, Record<string, number>>;

export function expandClutter(rules: ClutterRules, inp: ClutterInputs, stats?: ClutterStats): ClutterItem[] {
  const no = (zone: string, why: string) => {
    if (stats) (stats[zone] ??= {})[why] = (stats[zone][why] ?? 0) + 1;
  };
  const kinds = new Map(rules.kinds.map((k) => [k.id, k]));
  const K = rules.keepOut;
  const m = K.marginFt;
  const out: ClutterItem[] = [];
  // obstacles: every placement with a known box, as a plan rect at its height band
  type Obs = { id: string; r: Rect; z0: number; z1: number; state: ClutterState };
  const obstacles: Obs[] = [];
  const open = new Set(K.openFrames ?? []);
  for (const p of [...inp.placements, ...inp.env]) {
    if (open.has(p.asset)) continue;
    const b = inp.boxOf(p.asset);
    if (!b) continue;
    obstacles.push({ id: p.id, r: rectOf(b.fp, p.X, p.Y, p.rotZ), z0: p.Z + b.z0, z1: p.Z + b.h, state: p.state });
  }
  const placedRects: Obs[] = [];
  const byId = new Map(inp.placements.map((p) => [p.id, p]));

  for (const zone of rules.zones) {
    const mix = Object.entries(zone.mix).filter(([, w]) => w > 0);
    if (!mix.length) continue;
    const anchors: Placed[] = zone.on.ids ? zone.on.ids.map((id) => byId.get(id)).filter((p): p is Placed => !!p) : [];
    if (zone.on.envAsset) {
      const w = zone.on.within;
      for (const p of inp.env) if (p.asset === zone.on.envAsset && (!w || (p.X >= w.X[0] && p.X <= w.X[1] && p.Y >= w.Y[0] && p.Y <= w.Y[1]))) anchors.push(p);
    }
    for (const an of anchors) {
      const ab = inp.boxOf(an.asset);
      if (!ab) continue;
      const R = rng(hashKey(`${rules.seed}|${zone.id}|${an.id}`));
      const n = zone.count[0] + Math.floor(R() * (zone.count[1] - zone.count[0] + 1));
      const surfaceZ = zone.surface === "top" || zone.surface === "shelf" ? zone.z! : zone.surface === "edge" ? zone.z ?? ab.h : 0;
      const zoneFloor = surfaceZ < 0.3;
      let made = 0;
      // one slot per prop: its kind is drawn once (so the mix holds however crowded the surface), then up to
      // TRIES places are tried for it; a slot that finds none is left empty
      for (let slot = 0; slot < n; slot++) {
        const k = kinds.get(pick(mix, R()))!;
        const b = inp.boxOf(k.asset);
        if (!b) continue;
        const pb = posedBox(k, b);
        for (let attempt = 0; attempt < TRIES; attempt++) {
        // a candidate position and turn in the anchor's frame
        const ins = zone.inset ?? [0, 0];
        const fa = ab.fp;
        let lx = 0, ly = 0, yawLocal = 0;
        let area: [number, number, number, number] | null = null;
        // centres are drawn inside the area shrunk by the prop's least half-size (a prop never fits closer to a side)
        const shrink = Math.min(pb.fp[1] - pb.fp[0], pb.fp[3] - pb.fp[2]) / 2;
        const draw = (a0: number, a1: number) => (a1 - a0 > 2 * shrink ? a0 + shrink + R() * (a1 - a0 - 2 * shrink) : (a0 + a1) / 2);
        if (zone.surface === "top" || zone.surface === "shelf") {
          area = [fa[0] + ins[0], fa[1] - ins[0], fa[2] + ins[1], fa[3] - ins[1]];
          lx = draw(area[0], area[1]);
          ly = draw(area[2], area[3]);
        } else if (zone.surface === "ends") {
          const es = zone.endStrip ?? { gap: 0.3, depth: 2.5 };
          const east = R() < 0.5;
          const x0 = east ? fa[1] + es.gap : fa[0] - es.gap - es.depth;
          area = [x0, x0 + es.depth, fa[2] - 1.0, fa[3] + 1.0];
          lx = draw(area[0], area[1]);
          ly = draw(area[2], area[3]);
        } else if (zone.surface === "edge") {
          // a rag over an edge: its own +Y (the part lying on the top) points onto the top
          const edges = zone.edges ?? ["n", "s"];
          const e = edges[Math.floor(R() * edges.length)];
          if (e === "n" || e === "s") {
            lx = fa[0] + ins[0] + R() * (fa[1] - fa[0] - 2 * ins[0]);
            ly = e === "n" ? fa[3] : fa[2];
            yawLocal = e === "n" ? 180 : 0;
          } else {
            ly = fa[2] + ins[1] + R() * (fa[3] - fa[2] - 2 * ins[1]);
            lx = e === "e" ? fa[1] : fa[0];
            yawLocal = e === "e" ? 90 : -90;
          }
        } else {
          const ring = zone.ring ?? [0.9, 2.6];
          const ang = R() * 2 * Math.PI;
          const rad = ring[0] + R() * (ring[1] - ring[0]);
          lx = Math.cos(ang) * rad;
          ly = Math.sin(ang) * rad;
          // props round a post face away from it a little; hung props face out
          yawLocal = (ang / DEG) + 90;
        }
        let yaw = yawLocal;
        const jit = (k.yawJitterDeg ?? 0) * (2 * R() - 1);
        if (k.yaw === "free" && zone.surface !== "edge") yaw = R() * 360;
        else if (k.yaw === "axis") yaw = yawLocal + (zone.surface === "edge" ? 0 : R() < 0.5 ? 0 : 180) + jit;
        else if (k.yaw === "square") yaw = yawLocal + 90 * Math.floor(R() * 4) + jit;
        else yaw = yawLocal + jit;
        // plant position
        const ca = Math.cos(an.rotZ * DEG), sa = Math.sin(an.rotZ * DEG);
        const X = an.X + ca * lx - sa * ly, Y = an.Y + sa * lx + ca * ly;
        const rotZ = an.rotZ + yaw;
        const rr = rectOf(pb.fp, X, Y, rotZ);
        if (area && !insideFrame(rr, an.X, an.Y, an.rotZ, area)) { no(zone.id, "outside"); continue; }
        // stack height and top
        let levels = 1;
        if (k.stack) levels = 1 + Number(pick(k.stack.weights.map((w, i) => [String(i), w]), R()));
        const top = surfaceZ + pb.hi + (levels - 1) * (pb.hi - Math.max(0, pb.lo));
        if (top > Math.min(K.maxTopFt, zone.maxTopFt ?? Infinity)) { no(zone.id, "height"); continue; }
        // keep-outs on the floor: cameras, men, rects
        if (zoneFloor) {
          const rad = radiusOf(rr);
          if (inp.cameras.some((c) => stateMeets(c.state, zone.state) && Math.hypot(c.X - rr.cx, c.Y - rr.cy) < K.cameraFt + rad)) { no(zone.id, "camera"); continue; }
          if (inp.men.some((mm) => stateMeets(mm.state, zone.state) && segDist(rr.cx, rr.cy, mm.a, mm.b) < K.manFt + rad)) { no(zone.id, "man"); continue; }
          if (K.rects.some((q) => overlaps(rr, rectOf([q.X[0], q.X[1], q.Y[0], q.Y[1]], 0, 0, 0)))) { no(zone.id, "rect"); continue; }
        } else if (zone.surface === "edge") {
          const rad = radiusOf(rr);
          if (inp.men.some((mm) => stateMeets(mm.state, zone.state) && segDist(rr.cx, rr.cy, mm.a, mm.b) < EDGE_MAN_FT + rad)) { no(zone.id, "man"); continue; }
        }
        // obstacles in the same height band; on a top, shelf or edge the anchor is the surface, not an obstacle
        const z0 = surfaceZ + pb.lo, z1 = top;
        const own = !zoneFloor || zone.surface === "edge" || !!zone.onAnchor;
        const hit = (o: Obs) => !(own && o.id === an.id) && stateMeets(o.state, zone.state) && o.z1 > z0 + BAND_TOL && o.z0 < z1 - BAND_TOL && overlaps(rr, o.r, m);
        const ob = obstacles.find(hit);
        if (ob) { no(zone.id, `obstacle ${ob.id.replace(/\.\d+$/, "").replace(/#\d+$/, "")}`); continue; }
        if (placedRects.some(hit)) { no(zone.id, "crowded"); continue; }
        // accepted: the levels of a stack, each offset and turned a little
        const lean = (k.leanMaxDeg ?? 0) * R();
        const leanAz = R() * 360;
        for (let lv = 0; lv < levels; lv++) {
          const dj = lv && k.stack ? k.stack.jitterFt : 0;
          const dyaw = lv && k.stack ? k.stack.yawJitterDeg * (2 * R() - 1) : 0;
          const u = R(), v = R(), w = R();
          const t = k.darkShare && u < k.darkShare && k.darkTone ? k.darkTone[0] + v * (k.darkTone[1] - k.darkTone[0]) : k.tone[0] + v * (k.tone[1] - k.tone[0]);
          const warm = 0.04 * w;
          const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
          out.push({
            id: `cl.${zone.id}.${an.id.replace(/[#.]/g, "_")}.${String(made + 1).padStart(2, "0")}${levels > 1 ? `.${lv}` : ""}`,
            kind: k.id, asset: k.asset, zone: zone.id, state: zone.state,
            X: r3(X + dj * (2 * R() - 1)), Y: r3(Y + dj * (2 * R() - 1)), Z: r3(surfaceZ + pb.lift + lv * (pb.hi - Math.max(0, pb.lo))), rotZ: r3(rotZ + dyaw),
            tiltXDeg: k.tiltXDeg ?? 0, leanDeg: r3(lean), leanAzDeg: r3(leanAz), scale: k.scale ?? 1,
            tone: [r4(t * (1 + warm)), r4(t), r4(t * (1 - warm))], shadow: k.shadow,
          });
        }
        placedRects.push({ id: "", r: rr, z0, z1, state: zone.state });
        made++;
        break;
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Inputs from the layout files (shared by the runtime and the node tools).

interface ManifestEntry { id: string; bbox_m?: { min: number[]; max: number[] }; footprint_ft?: number[]; height_ft?: number }

const FT = 0.3048;

/** The asset box from a manifest entry: the bounding box in plant feet (footprint_ft where the packer wrote one). */
export function boxFromManifest(e: ManifestEntry | undefined): Box | null {
  if (!e?.bbox_m) return null;
  const b = e.bbox_m;
  // glTF (x, y up, z) -> plant (X = x, Y = -z, Z = y)
  const fp: [number, number, number, number] = [b.min[0] / FT, b.max[0] / FT, -b.max[2] / FT, -b.min[2] / FT];
  return { fp, h: b.max[1] / FT, z0: b.min[1] / FT };
}

export interface LayoutSources {
  background: { placements: { id: string; asset: string; at: { X: number; Y: number; Z: number }; rotZ: number; state: string }[]; men: { id: string; at: { X: number; Y: number }; rotZ: number; state: string }[] };
  dressing: { placements: { id: string; asset: string; at: { X: number; Y: number; Z: number }; rotZ: number; state: string }[] };
  /** Env instances by asset (expandEnvInstances(plant).assets, filtered to the assets the zones name). */
  env: Record<string, { X: number; Y: number; Z: number; rotZ: number }[]>;
  cameras: { id: string; state: string; position: { X: number; Y: number } }[];
  manifest: ManifestEntry[];
  /** The runtime's row jitter of a background man along his row (ft), both ways (bgJitter.ts BG_ROW_JITTER_M). */
  manJitterFt: number;
}

export function clutterInputsFrom(s: LayoutSources): ClutterInputs {
  const man = new Map(s.manifest.map((e) => [e.id, e]));
  const st = (x: string): ClutterState => (x === "A" || x === "B" ? x : "AB");
  const placements: Placed[] = [
    ...s.background.placements.map((p) => ({ id: p.id, asset: p.asset, state: st(p.state), X: p.at.X, Y: p.at.Y, Z: p.at.Z ?? 0, rotZ: p.rotZ })),
    ...s.dressing.placements.map((p) => ({ id: p.id, asset: p.asset, state: st(p.state), X: p.at.X, Y: p.at.Y, Z: p.at.Z ?? 0, rotZ: p.rotZ })),
  ];
  const env: Placed[] = [];
  for (const [asset, list] of Object.entries(s.env)) list.forEach((i, k) => env.push({ id: `${asset}#${k}`, asset, state: "AB", X: i.X, Y: i.Y, Z: i.Z ?? 0, rotZ: i.rotZ }));
  const cameras: ClutterInputs["cameras"] = [];
  for (const c of s.cameras) for (const x of c.state === "AB" ? (["A", "B"] as const) : [c.state as "A" | "B"]) cameras.push({ id: c.id, X: c.position.X, Y: c.position.Y, state: x });
  const men = s.background.men.map((mm) => {
    const r = (mm.rotZ * Math.PI) / 180;
    const ux = Math.cos(r) * s.manJitterFt, uy = Math.sin(r) * s.manJitterFt;
    return { id: mm.id, a: [mm.at.X - ux, mm.at.Y - uy] as [number, number], b: [mm.at.X + ux, mm.at.Y + uy] as [number, number], state: st(mm.state) };
  });
  // the column's own box is its capital and knee braces (x +-3.09 ft at the top): on the floor only the shaft counts
  const boxOf = (id: string): Box | null => (id === "env.shop.column" ? { fp: [-0.6, 0.6, -0.6, 0.6], h: 10, z0: 0 } : boxFromManifest(man.get(id)));
  return { placements, env, cameras, men, boxOf };
}
