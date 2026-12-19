// Writes world/layout/clip_exclusions.json from the face-cover table of world/blender/diag_face_cover.py
// (crowd r07, Part A item 2). A (body, clip) pair is excluded when a hand or the tool's head is in the
// 15 cm box before the face in any sampled frame (hand > 0 % or head > 0 %). The runtime
// (world/src/clipPairing.ts) never assigns an excluded pair.
//
//   npx tsx world/tools/make_clip_exclusions.mts [face_cover.json carry.json brace_chin.json neighbour_pairs.json neighbours_mixed.json]
// crowd r08: the face-cover table is re-measured in full (renders/dev/crowd/r08/face_cover.json): the
// brace clips were re-authored and the named posture variants of the 27-in line now take the line turn
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
// crowd r09: the brace rows re-measured with the D046 0.36 m brace (renders/dev/crowd/r09/face_cover.json; the
// other rows are r08's, unchanged clips) and the chin table re-measured (renders/dev/crowd/r09/brace_chin.json)
const src = process.argv[2] ?? "renders/dev/crowd/r10/face_cover.json";   // crowd r10: brace rows re-measured (mirrored hands), others as r09
const table = JSON.parse(fs.readFileSync(path.resolve(REPO, src), "utf8")) as {
  box: number; fps: number; rows: Record<string, Record<string, { hand: number; head: number; tool: number }>>;
};
const braceRows = table.rows;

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

// brace head above the chin (crowd r08, D043 item 4: the upper hand on the brace head below the chin):
// a brace pair is excluded when, in any frame at the diag's rate, the top of the left hand (on the brace
// head) is above the chin (world/blender/diag_brace_r08.py, chin = head bone + 7.5 cm forward, 2.5 cm
// down at 1.70 m, scaled with stature; estimate)
const chinSrc = process.argv[4] ?? "renders/dev/crowd/r10/brace_chin.json";   // crowd r10: mirrored hands, chin on the right hand
const chinAll = JSON.parse(fs.readFileSync(path.resolve(REPO, chinSrc), "utf8")) as Record<string, { rows: { body: string; variant: string; clip: string; chin_clear_cm: number }[] }>;
const chinRows = Object.values(chinAll)[0].rows;
for (const r of chinRows) {
  if (r.chin_clear_cm >= 0) continue;
  const named = `${r.clip}.${r.variant}`;
  const name = braceRows[r.body]?.[named] ? named : r.clip;
  (excluded[r.body] ??= {})[name] = [excluded[r.body]?.[name], `brace head above the chin (hand ${-r.chin_clear_cm} cm over it)`].filter(Boolean).join("; ");
}

// No brace on the State B (35-in) line (crowd r09, D046 item 2: no source shows one; R003 shows geared
// drivers). A source rule, not a measurement: every fasten.brace.*.h35 clip and named variant is excluded on
// every body, whatever the face and chin tables say (with the 0.36 m brace some h35 pairs measure clean).
const SOURCE_RULE = "no brace on the 35-in line (D046 item 2: no source shows one)";
for (const body of Object.keys(table.rows)) {
  for (const clip of Object.keys(table.rows[body])) {
    if (/^fasten\.brace\.(bolt|screw)\.h35(\.v\d)?$/.test(clip)) {
      (excluded[body] ??= {})[clip] = [excluded[body]?.[clip], SOURCE_RULE].filter(Boolean).join("; ");
    }
  }
}

// Crowd r33 (QA round 18, R003: "forearm raised across his face"): a forearm laid across the face with the hand out
// beside the head passes the hand/tool box above. A pair is also excluded when any point of either forearm (elbow
// to wrist) lies in a face box before the face point in any frame (world/blender/diag_forearm_face.py, 10 fps; box in
// its file). Geared-driver pairs and two brace pairs measure > 0 (renders/dev/crowd/r33/forearm_face.json, MakeHuman joints). Optional 7th argument;
// "-" leaves the rule out (reproduces the r27 table).
const foreSrc = process.argv[7] ?? "renders/dev/crowd/r33/forearm_face.json";
let foreBox = "";
if (foreSrc !== "-") {
  const fore = JSON.parse(fs.readFileSync(path.resolve(REPO, foreSrc), "utf8")) as { box: { halfWidth: number; z0: number; z1: number }; rows: Record<string, Record<string, { forearm: number }>> };
  foreBox = `${Math.round(fore.box.halfWidth * 100)} cm half width, ${Math.round(fore.box.z0 * 100)} to +${Math.round(fore.box.z1 * 100)} cm about the face point${fore.box.forearmRadius ? `, seen from in front, widened by the sleeved forearm radius ${Math.round(fore.box.forearmRadius * 1000) / 10} cm` : ""}`;
  for (const [body, clips] of Object.entries(fore.rows)) {
    for (const [clip, s] of Object.entries(clips)) {
      if (s.forearm > 0) (excluded[body] ??= {})[clip] = [excluded[body]?.[clip], `face: forearm ${s.forearm}% of frames`].filter(Boolean).join("; ");
    }
  }
}

// Substitutes, in order, when no posture variant of a clip is clean on a body: the run-down tools
// stand in for each other (same line height, same kind of fastener first), then the wrench.
// A visual choice (estimate): the operation, its time and its citation are unchanged (sim), only
// the tool drawn in the man's hands differs; reported in the crowd handoff.
// Crowd r08 (QA round 08 N4 and recommendation 5; D039 leans towards the brace): a brace operation
// takes the other brace clip first, then the wrench (a neutral motion with its tip on a bolt head),
// and the geared driver only last.
const substitutes: Record<string, string[]> = {
  "fasten.brace.bolt.<line>": ["fasten.brace.screw.<line>", "fasten.wrench.<line>", "fasten.geared_driver.bolt.<line>", "fasten.geared_driver.screw.<line>"],
  "fasten.brace.screw.<line>": ["fasten.brace.bolt.<line>", "fasten.wrench.<line>", "fasten.geared_driver.screw.<line>", "fasten.geared_driver.bolt.<line>"],
  "fasten.geared_driver.bolt.<line>": ["fasten.brace.bolt.<line>", "fasten.geared_driver.screw.<line>", "fasten.brace.screw.<line>", "fasten.wrench.<line>"],
  "fasten.geared_driver.screw.<line>": ["fasten.brace.screw.<line>", "fasten.geared_driver.bolt.<line>", "fasten.brace.bolt.<line>", "fasten.wrench.<line>"],
};

// Neighbour collisions (crowd r09, QA round 09 R001: a forearm through the neighbour's arm): two men side by
// side at the 27-in line's station spacing, both on the same brace clip, every body and variant pair at four
// phase offsets (world/blender/diag_arms_r09.py --pairs: arm and trunk capsules). Share of pair-phases with
// an arm inside the neighbour, keyed "<variant of the man on the right>|<variant of the man on his left>" (he
// faces the work; his left is the asset's +X). The runtime takes the neighbour variant with the least share
// (world/src/crowd.ts spreadNeighbourVariants). Measurements, kept as text keys with two decimals.
const pairSrc = process.argv[5] ?? "renders/dev/crowd/r10/neighbour_pairs.json";   // crowd r10: re-measured with the mirrored brace
const pairRows = JSON.parse(fs.readFileSync(path.resolve(REPO, pairSrc), "utf8")) as { a: [string, string, string]; b: [string, string, string]; hit_pct: number }[];
const acc: Record<string, Record<string, [number, number]>> = {};
for (const r of pairRows) {
  if (r.a[2] !== r.b[2]) continue;
  const k = `${r.a[1]}|${r.b[1]}`;
  const c = ((acc[r.a[2]] ??= {})[k] ??= [0, 0]);
  c[0] += r.hit_pct > 0 ? 1 : 0;
  c[1] += 1;
}
const neighbourCollision: Record<string, Record<string, number>> = {};
for (const [clip, m] of Object.entries(acc)) {
  neighbourCollision[clip] = {};
  for (const [k, [h, n]] of Object.entries(m).sort(([a], [b]) => a.localeCompare(b))) neighbourCollision[clip][k] = Math.round((100 * h) / n) / 100;
}

// Crowd r10 (QA round 09 R001: the arm through the neighbour came from a wait man beside a magnet man): two
// men side by side on DIFFERENT at-line clips of the 27-in line, every body and variant pair at four phase
// offsets (build/r10/neighbours_mixed.py, the same capsules as diag_arms_r09.py --pairs). Share of pair-phases
// with an arm in the neighbour, keyed "<clip right>|<clip left>" then "<variant right>|<variant left>". The
// runtime takes, for a man whose neighbour plays another clip, the variant with the least share.
// the full pair rows (about 10 MB) stay in build/r10/ (git-ignored); only the derived table is committed
const mixedSrc = process.argv[6] ?? "build/r12/mixed_after.json";   // crowd r12: head and cap capsules added, magnet.h27 turn reworked (build/r12/neighbours_mixed.py)
// crowd r19: the r12 rows are not committed (git-ignored build/); when they are absent, the derived table already in
// world/layout/clip_exclusions.json is carried over unchanged (and the run says so)
const mixedPath = path.resolve(REPO, mixedSrc);
const mixedAll = (fs.existsSync(mixedPath) ? JSON.parse(fs.readFileSync(mixedPath, "utf8")) : { pairs: [], gaze: [] }) as { pairs: { a: [string, string, string]; b: [string, string, string]; hit: number }[]; gaze: { body: string; variant: string; clip: string; elev_max: number }[] };
const mixedCarried = !fs.existsSync(mixedPath);
if (mixedCarried) console.log(`${mixedSrc} not found: neighbourCollision.mixed carried over from world/layout/clip_exclusions.json`);
const macc: Record<string, Record<string, [number, number]>> = {};
for (const r of mixedAll.pairs) {
  if (r.a[2] === r.b[2]) continue;
  const c = (((macc[`${r.a[2]}|${r.b[2]}`] ??= {})[`${r.a[1]}|${r.b[1]}`]) ??= [0, 0]);
  c[0] += r.hit;
  c[1] += 1;
}
const neighbourMixed: Record<string, Record<string, number>> = mixedCarried
  ? JSON.parse(fs.readFileSync(path.join(REPO, "world", "layout", "clip_exclusions.json"), "utf8")).neighbourCollision.mixed
  : {};
for (const [cp, m] of Object.entries(macc).sort(([a], [b]) => a.localeCompare(b))) {
  neighbourMixed[cp] = {};
  for (const [k, [h, n]] of Object.entries(m).sort(([a], [b]) => a.localeCompare(b))) neighbourMixed[cp][k] = Math.round((100 * h) / n) / 100;
}

const out = {
  schema: "clip-exclusions/0.1",
  generator: "world/blender/diag_face_cover.py (measure), world/tools/make_clip_exclusions.mts (this file)",
  reader: "world/src/clipPairing.ts resolvePairing()",
  rule: `A (body, clip) pair is excluded when a hand or the tool's head (grip_head socket) lies in a box of ${Math.round(table.box * 100)} cm half size before the face (face = head bone + 9 cm forward, 2 cm down) in any frame sampled at ${table.fps} fps. Clip names are catalogue names (posture variant suffix included; the unsuffixed clip is the body's own variant).`,
  chinRule: "A brace clip (fasten.brace.*) is also excluded on a body when the top of the hand on the brace head is above the chin in any frame (diag_brace_r08.py, 10 fps; chin = head bone + 7.5 cm forward, 2.5 cm down at 1.70 m stature, scaled; estimate).",
  ...(foreBox ? { forearmRule: `A pair is also excluded when any point of either forearm (elbow to wrist) lies before the face in a box of ${foreBox} in any frame sampled at 10 fps (diag_forearm_face.py; estimate, crowd r33).` } : {}),
  sourceRule: "Every fasten.brace.*.h35 clip and named variant is excluded on every body: no source shows a brace on the State B (35-in) line (D046 item 2).",
  carryRule:"A carry clip (prop unit: place.heavy_part.load/unload, carry.loop) is excluded on a body when the carried wheel holds more than 20 vertices of the carrier's body (hands and fingers not counted) more than 1 cm inside its volume in a held frame (diag_carry.py, 15 fps). A carry clip is never replaced; the man is drawn with another body (carryBodies order, first clean) from the first time he is seen with it.",
  carryBodies: ["b1", "b2", "b5", "b4", "b3"],
  assignment: "Wanted posture variant when clean on the body; else another clean variant of the same clip; else the first clean substitute (substitutes, then work.generic.<line>); background men take backgroundSubstitutes (looping, idle-safe) only.",
  excluded,
  substitutes,
  neighbourRule: "Two men side by side on the same line and the same clip listed here: the later man in line order takes the posture variant with the least share of pair-phases with an arm in his neighbour (key: variant of the man on the right | variant of the man on his left, facing the work; diag_arms_r09.py --pairs at the 27-in line spacing); ties keep the variant that differs from the neighbour's. Crowd r10: two men side by side on the same line and DIFFERENT clips use neighbourCollision.mixed the same way (key: clip of the man on the right | clip of the man on his left, then variant right | variant left; build/r10/neighbours_mixed.py).",
  neighbourCollision: {
    source: "derived: measured from the clips at the 27-in line station spacing (world/blender/diag_arms_r09.py --pairs, arm and trunk capsules, four phase offsets); a share of pair-phases, not a historical input",
    clips: neighbourCollision,
    mixedSource: "derived: measured from the clips at the 27-in line station spacing, two men on different at-line clips (build/r12/neighbours_mixed.py, rows in build/r12/mixed_after.json, not committed; the capsules of diag_arms_r09.py --pairs plus a head capsule and a cap capsule per man (crowd r12), four phase offsets); a share of pair-phases, not a historical input",
    mixed: neighbourMixed,
  },
  backgroundSubstitutes: ["fasten.wrench.<line>", "work.generic.<line>", "place.small_part.<line>"],
};
const dst = path.join(REPO, "world", "layout", "clip_exclusions.json");
fs.writeFileSync(dst, JSON.stringify(out, null, 1) + "\n");
const n = Object.values(excluded).reduce((a, x) => a + Object.keys(x).length, 0);
console.log(`wrote ${path.relative(REPO, dst)}: ${n} excluded (body, clip) pairs`);
