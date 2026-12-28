// The map of the free walk (D341): the hall with the rows or lines of the year that is shown, the door, the visitor with the way he looks, and his own car; around it the departments of the plan in grey, which are not built
// yet. A click on a place of the hall takes him there. Every place is read from core/plan.ts and world/layout/plant.json; here is only how it is drawn. North is up.
import plant from "../../layout/plant.json";
import type { StageFrame, WalkBlocker, Year } from "../contract";
import { A, B, CAR, COLUMN_X, COLUMN_Z, FT, HALL, START, toLocal, wz } from "./plan";
import { towards } from "./mount";

/** What is to be found where. More places of the page: one row more, with the department of the plan it lies in; `walk`: he can go there. */
export interface Place { id: string; name: string; dept: string; walk: boolean; note: string }
export const PLACES: readonly Place[] = [
  { id: "chassis", name: "Chassis hall", dept: "bldg.johnR.final_assembly", walk: true, note: "" },
  { id: "magneto", name: "Flywheel magneto line", dept: "bldg.shop.transmission_assembly", walk: true, note: "a click takes you there. Its place in the plant is probable, not certain" },
];
export interface Dept { id: string; name: string; X: readonly [number, number]; Y: readonly [number, number]; note: string }
/** The departments around the hall by the names of the plan, without what it adds in brackets. The hall takes the place of those in its own building. */
export const DEPTS: readonly Dept[] = (plant.departments as { id: string; name: string; building: string; footprint: { X: number[]; Y: number[] } }[]).filter((d) => d.building !== "bldg.johnR" && !/aisle|_strip$/.test(d.id)).map((d) => {
  const p = PLACES.find((q) => q.dept === d.id); return { id: d.id, name: p?.name ?? d.name.replace(/\s*\(.*\)/, "").replace(/ Dept$/, "").replace("Mach.", "Machine").replace(" & Miscell.", "").replace("Trans.", "Transmission"), X: d.footprint.X as [number, number], Y: d.footprint.Y as [number, number], note: p?.note ?? "not built yet" };
});
export interface Row { x: number; from: number; to: number }
/** World metres: the rows of standing cars, or the three lines from their south end to where the finished cars wait. */
export const rowsOf = (y: Year): Row[] => (y === "1913" ? A.rows.map((r) => ({ x: r.X * FT, from: wz(A.Y0), to: wz(A.Y0 + A.perRow * A.pitchFt) })) : B.lineX.map((x) => ({ x, from: B.southZ, to: B.southZ - B.starterM })));

/** A car of the rows or lines, or on its way out; not the frames that wait beside the lines of 1914 for their turn. */
export const shown = (c: StageFrame["cars"][number], y: Year): boolean => c.x < HALL.maxX + 3 && (c.stage === "driven_off" || rowsOf(y).some((r) => Math.abs(r.x - c.x) < 0.3));

/** From the world to the sheet (px) and back: k px to the foot, the hall's inner east wall at `right`. */
export interface Sheet { k: number; right: number; top: number; W: number; H: number }
const NORTH = 770, SOUTH = 36, HEAD = 34, FOOT = 8, WIDE = 150, SLIM = 84;
export function sheet(W: number, H: number): Sheet { return { k: (H - HEAD - FOOT) / (NORTH - SOUTH), right: W - (W > 520 ? WIDE : SLIM), top: HEAD, W, H }; }
export const toSheet = (s: Sheet, x: number, z: number): [number, number] => [s.right + (x - HALL.maxX) / FT * s.k, s.top + (NORTH + z / FT) * s.k];
export const fromSheet = (s: Sheet, u: number, v: number): [number, number] => [HALL.maxX + ((u - s.right) / s.k) * FT, ((v - s.top) / s.k - NORTH) * FT];
/** The way he looks as a turn of an arrow that points up (degrees, to the right above 0). */
export const turnOf = (yaw: number): number => (-yaw * 180) / Math.PI;

/** So far he stands from things, from the middle of a man, of a truck (m), and so far clear of a line whose cars come on. He is taken no farther from the place he pointed at than this. Estimates. */
const SIDE = 0.4, MAN = 0.95, TRUCK = 1.6, LANE = CAR.hub + 0.5, FAR = 12;
/** Is this floor one with that before the door, for a walker as wide as the visitor (controls.ts)? Behind racks and benches there are corners without a way out. */
function walkable(blockers: readonly WalkBlocker[]): (x: number, z: number) => boolean {
  const C = 0.15, R = 0.3, nz = Math.ceil((HALL.southZ - HALL.northZ) / C) + 1, nx = Math.ceil((HALL.maxX - HALL.minX) / C) + 1, shut = new Uint8Array(nx * nz), cell = (x: number, z: number): number => Math.round((x - HALL.minX) / C) * nz + Math.round((z - HALL.northZ) / C);
  for (const b of blockers) for (let i = Math.max(0, Math.ceil((b.minX - R - HALL.minX) / C)); i < nx && HALL.minX + i * C < b.maxX + R; i++) for (let k = Math.max(0, Math.ceil((b.minZ - R - HALL.northZ) / C)); k < nz && HALL.northZ + k * C < b.maxZ + R; k++) shut[i * nz + k] = 1;
  let from = cell(HALL.maxX - 0.5, HALL.door.z); while (from >= 0 && shut[from]) from -= nz; const go = from < 0 ? [] : [from]; if (go.length) shut[from] = 2;
  while (go.length) { const o = go.pop()!, k = o % nz; for (const w of [o - nz, o + nz, k ? o - 1 : -1, k < nz - 1 ? o + 1 : -1]) if (w >= 0 && w < nx * nz && !shut[w]) { shut[w] = 2; go.push(w); } }
  return (x, z) => shut[cell(x, z)] === 2;
}
/** Free floor of the hall nearest to where he pointed, from which he can walk on, and a look at the next car; null when there is none. */
export function landing(x: number, z: number, f: Pick<StageFrame, "year" | "men" | "cars" | "trucks">, blockers: readonly WalkBlocker[], yaw = 0): { x: number; z: number; yaw: number; pitch: number } | null {
  const X = Math.max(HALL.minX + 0.7, Math.min(HALL.maxX - 0.7, x)), Z = Math.max(HALL.northZ + 1, Math.min(HALL.southZ - 1, z)), near = blockers.filter((b) => b.minX < X + FAR + 4 && b.maxX > X - FAR - 4 && b.minZ < Z + FAR + 4 && b.maxZ > Z - FAR - 4), rows = f.year === "1914" ? rowsOf("1914") : [];
  const free = (px: number, pz: number): boolean => px > HALL.minX + 0.6 && px < HALL.maxX - 0.6 && pz > HALL.northZ + 0.8 && pz < HALL.southZ - 0.8 && !near.some((b) => px > b.minX - SIDE && px < b.maxX + SIDE && pz > b.minZ - SIDE && pz < b.maxZ + SIDE)
    && !f.men.some((m) => Math.hypot(m.x - px, m.z - pz) < MAN) && !f.trucks.some((t) => Math.hypot(t.x - px, t.z - pz) < TRUCK) && !rows.some((r) => Math.abs(px - r.x) < LANE && pz < r.from + 3 && pz > r.to - 3)
    && !f.cars.some((c) => { const [a, l] = toLocal(c.x, c.z, c.heading, px, pz); return a > -CAR.rear - SIDE && a < CAR.front + SIDE && Math.abs(l) < CAR.hub + SIDE; });
  const leads = walkable(blockers);
  for (let r = 0; r <= FAR; r += 0.25) for (let i = 0, n = Math.max(1, Math.ceil((2 * Math.PI * r) / 0.3)); i < n; i++) {
    const a = (i / n) * 2 * Math.PI, px = X + r * Math.sin(a), pz = Z - r * Math.cos(a); if (!free(px, pz) || !leads(px, pz)) continue;
    // he looks at a car a few steps away, not at a column before it
    const car = f.cars.map((c) => ({ c, d: Math.hypot(c.x - px, c.z - pz) })).filter(({ c, d }) => d > 2.4 && d < 14 && !COLUMN_X.some((cx) => COLUMN_Z.some((cz) => { const t = ((cx - px) * (c.x - px) + (cz - pz) * (c.z - pz)) / (d * d); return t > 0 && t < 1 && Math.abs((cx - px) * (c.z - pz) - (cz - pz) * (c.x - px)) / d < 0.6; }))).sort((p, q) => p.d - q.d)[0]?.c;
    return { x: px, z: pz, ...(car ? ((w) => ({ yaw: w[0], pitch: Math.max(-0.3, w[1]) }))(towards(px, START.eye, pz, [car.x, 0.8, car.z])) : { yaw, pitch: -0.08 }) };
  }
  return null;
}

/** Where the magneto room (its own bays lie in the frame of the hall) is drawn on the sheet: in the middle of its department. */
export function onSheet(x: number, z: number): { x: number; z: number } { const d = DEPTS.find((q) => q.id === PLACES[1].dept)!; return { x: x - (HALL.minX + HALL.maxX) / 2 + ((d.X[0] + d.X[1]) / 2) * FT, z: z - wz(283.3) + wz((d.Y[0] + d.Y[1]) / 2) }; }
export interface MapState { year: Year; /** He is in the magneto room. */ there?: boolean; x: number; z: number; yaw: number; car: { x: number; z: number } | null; cars: StageFrame["cars"] }
/** Words that fit into a box, line by line; null when they do not. Width of a letter and height of a line (px): of the type in shell.css. */
export function fitted(name: string, w: number, h: number, letter = 6, line = 13): string[] | null {
  const out: string[] = []; for (const word of name.split(" ")) { const last = out[out.length - 1]; if (word.length * letter > w - 4) return null; if (last !== undefined && (last.length + 1 + word.length) * letter <= w - 4) out[out.length - 1] = `${last} ${word}`; else out.push(word); } return out.length * line <= h - 2 ? out : null;
}
const n1 = (v: number): string => v.toFixed(1), esc = (s: string): string => s.replace(/&/g, "&amp;");
const NOTE: Record<Year, string> = { "1913": "Each car is built where it stands, in two rows. That the rows stood in this hall is an estimate.", "1914": "Three lines carry the cars north, to the men. Places along the lines are partly estimated." };

export class PlantMap {
  open = false; sheet: Sheet = sheet(600, 600);
  private shown = ""; private since = 1; private readonly draw: HTMLElement; private readonly note: HTMLElement; private readonly text: HTMLElement;
  constructor(private readonly root: HTMLElement, private readonly state: () => MapState, /** Takes him there; false when it cannot be done now. */ private readonly go: (x: number, z: number) => boolean, private readonly changed: (open: boolean) => void, /** To another place that is built; false when it cannot be done now. */ private readonly visit: (id: string) => boolean = () => false) {
    this.draw = root.querySelector<HTMLElement>(".sheet")!; this.note = root.querySelector<HTMLElement>(".said")!; this.text = root.querySelector<HTMLElement>(".year")!;
    this.draw.addEventListener("click", (e) => { const r = this.draw.getBoundingClientRect(); this.point(e.clientX - r.left, e.clientY - r.top); });
  }
  toggle(on = !this.open): void { if (on === this.open) return; this.open = on; this.root.classList.toggle("on", on); this.root.setAttribute("aria-hidden", String(!on)); this.since = 1; this.shown = ""; this.note.textContent = ""; this.changed(on); this.tick(0); }
  /** A click at this place of the sheet. */
  point(u: number, v: number): void {
    const s = this.sheet, [x, z] = fromSheet(s, u, v), slack = (10 / s.k) * FT /* half a finger */;
    if (x > HALL.minX - slack && x < HALL.maxX + slack && z < HALL.southZ + slack && z > HALL.northZ - slack) { if (this.go(x, z)) this.toggle(false); else this.note.textContent = "There is no free floor just now. Try a place beside it."; return; }
    const d = DEPTS.find((q) => x / FT > q.X[0] && x / FT < q.X[1] && -z / FT > q.Y[0] && -z / FT < q.Y[1]); const p = d && PLACES.find((w) => w.dept === d.id && w.walk); if (p) { if (this.state().there) this.note.textContent = "You are here."; else if (this.visit(p.id)) this.toggle(false); else this.note.textContent = "Not just now. Try again in a moment."; return; }
    this.note.textContent = d ? `${d.name}: ${d.note}.` : x > HALL.maxX ? "John R Street. The door leads to it." : "";
  }
  /** Each frame; drawn ten times a second. */
  tick(dt: number): void {
    if (!this.open) return; this.since += dt; if (this.since < 0.1) return; this.since = 0;
    const q = this.state(), W = this.draw.clientWidth, H = this.draw.clientHeight, key = `${q.year} ${W} ${H}`; if (!W || !H) return;
    if (key !== this.shown) { this.shown = key; this.sheet = sheet(W, H); this.text.textContent = NOTE[q.year]; this.draw.innerHTML = this.ground(q.year); }
    this.live(q);
  }
  private ground(year: Year): string {
    const s = this.sheet, at = (x: number, z: number) => toSheet(s, x, z), box = (X: readonly number[], Y: readonly number[]) => { const [u, v] = at(X[0] * FT, wz(Y[1])); return { u, v, w: (X[1] - X[0]) * s.k, h: (Y[1] - Y[0]) * s.k }; };
    const depts = DEPTS.map((d) => ({ d, b: box(d.X, d.Y) })).map(({ d, b }) => { const u = Math.max(1, b.u), v = Math.max(s.top - 2, b.v); return { d, u, v, w: b.u + b.w - u, h: Math.min(b.v + b.h, s.H - 1) - v }; }).filter((b) => b.w > 14 && b.h > 14).map(({ d, u, v, w, h }) => {
      // across the box, or along it when it is slim; what fits in neither way is told by a click
      const across = fitted(d.name, w, h), l = across ?? fitted(d.name, h, w) ?? [], cx = u + w / 2, cy = v + h / 2, turn = across ? "" : ` transform="rotate(-90 ${n1(cx)} ${n1(cy)})"`, y0 = cy - (l.length - 1) * 6.5 + 4;
      return `<g class="dept${PLACES.some((p) => p.dept === d.id && p.walk) ? " open" : ""}" data-id="${d.id}"><title>${esc(d.name)}: ${d.note}</title><rect x="${n1(u + 1)}" y="${n1(v + 1)}" width="${n1(Math.max(1, w - 2))}" height="${n1(Math.max(1, h - 2))}"/>${l.map((t, i) => `<text x="${n1(cx)}" y="${n1(y0 + i * 13)}"${turn}>${esc(t)}</text>`).join("")}</g>`;
    }).join("");
    const [hu, hv] = at(HALL.minX, HALL.northZ), [hr, hs] = at(HALL.maxX, HALL.southZ), [du, dv] = at(HALL.door.x, HALL.door.z), dh = Math.max(5, (HALL.door.halfW / FT) * s.k), rows = rowsOf(year).map((r) => { const [u, a] = at(r.x, r.from), [, b] = at(r.x, r.to); return year === "1913" ? `<line class="row" x1="${n1(u)}" x2="${n1(u)}" y1="${n1(a)}" y2="${n1(b)}"/>` : `<g class="line"><line x1="${n1(u)}" x2="${n1(u)}" y1="${n1(a)}" y2="${n1(b)}"/><path d="M${n1(u - 3.5)} ${n1(b + 1)}l3.5 -7l3.5 7z"/></g>`; }).join("");
    return `<svg width="${s.W}" height="${s.H}" role="img" aria-label="Map of the chassis hall in ${year}">${depts}<g class="hall"><rect x="${n1(hu)}" y="${n1(hv)}" width="${n1(hr - hu)}" height="${n1(hs - hv)}"/><text x="${n1(hr)}" y="${s.top - 14}">${PLACES[0].name}, ${year}</text></g>${rows}<path class="cars"/><line class="door" x1="${n1(du)}" x2="${n1(du)}" y1="${n1(dv - dh)}" y2="${n1(dv + dh)}"/><text class="street" transform="translate(${n1(s.W - 8)} ${n1(at(0, wz(150))[1])}) rotate(-90)">John R Street</text><text class="north" x="${n1(s.W - 6)}" y="${s.top - 14}">&#8593; north</text><g class="tags"></g><circle class="own" r="7"/><g class="you"><path d="M0 0L-11 -26A28 28 0 0 1 11 -26Z"/><circle r="5.5"/></g></svg>`;
  }
  private live(q: MapState): void {
    const s = this.sheet, svg = this.draw.firstElementChild!, find = (c: string) => svg.querySelector(c)!, inside = (p: [number, number]): [number, number] => [Math.max(8, Math.min(s.W - 8, p[0])), Math.max(8, Math.min(s.H - 8, p[1]))], you = inside(toSheet(s, q.x, q.z)), own = q.car && inside(toSheet(s, q.car.x, q.car.z)), door = toSheet(s, HALL.door.x, HALL.door.z);
    // each car as a bar as long as it is
    find(".cars").setAttribute("d", q.cars.filter((c) => shown(c, q.year)).map((c) => { const [u, v] = toSheet(s, c.x, c.z), l = (CAR.front / FT) * s.k, a = l * Math.sin(c.heading), b = l * Math.cos(c.heading); return `M${n1(u - a)} ${n1(v - b)}L${n1(u + a)} ${n1(v + b)}`; }).join(""));
    find(".you").setAttribute("transform", `translate(${n1(you[0])} ${n1(you[1])}) rotate(${n1(turnOf(q.yaw))})`);
    const o = find(".own") as SVGElement; o.style.display = own ? "" : "none"; if (own) { o.setAttribute("cx", n1(own[0])); o.setAttribute("cy", n1(own[1])); }
    // the words stand beside the hall, each tied to its thing, and never on one another
    const tags = [{ c: "tdoor", t: s.W > 520 ? "door to the street" : "door", p: door }, ...(q.there ? [] : [{ c: "tyou", t: "you", p: you }]), ...(own ? [{ c: "town", t: "your car", p: own }] : [])].sort((a, b) => a.p[1] - b.p[1]).map((t) => ({ ...t, y: t.p[1] }));
    for (let i = 1; i < tags.length; i++) tags[i].y = Math.max(tags[i].y, tags[i - 1].y + 16); for (let i = tags.length - 1, most = s.H - 8; i >= 0; i--, most -= 16) tags[i].y = Math.min(tags[i].y, most);
    find(".tags").innerHTML = tags.map((t) => { const u = s.right + 12; return `<g class="${t.c}"><path d="M${n1(s.right + 2)} ${n1(t.p[1])}L${n1(u)} ${n1(t.y)}"/><text x="${n1(u + 4)}" y="${n1(t.y + 4)}">${t.t}</text></g>`; }).join("");
  }
}
