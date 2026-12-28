// Wheels, small parts and tools of the picture. A part that is in a hand is drawn where that hand really is after its arm has been worked out, so it can never float.
import * as THREE from "three/webgpu";
import { Many, pieces, type Piece } from "./assets";
import type { Solved } from "./body";
import { WHEEL, type M, type V } from "./hand";
import type { Shop } from "./jobs";
import { BOLT, BRACE, DRIVER, PLAN, RAISE, STEP, type State } from "./plan";

const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Middle of a magnet from its own origin. */
const MAG = { x: -0.004, y: 0.009, r: 0.1254 };
export class Stuff {
  private readonly tools: (THREE.Group | null)[] = []; private readonly cranks: (THREE.Object3D | null)[] = [];
  private constructor(private readonly state: State, private readonly shop: Shop, private readonly many: Record<"wheel" | "magnet" | "washer" | "bolt" | "spool" | "tray" | "trough" | "heap", Many>, private readonly chain: Many | null) {}
  static async load(scene: THREE.Scene, url: (p: string) => string, state: State, shop: Shop): Promise<Stuff> {
    const part = (n: string, most: number): Promise<Many> => pieces(url, n).then((l) => new Many(scene, l, most));
    const [wheel, magnet, washer, bolt, spool, tray, trough, heap] = await Promise.all([part("part/part.flywheel.bare.glb", 30), pieces(url, "part/part.magnet.v.glb").then((l) => new Many(scene, l, 700)), part("part/part.washer.magnet.glb", 500), part("part/part.bolt.magnet.glb", 500), part("part/part.spool.support.glb", 300), pieces(url, "prop/prop.board.magnets16.glb", /\/magnets|magnets16magnets/).then((l) => new Many(scene, l, 12)), pieces(url, "prop/prop.bin.trough.short.glb", /fill/).then((l) => new Many(scene, l, 12)), pieces(url, "prop/prop.bin.trough.short.glb").then((l) => new Many(scene, l.filter((p) => /fill/.test(p.name)), 12))]);
    const s = new Stuff(state, shop, { wheel, magnet, washer, bolt, spool, tray, trough, heap }, state === "B" ? await part("mach/mach.magneto.chain.segment.glb", 44) : null);
    const list = state === "A" ? await pieces(url, "prop/prop.tool.brace.glb", /screwdriver/) : await pieces(url, "prop/prop.tool.geared_driver.glb");
    const still: Piece[] = [], turning: Piece[] = []; for (const p of list) { if (state === "A") { (/bit_/.test(p.name) ? still : turning).push(p); continue; } const [a, b] = cut(p.geo); still.push({ ...p, geo: a }); turning.push({ ...p, geo: b }); }
    shop.jobs.forEach((j) => { if (!j.tool) { s.tools.push(null); s.cranks.push(null); return; } const g = new THREE.Group(), c = new THREE.Group(), mesh = (p: Piece, to: THREE.Object3D, y = 0) => { if (!p.geo.index?.count && !p.geo.getAttribute("position").count) return; const m = new THREE.Mesh(p.geo, p.mat); m.position.y = y; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); }; still.forEach((p) => mesh(p, g)); turning.forEach((p) => mesh(p, c, state === "A" ? 0 : -DRIVER.at)); if (state === "B") c.position.y = DRIVER.at; g.add(c); scene.add(g); s.tools.push(g); s.cranks.push(c); });
    return s;
  }
  /** From a man's own axes to the shop. */
  world(k: number, p: V): V { const f = this.shop.facing(k); return [this.shop.x[k] - f * p[0], p[1], f * (PLAN[this.state].stand - p[2])]; }
  /** Where the parts are now: also what the tests look at. */
  readonly seen: { kind: string; unit: number; i: number; p: V; held: number }[] = [];
  show(t: number, men: Solved[]): void {
    const { shop, many } = this, P = PLAN[this.state]; for (const m of Object.values(many)) m.begin(); this.seen.length = 0; const inHand = new Set<string>();
    shop.jobs.forEach((j, k) => {
      const south = shop.facing(k) > 0 ? Math.PI : 0, task = j.taken.length > 0; if (task) { const c = this.world(k, P.tray); many.tray.add(c[0], c[1], c[2], south); for (let s = j.gone; s < 16; s++) { const got = j.taken.find((x) => x.slot === s); if (got && t >= got.t) continue; const p = this.world(k, [P.tray[0] + ((s % 8) - 3.5) * 0.0495, P.tray[1] + 0.0127, P.tray[2] + (s >= 8 ? 0.062 : -0.062) + MAG.x]); many.magnet.add(p[0], p[1], p[2], Math.PI / 2 + south); } }
      { const c = this.world(k, P.trough); many.trough.add(c[0], c[1], c[2], south); many.heap.add(c[0], c[1] + RAISE, c[2], south); }
      for (const h of j.held) if (t >= h.t0 && t < h.t1) {
        inHand.add(`${h.unit}:${h.kind}:${h.i}`); const c = men[k][h.side].tcp, u = (t - h.t0) / (h.t1 - h.t0), s = u * u * (3 - 2 * u), a = h.yaw0 + near(h.yaw1(t) - h.yaw0) * s + south; let p = this.world(k, c);
        if (h.kind === "magnet") { p = [p[0] - MAG.x * Math.cos(a), p[1] - MAG.y, p[2] + MAG.x * Math.sin(a)]; many.magnet.add(p[0], p[1], p[2], a); }
        else if (h.kind === "bolt") { p = [p[0], p[1] - BOLT.grip, p[2]]; many.bolt.add(p[0], p[1], p[2], a); }
        else if (h.kind === "washer") { if (h.side === "R") p = [p[0], p[1] - 0.0055, p[2]]; many.washer.add(p[0], p[1] - 0.0008, p[2], a); }
        else many.spool.add(p[0], p[1] - 0.008, p[2], a);
        this.seen.push({ kind: h.kind, unit: h.unit, i: h.i, p, held: k });
      }
      const g = this.tools[k]; if (g && j.tool) { const o = j.tool(t), p = this.world(k, o.p), m = o.q as M; g.position.set(...p); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1)); g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), south)); if (this.state === "A") this.cranks[k]!.rotation.y = o.crank; else { g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); this.cranks[k]!.rotation.z = o.crank; } }
    });
    const lo = shop.x[0] - 2.5, hi = shop.x[shop.x.length - 1] + 2.5;
    for (const u of shop.units) {
      const x = shop.wheelX(u, t); if (!(x > lo && x < hi)) continue; const a = shop.wheelYaw(u, t), y = P.rail; many.wheel.add(x, y, 0, a); this.seen.push({ kind: "wheel", unit: u, i: 0, p: [x, y, a], held: -1 });
      for (let i = 0; i < 16; i++) {
        const b = a + i * STEP, c = Math.cos(b), s = -Math.sin(b); if (shop.has(u, "magnet", i, t) && !inHand.has(`${u}:magnet:${i}`)) many.magnet.add(x + MAG.r * c, y + WHEEL.seat, MAG.r * s, b);
        if (shop.has(u, "washer", i, t)) many.washer.add(x + WHEEL.bolt * c, y + WHEEL.magnets, WHEEL.bolt * s, b);
        if (shop.has(u, "bolt", i, t)) { const w = shop.twirl.get(`${u}:${i}`); let { rise, turn } = shop.bolt(u, i, t); if (w && t < w.t1) { turn = w.turn(t); rise = w.high + ((w.high - BOLT.started) * turn) / (4 * Math.PI); } many.bolt.add(x + WHEEL.bolt * c, y + WHEEL.magnets + BOLT.washer + rise - BOLT.shank, WHEEL.bolt * s, b + turn); }
        if (shop.has(u, "spool", i, t)) { const e = b + STEP / 2; many.spool.add(x + WHEEL.hole * Math.cos(e), y + WHEEL.rim, -WHEEL.hole * Math.sin(e), e); }
      }
    }
    for (const m of Object.values(many)) m.end();
    if (this.chain) { this.chain.begin(); const v = shop.track.speed, p = 0.4224, any = shop.units[0], x0 = shop.wheelX(any, t); void v; for (let i = -22; i < 22; i++) { const x = x0 + (i + Math.round((shop.x[3] - x0) / p)) * p; if (x > lo && x < hi) this.chain.add(x, 0.87, 0); } this.chain.end(); }
  }
}
/** The geared driver is one mesh: what lies beyond its gear case turns with the crank. */
function cut(g: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = g.getAttribute("position"), ix = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i), a: number[] = [], b: number[] = []; for (let i = 0; i < ix.length; i += 3) { const t = ix.slice(i, i + 3), z = Math.max(...t.map((j) => p.getZ(j))), y = (p.getY(t[0]) + p.getY(t[1]) + p.getY(t[2])) / 3; (z < -0.0352 && y < 0.36 ? b : a).push(...t); }
  const mk = (l: number[]) => { const q = g.clone(); q.setIndex(l); return q; }; return [mk(a), mk(b)];
}
void BRACE;
