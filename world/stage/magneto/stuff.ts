// Wheels, small parts and tools of the picture. A part that is in a hand is drawn where that hand really is after its arm has been worked out, so it can never float.
import * as THREE from "three/webgpu";
import { Many, material, pieces, type Piece } from "./assets";
import type { Solved } from "./body";
import { acrossOf, add, WHEEL, type M, type V } from "./hand";
import { LAYER, SHOWN, type Shop } from "./jobs";
import { BOLT, BRACE, DRIVER, PLAN, type Plan, RAISE, SHORTER, STEP, type State } from "./plan";
import { CLAMP } from "./stations";

/** Where a clamp and the foot of its brass screw lie on the finished wheel (m from its middle, above its underside), read off part.flywheel.clamps16. */
export const CLAMPS = { r: 0.1778, y: 0.0435, screw: 0.0339 };
/** Name of the chain's own surface: malleable iron that the rails and sprockets keep bright (estimate). */
export const CHAIN = "magneto.chain";
/** Height of the run that comes back (m): RETURN_Z_B of the asset script. */
const RETURN = 0.6659;
/** A dog of the chain is so far behind the middle of its wheel (m): socket `unit` of the asset. */
const DOG = 0.195;
const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Middle of a magnet from its own origin. */
const MAG = { x: -0.004, y: 0.009, r: 0.1254 };
/** Boxes of magnets are so many layers deep that none empties while the room is shown (D440). */
export const layers = (shop: Shop): number => Math.max(1, ...shop.jobs.map((j) => Math.ceil(j.taken.filter((q) => q.t < SHOWN[shop.state][1]).length / 16) - j.first));
/** A box of boards (m, estimate): six pieces, its rim a little over the top layer, its floor under the last. From the underside of the top layer's magnets less 12.7 mm, as PLAN.tray. */
function box(P: Plan, deep: number, mat: THREE.Material): Piece[] {
  const L = 7 * P.each + 0.034 + 0.01, W = 2 * P.row + 0.1 + 0.008, b = 0.012, top = 0.036, low = 0.0127 - deep * LAYER + LAYER, h = top - low + b, y = (top + low - b) / 2;
  return ([[L + 2 * b, h, b, 0, y, (W + b) / 2], [L + 2 * b, h, b, 0, y, -(W + b) / 2], [b, h, W, (L + b) / 2, y, 0], [b, h, W, -(L + b) / 2, y, 0], [L, b, W, 0, low - b / 2, 0]] as const).map(([x, v, z, px, py, pz]) => { const geo = new THREE.BoxGeometry(x, v, z).translate(px, py, pz), uv = geo.getAttribute("uv"), p = geo.getAttribute("position"), n = geo.getAttribute("normal"); for (let i = 0; i < uv.count; i++) { const along = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i); uv.setXY(i, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i), along); } return { name: "box", geo, mat }; });
}
/** Where the spare parts of a handful lie, from the point of the pinch (m; to the little finger, along the fingers, out of the palm), and further ones beside them. */
const PALM = { k: 0.034, f: 0.02, n: -0.032, each: 0.009 };
export class Stuff {
  private readonly tools: (THREE.Group | null)[] = []; private readonly cranks: (THREE.Object3D | null)[] = [];
  private constructor(private readonly state: State, private readonly shop: Shop, private readonly many: Record<"wheel" | "magnet" | "washer" | "bolt" | "spool" | "tray" | "trough" | "heap" | "clamp" | "screw", Many>, private readonly chain: Many | null, private readonly back: Many | null) {}
  static async load(scene: THREE.Object3D, url: (p: string) => string, state: State, shop: Shop): Promise<Stuff> {
    const part = (n: string, most: number): Promise<Many> => pieces(url, n).then((l) => new Many(scene, l, most));
    // 1913 box and trough share the 31 in of one man (plan.ts), so his trough is a little shorter than the asset
    const bin = pieces(url, "prop/prop.bin.trough.short.glb").then((l) => { if (state === "A") for (const p of l) p.geo.scale(0.965, 1, 1); return l; });
    const men = shop.jobs.length, all = men > 7, wheels = all ? 74 : 30, small = all ? 16 * wheels : 500;
    const [wheel, magnet, washer, bolt, spool, tray, trough, heap, clamp, screw] = await Promise.all([part("part/part.flywheel.bare.glb", wheels), pieces(url, "part/part.magnet.v.glb").then((l) => new Many(scene, l, all ? small + 300 : 900)), part("part/part.washer.magnet.glb", small), part("part/part.bolt.magnet.glb", small), part("part/part.spool.support.glb", all ? small : 300), material(url, "mat.wood_raw").then((m) => new Many(scene, box(PLAN[state], layers(shop), m), men + 5)), bin.then((l) => new Many(scene, l.filter((p) => !/fill/.test(p.name)), men + 5)), bin.then((l) => new Many(scene, l.filter((p) => /fill/.test(p.name)), men + 5)), part("part/part.clamp.magnet.glb", all ? small : 20), part("part/part.screw.clamp_brass.glb", all ? small : 20)]);
    /** The upper run, and the lower one that comes back below the wheels with its dogs hanging down. */
    const strands = async (): Promise<[Many, Many]> => { const l = await pieces(url, "mach/mach.magneto.chain.segment.glb"); for (const p of l) { p.mat = p.mat.clone(); p.mat.name = CHAIN; } return [new Many(scene, l, 60), new Many(scene, l.map((p) => ({ ...p, geo: p.geo.clone().rotateX(Math.PI) })), 60)]; };
    for (const m of [washer, bolt, clamp, screw, heap]) for (const i of m.meshes) i.castShadow = false; // too small to be seen in a shadow
    const [upper, lower] = state === "B" ? await strands() : [null, null];
    const s = new Stuff(state, shop, { wheel, magnet, washer, bolt, spool, tray, trough, heap, clamp, screw }, upper, lower);
    if (state === "A") { // a board on two irons beyond the slide, where the brace lies (estimate, D438)
      const [wood, iron] = await Promise.all([material(url, "mat.wood_raw"), material(url, "mat.steel_rolled")]), P = PLAN.A, y = P.rest[1] - 0.032; shop.jobs.forEach((j, k) => { if (!j.tool) return; for (const [w, h, d, x, up, z, m] of [[0.43, 0.018, 0.16, P.rest[0] + 0.1, y - 0.009, P.rest[2] + 0.02, wood], [0.025, 0.006, 0.23, P.rest[0] - 0.06, y - 0.021, P.rest[2] - 0.015, iron], [0.025, 0.006, 0.23, P.rest[0] + 0.23, y - 0.021, P.rest[2] - 0.015, iron]] as const) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(...s.world(k, [x, up, z])); o.castShadow = o.receiveShadow = true; scene.add(o); } });
    }
    s.deep = layers(shop); s.span = [shop.x[0] - 2.5, shop.x[men - 1] + 2.5];
    const list = state === "A" ? await pieces(url, "prop/prop.tool.brace.glb", /screwdriver/) : await pieces(url, "prop/prop.tool.geared_driver.glb");
    const still: Piece[] = [], turning: Piece[] = []; for (const p of list) { if (state === "A") { (/bit_/.test(p.name) ? still : turning).push(p); continue; } const [a, b] = cut(p.geo); still.push({ ...p, geo: a }); turning.push({ ...p, geo: b }); }
    shop.jobs.forEach((j) => { if (!j.tool) { s.tools.push(null); s.cranks.push(null); return; } const g = new THREE.Group(), c = new THREE.Group(), mesh = (p: Piece, to: THREE.Object3D, y = 0) => { if (!p.geo.index?.count && !p.geo.getAttribute("position").count) return; const m = new THREE.Mesh(p.geo, p.mat); m.position.y = y; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); }; still.forEach((p) => mesh(p, g)); turning.forEach((p) => mesh(p, c, state === "A" ? 0 : -DRIVER.at)); if (state === "B") c.position.y = DRIVER.at; g.add(c); scene.add(g); s.tools.push(g); s.cranks.push(c); });
    return s;
  }
  /** From a man's own axes to the shop: at the moment t, or, without one, for what lies at his place. */
  world(k: number, p: V, t?: number): V { const f = this.shop.facing(k); return [(t === undefined ? this.shop.x[k] : this.shop.place(k, t)) - f * p[0], p[1], f * (PLAN[this.state].stand - p[2])]; }
  /** Layers of magnets in every box. */ private deep = 1;
  /** Wheels are drawn from here to here along the line (m). */
  span: [number, number] = [0, 0];
  /** Where the parts are now: also what the tests look at. */
  readonly seen: { kind: string; unit: number; i: number; p: V; held: number }[] = [];
  /** The whole line begins and ends in a crate with a pile of wheels, so that none comes from nowhere or is gone: `span` is the middle of both. The pile in the one rises when its top wheel
   * has slid off, the other sinks when the next wheel comes on (nobody is known to load or unload; estimate). Step from wheel to wheel on the line (m), 0: no crates. */
  piles = 0; /** Where the chain is seen. */ run: [number, number] = [0, 0];
  private piled(t: number): Map<number, [number, number]> {
    const [lo, hi] = this.span, p = this.piles, y = PLAN[this.state].rail, l = this.shop.units.map((u) => [u, this.shop.wheelX(u, t)] as [number, number]).filter((q) => Number.isFinite(q[1])).sort((a, b) => Math.abs(b[1] - a[1]) > 1e-4 ? b[1] - a[1] : a[0] - b[0]), out = new Map<number, [number, number]>(), share = (v: number): number => Math.min(1, Math.max(0, v));
    let down = 0; for (const [u, x] of l) { if (x < lo + 1.2 * p) { const h = down; down += 0.034 * (1 - share(((x - lo) / p - 0.95) / 0.05)); if (x <= lo + 1e-4) { if (h < 0.15) out.set(u, [lo, y - h]); continue; } } if (x < hi) out.set(u, [x, y]); }
    down = 0; for (let i = l.length - 1; i >= 0; i--) { const [u, x] = l[i]; if (x < hi - p) continue; if (down < 0.2) out.set(u, [Math.min(x, hi), y - down]); down += 0.058 * share(((x - (hi - p)) / p) / 0.05); }
    return out;
  }
  show(t: number, men: Solved[]): void {
    const { shop, many } = this, P = PLAN[this.state]; for (const m of Object.values(many)) m.begin(); this.seen.length = 0; const inHand = new Set<string>();
    shop.jobs.forEach((j, k) => {
      const south = shop.facing(k) > 0 ? Math.PI : 0, task = j.taken.length > 0; if (task) { const c = this.world(k, P.tray); many.tray.add(c[0], c[1], c[2], south); let n = 0; while (n < j.taken.length && j.taken[n].t <= t) n++; const on = Math.floor(n / 16), deep = this.deep; for (let l = on; l < Math.min(on + 2, j.first + deep); l++) for (let s = l === on ? n % 16 : 0; s < 16; s++) { const p = this.world(k, [P.tray[0] + (3.5 - (s % 8)) * P.each, P.tray[1] + 0.0127 - LAYER * Math.max(0, l - j.first), P.tray[2] + (s >= 8 ? P.row : -P.row) + MAG.x]); many.magnet.add(p[0], p[1], p[2], Math.PI / 2 + south); } }
      { const c = this.world(k, P.trough); many.trough.add(c[0], c[1], c[2], south); many.heap.add(c[0], c[1] + RAISE[this.state], c[2], south); }
      for (const h of j.held) if (t >= h.t0 && t < h.t1) {
        inHand.add(`${h.unit}:${h.kind}:${h.i}`); const A = men[k][h.side]; let c = A.tcp; if (h.spare && t < h.spare.ready) { const e = Math.max(0, Math.min(1, (h.spare.ready - t) / 0.22)), w = e * e * (3 - 2 * e); c = h.kind === "magnet" ? add(c, [0, 1, 0], 0.0185 * w) : add(add(add(c, acrossOf(h.side, A.f, A.n), w * (PALM.k + PALM.each * (h.spare.n % 2))), A.f, w * PALM.f), A.n, w * (PALM.n - 0.007 * h.spare.n)); } const u = (t - h.t0) / (h.t1 - h.t0), s = u * u * (3 - 2 * u), a = h.yaw0 + near(h.yaw1(t) - h.yaw0) * s + south; let p = this.world(k, c, t);
        if (h.kind === "magnet") { p = [p[0] - MAG.x * Math.cos(a), p[1] - MAG.y, p[2] + MAG.x * Math.sin(a)]; many.magnet.add(p[0], p[1], p[2], a); }
        else if (h.kind === "bolt") { p = [p[0], p[1] - BOLT.grip, p[2]]; many.bolt.add(p[0], p[1], p[2], a); }
        else if (h.kind === "washer") { if (h.side === "R") p = [p[0], p[1] - 0.0055, p[2]]; many.washer.add(p[0], p[1] - 0.0008, p[2], a); }
        else if (h.i < CLAMP) many.spool.add(p[0], p[1] - 0.008, p[2], a); else { many.clamp.add(p[0], p[1] - 0.003, p[2], a); many.screw.add(p[0], p[1] - 0.0126, p[2], a); }
        this.seen.push({ kind: h.kind, unit: h.unit, i: h.i, p, held: k });
      }
      const g = this.tools[k]; if (g && j.tool) { const o = j.tool(t), p = this.world(k, o.p, t), m = o.q as M; g.position.set(...p); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1)); g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), south)); if (this.state === "A") this.cranks[k]!.rotation.y = o.crank; else { g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); this.cranks[k]!.rotation.z = o.crank; } }
    });
    const [lo, hi] = this.span, piles = this.piles ? this.piled(t) : null;
    for (const u of shop.units) {
      let x = shop.wheelX(u, t), y = P.rail; if (piles) { const q = piles.get(u); if (!q) continue; [x, y] = q; } else if (!(x > lo && x < hi)) continue; const a = shop.wheelYaw(u, t); many.wheel.add(x, y, 0, a); this.seen.push({ kind: "wheel", unit: u, i: 0, p: [x, y, a], held: -1 });
      for (let i = 0; i < 16; i++) {
        const b = a + i * STEP, c = Math.cos(b), s = -Math.sin(b); if (shop.has(u, "magnet", i, t) && !inHand.has(`${u}:magnet:${i}`)) many.magnet.add(x + MAG.r * c, y + WHEEL.seat, MAG.r * s, b);
        if (shop.has(u, "washer", i, t)) many.washer.add(x + WHEEL.bolt * c, y + WHEEL.magnets, WHEEL.bolt * s, b);
        if (shop.has(u, "bolt", i, t)) { const w = shop.twirl.get(`${u}:${i}`); let { rise, turn } = shop.bolt(u, i, t); if (w && t < w.t1) { turn = w.turn(t); rise = w.high + ((w.high - BOLT.started) * turn) / w.all; } many.bolt.add(x + WHEEL.bolt * c, y + WHEEL.magnets + BOLT.washer + rise - BOLT.shank, WHEEL.bolt * s, b + turn); }
        if (shop.has(u, "spool", i + CLAMP, t)) { const e = b + STEP / 2; const X = x + CLAMPS.r * Math.cos(e), Z = -CLAMPS.r * Math.sin(e); many.clamp.add(X, y + CLAMPS.y, Z, e); many.screw.add(X, y + CLAMPS.screw, Z, e); }
        if (shop.has(u, "spool", i, t)) { const e = b + STEP / 2; many.spool.add(x + WHEEL.hole * Math.cos(e), y + WHEEL.rim, -WHEEL.hole * Math.sin(e), e); }
      }
    }
    for (const m of Object.values(many)) m.end();
    if (this.chain) { // each wheel lies before a dog of the chain, which pushes it: from every dog the chain runs back to under the wheel behind (its links are out of step only there, out of sight)
      this.chain.begin(); const [lo, hi] = this.run[1] ? this.run : this.span, p = 0.4224, xs = shop.units.map((u) => shop.wheelX(u, t)).filter((x) => x > lo - 1 && x < hi + 2).sort((x, y) => x - y);
      xs.forEach((x, i) => { const end = Math.max(lo, i ? xs[i - 1] - 0.14 : lo); for (let q = x - DOG; q > end && this.chain!.n < this.chain!.most; q -= p) if (q < hi + p) this.chain!.add(Math.min(q, hi), 0.87, 0); }); this.chain.end();
      const b = this.back!; b.begin(); const from = (((-shop.track.speed * t) % p) + p) % p; for (let q = lo + from; q < hi; q += p) b.add(q + 0.21, RETURN, 0, Math.PI); b.end();
    }
  }
}
/** The geared driver is one mesh: what lies beyond its gear case turns with the crank. */
function cut(g: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = g.getAttribute("position"), ix = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i), a: number[] = [], b: number[] = []; for (let i = 0; i < ix.length; i += 3) { const t = ix.slice(i, i + 3), z = Math.max(...t.map((j) => p.getZ(j))), y = (p.getY(t[0]) + p.getY(t[1]) + p.getY(t[2])) / 3; (z < -0.0352 && y < 0.36 ? b : a).push(...t); }
  const mk = (l: number[]) => { const q = g.clone(); q.setIndex(l); return q; }; const arm = mk(b), q = arm.getAttribute("position").clone() as THREE.BufferAttribute; for (const i of new Set(b)) if (q.getX(i) > SHORTER) q.setX(i, q.getX(i) - SHORTER); arm.setAttribute("position", q); return [mk(a), arm];
}
void BRACE;
