// Writes world/layout/clip_exclusions.json from the face-cover table of world/blender/diag_face_cover.py
// (crowd r07, Part A item 2). A (body, clip) pair is excluded when a hand or the tool's head is in the
// 15 cm box before the face in any sampled frame (hand > 0 % or head > 0 %). The runtime
// (world/src/clipPairing.ts) never assigns an excluded pair.
//
//   npx tsx world/tools/make_clip_exclusions.mts renders/dev/crowd/r07/face_cover.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const src = process.argv[2] ?? "renders/dev/crowd/r07/face_cover.json";
const table = JSON.parse(fs.readFileSync(path.resolve(REPO, src), "utf8")) as {
  box: number; fps: number; rows: Record<string, Record<string, { hand: number; head: number; tool: number }>>;
};

// the reason is kept as text: these are measurements (renders/dev/crowd/r07/*.json), not layout
// inputs, and must not read as unattributed layout numbers (check 7, world/layout/*.json)
const excluded: Record<string, Record<string, string>> = {};
for (const [body, clips] of Object.entries(table.rows)) {
  excluded[body] = {};
  for (const [clip, s] of Object.entries(clips).sort(([a], [b]) => a.localeCompare(b))) {
    if (s.hand > 0 || s.head > 0) excluded[body][clip] = `face: hand ${s.hand}%, tool head ${s.head}% of frames`;
  }
}
// carried flywheel through the carrier (world/blender/diag_carry.py): a carry pair is excluded when
// a held frame has more than CARRY_MAX body vertices (of about 14k; hands and fingers not counted)
// more than 1 cm inside the wheel: a few vertices of the thigh grazing the rim at the skid pick are
// tolerated, a wheel through the arm or the head (QA round 07, W04: hundreds) is not
const CARRY_MAX = 20;
const carrySrc = process.argv[3] ?? "renders/dev/crowd/r07/carry.json";
const carry = JSON.parse(fs.readFileSync(path.resolve(REPO, carrySrc), "utf8")) as { rows: Record<string, Record<string, { hit: number; arm: number; trunk: number }>> };
for (const [body, clips] of Object.entries(carry.rows)) {
  for (const [clip, s] of Object.entries(clips)) {
    if (s.arm + s.trunk > CARRY_MAX) (excluded[body] ??= {})[clip] = [excluded[body]?.[clip], `carry: wheel through ${s.arm} arm and ${s.trunk} trunk/head vertices`].filter(Boolean).join("; ");
  }
}

// Substitutes, in order, when no posture variant of a clip is clean on a body: the run-down tools
// stand in for each other (same line height, same kind of fastener first), then the wrench.
// A visual choice (estimate): the operation, its time and its citation are unchanged (sim), only
// the tool drawn in the man's hands differs; reported in the crowd handoff.
const substitutes: Record<string, string[]> = {
  "fasten.brace.bolt.<line>": ["fasten.geared_driver.bolt.<line>", "fasten.brace.screw.<line>", "fasten.geared_driver.screw.<line>", "fasten.wrench.<line>"],
  "fasten.brace.screw.<line>": ["fasten.geared_driver.screw.<line>", "fasten.brace.bolt.<line>", "fasten.geared_driver.bolt.<line>", "fasten.wrench.<line>"],
  "fasten.geared_driver.bolt.<line>": ["fasten.brace.bolt.<line>", "fasten.geared_driver.screw.<line>", "fasten.brace.screw.<line>", "fasten.wrench.<line>"],
  "fasten.geared_driver.screw.<line>": ["fasten.brace.screw.<line>", "fasten.geared_driver.bolt.<line>", "fasten.brace.bolt.<line>", "fasten.wrench.<line>"],
};

const out = {
  schema: "clip-exclusions/0.1",
  generator: "world/blender/diag_face_cover.py (measure), world/tools/make_clip_exclusions.mts (this file)",
  reader: "world/src/clipPairing.ts resolvePairing()",
  rule: `A (body, clip) pair is excluded when a hand or the tool's head (grip_head socket) lies in a box of ${Math.round(table.box * 100)} cm half size before the face (face = head bone + 9 cm forward, 2 cm down) in any frame sampled at ${table.fps} fps. Clip names are catalogue names (posture variant suffix included; the unsuffixed clip is the body's own variant).`,
  carryRule: "A carry clip (prop unit: place.heavy_part.load/unload, carry.loop) is excluded on a body when the carried wheel holds more than 20 vertices of the carrier's body (hands and fingers not counted) more than 1 cm inside its volume in a held frame (diag_carry.py, 15 fps). A carry clip is never replaced; the man is drawn with another body (carryBodies order, first clean) from the first time he is seen with it.",
  carryBodies: ["b1", "b2", "b5", "b4", "b3"],
  assignment: "Wanted posture variant when clean on the body; else another clean variant of the same clip; else the first clean substitute (substitutes, then work.generic.<line>); background men take backgroundSubstitutes (looping, idle-safe) only.",
  excluded,
  substitutes,
  backgroundSubstitutes: ["fasten.wrench.<line>", "work.generic.<line>", "place.small_part.<line>"],
};
const dst = path.join(REPO, "world", "layout", "clip_exclusions.json");
fs.writeFileSync(dst, JSON.stringify(out, null, 1) + "\n");
const n = Object.values(excluded).reduce((a, x) => a + Object.keys(x).length, 0);
console.log(`wrote ${path.relative(REPO, dst)}: ${n} excluded (body, clip) pairs`);
