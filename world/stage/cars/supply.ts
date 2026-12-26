// 1914: how tanks, dashes and radiators get from the platforms over the lines into a man's hands. Each platform ends in two
// slides, one in the aisle between lines 1 and 2 for both of them, one west of line 3. The man lifts the piece that lies on the
// table at the foot; the others slide after it. Sources: radiators on a slide S001 plate leaf 168 and R012; dash "deposited by a
// chute" S147 p.23 (about 1916). For the tanks, for the third line and for all places and sizes: estimate (docs/showpiece/facts_cars.md).
import * as THREE from "three/webgpu";
import type { PilePose, StageFrame, WalkBlocker } from "../contract";
import { B, EAST, NORTH, SLIDE_FOOT, ZONES } from "../core/plan";
import { FITTED, IN, ease } from "./car";
import { FETCH, TABLE_X, isFetched } from "../fetch";
import { hash, pose, type Loads, type Put } from "./plant";

const O = new THREE.Matrix4();
const at = (x: number, y: number, z: number, h: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(h).setPosition(x, y, z);
const OP: Record<string, number> = { tank: 8, dash: 18, radiator: 38 };
/** Table's end, metres from the south end of the lines: half a metre past the middle of the zone, as core/choreoB.ts has the man stand. */
const footS = (comp: string): number => ZONES[OP[comp]].mid + 0.5;
const DECK = 83 * IN, WEST = B.lineX[2] - 2.7;
/** Pieces on one slide, the one on the table included; seconds until they have moved up. */
const ON: Record<string, number> = { tank: 9, dash: 8, radiator: 9 }, /** Pieces on the platform; nobody is seen to take one, so they never change (estimate). */ DECK_HAS = 6, MOVE = 1.5, WAIT = 1.4, NEXT = 0.2;
/** Runners of plant.py `skid`: level at 40 in to x = -34, then up to 83 in at x = -118. */
const RISE = 43 / 84, SLOPE = (Math.atan(RISE) * 180) / Math.PI, runner = (x: number): number => 40.12 + Math.max(0, -34 - x) * RISE;

/** Matrix of piece number u (0 = on the table, going on in between) in the frame of the slide. */
export function place(comp: string, u: number, k: number): THREE.Matrix4 {
  // the next tank and the next radiator lie where the slide ends: above the level table, so that every piece moves downhill only, and straight, for the man's hands
  const j = (hash(k * 3.7 + comp.length) - 0.5) * 2 * (isFetched(comp) ? Math.min(1, u) : 1); if (isFetched(comp)) u += comp === "tank" ? 1.3 : 1;
  const w = Math.min(1, u);
  if (comp === "dash") {
    // upright on the lower edge of the board, square to the runners, 8 in apart: there one column passes over the next board (at 13 in, as before, it touched it)
    const x = u < 1 ? -15.7 - 23.3 * w : -39 - 8 * (u - 1), tip = SLOPE * ease((-30 - x) / 8);
    return pose(x, 0.25 * j, runner(x), 0, tip, 0.5 * j).multiply(pose(-22, 0, -25));
  }
  if (comp === "tank") {
    // lying across, against the stop on the table
    const x = -20 - 10.95 * u, k2 = ease((-30 - x) / 8);
    // the last one passes the corner of the platform: 1.5 cm higher there, else it went about a centimetre through it (estimate)
    return pose(x, 0.3 * j, runner(x) + 0.6 * ease((u - 7.6) / 0.7) + 5.34 / Math.cos((k2 * SLOPE * Math.PI) / 180), 0, 5 * j, 0.6 * j).multiply(pose(9, 0, -31.3));
  }
  const q = (Math.max(1, u) - 0.2) / 10, x = -30 - 88 * q, z = 40 + 44 * q;
  return pose(-9 + (x + 9) * w, 0, 39.5 + (z - 39.5) * w, 0, 19 * w, 4 * (1 - w) + 1.5 * j * w);
}

export class Supply {
  /** For every slide: pieces taken so far, and one move of the row for each piece taken: seconds since, and how many were taken then. The next man may take his piece while the row still moves up: then both moves go on, none starts anew. */
  private readonly queue = new Map<string, { taken: number; moves: { t: number; taken: number }[]; /** Pieces that lie on it. */ laid: number }>();
  /** `hidden`: can the visitor see none of these now? */
  constructor(private readonly loads: Loads, private readonly put: Put, private readonly hidden: (items: readonly (readonly [string, THREE.Matrix4])[]) => boolean) {}
  /** Pieces that had to come while the visitor looked on: he has watched the slide until the last one was taken. */
  stared = 0;
  forget(): void { this.queue.clear(); }
  static serves(comp: string): boolean { return comp in OP; }

  /** Platforms with their posts and openings, and the slides. */
  static fixed(): [string, THREE.Matrix4][] {
    const out: [string, THREE.Matrix4][] = [], z = (s: number) => B.southZ - s;
    for (const comp of ["tank", "dash", "radiator"]) {
      const s = footS(comp) - SLIDE_FOOT;
      ["bridge_w", "bridge", "bridge_e", "bridge"].forEach((p, k) => out.push([p, at(WEST + k * 120 * IN, 0, z(s), EAST)]));
      for (const x of [WEST + 0.3, B.lineX[2] - 1.42, (B.lineX[1] + B.lineX[2]) / 2 + 0.55, TABLE_X[0] + 0.62, B.lineX[0] + 1.32]) out.push(["bridge_post", at(x, 0, z(s), EAST)]);
      for (const x of TABLE_X) out.push([comp === "radiator" ? "slide" : "skid", at(x, 0, z(footS(comp)), NORTH)]);
    }
    return out;
  }
  private side(x: number): number { return Math.abs(x - TABLE_X[0]) < Math.abs(x - TABLE_X[1]) ? 0 : 1; }
  private foot(comp: string, side: number): THREE.Matrix4 { return at(TABLE_X[side], 0, B.southZ - footS(comp), NORTH); }
  private piece(comp: string, side: number, u: number, k: number): THREE.Matrix4 {
    const m = this.foot(comp, side).multiply(place(comp, u, k + side * 50));
    if (comp === "radiator") m.multiply(this.loads.rest(["radiator"]).m);
    if (isFetched(comp)) { const [x, y, z] = FETCH[comp].mid; m.multiply(O.makeTranslation(x, y, z)).multiply(O.makeRotationY(Math.PI)).multiply(O.makeTranslation(-x, -y, -z)); } // fronts up the slide
    return m;
  }
  /** A man near x lifts the piece from the table: where it lay. */
  take(comp: string, x: number): THREE.Matrix4 {
    const side = this.side(x), key = `${comp}/${side}`, q = this.queue.get(key) ?? { taken: 0, moves: [], laid: ON[comp] }, m = this.piece(comp, side, 0, q.taken);
    this.queue.set(key, { taken: q.taken + 1, moves: [...q.moves, { t: -WAIT, taken: q.taken + 1 }], laid: q.laid - 1 });
    return m;
  }
  stock(comp: string, p: PilePose, f: StageFrame, block: WalkBlocker[]): void {
    const step = f.paused ? 0 : f.dt * f.speed, most = ON[comp], s = footS(comp) - SLIDE_FOOT;
    // nobody of the simulation refills the slide from the platform. So it is full from the start, whatever the level of the simulation is, the row gets shorter by what the men take, and at its upper end
    // piece after piece is added while the visitor does not see that place. Full it lasts for more than 8 minutes, however long he stares
    for (const side of [0, 1]) {
      const key = `${comp}/${side}`, q = this.queue.get(key) ?? { taken: 0, moves: [], laid: most }; this.queue.set(key, q); for (const v of q.moves) v.t += step; q.moves = q.moves.filter((v) => v.t < MOVE + NEXT * most);
      // one after the other: each sets off when the one before it has made room
      const back = (k: number) => q.moves.reduce((n, v) => n + 1 - ease((v.t - NEXT * (k - v.taken)) / MOVE), 0);
      if (step > 2) q.laid = most;
      while (q.laid < most && (q.laid < 1 || !q.moves.length)) { const i = q.laid, m = this.piece(comp, side, i, q.taken + i); if (!this.hidden(FITTED[comp].map((g) => [g, m] as const))) { if (i) break; this.stared++; } q.laid++; }
      const n = q.laid;
      for (let i = 0; i < n; i++) { const k = q.taken + i, m = this.piece(comp, side, Math.min(most - 1, i + back(k)), k); for (const g of FITTED[comp]) this.put(g, g === comp ? `${p.id}/${side}/${k}` : `${p.id}/${side}/${k}/${g}`, m, hash(k * 1.9 + side)); }
      const x = TABLE_X[side], w = comp === "radiator" ? 0.36 : 0.46; block.push({ minX: x - w, maxX: x + w, minZ: B.southZ - footS(comp) - 0.02, maxZ: B.southZ - footS(comp) + 2.05 });
    }
    for (let i = 0; i < DECK_HAS; i++) {
      const z = B.southZ - s, x = TABLE_X[0] - 1.4 - 0.95 * i, key = `${p.id}/deck/${i}`, seed = hash(i * 5.3 + s);
      if (comp === "dash") this.put(comp, key, at(x, DECK, z + 0.3, NORTH).multiply(pose(0, 0, 0, 0, 0, seed * 8 - 4)).multiply(this.loads.rest(["dash"], 0, -43, 0).m), seed); // on the board's lower edge and the wheel
      else if (comp === "radiator") this.put(comp, key, at(TABLE_X[0] - 0.9 - 0.17 * i, DECK, z + 0.2, EAST).multiply(pose(0, 0, 0, 0, -3, seed * 4 - 2)).multiply(this.loads.rest(["radiator"]).m), seed);
      else this.put(comp, key, at(TABLE_X[0] - 0.8 - 0.31 * (i >> 1), DECK, z + (i % 2 ? 0.16 : -0.16), NORTH).multiply(this.loads.rest(["tank"], 90, 0, 0).m), seed); // on end (R007)
    }
  }
}
