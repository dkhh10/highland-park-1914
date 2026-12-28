// Writes assets/stage/magneto/track_[AB].json from the simulation (seed 1).   npx tsx world/stage/magneto/tracks.build.ts
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadScenarioFiles } from "../../../sim/node/files";
import { loadLibrary, resolveMaterial } from "../../src/materials/library";
import { record } from "./timeline";
import { LONG, pack } from "./tracks";
mkdirSync("assets/stage/magneto", { recursive: true });
for (const s of ["A", "B"] as const) { const q = loadScenarioFiles(`magneto_${s}`), text = JSON.stringify(pack(record(s, q.scenario, q.tables, 0, 99, LONG))); writeFileSync(`assets/stage/magneto/track_${s}.json`, text); console.log(s, text.length, "bytes"); }
// the project's own parts and machines the room shows, and their surfaces: only assets/stage ships
const list = ["mach/mach.magneto.chain.segment", "mach/mach.magneto.line_b.bay", "mach/mach.magneto.line_b.drive", "mach/mach.magneto.line_b.ledge", "mach/mach.magneto.line_b.pipe_bay", "mach/mach.magneto.line_b.tail", "mach/mach.magneto.slide_a.bay", "mach/mach.magneto.slide_a.end", "prop/prop.bench.work", "prop/prop.bin.trough.short", "prop/prop.board.magnets16", "prop/prop.bg.rack_flywheel", "prop/prop.bg.flywheel_stock", "prop/prop.rack.magneto_finished", "prop/prop.skid.flywheel", "prop/prop.box.tote", "prop/prop.tool.brace", "prop/prop.tool.geared_driver", "part/part.flywheel.bare", "part/part.magnet.v", "part/part.washer.magnet", "part/part.bolt.magnet", "part/part.spool.support", "part/part.clamp.magnet", "part/part.screw.clamp_brass"];
const lib = loadLibrary(JSON.parse(readFileSync("world/materials/library.json", "utf8"))), slots = new Set<string>();
for (const f of list) {
  const b = readFileSync(`assets/${f}.glb`), n = b.readUInt32LE(12); mkdirSync(`assets/stage/magneto/${f.split("/")[0]}`, { recursive: true }); writeFileSync(`assets/stage/magneto/${f}.glb`, b);
  for (const m of (JSON.parse(b.subarray(20, 20 + n).toString()) as { materials?: { name: string }[] }).materials ?? []) { const r = resolveMaterial(lib, m.name); if (r && r.kind !== "factor") slots.add(r.slot.id); }
}
mkdirSync("assets/stage/magneto/tex", { recursive: true }); for (const s of slots) for (const k of ["albedo", "normal", "orm"]) copyFileSync(`assets/tex/${s}.${k}.webp`, `assets/stage/magneto/tex/${s}.${k}.webp`);
console.log(list.length, "parts,", slots.size, "surfaces");
