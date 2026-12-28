// The magneto room: the whole flywheel magneto line of both years in six bays of the same building as the chassis hall, with a light of its own that was baked like
// the hall's (world/blender/stage/magneto). It is a scene of its own, loaded when somebody goes there. Where the line really stood is not known: D407.
//
// For the story, the map and films alike: `room.show(year, seconds)` sets year and moment, the camera belongs to whoever draws, `update` moves the time on.
import * as THREE from "three/webgpu";
import type { StageContext, WalkBlocker, Year } from "../contract";
import type { Crowd } from "../men/crowd";
import { createHall } from "../hall/index";
import { skin } from "../core/pipeline";
import { Many, material, pieces } from "./assets";
import { Crew, toWorld, type Place } from "./crew";
import { SHOWN, Shop } from "./jobs";
import { Clatter } from "./sound";
import type { ScoreOut } from "../audio/score";
import { PLAN, UPPER, type State } from "./plan";
import { ends, FEED, OUT } from "./stations";
import { CHAIN, Stuff } from "./stuff";
import { unpack } from "./tracks";
import { halo, NOBODY } from "./wheel";

export const STATE: Record<Year, State> = { "1913": "A", "1914": "B" };
/** The room in the frame of the hall (m): layout.py. */
const FT = 0.3048, LINE = 806 * FT, SOUTH = -223.3 * FT, NORTH = -343.3 * FT, MIDDLE = (SOUTH + NORTH) / 2;
/** Moment (s of the plant) at which a visitor finds the line. */
export const OPENS: Record<Year, number> = { "1913": 24, "1914": 131 };
/** Where a visitor comes in, with the whole line before him and the men who set magnets nearest, and what he looks at: along the line from the man named, across it, height (m). */
const DOOR: Record<Year, { man: number; at: [number, number]; look: [number, number, number] }> = { "1913": { man: 3, at: [-2.6, 2.1], look: [0.5, 0, 0.95] }, "1914": { man: 3, at: [-0.9, 1.75], look: [0.9, -0.2, 0.95] } };

/** Surfaces of the library as they read in this light: magnets, chain and wood are oiled and handled, not black and not new (colour factor, share of metal; estimates, D409). */
const TONE: Record<string, [number, number, number, number?]> = { "mat.magnet_steel_bright": [2.1, 2.1, 2.05, 0.5], "mat.cast_iron": [2.6, 2.5, 2.3, 0.5], "mat.wood_oiled": [0.44, 0.65, 1.12], "mat.mach.oiled_wood": [0.44, 0.65, 1.12], "mat.wood_raw": [0.52, 0.62, 0.78], "mat.sheet_steel": [1.7, 1.65, 1.55], "mat.steel_rolled": [1.9, 1.85, 1.75, 0.5] };
const toned = new Set<THREE.Material>();
export interface Line { clatter: Clatter; /** The light round the wheel that is followed (wheel.ts). */ mark: THREE.Mesh; /** Sprockets, and how far one turns on with a metre of chain (rad). */ wheels: { o: THREE.Object3D; k: number }[]; shop: Shop; crew: Crew; stuff: Stuff; place: Place; group: THREE.Group; box: WalkBlocker[]; /** Ends of the line (m along it). */ from: number; to: number }
/** Two crates as high as the rails, open above (boards 1 in, estimate). */
async function crates(url: (p: string) => string, group: THREE.Group, xs: number[], rail: number): Promise<void> {
  const wood = await material(url, "mat.wood_raw"), h = rail - 0.012, w = 0.4, b = 0.025, g: [number, number, number, number, number, number][] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = ((i + 0.5) * h) / 6, q = h / 6 - 0.006; g.push([b, q, w + 2 * b, (s * (w + b)) / 2, y, 0], [w, q, b, 0, y, (s * (w + b)) / 2]); }
  for (const s of [-1, 1]) for (const c of [-1, 1]) g.push([0.07, h, 0.02, s * (w / 2 - 0.02), h / 2, c * (w / 2 + b + 0.01)]);
  for (const x of xs) for (const [lx, ly, lz, px, py, pz] of g) { const o = new THREE.BoxGeometry(lx, ly, lz), uv = o.getAttribute("uv"), P = o.getAttribute("position"), n = o.getAttribute("normal"); for (let i = 0; i < uv.count; i++) { const Y = P.getY(i) + py, side = Math.abs(n.getX(i)) > 0.5; uv.setXY(i, Y * 1.0 + (lx > 0.06 && ly > h * 0.9 ? P.getX(i) : 0), (side ? P.getZ(i) : P.getX(i)) + py * 3.7); } const m = new THREE.Mesh(o, wood); m.position.set(x + px, py, pz); m.castShadow = m.receiveShadow = true; group.add(m); }
}
export interface Body { id: string; x: number; z: number; of?: string }

export class Room {
  readonly scene = new THREE.Scene(); year: Year = "1913"; /** Seconds of the plant, in each year. */ readonly t: Record<Year, number> = { ...OPENS };
  /** The record of the plant ended and began again: the picture has jumped. */
  jumped = false; /** A scene leads (wheel.ts): from where the men are seen, and the pace (s a picture) for which their postures are worked out. */ led: { eye: { x: number; z: number }; pace: number; /** Time runs faster than life. */ fast: boolean; /** Men who were made ready for this scene (wheel.ts, Cast); without: those of the line. */ crew?: Crew } | null = null; private before = 0; private soft = false;
  private readonly hall = createHall(); private readonly lines: Partial<Record<Year, Promise<Line>>> = {}; private readonly now: Partial<Record<Year, Line>> = {};
  private constructor(private readonly c: StageContext, private readonly crowd: Crowd) {}

  /** `sun`: the one sun of the page with its shadow maps, `crowd`: the men of the hall; both are borrowed, for the two places are never drawn together. */
  static async open(ctx: StageContext, sun: THREE.DirectionalLight, crowd: Crowd, year: Year): Promise<Room> {
    const r = new Room({ ...ctx }, crowd), s = r.scene; s.background = ctx.scene.background;
    for (const o of [sun, sun.target, crowd.group] as THREE.Object3D[]) s.children.push(o); // not add(): each stays the child of its own scene
    r.c.scene = s; r.c.assetUrl = (p) => ctx.assetUrl(p.replace(/^stage\/hall\/(layout\.json|light\/|splat_)/, "stage/magneto/$1"));
    await Promise.all([r.hall.init(r.c), r.line(year)]); await r.turn(year); return r;
  }
  private line(y: Year): Promise<Line> { return (this.lines[y] ??= this.build(y)); }
  private async build(y: Year): Promise<Line> {
    const state = STATE[y], url = (p: string): string => this.c.assetUrl(`stage/magneto/${p}`), shop = new Shop(state, ends(unpack(await (await fetch(url(`track_${state}.json`))).json())));
    const n = shop.x.length, step = PLAN[state].gap / 2, [from, to] = state === "A" ? [shop.x[0] - FEED * step + 0.225, shop.at(2 * n - 2 + OUT) - 0.225] : [0, 60 * FT], [lo, hi] = state === "A" ? [from - 0.225, to + 0.225] : [-0.42, to + 0.44], mid = (from + to) / 2;
    const place: Place = { x: LINE, z: MIDDLE + mid, yaw: Math.PI / 2 }, group = new THREE.Group(); group.name = `magneto line ${y}`; group.position.set(place.x, 0, place.z); group.rotation.y = place.yaw;
    const crew = new Crew(this.crowd, shop, state, place), stuff = await Stuff.load(group, url, state, shop); stuff.span = [lo, hi]; stuff.piles = state === "A" ? step : shop.track.pitch || 0.4224; if (state === "B") stuff.run = [0.12, to - 0.12];
    const put = async (path: string, at: [number, number, number, number][], skip?: RegExp): Promise<void> => { const l = await pieces(url, path, skip); if (!at.length) return; const m = new Many(group, l, at.length); m.begin(); for (const a of at) m.add(...a); m.end(); };
    const P = Math.PI, H = P / 2, wheels: Line["wheels"] = [], turning = async (path: string, x: number): Promise<void> => { // the sprockets turn with the chain
      const l = await pieces(url, path, /^(?!.*sprocket)/), b = new THREE.Box3(); for (const p of l) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox!); } const c = b.getCenter(new THREE.Vector3()), g = new THREE.Group(), o = new THREE.Group(); g.rotation.y = Math.PI; g.position.x = x; o.position.copy(c);
      for (const p of l) { const m = new THREE.Mesh(p.geo, p.mat); m.position.copy(c).negate(); m.castShadow = m.receiveShadow = true; o.add(m); } g.add(o); group.add(g); wheels.push({ o, k: 2 / (b.max.y - b.min.y) });
    };
    if (state === "A") {
      const bay = 1.115, k = Math.ceil((to - from) / bay), x0 = mid - (k * bay) / 2;
      await Promise.all([put("mach/mach.magneto.slide_a.bay.glb", Array.from({ length: k }, (_, i) => [x0 + (i + 0.5) * bay, 0, 0, P])), put("mach/mach.magneto.slide_a.end.glb", [[x0, 0, 0, P], [x0 + k * bay, 0, 0, 0]]), put("prop/prop.bg.rack_flywheel.glb", [[to + 1.05, 0, 0, H], [to + 1.7, 0, 0.1, H]])]);
    } else {
      const L = to, bay = 1.524, a = 0.46, k = Math.floor((L - 0.9 - a) / bay);
      await Promise.all([put("mach/mach.magneto.line_b.tail.glb", [[0, 0, 0, P]], /sprocket/), turning("mach/mach.magneto.line_b.tail.glb", 0), turning("mach/mach.magneto.line_b.drive.glb", L), put("mach/mach.magneto.line_b.pipe_bay.glb", [0, 1].map((i) => [a + (i + 0.5) * bay * 0.78, 0, 0, P])), put("mach/mach.magneto.line_b.bay.glb", Array.from({ length: k - 1 }, (_, i) => [L - 0.86 - (i + 0.5) * bay, 0, 0, P])), put("mach/mach.magneto.line_b.drive.glb", [[L, 0, 0, P]], /sprocket/), put("mach/mach.magneto.line_b.ledge.glb", shop.x.map((x, i) => [x, UPPER, 0, shop.facing(i) > 0 ? 0 : P])), put("prop/prop.bg.rack_flywheel.glb", [[L + 1.4, 0, -0.1, H], [L + 2.05, 0, 0, H]])]);
    }
    await crates(url, group, [lo, hi], PLAN[state].rail);
    // stock within reach of the line: trays of magnets for its first men, skids of wheels
    const back = state === "A" ? 1.75 : 1.9, tray: [number, number, number, number][] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) tray.push([shop.x[1] + i * 0.52 - 0.6, 0.864 + j * 0.052, -back - 0.05, 0]);
    await Promise.all([put("prop/prop.bench.work.glb", [[shop.x[1] + 0.2, 0, -back, 0]]), put("prop/prop.board.magnets16.glb", tray), put("prop/prop.skid.flywheel.glb", [0, 1, 2].map((i) => [from - 0.6 + i * 0.1, 0, -1.4 - i * 0.62, 0])), put("part/part.flywheel.bare.glb", [0, 1, 2].flatMap((i) => [-0.199, 0.199].flatMap((d) => Array.from({ length: 14 - 3 * i }, (_, j): [number, number, number, number] => [from - 0.6 + i * 0.1 + d, 0.102 + j * 0.034, -1.4 - i * 0.62, i + j * 0.7])))), put("prop/prop.box.tote.glb", [3, 8, 14].filter((k) => k < n).map((k) => [shop.x[k] + 0.3, 0, -1.55, 0.2 * k]))]);
    const box = (x0: number, x1: number, z0: number, z1: number): WalkBlocker => { const a = toWorld(place, x0, z0), b = toWorld(place, x1, z1); return { minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]), minZ: Math.min(a[1], b[1]), maxZ: Math.max(a[1], b[1]) }; };
    const mark = halo(), out: Line = { mark, clatter: new Clatter(shop, place, [from + 0.3, to - 0.3]), wheels, shop, crew, stuff, place, group, from, to, box: [box(from - 0.75, to + 2.3, -0.35, 0.6), box(shop.x[1] - 1.05, shop.x[1] + 1.45, -back - 0.4, -back + 0.4), box(from - 1.1, from + 0.1, -2.9, -1.15)] };
    group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (!m || toned.has(m)) return; toned.add(m); m.shadowSide = THREE.DoubleSide; skin(m); const c = TONE[m.name], x = m as THREE.MeshStandardNodeMaterial; if (m.name === CHAIN) { x.map = x.roughnessMap = x.metalnessMap = null; x.color.setRGB(0.42, 0.4, 0.36); x.roughness = 0.42; x.metalness = 0.55; return; } if (c) { x.color.multiply(new THREE.Color().setRGB(c[0], c[1], c[2])); if (c[3] !== undefined) x.metalness = c[3]; } });
    group.add(mark); group.visible = false; this.scene.add(group); this.now[y] = out; return out;
  }
  /** Both years are there: nothing has to be waited for any more. */
  async ready(): Promise<void> { await this.line("1913"); await this.line("1914"); }
  /** Both years are drawn once while the picture is still dark, so that nothing has to be made later in the open. */
  async warm(draw: () => Promise<unknown>): Promise<void> { const y = this.year; await this.ready(); let drawn: Promise<unknown> | null = null; for (const q of [y === "1913" ? "1914" : "1913", y] as const) { await this.turn(q); this.update(0, 0); drawn = draw(); } await drawn; }
  /** What the first picture of each year needs of its men, between the pictures of the place that is shown. */
  async rehearse(rest: () => Promise<void>): Promise<void> { for (const y of ["1913", "1914"] as const) await (await this.line(y)).crew.prepare(this.t[y], this.entry(y), rest); }
  /** Everything of both years to be seen for a moment, for shaders made ahead (Pipeline.prepare); gives back how it was. */
  readonly all = (): (() => void) => { const was: [THREE.Object3D, boolean, boolean][] = []; this.scene.traverse((o) => { if ((o as THREE.DirectionalLight).isLight) return; was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); return () => { for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } }; };
  async turn(y: Year): Promise<void> { await this.line(y); this.set(y); }
  /** At once, for a year that is there already. */
  set(y: Year): void { const l = this.now[y]!; this.year = y; for (const q of ["1913", "1914"] as const) if (this.now[q]) this.now[q]!.group.visible = q === y; this.hall.setYear(y); l.crew.cut(); }
  /** Year and moment, given from outside. */
  async show(y: Year, seconds: number): Promise<void> { await this.turn(y); this.t[y] = Math.max(SHOWN[STATE[y]][0], Math.min(SHOWN[STATE[y]][1] - 1, seconds)); }

  /** `rate`: seconds of the plant to one of the visitor, 0 while it is paused. */
  update(dt: number, rate: number): void {
    const l = this.now[this.year]!, crew = this.led?.crew ?? l.crew, e = this.c.camera.position; let t = this.t[this.year] + dt * rate; this.jumped = false; if (t > SHOWN[STATE[this.year]][1] - 3) { t = OPENS[this.year]; this.jumped = true; crew.cut(); } this.before = this.jumped ? t : this.t[this.year]; this.soft = this.led?.fast ?? rate > 1.5; this.t[this.year] = t;
    const f = this.heads(); crew.fast = this.soft; crew.hidden = (k) => Math.hypot(f[k][0] - e.x, f[k][1] - e.z) < 0.42 && e.y < 2; const q = this.led; if (q) crew.pose(t - q.pace, q.eye, NOBODY); crew.pose(t, q?.eye ?? e); l.stuff.show(t, crew.men.map((m) => m.solved)); for (const w of l.wheels) w.o.rotation.z = (l.shop.track.speed * t * w.k) % (2 * Math.PI);
    this.hall.update({ year: this.year } as never);
  }
  /** The sounds of this picture, for the engine of the page. */
  sound(out: ScoreOut, ear: { x: number; z: number }): void { out.empty = false; this.now[this.year]!.clatter.add(this.before, this.t[this.year], out, ear, this.soft); }
  /** Middle of every man's head as he bends over his work (world x, z; good to about 0.1 m). */
  private heads(): [number, number][] { const l = this.now[this.year]!; const t = this.t[this.year]; return l.shop.x.map((_, k) => toWorld(l.place, l.shop.place(k, t), l.shop.facing(k) * (PLAN[STATE[this.year]].stand - 0.24))); }
  /** What the visitor walks round: the men and their heads. */
  bodies(): Body[] { const l = this.now[this.year]!, h = this.heads(), z = PLAN[STATE[this.year]].stand; const t = this.t[this.year]; return l.shop.x.flatMap((_, k): Body[] => { const [X, Z] = toWorld(l.place, l.shop.place(k, t), l.shop.facing(k) * (z + 0.12)); return [{ id: `m${k}`, x: X, z: Z }, { id: `m${k}/head`, x: h[k][0], z: h[k][1], of: `m${k}` }]; }); }
  blockers(): WalkBlocker[] { return [...this.hall.blockers!(), ...this.now[this.year]!.box]; }
  /** Place and look of who comes in (world m, rad). */
  entry(y: Year = this.year): { x: number; z: number; yaw: number; pitch: number } { const d = DOOR[y]; return this.beside(d.man, d.at[0], d.at[1], d.look); }
  /** A place `along` and `across` the line (m) from man k and the look at a point there: for films and the story. */
  beside(k: number, along: number, across: number, look: [number, number, number], eye = 1.66): { x: number; z: number; yaw: number; pitch: number } {
    const l = this.now[this.year]!, [x, z] = toWorld(l.place, l.shop.x[k] + along, across), [X, Z] = toWorld(l.place, l.shop.x[k] + look[0], look[1]); return { x, z, yaw: Math.atan2(x - X, z - Z), pitch: Math.atan2(look[2] - eye, Math.hypot(X - x, Z - z)) };
  }
  get line_(): Line { return this.now[this.year]!; }
  /** The line of a year that is there already. */
  lineOf(y: Year): Line { return this.now[y]!; }
  get men(): Crowd { return this.crowd; }
}
