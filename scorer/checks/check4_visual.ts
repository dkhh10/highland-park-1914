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
// - tour renders (v0.4): the sidecar written by `npm run render -- --tour` names the waypoint,
//   records the pose as an object {position [x,y,z] m, yaw, pitch rad, hfovDeg} and the verified
//   final cameraPose; both equal (same tolerance as the matched cameras) the pose the scorer
//   recomputes from world/cameras/tour.json; state = the waypoint's state; SHA-256 match;
//   width >= 3840 (4K).
// Tour provenance and spread (v0.4, QA round 05 N4.2): check 4c is "not run" (tour excluded from
// every figure, its gate not met) unless tour.json carries `approvedBy` naming the chief architect
// or the QA critic and (v0.5) `approvedSha256` equal to the SHA-256 of the canonical waypoint list
// (`npm run tour:hash`; the approval lapses when a waypoint changes); it is "invalid" (excluded, gate not met) when two waypoints share a pose
// (positions within TOUR_DUP_TOL.m and view directions within TOUR_DUP_TOL.deg). The bounding box
// of the waypoints and the share of the built slice's floor box it covers are reported.
// Blind pairs (v0.4, QA round 05 N4.5): only a pair set of hp-blind-pairs/2 (photo plate crop from
// the camera file, the same grain-free resize on both sides) is valid; an older set is marked
// invalid (no fool rate, its gates not met).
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
/** v2 (scorer v0.4): plate crop from the camera file, identical grain-free resize on both sides. */
export const PAIRS_SCHEMA = "hp-blind-pairs/2";
export const KEY_SCHEMA = "hp-blind-key/2";
/** Pair sets made before the plate-crop fix: whole book-page scans as "the photograph" (QA round 05 N4.5). */
export const INVALID_PAIRS_SCHEMAS: Record<string, string> = {
  "hp-blind-pairs/1": "made before the plate-crop fix (scorer v0.4): the photo side could be a whole book-page scan whose printed text names the real side; regenerate with `npm run blind:pairs`",
};
/** Two waypoints closer than this in position AND in view direction are the same pose (method choice, v0.4). */
export const TOUR_DUP_TOL = { m: 1.0, deg: 10 } as const;
/** Who may approve the tour waypoints (QA round 05 N3, frontend item 1): never the builder who chose them. */
export const TOUR_APPROVERS = /\b(chief architect|qa critic|critic)\b/i;
export const CRITERIA = ["geometry", "materials", "lighting", "people", "props", "period"] as const;
export const MIN_PHOTOS = 20;
export const TOUR_WAYPOINTS = 10;
export const TOUR_MIN_WIDTH = 3840;
export const THRESH = { passRubric: 3.5, passFool: 0.1, excRubric: 4.5, excFool: 0.4, confident: 0.6 } as const;
const POSE_TOL = { m: 1e-3, rad: 1e-4, deg: 1e-3 };

export const sha256 = (buf: Buffer): string => createHash("sha256").update(buf).digest("hex");

type Rubric = Record<(typeof CRITERIA)[number], number>;
interface CameraFile { photo?: string; id?: string; state: string; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg?: number; focalLength_mm_35eq?: number }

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

/** Quality tier and backend a render used (v0.5, QA round 06 N9.4): the page's own report (renderer.*), else the requested tier; null = not recorded. */
export interface RenderTier { tier: string | null; backend: string | null; requestedTier: string | null }
export function renderTierOf(sc: Record<string, unknown> | null): RenderTier {
  const r = (sc?.renderer ?? null) as { tier?: unknown; backend?: unknown } | null;
  const str = (x: unknown) => (typeof x === "string" && x ? x : null);
  return { tier: str(r?.tier) ?? str(sc?.tier), backend: str(r?.backend), requestedTier: str(sc?.tier) };
}

export interface VisualScore {
  problems: string[];
  photos: { photo: string; render: string; mean: number; rubric: Rubric; commit: string | null; renderTier?: RenderTier }[];
  tour: { waypoint: string; render: string; mean: number; rubric: Rubric; width: number | null; commit: string | null; renderTier?: RenderTier }[];
  /** 4c provenance and spread (v0.4): status "ok" only when tour.json is approved and has no duplicate pose. */
  tourReview: TourReview;
  /** valid false: the pair set has an invalid schema (made before the plate-crop fix); no fool rate is computed. */
  blind: { valid: boolean; invalidReason: string | null; schema: string | null; pairs: number; fooled: number; foolRate: number | null; blind: boolean | null; viewer: string | null; rows: { pair: string; pick: string; confidence: number; real: string; photo: string; fooled: boolean }[] } | null;
  /** Build commits recorded in the scored renders' sidecars (v0.4); null = the sidecar records none (made before v0.4). */
  renderCommits: { commit: string | null; treeClean: boolean | null; renders: number }[];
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
    if (rp.length === 0) photos.push({ photo: id, render: String(p.render), rubric: p.rubric as Rubric, mean: rubricMean(p.rubric as Rubric), commit: commitOf(r.sidecar), renderTier: renderTierOf(r.sidecar) });
  }
  const tourInRaw = v.tour === undefined ? [] : Array.isArray(v.tour) ? (v.tour as Record<string, unknown>[]) : null;
  if (tourInRaw === null) problems.push("tour must be an array when present");
  // 4c provenance and spread (v0.4): an unapproved or degenerate waypoint set is not scored at all.
  const tourFile = readTour(root);
  const review = tourReview(root, tourFile.ok ? tourFile.tour : null, tourFile.ok ? null : tourFile.why);
  const tourIn = review.status === "ok" ? tourInRaw : [];
  const tour: VisualScore["tour"] = [];
  for (const [i, w] of (tourIn ?? []).entries()) {
    const id = typeof w.waypoint === "string" ? w.waypoint : `tour[${i}]`;
    const rp = rubricProblems(w.rubric, id);
    problems.push(...rp);
    const r = verifyRender(root, String(w.render), null);
    problems.push(...r.problems);
    const width = r.sidecar && typeof r.sidecar.width === "number" ? r.sidecar.width : null;
    if (r.sidecar) problems.push(...verifyTourSidecar(r.sidecar, id, tourFile.ok ? tourFile.tour : null).map((x) => `${String(w.render)}: ${x}`));
    if (tour.some((x) => x.waypoint === id)) problems.push(`${id}: scored twice`);
    if (rp.length === 0) tour.push({ waypoint: id, render: String(w.render), rubric: w.rubric as Rubric, mean: rubricMean(w.rubric as Rubric), width, commit: commitOf(r.sidecar), renderTier: renderTierOf(r.sidecar) });
  }
  // blind test
  let blind: VisualScore["blind"] = null;
  const b = v.blind as Record<string, unknown> | undefined;
  if (b !== undefined) {
    const man = readJson(join(root, String(b.pairs)));
    if (!man.ok) problems.push(`blind.pairs ${String(b.pairs)}: ${man.why}`);
    else if (typeof man.v.schema === "string" && INVALID_PAIRS_SCHEMAS[man.v.schema]) {
      const why = `${String(b.pairs)} is ${man.v.schema}, ${INVALID_PAIRS_SCHEMAS[man.v.schema]}`;
      blind = { valid: false, invalidReason: why, schema: man.v.schema, pairs: 0, fooled: 0, foolRate: null, blind: null, viewer: typeof b.viewer === "string" ? b.viewer : null, rows: [] };
    } else if (man.v.schema !== PAIRS_SCHEMA) problems.push(`blind.pairs: schema must be ${PAIRS_SCHEMA}`);
    else {
      const keyPath = join(root, String(man.v.keyFile));
      const keyBuf = existsSync(keyPath) ? readFileSync(keyPath) : null;
      let key: { schema?: string; pairs?: { pair: string; real: string; photo: string; render: string; renderSha256: string; photoCrop?: unknown }[] } | null = null;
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
          if (!isCrop(k.photoCrop)) problems.push(`blind ${p.pair}: the key records no photo plate crop for ${k.photo} (hp-blind-pairs/2 pairs cropped plates only)`);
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
        blind = { valid: true, invalidReason: null, schema: PAIRS_SCHEMA, pairs: rows.length, fooled, foolRate: rows.length ? fooled / rows.length : null, blind: typeof b.viewerSawImagesBefore === "boolean" ? !b.viewerSawImagesBefore : null, viewer: typeof b.viewer === "string" ? b.viewer : null, rows };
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
  const tourComplete = review.status === "ok" && tour.length >= TOUR_WAYPOINTS && tour.every((x) => x.width !== null && x.width >= TOUR_MIN_WIDTH);
  const tourDetail = review.status !== "ok"
    ? `${review.status === "not_run" ? "4c not run" : "4c invalid"}: ${review.reason}`
    : `${tour.length} waypoints${tour.some((x) => (x.width ?? 0) < TOUR_MIN_WIDTH) ? ", some below 4K" : ""}; rubric ${tourAvg === null ? "n/a" : tourAvg.toFixed(2)}`;
  const blindNote = blind === null ? "no blind test" : !blind.valid ? `pair set invalid: ${blind.invalidReason}` : null;
  const gate = (rubric: number, foolMin: number) => [
    { name: `photo rubric >= ${rubric}`, ok: photoAvg !== null && photoAvg >= rubric, detail: photoAvg === null ? "no photo scored" : photoAvg.toFixed(2) },
    { name: `tour complete (${TOUR_WAYPOINTS} waypoints at >= ${TOUR_MIN_WIDTH} px) with rubric >= ${rubric}`, ok: tourComplete && tourAvg !== null && tourAvg >= rubric, detail: tourDetail },
    { name: `fool rate >= ${100 * foolMin} %`, ok: fool !== null && fool >= foolMin, detail: blindNote ?? (fool === null ? "no pair picked" : `${(100 * fool).toFixed(1)} % (${blind!.fooled} of ${blind!.pairs})`) },
    { name: "blind test was blind", ok: blind?.valid === true && blind.blind === true, detail: blindNote ?? (blind!.blind ? `viewer ${blind!.viewer ?? "?"} had not seen the images` : `viewer ${blind!.viewer ?? "?"} had seen the images before: not blind`) },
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
    tourReview: review,
    renderCommits: commitsOf([...photos, ...tour].map((x) => x.commit)),
  };
}

/** Commit (and clean-tree flag) a render sidecar records (render.ts v0.4); null before v0.4. */
function commitOf(sc: Record<string, unknown> | null): string | null {
  if (!sc || typeof sc.commit !== "string") return null;
  return `${sc.commit}${sc.treeClean === false ? " (tree had modified tracked files)" : ""}`;
}

function commitsOf(xs: (string | null)[]): VisualScore["renderCommits"] {
  const out: VisualScore["renderCommits"] = [];
  for (const c of xs) {
    const e = out.find((o) => o.commit === c);
    if (e) e.renders++;
    else out.push({ commit: c, treeClean: c === null ? null : !c.includes("modified tracked"), renders: 1 });
  }
  return out;
}

// ------------------------------------------------------------------ render tier vs check 6 (v0.5)
/** The tier check 6 measures as "desktop high"; a scored render at another tier or backend is flagged. */
export interface TierComparison {
  measured: { tier: string | null; backend: string | null } | null;
  renders: { render: string; tier: string | null; backend: string | null; requestedTier: string | null }[];
  differing: string[];
  unrecorded: string[];
  flag: string | null;
}

/**
 * Pure (QA round 06 N9.4): each scored render's tier and backend (from its sidecar) against the
 * desktop run check 6 measured. A flag only: no score or gate changes. A sidecar without the
 * fields is listed (request to the frontend: record renderer.tier and renderer.backend).
 */
export function compareRenderTiers(visual: Pick<VisualScore, "photos" | "tour"> | null, measured: { tier?: unknown; backend?: unknown } | null): TierComparison {
  const str = (x: unknown) => (typeof x === "string" && x ? x : null);
  const m = measured ? { tier: str(measured.tier), backend: str(measured.backend) } : null;
  const renders = visual ? [...visual.photos, ...visual.tour].map((x) => ({ render: x.render, tier: x.renderTier?.tier ?? null, backend: x.renderTier?.backend ?? null, requestedTier: x.renderTier?.requestedTier ?? null })) : [];
  const unrecorded = renders.filter((r) => r.tier === null || r.backend === null).map((r) => r.render);
  const differing = m ? renders.filter((r) => r.tier !== null && r.backend !== null && (r.tier !== m.tier || r.backend !== m.backend)).map((r) => `${r.render} (${r.tier}/${r.backend})`) : [];
  const parts: string[] = [];
  if (!m) parts.push(renders.length ? "render tier not compared: check 6 measured no desktop run" : "");
  if (differing.length) parts.push(`${differing.length} scored render(s) not at the tier check 6 measured (${m!.tier}/${m!.backend}): ${differing.join(", ")}`);
  if (unrecorded.length) parts.push(`${unrecorded.length} scored render(s) record no tier or backend in the sidecar`);
  const flag = parts.filter(Boolean).join("; ") || null;
  return { measured: m, renders, differing, unrecorded, flag };
}

export const isCrop = (c: unknown): c is [number, number, number, number] =>
  Array.isArray(c) && c.length === 4 && c.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0) && (c[2] as number) > 0 && (c[3] as number) > 0;

// ------------------------------------------------------------------ tour (check 4c), v0.4
export interface TourWaypoint { id: string; state: string; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number }
export interface TourFile { schema?: string; approvedBy?: unknown; approvedSha256?: unknown; waypoints: TourWaypoint[] }

/** Waypoint fields that are commentary only; every other field (pose, state, anything added later) is part of what is approved. */
export const TOUR_COMMENTARY_FIELDS = ["notes"] as const;

/** JSON with object keys sorted at every level (arrays keep their order). */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v);
}

/**
 * The canonical waypoint list an approval covers (v0.5, QA round 06 N9.3): every waypoint without
 * its commentary fields, sorted by id, keys sorted; numbers as JSON writes them. Its SHA-256 is
 * what `npm run tour:hash` prints and what `approvedSha256` must equal.
 */
export function canonicalWaypoints(tour: TourFile): string {
  const wps = (tour.waypoints ?? []).map((w) => Object.fromEntries(Object.entries(w).filter(([k]) => !(TOUR_COMMENTARY_FIELDS as readonly string[]).includes(k))));
  wps.sort((a, b) => (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0));
  return canonicalJson(wps);
}

export const tourSha256 = (tour: TourFile): string => sha256(Buffer.from(canonicalWaypoints(tour), "utf8"));

export function readTour(root: string): { ok: true; tour: TourFile } | { ok: false; why: string } {
  const t = readJson(join(root, "world", "cameras", "tour.json"));
  if (!t.ok) return { ok: false, why: `world/cameras/tour.json ${t.why}` };
  if (!Array.isArray(t.v.waypoints)) return { ok: false, why: "world/cameras/tour.json has no waypoints array" };
  return { ok: true, tour: t.v as unknown as TourFile };
}

type PoseRec = { position: number[]; yaw: number; pitch: number; hfovDeg: number };
const isPose = (p: unknown): p is PoseRec => {
  if (!p || typeof p !== "object") return false;
  const q = p as Record<string, unknown>;
  return Array.isArray(q.position) && q.position.length === 3 && q.position.every((x) => typeof x === "number" && Number.isFinite(x))
    && [q.yaw, q.pitch, q.hfovDeg].every((x) => typeof x === "number" && Number.isFinite(x));
};

/**
 * A tour render's sidecar against tour.json (QA round 05 N4.4). The pose is the object render.ts
 * writes, {position [x, y, z] in m, yaw, pitch in rad, hfovDeg}; it and the verified final
 * cameraPose must equal the pose recomputed from the waypoint (1 mm, 1e-4 rad, 1e-3 deg).
 */
export function verifyTourSidecar(sc: Record<string, unknown>, waypoint: string, tour: TourFile | null): string[] {
  const out: string[] = [];
  if (sc.waypoint !== waypoint) out.push(`sidecar waypoint ${JSON.stringify(sc.waypoint ?? null)}, expected ${waypoint}`);
  if (sc.cameraPoseVerified !== true) out.push(`sidecar has no cameraPoseVerified: true (render it with \`npm run render -- --waypoint ${waypoint}\`)`);
  if (!isPose(sc.pose)) out.push(`sidecar records no pose (expected {position: [x, y, z], yaw, pitch, hfovDeg}, got ${JSON.stringify(sc.pose ?? null)})`);
  if (!isPose(sc.cameraPose)) out.push("sidecar has no recorded final camera pose (cameraPose)");
  if (!tour) return [...out, "no world/cameras/tour.json to check the waypoint against"];
  const wp = tour.waypoints.find((w) => w && w.id === waypoint);
  if (!wp) return [...out, `waypoint ${waypoint} is not in world/cameras/tour.json`];
  if (sc.state !== wp.state) out.push(`rendered state ${JSON.stringify(sc.state)}, the waypoint is state ${wp.state}`);
  const want = expectedPose(wp);
  for (const [name, p] of [["pose", sc.pose], ["final cameraPose", sc.cameraPose]] as const) {
    if (!isPose(p)) continue;
    const dPos = Math.hypot(p.position[0] - want.position[0], p.position[1] - want.position[1], p.position[2] - want.position[2]);
    const dAng = Math.max(angDiff(p.yaw, want.yaw), Math.abs(p.pitch - want.pitch));
    const dFov = Math.abs(p.hfovDeg - want.hfovDeg);
    if (dPos > POSE_TOL.m || dAng > POSE_TOL.rad || dFov > POSE_TOL.deg) out.push(`${name} differs from ${waypoint} in world/cameras/tour.json: |dp| ${dPos.toFixed(4)} m, |dang| ${dAng.toFixed(5)} rad, |dhfov| ${dFov.toFixed(4)} deg`);
  }
  return out;
}

export type Box = { X: [number, number]; Y: [number, number] };
export interface TourReview {
  status: "ok" | "not_run" | "invalid";
  reason: string | null;
  approvedBy: string | null;
  /** v0.5: the hash recorded with the approval, and the hash of the waypoints as they are now. */
  approvedSha256?: string | null;
  waypointsSha256?: string | null;
  duplicates: { a: string; b: string; distM: number; angleDeg: number }[];
  /** Plant-frame feet (X east, Y north) of the waypoint positions. */
  waypointBox: Box | null;
  /** Union box of the departments the slice's layouts name (world/layout/magneto_*.json "building"). */
  sliceBox: Box | null;
  sliceDepartments: string[];
  /** Share of the slice box's floor area inside the waypoint box (information, not a gate). */
  sliceCoverage: number | null;
  waypointsInsideSlice: number;
  waypoints: number;
}

/** The built slice: the departments named by world/layout/<line>_*.json, as one plant-frame box. */
export function sliceFootprint(root: string, line = "magneto"): { box: Box | null; departments: string[] } {
  const dir = join(root, "world", "layout");
  if (!existsSync(dir)) return { box: null, departments: [] };
  const deps: string[] = [];
  for (const f of readdirSync(dir).filter((x) => x.startsWith(`${line}_`) && x.endsWith(".json")).sort()) {
    const j = readJson(join(dir, f));
    if (j.ok && typeof j.v.building === "string" && !deps.includes(j.v.building)) deps.push(j.v.building);
  }
  const plant = readJson(join(dir, "plant.json"));
  if (!plant.ok) return { box: null, departments: deps };
  const all = [...((plant.v.departments ?? []) as { id: string; footprint?: Box }[]), ...((plant.v.buildings ?? []) as { id: string; footprint?: Box }[])];
  let box: Box | null = null;
  for (const id of deps) {
    const fp = all.find((d) => d.id === id)?.footprint;
    if (!fp) continue;
    box = box ? { X: [Math.min(box.X[0], fp.X[0]), Math.max(box.X[1], fp.X[1])], Y: [Math.min(box.Y[0], fp.Y[0]), Math.max(box.Y[1], fp.Y[1])] } : { X: [fp.X[0], fp.X[1]], Y: [fp.Y[0], fp.Y[1]] };
  }
  return { box, departments: deps };
}

/** Provenance (approvedBy) and spread of the tour waypoints (QA round 05 N4.2). */
export function tourReview(root: string, tour: TourFile | null, why: string | null = null): TourReview {
  const slice = sliceFootprint(root);
  if (!tour) return { status: "not_run", reason: why ?? "no world/cameras/tour.json", approvedBy: null, duplicates: [], waypointBox: null, sliceBox: slice.box, sliceDepartments: slice.departments, sliceCoverage: null, waypointsInsideSlice: 0, waypoints: 0 };
  const wps = tour.waypoints.filter((w) => w && w.position && w.target);
  const poses = wps.map((w) => ({ id: w.id, p: expectedPose(w) }));
  // view direction of the rig (yaw about +Y, forward -Z at yaw 0)
  const dir = (y: number, pt: number) => [-Math.sin(y) * Math.cos(pt), Math.sin(pt), -Math.cos(y) * Math.cos(pt)];
  const duplicates: TourReview["duplicates"] = [];
  for (let i = 0; i < poses.length; i++) {
    for (let j = i + 1; j < poses.length; j++) {
      const a = poses[i].p, b = poses[j].p;
      const d = Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1], a.position[2] - b.position[2]);
      const u = dir(a.yaw, a.pitch), v = dir(b.yaw, b.pitch);
      const ang = (Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) * 180) / Math.PI;
      if (d < TOUR_DUP_TOL.m && ang < TOUR_DUP_TOL.deg) duplicates.push({ a: poses[i].id, b: poses[j].id, distM: d, angleDeg: ang });
    }
  }
  const xs = wps.map((w) => w.position.X), ys = wps.map((w) => w.position.Y);
  const waypointBox: Box | null = wps.length ? { X: [Math.min(...xs), Math.max(...xs)], Y: [Math.min(...ys), Math.max(...ys)] } : null;
  let sliceCoverage: number | null = null;
  let inside = 0;
  if (slice.box && waypointBox) {
    const sb = slice.box;
    const ix = Math.max(0, Math.min(sb.X[1], waypointBox.X[1]) - Math.max(sb.X[0], waypointBox.X[0]));
    const iy = Math.max(0, Math.min(sb.Y[1], waypointBox.Y[1]) - Math.max(sb.Y[0], waypointBox.Y[0]));
    sliceCoverage = (ix * iy) / ((sb.X[1] - sb.X[0]) * (sb.Y[1] - sb.Y[0]));
    inside = wps.filter((w) => w.position.X >= sb.X[0] && w.position.X <= sb.X[1] && w.position.Y >= sb.Y[0] && w.position.Y <= sb.Y[1]).length;
  }
  const approvedBy = typeof tour.approvedBy === "string" && tour.approvedBy.trim().length > 0 ? tour.approvedBy : null;
  const approvedSha256 = typeof tour.approvedSha256 === "string" ? tour.approvedSha256.trim().toLowerCase() : null;
  const sha = tourSha256(tour);
  const base = { approvedBy, approvedSha256, waypointsSha256: sha, duplicates, waypointBox, sliceBox: slice.box, sliceDepartments: slice.departments, sliceCoverage, waypointsInsideSlice: inside, waypoints: wps.length };
  if (!approvedBy || !TOUR_APPROVERS.test(approvedBy)) {
    return { ...base, status: "not_run", reason: approvedBy ? `tour.json approvedBy ${JSON.stringify(approvedBy)} names neither the chief architect nor the QA critic` : "world/cameras/tour.json carries no approvedBy (the chief architect or the QA critic approves the waypoints, not the builder who chose them)" };
  }
  // v0.5 (QA round 06 N9.3): the approval names the content it approved; it lapses when the waypoints change.
  if (!approvedSha256) {
    return { ...base, status: "not_run", reason: `approval not tied to content: tour.json has approvedBy but no approvedSha256 (the approver runs \`npm run tour:hash\` and records the hash of the waypoints approved; current hash ${sha.slice(0, 16)}...)` };
  }
  if (approvedSha256 !== sha) {
    return { ...base, status: "not_run", reason: `approval lapsed: the waypoints changed since approval (approvedSha256 ${approvedSha256.slice(0, 16)}..., current ${sha.slice(0, 16)}...); re-approval needed (\`npm run tour:hash\`)` };
  }
  if (duplicates.length) return { ...base, status: "invalid", reason: `waypoints with the same pose: ${duplicates.map((d) => `${d.a} = ${d.b} (${d.distM.toFixed(2)} m apart, ${d.angleDeg.toFixed(1)} deg)`).join("; ")}` };
  return { ...base, status: "ok", reason: null };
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
    reason: `photo rubric ${f1(s.photoAvg)} (${s.photos.length} photos), tour ${s.tourReview.status === "ok" ? `rubric ${f1(s.tourAvg)} (${s.tour.length} waypoints)` : s.tourReview.status === "not_run" ? "4c NOT RUN (waypoints not approved)" : "4c INVALID (duplicate waypoint poses)"}, fool rate ${!s.blind ? "n/a (no blind test)" : !s.blind.valid ? "n/a (pair set INVALID: made before the plate-crop fix)" : s.blind.foolRate === null ? "n/a" : `${(100 * s.blind.foolRate).toFixed(1)} %`}${s.photos.length < MIN_PHOTOS ? `; FLAG: ${s.photos.length} < ${MIN_PHOTOS} reference photos` : ""}`,
    failures, details: s,
  };
}
