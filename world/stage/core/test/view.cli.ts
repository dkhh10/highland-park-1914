// One car of each year with the one key, and at every step how much of hands, part, man and car is free to see from where the page puts him:
//   npx tsx world/stage/core/test/view.cli.ts 1914 --at 2000 --line 2 [--every 0.5] [--out file.json]
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three/webgpu";
import type { Year } from "../../contract";
import { contact, type Picture } from "../../cars/test/contact";
import type { Need } from "../need";
import type { P3 } from "../journey";
import { B, toLocal } from "../plan";
import { Guest } from "./own";
import { Scene, seeing, things, type Seeing } from "./view";

const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, year = process.argv[2] as Year, line = Number(arg("line", "0")), every = Number(arg("every", "0.5")), hall = await things();
const lay = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<Year, number[][]> }, blockers = lay.blockers[year].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ }));
interface Row extends Seeing { loc: number[]; site: unknown; best: unknown; t: number; part: string & number; name: string; now: string; op: number; eye: number[]; mode: string }
const EARLY = ["axles", "front_axle", "tank", "frame", "wheels", "motor"]; const rows: Row[] = []; let site: unknown = null, best: unknown = null, n: Need, at: number[] = [], told = "", mode = "", T = 0;
await contact({ play: (each: (s: never) => void) => {
  const g = new Guest(year, Number(arg("at", year === "1913" ? "300" : "2000")), blockers), F = g.follow as unknown as { anew(): void; frame: { cars: { id: number; x: number }[] }; h: { about(u: number): Need | null }; adopt(u: number): void; toCar(): void };
  if (line) { const c = g.frame.cars.filter((q) => (year === "1914" ? Math.abs(q.x - B.lineX[line - 1]) < 0.3 : (q.x > 241) === (line === 1))).map((q) => ({ q, n: F.h.about(q.id) })).filter((e) => e.n && EARLY.includes(e.n.part)).sort((a, b) => EARLY.indexOf(a.n!.part) * 1000 + (a.n!.soon ?? 999) - EARLY.indexOf(b.n!.part) * 1000 - (b.n!.soon ?? 999))[Number(arg("nth", "0"))]; F.adopt(c.q.id); F.toCar(); } else F.anew();
  let since = 0, last = -9, i = 0, plant = g.plant.t; for (; i < 15 * 420; i++) {
    const l = g.step(1 / 15); if (!l.need || l.need.out === "parked") break; since = g.follow.running ? 0 : since + 1 / 15; if (since > 1.5) g.key("N");
    if (l.need.going && l.need.part !== "out" && l.rate <= 4.2 && l.mode !== "going" && l.t - last >= every) { last = l.t; n = l.need; T = l.t; told = l.words.now; mode = l.mode; { const F2 = g.follow as unknown as { work(n: Need): { here(e: number[]): number; place(b: unknown, f: number[], now: boolean): { at: P3; worth: number } | null } | null }, w = F2.work ? F2.work(n) : null; site = w && w.here([g.v.x, g.v.z]); if (process.argv.includes("--best")) { const b = w?.place(blockers, [g.v.x, g.v.z], true); best = b && { at: toLocal(n.x, n.z, n.heading, b.at[0], b.at[2]), s: b.worth }; } } at = [g.v.x, g.v.y, g.v.z, g.v.yaw, g.v.pitch]; each({ t: l.t, shot: 0, year, at: at as never, f: { ...l.frame, dt: Math.max(1 / 30, l.plant - plant), speed: 1 }, clock: 1, lines: false, plant: l.plant } as never); plant = l.plant; }
  } console.error(`${year} car ${g.follow.own[year]}: ${i / 15} s`);
}, look: (P: Picture) => { const e = new THREE.Vector3(at[0], at[1], at[2]), S = new Scene(P, hall, e); rows.push({ ...(seeing(S, n, e, at[3], at[4]) as Row), t: T, loc: toLocal(n.x, n.z, n.heading, at[0], at[2]).map((v) => +v.toFixed(2)), site, best, name: n.missing ?? n.part, now: told, op: n.op, eye: at.map((v) => +v.toFixed(2)), mode }); } } as never);
const by = new Map<string, Row[]>(); for (const r of rows) by.set(r.name, [...(by.get(r.name) ?? []), r]);
const mean = (l: number[]): string => { const q = l.filter((v) => v >= 0); return q.length ? (q.reduce((a, b) => a + b, 0) / q.length).toFixed(2) : "  - "; };
for (const [k, l] of by) { const why = new Map<string, number>(); for (const r of l) for (const b of r.by) { const [, w, c] = /(.*) (\d+)$/.exec(b)!; const key = w.startsWith("man") ? "man" : w; why.set(key, (why.get(key) ?? 0) + Number(c)); }
  console.log(`${year} L${line} ${k.padEnd(12)} looks ${String(l.length).padStart(3)} hands ${mean(l.map((r) => r.hands))} part ${mean(l.map((r) => r.part as unknown as number))} man ${mean(l.map((r) => r.man))} car ${mean(l.map((r) => r.car))} clutter ${mean(l.map((r) => r.clutter))} no hand seen ${(l.filter((r) => r.hands >= 0 && r.hands < 0.3).length / l.length).toFixed(2)} far ${mean(l.map((r) => r.far))} | ${[...why].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, c]) => `${w} ${c}`).join(", ")}`); }
if (arg("out", "")) writeFileSync(arg("out", ""), JSON.stringify(rows));
process.exit(0);
