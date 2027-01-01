// Plays the plant of the guided story once and writes its plates down (world/stage/core/plates.ts, D580), so that no visitor's machine has to play them.
//
//   npx tsx tools/stage_bake.ts            both years into build/story/, checked plate by plate, and into dist/stage when that was built from the same code
//   ... --copy                             only that: do the files that lie there fit this code and these scenes? Then into dist/stage (vite.config.ts calls this at the end of a build)
//   ... --piece 120 --every 5              plates in a piece; seconds of the story between two states from which the free walk can go on
//
// The files are products, not sources: never in git. Whoever changes scenes or choreography sees his work at once, for a page that finds no fitting file has its workers play.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { loadScenarioFiles, SCENARIO_DIR } from "../sim/node/files";
import { warmupMs } from "../sim/src/index";
import type { Year } from "../world/stage/contract";
import { PlantHost } from "../world/stage/core/away";
import { STAGE_EVENTS } from "../world/stage/core/director";
import { bind, flat, keyOf, named, Pool, Reading, STEPS, VERSION, Writing, type Head, type States } from "../world/stage/core/plates";
import { ofRecord } from "../world/stage/core/record";
import { Filming, type Film, type Plate } from "../world/stage/core/reel";
import { BEATS, SCENES } from "../world/stage/story/scenes";
import { takesOf } from "../world/stage/story/story";
import { BAKED, SHIPPED, bakedFits, sourceHash } from "./stage_source";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), ".."), OUT = join(REPO, BAKED), YEARS = ["1913", "1914"] as const;
const arg = (n: string, d: number): number => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : Number(process.argv[i + 1]); };
const PIECE = arg("piece", 120), EVERY = arg("every", 5), LEAD: [number, number] = [30, 0.1]; // main.ts, LEAD
const takes = (year: Year, origin: number, scenes = SCENES) => takesOf(scenes, year, origin, year === "1913" && scenes === SCENES ? BEATS : null), mb = (n: number): string => (n / 1e6).toFixed(2);
const headOf = (f: Uint8Array): Head => JSON.parse(new TextDecoder().decode(f.subarray(4, 4 + new DataView(f.buffer, f.byteOffset).getUint32(0, true)))) as Head;

/** Null, or why the files cannot be used. */
function unfit(): string | null {
  if (!YEARS.every((y) => existsSync(join(OUT, named(y, "plates"))) && existsSync(join(OUT, named(y, "states"))))) return "there are none"; if (!bakedFits(REPO)) return "simulation or choreography is another by now";
  for (const y of YEARS) for (const w of ["plates", "states"] as const) { const h = headOf(readFileSync(join(OUT, named(y, w)))); if (h.version !== VERSION || h.key !== keyOf(takes(y, h.how[1] as number), h.how)) return `the scenes of ${y} are others by now`; } return null;
}
function copy(): void {
  const to = join(REPO, "dist/stage", SHIPPED), of = join(to, "source.txt"); if (!existsSync(of)) return console.log("no built site to copy them to; the next build takes them along");
  if (readFileSync(of, "utf8") !== sourceHash(REPO)) return console.log("dist/stage was built from other code: build it again, that takes them along");
  for (const y of YEARS) for (const w of ["plates", "states"] as const) copyFileSync(join(OUT, named(y, w)), join(to, named(y, w))); console.log("plates of the story copied into dist/stage");
}

/** The two files of a year. `scenes`: others for a test. */
export function bake(year: Year, scenes = SCENES, every = EVERY, piece = PIECE): { plates: Uint8Array; states: Uint8Array; say: string } {
  const t0 = performance.now(), f = loadScenarioFiles(year === "1913" ? "chassis_A_sep1913" : "chassis_B", join(SCENARIO_DIR, "slice2")), answers: any[] = [], first: Plate[] = [];
  const host = new PlantHost((m) => { if ("stage" in m && m.stage === "plate") first.push(structuredClone(m)) /* the choreography goes on writing into some of its lists */; else answers.push(m); }, () => undefined /* played on below */), ask = (q: object): any => { host.handle({ id: 1, ...q } as never); const a = answers[answers.length - 1]; if (a.ok === false || a.error) throw new Error(a.error); return a.result; };
  const { shiftMs } = ask({ op: "load", scenario: f.scenario, params: ofRecord(f.tables), seed: 1, logRetainMs: 60 * 60 * 1000 }); ask({ op: "step", untilMs: warmupMs(shiftMs) }); ask({ op: "events", options: { enabled: true, types: STAGE_EVENTS } }); const origin = ask({ op: "view" }).view.t as number;
  const { from, lead } = scenes.find((q) => q.year === year && !q.room)!.plant, [secs, step] = lead ?? LEAD; host.handle({ stage: "seek", id: 2, year, origin, seconds: from!, lead: secs, step, trucks: 0, guest: null });
  const o = takes(year, origin, scenes), film: Film = { stage: "reel", id: 3, year, ...o }; host.handle(film); const reel = host.filming as Filming, key = host.key, how = host.how;
  const writing = new Writing(), reading = new Reading(), pieces: Uint8Array[] = [], pool = new Pool(), states: States["states"] = [], texts: string[] = [], off = { men: 0, cars: 0, trucks: 0 }, turned = { men: 0, cars: 0, trucks: 0 }; let raw = 0, count = 0, ways = 0, kept: { k: number; p: Plate }[] = [];
  // read back at once and held against what was played: the numbers within half a step, everything else the same
  const close = (): void => {
    if (!kept.length) return; const b = writing.piece(); raw += b.length; pieces.push(gzipSync(b, { level: 9 })); let i = 0;
    for (const { k, plate } of reading.plates(b, o)) { const w = kept[i++]; if (w.k !== k) throw new Error("a plate is lost"); const rest = (p: Plate): string => JSON.stringify([p.t, p.way ?? false, p.finished, p.chains, p.events, ...(["men", "cars", "trucks", "piles"] as const).flatMap((l) => [p[l].ids ?? 0, p[l].news])], (_, v: unknown) => { if (typeof v === "number" && !Number.isFinite(v)) throw new Error(`${v} cannot be written into a file`); return v; }); if (rest(w.p) !== rest(plate)) throw new Error(`plate ${k} of ${year} is read otherwise than it was played`);
      for (const l of ["men", "cars", "trucks"] as const) { const n = STEPS[l].length; w.p[l].n.forEach((v, j) => { const d = Math.abs(v - plate[l].n[j]), c = j % n; if (d > 0.5 / STEPS[l][c] + Math.abs(v) * 1.2e-7) throw new Error(`plate ${k}, ${l}: ${v} was read as ${plate[l].n[j]}`); if (c < 3) off[l] = Math.max(off[l], d); else if (c === 3) turned[l] = Math.max(turned[l], d); }); } }
    if (i !== kept.length) throw new Error("plates are lost"); kept = [];
  };
  const take = (k: number, p: Plate): void => { writing.add(k, p); kept.push({ k, p }); count++; if (p.way) ways++; if (kept.length >= piece) close(); };
  // a state at the beginning, after every cut, every few seconds, and at the end
  let told = -Infinity, hid = true; const stand = (k: number): void => { if (o.seen[k] === 1 && (hid && o.told[k] > told + 1 /* not for each photograph of his day (D620) */ || o.told[k] >= told + every || k === o.t.length - 1)) { const s = host.stand(reel); states.push({ told: o.told[k], t: s.t, viewT: s.viewT }); texts.push(flat({ state: s.state, snapshot: s.snapshot }, pool)); told = o.told[k]; } hid = o.seen[k] !== 1 && k > 0 && o.t[k] - o.t[k - 1] > 400; };
  { const at = new Map(Array.from(o.t, (t, k) => [t, k])); for (const p of first) take(at.get(p.t)!, p); } stand(reel.k - 1);
  while (reel.k < o.t.length) { const k = reel.k, p = structuredClone(reel.next()); if (p) take(k, p); stand(k); } close();
  const S = [pool.text, ...texts].map((t) => new Uint8Array(gzipSync(t, { level: 9 }))), a = bind({ version: VERSION, year, key, how, pieces: pieces.map((p) => p.length) }, pieces), b = bind<States>({ version: VERSION, year, key, how, pieces: S.map((p) => p.length), states }, S);
  return { plates: a, states: b, say: `${year}: ${count} plates, ${ways} of them for the ways only, ${mb(a.length)} MB (${mb(raw)} unpacked); ${states.length} states, ${mb(b.length)} MB, at ${states.map((s) => s.told.toFixed(1)).join(" ")} s; read back: men within ${(off.men * 1000).toFixed(3)} mm and ${(turned.men * 1000).toFixed(3)} mrad, cars ${(off.cars * 1000).toFixed(3)} mm, trucks ${(off.trucks * 1000).toFixed(3)} mm; ${((performance.now() - t0) / 1000).toFixed(0)} s` };
}

if (process.argv[1] && resolve(process.argv[1]) !== fileURLToPath(import.meta.url)) { /* asked by a test */ }
else if (process.argv.includes("--copy")) { const why = unfit(); if (why) console.log(`\n*** No plates for the story (${why}): every visitor's machine must play them, and a busy one stands still at the cuts. Run: npx tsx tools/stage_bake.ts ***\n`); else copy(); }
else { const source = sourceHash(REPO); mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, "source.txt"), "being baked"); let n = 0; for (const y of YEARS) { const b = bake(y); writeFileSync(join(OUT, named(y, "plates")), b.plates); writeFileSync(join(OUT, named(y, "states")), b.states); n += b.plates.length + b.states.length; console.log(b.say); } if (sourceHash(REPO) !== source) throw new Error("the code changed while it was played: once more"); writeFileSync(join(OUT, "source.txt"), source); console.log(`together ${mb(n)} MB in ${BAKED}/`); copy(); }
