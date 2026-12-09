// Check 4, lifelike visuals (docs/quality_checklist.md section 4). Critic-run: the QA critic
// writes docs/qa/round-NN.visual.json (schema hp-check4-visual/1, below); the scorer validates it
// and computes every figure itself (it never reads a declared score or pass).
//
//   {"schema": "hp-check4-visual/1", "round": 5, "critic": "who, model, date",
//    "photos": [{"photo": "R001", "render": "renders/round-05/R001_A_t1800_photo1914.png",
//                "rubric": {"geometry": 2, "materials": 1, "lighting": 2, "people": 1, "props": 2, "period": 3},
//                "notes": "..."}],
//    "blind": {"pairs": "renders/round-05/blind/pairs.json", "viewer": "who looked",
//              "viewerSawImagesBefore": false,
//              "picks": [{"pair": "P01", "pick": "left" | "right", "confidence": 0.5..1}]},
//    "tour": [{"waypoint": "W01", "render": "renders/round-05/tour/W01.png", "rubric": {...}}]}
//
// Validation (any problem refuses the file: score 0 with the problems listed):
// - rubric: the six criteria of checklist 4a, each a number from 1 to 5;
// - every photo render has its sidecar (<render>.json, written by `npm run render`) proving the
//   matched camera: cameraPoseVerified true, camera = the photo id, state = the camera file's
//   state, and the recorded final pose equal (1 mm, 1e-4 rad, 1e-3 deg hfov) to the pose the scorer
//   computes from world/cameras/<id>.json; the PNG's SHA-256 equals the sidecar's;
// - blind: the pair set written by scorer/visual/blind_pairs.ts (manifest + key committed by
//   SHA-256), every pair picked exactly once, every pair image and render unchanged, every
//   render one of the scored photo renders;
// - tour renders: sidecar with the pose, SHA-256 match, width >= 3840 (4K).
//
// Figures: photo rubric average (mean over photos of the six-criterion mean), tour rubric average,
// fool rate = share of pairs picked wrong or with confidence under 0.6.
// Pass (all of): photo rubric >= 3.5; tour complete (10 waypoints) with rubric >= 3.5; fool rate
// >= 10 %; the blind test was blind (viewerSawImagesBefore false); at least 20 reference photos
// scored (checklist 4; flagged below 20 until the chief architect rules on the per-slice reading).
// Excellent: the same with 4.5 and 40 %.
// Score (0..100) = mean of R = 100 x (rubric average over all scored images - 1) / 4 and
// F = 100 x min(1, fool rate / 0.40).

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { plantToWorld } from "../../world/src/frame";
import type { CheckResult, ScorerContext } from "../lib/types";

export const VISUAL_SCHEMA = "hp-check4-visual/1";
export const PAIRS_SCHEMA = "hp-blind-pairs/1";
export const KEY_SCHEMA = "hp-blind-key/1";
export const CRITERIA = ["geometry", "materials", "lighting", "people", "props", "period"] as const;
export const MIN_PHOTOS = 20;
export const TOUR_WAYPOINTS = 10;
export const TOUR_MIN_WIDTH = 3840;
export const THRESH = { passRubric: 3.5, passFool: 0.1, excRubric: 4.5, excFool: 0.4, confident: 0.6 } as const;
const POSE_TOL = { m: 1e-3, rad: 1e-4, deg: 1e-3 };

export const sha256 = (buf: Buffer): string => createHash("sha256").update(buf).digest("hex");

type Rubric = Record<(typeof CRITERIA)[number], number>;
interface CameraFile { photo: string; state: string; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg?: number; focalLength_mm_35eq?: number }

/** The matched pose of world/src/cameras.ts toMatched(), recomputed (same frame conversion). */
export function expectedPose(c: CameraFile): { position: [number, number, number]; yaw: number; pitch: number; hfovDeg: number } {
  const p = plantToWorld(c.position), t = plantToWorld(c.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  const hfov = c.hfov_deg ?? (c.focalLength_mm_35eq ? (2 * Math.atan(36 / (2 * c.focalLength_mm_35eq)) * 180) / Math.PI : 55);
  return { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: hfov };
}

const angDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

function rubricProblems(r: unknown, where: string): string[] {
  if (!r || typeof r !== "object") return [`${where}: rubric missing`];
  const out: string[] = [];
  for (const k of CRITERIA) {
    const v = (r as Record<string, unknown>)[k];
    if (typeof v !== "number" || !(v >= 1 && v <= 5)) out.push(`${where}: rubric.${k} must be a number from 1 to 5 (got ${JSON.stringify(v)})`);
  }
  const extra = Object.keys(r).filter((k) => !(CRITERIA as readonly string[]).includes(k));
  if (extra.length) out.push(`${where}: unknown rubric criteria ${extra.join(", ")}`);
  return out;
}
const rubricMean = (r: Rubric) => mean(CRITERIA.map((k) => r[k]));

function readJson(path: string): { ok: true; v: Record<string, unknown> } | { ok: false; why: string } {
  if (!existsSync(path)) return { ok: false, why: "missing" };
  try {
    return { ok: true, v: JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown> };
  } catch (e) {
    return { ok: false, why: `not JSON (${(e as Error).message})` };
  }
}

/** Checks one render + sidecar; for a matched photo also the camera pose. Returns problems and the PNG hash. */
export function verifyRender(root: string, render: string, photo: string | null): { problems: string[]; pngSha: string | null; sidecar: Record<string, unknown> | null } {
  const problems: string[] = [];
  const png = join(root, render);
  if (typeof render !== "string" || !render.endsWith(".png")) return { problems: [`${render}: render must be a .png path`], pngSha: null, sidecar: null };
  if (!existsSync(png)) return { problems: [`${render}: file missing`], pngSha: null, sidecar: null };
  const pngSha = sha256(readFileSync(png));
  const sc = readJson(png.replace(/\.png$/, ".json"));
  if (!sc.ok) return { problems: [`${render}: sidecar ${render.replace(/\.png$/, ".json")} ${sc.why}`], pngSha, sidecar: null };
  const s = sc.v;
  if (s.pngSha256 !== pngSha) problems.push(`${render}: PNG SHA-256 ${pngSha.slice(0, 12)} differs from the sidecar's ${String(s.pngSha256).slice(0, 12)} (image changed after rendering)`);
  if (photo) {
    const camPath = join(root, "world", "cameras", `${photo}.json`);
    const cam = readJson(camPath);
    if (!cam.ok) return { problems: [...problems, `${photo}: camera file world/cameras/${photo}.json ${cam.why}`], pngSha, sidecar: s };
    const cf = cam.v as unknown as CameraFile;
    const want = expectedPose(cf);
    const cp = s.cameraPose as { mode?: string; position?: number[]; yaw?: number; pitch?: number; hfovDeg?: number | null; matched?: { id?: string; position?: number[]; yaw?: number; pitch?: number; hfovDeg?: number } | null } | undefined;
    if (s.cameraPoseVerified !== true) problems.push(`${render}: sidecar has no cameraPoseVerified: true (render it with \`npm run render -- --camera ${photo}\`)`);
    if (s.camera !== photo) problems.push(`${render}: sidecar camera ${JSON.stringify(s.camera)}, expected ${photo}`);
    if (s.state !== cf.state) problems.push(`${render}: rendered state ${JSON.stringify(s.state)}, the photo shows state ${cf.state}`);
    if (!cp || !Array.isArray(cp.position) || typeof cp.yaw !== "number" || typeof cp.pitch !== "number") problems.push(`${render}: sidecar has no recorded final camera pose (cameraPose)`);
    else {
      const dPos = Math.hypot(cp.position[0] - want.position[0], cp.position[1] - want.position[1], cp.position[2] - want.position[2]);
      const dAng = Math.max(angDiff(cp.yaw, want.yaw), Math.abs(cp.pitch - want.pitch));
      const dFov = typeof cp.hfovDeg === "number" ? Math.abs(cp.hfovDeg - want.hfovDeg) : Infinity;
      if (cp.mode !== "matched" || cp.matched?.id !== photo) problems.push(`${render}: final camera mode ${JSON.stringify(cp.mode)}, matched ${JSON.stringify(cp.matched?.id ?? null)}, expected matched ${photo}`);
      if (dPos > POSE_TOL.m || dAng > POSE_TOL.rad || dFov > POSE_TOL.deg) problems.push(`${render}: final pose differs from world/cameras/${photo}.json: |dp| ${dPos.toFixed(4)} m, |dang| ${dAng.toFixed(5)} rad, |dhfov| ${Number.isFinite(dFov) ? dFov.toFixed(4) : "n/a"} deg`);
    }
  }
  return { problems, pngSha, sidecar: s };
}

export interface VisualScore {
  problems: string[];
  photos: { photo: string; render: string; mean: number; rubric: Rubric }[];
  tour: { waypoint: string; render: string; mean: number; rubric: Rubric; width: number | null }[];
  blind: { pairs: number; fooled: number; foolRate: number | null; blind: boolean | null; viewer: string | null; rows: { pair: string; pick: string; confidence: number; real: string; photo: string; fooled: boolean }[] } | null;
  photoAvg: number | null;
  tourAvg: number | null;
  allAvg: number | null;
  score: number;
  pass: boolean;
  excellent: boolean;
  passIgnoringPhotoCount: boolean;
  gates: { name: string; ok: boolean; detail: string }[];
  matchedCamerasAvailable: number;
}

/** Pure validation and scoring of a visual.json (paths relative to root). */
export function scoreVisual(root: string, v: Record<string, unknown>): VisualScore {
  const problems: string[] = [];
  if (v.schema !== VISUAL_SCHEMA) problems.push(`schema must be ${VISUAL_SCHEMA} (got ${JSON.stringify(v.schema)})`);
  const photosIn = Array.isArray(v.photos) ? (v.photos as Record<string, unknown>[]) : [];
  if (!Array.isArray(v.photos)) problems.push("photos must be an array");
  const photos: VisualScore["photos"] = [];
  const renderShaByPhoto: Record<string, string> = {};
  for (const [i, p] of photosIn.entries()) {
    const id = typeof p.photo === "string" ? p.photo : `photos[${i}]`;
    if (typeof p.photo !== "string") problems.push(`photos[${i}].photo must be a camera id such as R001`);
    if (photos.some((x) => x.photo === id)) problems.push(`${id}: scored twice`);
    const rp = rubricProblems(p.rubric, id);
    problems.push(...rp);
    const r = verifyRender(root, String(p.render), typeof p.photo === "string" ? p.photo : null);
    problems.push(...r.problems);
    if (r.pngSha) renderShaByPhoto[id] = r.pngSha;
    if (rp.length === 0) photos.push({ photo: id, render: String(p.render), rubric: p.rubric as Rubric, mean: rubricMean(p.rubric as Rubric) });
  }
  const tourIn = v.tour === undefined ? [] : Array.isArray(v.tour) ? (v.tour as Record<string, unknown>[]) : null;
  if (tourIn === null) problems.push("tour must be an array when present");
  const tour: VisualScore["tour"] = [];
  for (const [i, w] of (tourIn ?? []).entries()) {
    const id = typeof w.waypoint === "string" ? w.waypoint : `tour[${i}]`;
    const rp = rubricProblems(w.rubric, id);
    problems.push(...rp);
    const r = verifyRender(root, String(w.render), null);
    problems.push(...r.problems);
    const width = r.sidecar && typeof r.sidecar.width === "number" ? r.sidecar.width : null;
    if (r.sidecar && (typeof r.sidecar.pose !== "string" || r.sidecar.pose.length === 0)) problems.push(`${id}: sidecar records no pose`);
    if (tour.some((x) => x.waypoint === id)) problems.push(`${id}: scored twice`);
    if (rp.length === 0) tour.push({ waypoint: id, render: String(w.render), rubric: w.rubric as Rubric, mean: rubricMean(w.rubric as Rubric), width });
  }
  // blind test
  let blind: VisualScore["blind"] = null;
  const b = v.blind as Record<string, unknown> | undefined;
  if (b !== undefined) {
    const man = readJson(join(root, String(b.pairs)));
    if (!man.ok) problems.push(`blind.pairs ${String(b.pairs)}: ${man.why}`);
    else if (man.v.schema !== PAIRS_SCHEMA) problems.push(`blind.pairs: schema must be ${PAIRS_SCHEMA}`);
    else {
      const keyPath = join(root, String(man.v.keyFile));
      const keyBuf = existsSync(keyPath) ? readFileSync(keyPath) : null;
      let key: { schema?: string; pairs?: { pair: string; real: string; photo: string; render: string; renderSha256: string }[] } | null = null;
      try {
        key = keyBuf ? JSON.parse(keyBuf.toString("utf8")) : null;
      } catch {
        key = null;
      }
      if (!keyBuf || !key) problems.push(`blind: key file ${String(man.v.keyFile)} missing`);
      else if (sha256(keyBuf) !== man.v.keySha256) problems.push("blind: the key file does not match the SHA-256 committed in the pair manifest (edited after generation)");
      else if (key.schema !== KEY_SCHEMA) problems.push(`blind: key schema must be ${KEY_SCHEMA}`);
      else {
        const pairs = (man.v.pairs ?? []) as { pair: string; image: string; sha256: string }[];
        const picks = (Array.isArray(b.picks) ? b.picks : []) as { pair?: unknown; pick?: unknown; confidence?: unknown }[];
        const rows: NonNullable<VisualScore["blind"]>["rows"] = [];
        for (const p of pairs) {
          const img = join(root, p.image);
          if (!existsSync(img) || sha256(readFileSync(img)) !== p.sha256) problems.push(`blind ${p.pair}: pair image ${p.image} missing or changed`);
          const k = (key.pairs ?? []).find((x) => x.pair === p.pair);
          const mine = picks.filter((x) => x.pair === p.pair);
          if (!k) { problems.push(`blind ${p.pair}: not in the key`); continue; }
          if (mine.length !== 1) { problems.push(`blind ${p.pair}: ${mine.length} picks (exactly one needed)`); continue; }
          const pk = mine[0];
          if (pk.pick !== "left" && pk.pick !== "right") problems.push(`blind ${p.pair}: pick must be "left" or "right"`);
          if (typeof pk.confidence !== "number" || !(pk.confidence >= 0.5 && pk.confidence <= 1)) problems.push(`blind ${p.pair}: confidence must be a number from 0.5 to 1`);
          if (renderShaByPhoto[k.photo] !== k.renderSha256) problems.push(`blind ${p.pair}: its render is not the scored render of ${k.photo}`);
          const conf = Number(pk.confidence);
          const fooled = pk.pick !== k.real || conf < THRESH.confident;
          rows.push({ pair: p.pair, pick: String(pk.pick), confidence: conf, real: k.real, photo: k.photo, fooled });
        }
        const unknown = picks.filter((x) => !pairs.some((p) => p.pair === x.pair));
        if (unknown.length) problems.push(`blind: picks for unknown pairs ${unknown.map((x) => String(x.pair)).join(", ")}`);
        if (typeof b.viewerSawImagesBefore !== "boolean") problems.push("blind.viewerSawImagesBefore must be true or false");
        const fooled = rows.filter((x) => x.fooled).length;
        blind = { pairs: rows.length, fooled, foolRate: rows.length ? fooled / rows.length : null, blind: typeof b.viewerSawImagesBefore === "boolean" ? !b.viewerSawImagesBefore : null, viewer: typeof b.viewer === "string" ? b.viewer : null, rows };
      }
    }
  }
  const photoAvg = photos.length ? mean(photos.map((x) => x.mean)) : null;
  const tourAvg = tour.length ? mean(tour.map((x) => x.mean)) : null;
  const all = [...photos.map((x) => x.mean), ...tour.map((x) => x.mean)];
  const allAvg = all.length ? mean(all) : null;
  const fool = blind?.foolRate ?? null;
  const R = allAvg === null ? 0 : (100 * (allAvg - 1)) / 4;
  const F = fool === null ? 0 : 100 * Math.min(1, fool / THRESH.excFool);
  const camDir = join(root, "world", "cameras");
  const matchedCamerasAvailable = existsSync(camDir) ? readdirSync(camDir).filter((f) => /^R\d+\.json$/.test(f)).length : 0;
  const tourComplete = tour.length >= TOUR_WAYPOINTS && tour.every((x) => x.width !== null && x.width >= TOUR_MIN_WIDTH);
  const gate = (rubric: number, foolMin: number) => [
    { name: `photo rubric >= ${rubric}`, ok: photoAvg !== null && photoAvg >= rubric, detail: photoAvg === null ? "no photo scored" : photoAvg.toFixed(2) },
    { name: `tour complete (${TOUR_WAYPOINTS} waypoints at >= ${TOUR_MIN_WIDTH} px) with rubric >= ${rubric}`, ok: tourComplete && tourAvg !== null && tourAvg >= rubric, detail: `${tour.length} waypoints${tour.some((x) => (x.width ?? 0) < TOUR_MIN_WIDTH) ? ", some below 4K" : ""}; rubric ${tourAvg === null ? "n/a" : tourAvg.toFixed(2)}` },
    { name: `fool rate >= ${100 * foolMin} %`, ok: fool !== null && fool >= foolMin, detail: fool === null ? "no blind test" : `${(100 * fool).toFixed(1)} % (${blind!.fooled} of ${blind!.pairs})` },
    { name: "blind test was blind", ok: blind?.blind === true, detail: blind === null ? "no blind test" : blind.blind ? `viewer ${blind.viewer ?? "?"} had not seen the images` : `viewer ${blind.viewer ?? "?"} had seen the images before: not blind` },
  ];
  const countGate = { name: `at least ${MIN_PHOTOS} reference photos scored (checklist 4)`, ok: photos.length >= MIN_PHOTOS, detail: `${photos.length} scored; ${matchedCamerasAvailable} matched cameras in world/cameras/ (per-slice reading pending the chief architect)` };
  const passGates = gate(THRESH.passRubric, THRESH.passFool);
  const excGates = gate(THRESH.excRubric, THRESH.excFool);
  const ok = problems.length === 0;
  const passIgnoringPhotoCount = ok && passGates.every((g) => g.ok);
  return {
    problems, photos, tour, blind, photoAvg, tourAvg, allAvg,
    score: ok ? (R + F) / 2 : 0,
    pass: passIgnoringPhotoCount && countGate.ok,
    excellent: ok && countGate.ok && excGates.every((g) => g.ok),
    passIgnoringPhotoCount,
    gates: [...passGates, countGate],
    matchedCamerasAvailable,
  };
}

export function check4(ctx: ScorerContext): CheckResult {
  const name = `round-${String(ctx.round).padStart(2, "0")}.visual.json`;
  const f = join(ctx.qaDir, name);
  const rel = f.startsWith(ctx.root) ? f.slice(ctx.root.length + 1) : f;
  const base = { check: 4, name: "Lifelike visuals" } as const;
  if (!existsSync(f)) {
    return { ...base, score: 0, pass: false, status: "not_run", reason: `not run: no ${rel} (critic rubric and blind test for round ${ctx.round} not written)`, failures: [], details: null };
  }
  const j = readJson(f);
  if (!j.ok) return { ...base, score: 0, pass: false, status: "scored", reason: `${rel} refused: ${j.why}`, failures: [`${rel}: ${j.why}`], details: null };
  const s = scoreVisual(ctx.root, j.v);
  if (s.problems.length) {
    return { ...base, score: 0, pass: false, status: "scored", reason: `${rel} refused: ${s.problems.length} problem(s) (renders must prove matched-camera poses; see failures)`, failures: s.problems, details: s };
  }
  const f1 = (x: number | null) => (x === null ? "n/a" : x.toFixed(2));
  const failures = s.gates.filter((g) => !g.ok).map((g) => `${g.name}: ${g.detail}`);
  return {
    ...base, score: s.score, pass: s.pass, status: "scored",
    reason: `photo rubric ${f1(s.photoAvg)} (${s.photos.length} photos), tour rubric ${f1(s.tourAvg)} (${s.tour.length} waypoints), fool rate ${s.blind?.foolRate === null || !s.blind ? "n/a" : `${(100 * s.blind.foolRate).toFixed(1)} %`}${s.photos.length < MIN_PHOTOS ? `; FLAG: ${s.photos.length} < ${MIN_PHOTOS} reference photos` : ""}`,
    failures, details: s,
  };
}
