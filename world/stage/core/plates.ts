// The plates of the story (reel.ts) as a file (D580). They are the same on every machine, for the takes, the simulation and its seed are fixed; so they are played once, by
// tools/stage_bake.ts, and the page only reads them. Until 31 December every visitor's machine played them itself, and a cut that passes over six minutes of the plant took a busy one
// a minute and a half in which the story stood still.
//
// Two files a year, each a head (JSON) and packed pieces: the plates, some hundred together; and every few seconds of the story the whole state of simulation and choreography, from
// which the free walk goes on when the story is over or left: so nobody has to play the plant beside the story, not even in the background. Numbers are whole steps of STEPS, each told as the difference to where the last two plates point.
import { AHEAD, type Plate, type Takes } from "./reel";
import type { Year } from "../contract";

/** Steps to the metre, to the radian and so on, in the order of the numbers of a plate (reel.ts, N). A thirty-second of a millimetre: seen from half a metre (row 8) a pixel is a third of one, and a hand on a part must not tremble. */
const M = 32768, R = 32768, U = 16384;
export const STEPS = { men: [M, M, M, R, U, U, M, M, M, U, U, U], cars: [M, M, M, R, M, R, U], trucks: [M, M, M, R, M], piles: [] } as const;
const LISTS = ["men", "cars", "trucks", "piles"] as const;
type List = (typeof LISTS)[number];
export const VERSION = 1;

/** What the plates hang on: every moment that is taken, and how the plant was brought to the first one. Where it differs the file is of another story. */
export function keyOf(o: Takes, how: readonly unknown[]): string {
  let a = 0x811c9dc5, b = 0x1000193; const eat = (x: number): void => { a = Math.imul(a ^ x, 0x01000193); b = Math.imul(b ^ x, 0x5bd1e995); b ^= b >>> 15; };
  for (const v of [o.t, o.rate, o.finest, o.seen, o.told]) for (const x of new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) eat(x);
  for (const c of JSON.stringify([VERSION, o.beats, how])) eat(c.charCodeAt(0)); return [a, b].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

// ------------------------------------------------------------------ numbers

/** What was told of a list last: who, and his numbers in the two plates before. */
class Last { ids: (string | number)[] = []; a = new Float64Array(0); b = new Float64Array(0);
  /** Somebody new begins at nought. */
  turn(ids: (string | number)[], n: number): void { const at = new Map(this.ids.map((id, i) => [id, i])), a = new Float64Array(ids.length * n), b = new Float64Array(ids.length * n); ids.forEach((id, i) => { const j = at.get(id); if (j !== undefined) for (let c = 0; c < n; c++) { a[i * n + c] = this.a[j * n + c]; b[i * n + c] = this.b[j * n + c]; } }); this.ids = ids; this.a = a; this.b = b; }
}
const lasts = (): Record<List, Last> => ({ men: new Last(), cars: new Last(), trucks: new Last(), piles: new Last() });
/** What of a plate is not a number of a list. `k`: which of the takes. */
interface Rest { k: number; f: number; w?: 1; c: Plate["chains"]; e: Plate["events"]; l: [ids: (string | number)[] | 0, news: Plate["men"]["news"]][] }

export class Writing {
  private readonly last = lasts(); private rest: Rest[] = []; private out: number[] = [];
  get length(): number { return this.rest.length; }
  add(k: number, p: Plate): void {
    this.rest.push({ k, f: p.finished, ...(p.way ? { w: 1 as const } : {}), c: p.chains, e: p.events, l: LISTS.map((q) => [p[q].ids ?? 0, p[q].news]) });
    for (const q of LISTS) { const S = STEPS[q], n = S.length, w = this.last[q], v = p[q].n; if (p[q].ids) w.turn(p[q].ids!, n); if (v.length !== w.ids.length * n) throw new Error(`${q}: ${v.length} numbers of ${w.ids.length}`);
      for (let c = 0; c < n; c++) for (let i = c; i < v.length; i += n) { const x = Math.round(v[i] * S[c]); if (!Number.isFinite(x) || Math.abs(x) > 2 ** 40) throw new Error(`${q} ${w.ids[(i - c) / n]}: ${v[i]} is no number for a file`); this.put(x - (2 * w.a[i] - w.b[i])); w.b[i] = w.a[i]; w.a[i] = x; } }
  }
  private put(d: number): void { let z = d < 0 ? -2 * d - 1 : 2 * d; while (z > 127) { this.out.push((z % 128) | 128); z = Math.floor(z / 128); } this.out.push(z); }
  /** The piece so far. The next one goes on where it ends. */
  piece(): Uint8Array { const j = new TextEncoder().encode(JSON.stringify(this.rest)), r = new Uint8Array(4 + j.length + this.out.length); new DataView(r.buffer).setUint32(0, j.length, true); r.set(j, 4); r.set(this.out, 4 + j.length); this.rest = []; this.out = []; return r; }
}

export class Reading {
  private readonly last = lasts();
  /** The plates of a piece, one after the other. All pieces, in their order. */
  *plates(piece: Uint8Array, takes: Pick<Takes, "t">): Generator<{ k: number; plate: Plate }> {
    const j = new DataView(piece.buffer, piece.byteOffset).getUint32(0, true), rest = JSON.parse(new TextDecoder().decode(piece.subarray(4, 4 + j))) as Rest[]; let o = 4 + j;
    for (const r of rest) {
      const strips = LISTS.map((q, l) => { const S = STEPS[q], n = S.length, w = this.last[q], [ids, news] = r.l[l]; if (ids) w.turn(ids, n); const v = new Float32Array(w.ids.length * n), { a, b } = w;
        for (let c = 0; c < n; c++) for (let i = c; i < v.length; i += n) { let z = piece[o++]; if (z > 127) { z -= 128; for (let m = 128; ; m *= 128) { const x = piece[o++]; z += (x & 127) * m; if (x < 128) break; } } const x = 2 * a[i] - b[i] + (z % 2 ? -(z + 1) / 2 : z / 2); b[i] = a[i]; a[i] = x; v[i] = x / S[c]; }
        return { ...(ids ? { ids } : {}), n: v, news }; });
      yield { k: r.k, plate: { stage: "plate", t: takes.t[r.k], men: strips[0], cars: strips[1], trucks: strips[2], piles: strips[3], chains: r.c, events: r.e, finished: r.f, ...(r.w ? { way: true } : {}) } };
    }
  }
}

// ------------------------------------------------------------------ the whole state

/** A state is a net of objects that hold each other, more than JSON can say: every object once, in a list, and its number wherever it is held. Classes are lost, as in a message to a worker (away.ts, freeze and thaw).
 *  What holds no other object (the tracks of wheels and trucks, most of it) is the same in one state after the other: such a row stands once, in `Pool`, for all states of the year. */
type Held = null | boolean | number | string | [number];
type Line = [kind: string, ...Held[]];
const ROWS = { Float64Array, Float32Array, Int32Array, Uint32Array, Int16Array, Uint16Array, Int8Array, Uint8Array } as const;
const UNDEFINED = -1, NAN = -2, INF = -3, MINUS = -4, ZERO = -5, /** Shorter rows (characters) are not worth a place in the pool. */ SHORT = 40;
export class Pool { readonly rows: string[] = []; private readonly at = new Map<string, number>(); no(row: string): number { let n = this.at.get(row); if (n === undefined) { this.at.set(row, (n = this.rows.length)); this.rows.push(row); } return n; } get text(): string { return `[${this.rows.join(",\n")}]`; } }
export function flat(root: object, pool: Pool): string {
  const no = new Map<object, number>(), all: object[] = [], out: string[] = []; let leaf = true;
  const held = (v: unknown): Held => {
    if (v === undefined) return [UNDEFINED]; if (v === null || typeof v === "boolean" || typeof v === "string") return v;
    if (typeof v === "number") return Number.isNaN(v) ? [NAN] : v === Infinity ? [INF] : v === -Infinity ? [MINUS] : Object.is(v, -0) ? [ZERO] : v;
    if (typeof v !== "object") throw new Error(`a ${typeof v} in the state cannot be written down`); leaf = false; let n = no.get(v); if (n === undefined) { no.set(v, (n = all.length)); all.push(v); } return [n];
  };
  held(root);
  for (let i = 0; i < all.length; i++) { const o = all[i], kind = o.constructor?.name; leaf = true; let row: Line;
    if (Array.isArray(o)) row = ["a", ...Array.from(o, held)]; else if (o instanceof Map) row = ["m", ...[...o].flatMap(([k, v]) => [held(k), held(v)])]; else if (o instanceof Set) row = ["s", ...[...o].map(held)];
    else if (kind && kind in ROWS) row = [kind, ...Array.from(o as Float64Array, held)];
    else if (ArrayBuffer.isView(o) || o instanceof ArrayBuffer || o instanceof Date) throw new Error(`a ${kind} in the state: plates.ts does not know it`); else row = ["o", ...Object.entries(o).flatMap(([k, v]) => [k, held(v)])];
    const text = JSON.stringify(row); out.push(leaf && text.length > SHORT ? String(pool.no(text)) : text); }
  return `[${out.join(",")}]`;
}
export function net(text: string, pool: readonly Line[]): unknown {
  const rows = (JSON.parse(text) as (Line | number)[]).map((q) => (typeof q === "number" ? pool[q] : q)), all: any[] = rows.map((q) => (q[0] === "a" ? [] : q[0] === "m" ? new Map() : q[0] === "s" ? new Set() : q[0] === "o" ? {} : new ROWS[q[0] as keyof typeof ROWS](q.length - 1)));
  const of = (h: Held): unknown => (Array.isArray(h) ? (h[0] >= 0 ? all[h[0]] : h[0] === UNDEFINED ? undefined : h[0] === NAN ? NaN : h[0] === INF ? Infinity : h[0] === MINUS ? -Infinity : -0) : h);
  rows.forEach((q, i) => { const o = all[i], w = q[0]; if (w === "m") for (let j = 1; j < q.length; j += 2) o.set(of(q[j]), of(q[j + 1])); else if (w === "s") for (let j = 1; j < q.length; j++) o.add(of(q[j])); else if (w === "o") for (let j = 1; j < q.length; j += 2) o[q[j] as string] = of(q[j + 1]); else for (let j = 1; j < q.length; j++) o[j - 1] = of(q[j]); });
  return all[0];
}

// ------------------------------------------------------------------ the files

export interface Head { version: number; year: Year; key: string; /** How the plant was brought to the first plate; `key` hangs on it. */ how: readonly unknown[]; /** Length of each packed piece. */ pieces: number[] }
/** The first piece is the pool, then one for each state. `told`: second of the story; `t`, `viewT`: moments of the choreography and of the simulation. */
export interface States extends Head { states: { told: number; t: number; viewT: number }[] }
export const named = (year: Year, what: "plates" | "states"): string => `story_${year}.${what}`;
export interface Stand { t: number; viewT: number; state: unknown; snapshot: unknown }
/** Length of the head, head, pieces. */
export function bind<H extends Head>(head: H, parts: readonly Uint8Array[]): Uint8Array { const h = new TextEncoder().encode(JSON.stringify(head)), r = new Uint8Array(4 + h.length + parts.reduce((n, p) => n + p.length, 0)); new DataView(r.buffer).setUint32(0, h.length, true); r.set(h, 4); let o = 4 + h.length; for (const p of parts) { r.set(p, o); o += p.length; } return r; }
async function unpack(b: Uint8Array): Promise<Uint8Array> { return new Uint8Array(await new Response(new Blob([b as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); }
/** A file taken apart; null when it is not of these takes. */
class Bound<H extends Head> {
  private readonly from: number[] = [];
  private constructor(readonly head: H, private readonly file: Uint8Array, at: number) { for (const n of head.pieces) { this.from.push(at); at += n; } if (at !== file.length) throw new Error("a file of the story is cut short"); }
  static of<H extends Head>(file: Uint8Array, key: string): Bound<H> | null { const n = new DataView(file.buffer, file.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(file.subarray(4, 4 + n))) as H; return head.version === VERSION && head.key === key ? new Bound(head, file, 4 + n) : null; }
  piece(i: number): Promise<Uint8Array> { return unpack(this.file.subarray(this.from[i], this.from[i] + this.head.pieces[i])); }
}
/** The states of a year. As soon as they are there, and unseen, the pool is unpacked, which is most of the work, and the last state made ready: at the end of the story, and for a year that is told, nobody shall wait for them. */
export class Stands {
  private readonly pool: Promise<readonly Line[]>; private readonly last: Promise<Stand>;
  private constructor(private readonly f: Bound<States>) { this.pool = this.text(0).then((t) => JSON.parse(t) as Line[]); this.last = this.make(f.head.states.length - 1); this.last.catch(() => undefined); }
  static open(file: Uint8Array, key: string): Stands | null { const f = Bound.of<States>(file, key); return f && new Stands(f); }
  private async text(i: number): Promise<string> { return new TextDecoder().decode(await this.f.piece(i)); }
  /** The plant as it stood at this second of the story, or a few seconds before. */
  async at(second: number): Promise<Stand> { const S = this.f.head.states; let i = 0; while (i < S.length - 1 && S[i + 1].told <= second + 0.25) i++; return i === S.length - 1 ? this.last : this.make(i); }
  private async make(i: number): Promise<Stand> { const S = this.f.head.states, [pool, own] = await Promise.all([this.pool, this.text(i + 1)]); return { t: S[i].t, viewT: S[i].viewT, ...(net(own, pool) as Pick<Stand, "state" | "snapshot">) }; }
}

/** One year read from its file, in place of the choreography that plays (reel.ts, Filming): asked for plates in the same way. */
export class Baked {
  private readonly reading = new Reading(); private now: Generator<{ k: number; plate: Plate }> | null = null; private next_: { k: number; plate: Plate } | null = null; private piece = 0;
  /** The piece after the one that is read. */ private ready: Uint8Array | null = null; private coming = false; private until = -Infinity;
  private constructor(private readonly f: Bound<Head>, private readonly o: Takes, private readonly more: () => void) { this.load(); }
  /** `more`: called when further plates can be had. */
  static open(file: Uint8Array, key: string, o: Takes, more: () => void): Baked | null { const f = Bound.of(file, key); return f && new Baked(f, o, more); }
  private load(): void { if (this.coming || this.ready || this.piece >= this.f.head.pieces.length) return; this.coming = true; void this.f.piece(this.piece++).then((b) => { this.ready = b; this.coming = false; this.more(); }); }
  private look(): { k: number; plate: Plate } | null {
    for (;;) { if (this.next_) return this.next_; const g = this.now?.next(); if (g && !g.done) { this.next_ = g.value; continue; } this.now = null; if (!this.ready) { this.load(); return null; } this.now = this.reading.plates(this.ready, this.o); this.ready = null; this.load(); }
  }
  told(second: number): void { this.until = second + AHEAD; }
  get idle(): boolean { const n = this.look(); return !n || this.o.told[n.k] > this.until; }
  next(): Plate | null { const n = this.look(); this.next_ = null; return n && n.plate; }
}
