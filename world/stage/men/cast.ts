// Who a worker is: outfit, head, colours and height, fixed by his number for the whole year (D252; the same number does
// other work in the other year, so clothes are dealt for each year). Pure. Neighbours carry following numbers, so following numbers never share an outfit or a head.
import type { Year } from "../contract";
import { sizeOf, spread, widthOf } from "./timing";

type RGB = readonly number[];
export interface Wardrobe {
  /** `body`: heads and outfits belong together when both or neither are for the stout body C. */
  outfits: { body: string; foreman?: boolean; /** A long apron with a bib. */ apron?: boolean; /** How often the cut is dealt against the others (1). */ share?: number; dyes: { shirt: RGB[]; trousers: RGB[]; outer: RGB[] | null } }[];
  heads: { body: string; tone: RGB; /** No hat: dealt half as often as a head with one. */ bare?: boolean }[];
}
export interface Cast { /** 0..1, places his stains. */ own: number; outfit: number; head: number; scale: number; /** Build: breadth against height. */ wide: number; tints: [number[], number[], number[], number[]] }
/** One man in so many is a foreman: 255 of about 13,000 stood above the ordinary workman (S001 p.46); rounded, estimate. */
export const FOREMAN_EVERY = 48;
/** Tone the arm maps are painted in (linear); a man's hands take the tone of his face from it. */
export const ARM_TONE = [.45, .275, .195];

/** Who takes the big parts in his arms or lifts them from the floor (numbers of the simulation, checked in test/dress.test.ts) wears no apron: it would catch between his chest and his knees or the part (estimate). Nor do the three who get on the car and drive it off: this cloth goes with the bones and stood out like a bag as they climbed and sat (F109).
 * 1913: axles and frames, wheels, then the motor gangs. 1914: tank, motor hoist, dash, wheels, radiator; 82, 146 and 210 drive. */
const LIFTS_1914: ReadonlySet<number> = new Set([29, 32, 33, 44, 66, 67, 74, 82, 94, 96, 97, 109, 130, 131, 138, 146, 157, 160, 161, 172, 194, 195, 202, 210]);
export const lifts = (n: number, year: Year): boolean => (year === "1914" ? LIFTS_1914.has(n) : (n >= 1 && n <= 320) || (n >= 501 && n <= 600)); // the men of the trucks (deliver.ts) are 501 to 600
/** Men this far apart in number share neither outfit nor head. */
export const APART = 4;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Outfit and head of the men 0..count-1, dealt one after the other: the least used thing none of the last men has. */
export function deal(count: number, w: Wardrobe, year: Year): [number, number][] {
  const out: [number, number][] = [], used = w.outfits.map(() => 0), worn = w.heads.map(() => 0), pair = new Map<string, number>(), plain = range(w.outfits.length).filter((i) => !w.outfits[i].foreman), boss = range(w.outfits.length).filter((i) => w.outfits[i].foreman);
  const best = (l: number[], cost: (i: number) => number) => l.reduce((a, b) => (cost(b) < cost(a) ? b : a), l[0]);
  for (let n = 0; n < count; n++) {
    const last = out.slice(-APART), free = (l: number[], q: 0 | 1) => { const f = l.filter((i) => !last.some((c) => c[q] === i)); return f.length ? f : l; };
    const o = boss.length && n % FOREMAN_EVERY === 17 ? boss[Math.floor(n / FOREMAN_EVERY) % boss.length] : best(free(lifts(n, year) ? plain.filter((i) => !w.outfits[i].apron) : plain, 0), (i) => (used[i] + 0.5) / (w.outfits[i].share || 1) + 1.5 * spread(n + 31 * i, 0));
    const fit = range(w.heads.length).filter((i) => (w.heads[i].body === "C") === (w.outfits[o].body === "C")), h = best(free(fit, 1), (i) => worn[i] + 2 * (pair.get(`${o}/${i}`) ?? 0) + spread(n + 17 * i, 1));
    used[o]++; worn[h] += w.heads[h].bare ? 2 : 1; pair.set(`${o}/${h}`, (pair.get(`${o}/${h}`) ?? 0) + 1); out.push([o, h]);
  }
  return out;
}
/** How dirty a man's clothes are, 0..1: about three in ten nearly clean, few filthy (estimate). */
export const soiled = (n: number): number => { const u = spread(n, 5); return u < 0.3 ? 0.08 + 0.5 * u : 0.25 + 0.75 * ((u - 0.3) / 0.7) ** 1.4; };
/** The story (story/scenes.ts): a man who has the looks of another number and year, so that one is known again in both years. His size stays his own: his hands and feet are reckoned from it. */
export const LOOKS_OF: Partial<Record<Year, Record<number, readonly [n: number, year: Year]>>> = {};
const dealt = new WeakMap<Wardrobe, Partial<Record<Year, [number, number][]>>>();
/** The simulation numbers its men up to 600; higher numbers repeat the deal. */
const DEAL = 1200;

export function castOf(n: number, w: Wardrobe, year: Year = "1914"): Cast {
  const as = LOOKS_OF[year]?.[n]; if (as && (as[0] !== n || as[1] !== year)) return { ...castOf(as[0], w, as[1]), scale: sizeOf(n), wide: widthOf(n) };
  let y_ = dealt.get(w); if (!y_) dealt.set(w, (y_ = {})); const d_ = (y_[year] ??= deal(DEAL, w, year)); const [outfit, head] = d_[n % DEAL];
  const pick = (t: RGB[], q: number) => t[Math.floor(spread(n, q) * t.length) % t.length].map((x) => x * (0.9 + 0.2 * spread(n, q + 4))), d = w.outfits[outfit].dyes, dirt = w.outfits[outfit].foreman ? 0.12 : soiled(n);
  const trousers = pick(d.trousers, 1), tone = w.heads[head].tone;
  return { own: spread(n, 6), outfit, head, scale: sizeOf(n), wide: widthOf(n), tints: [[...pick(d.shirt, 0), dirt], [...trousers, dirt], [...(d.outer ? pick(d.outer, 2) : trousers), dirt], [...tone.map((x, i) => x / ARM_TONE[i]), 1]] };
}
