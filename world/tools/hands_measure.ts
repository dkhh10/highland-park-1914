/**
 * Floating and outward hands, per clip, as a share of clip time (crowd r14; D072 item 1, D074 item 7).
 *
 *   npx tsx world/tools/hands_measure.ts [renders/dev/char/hands_frames.json] [--out renders/dev/char/hands.json]
 *
 * Input: the per-frame hand samples of world/blender/dump_hands.py (grip point in the man's frame,
 * x = his left, -y = forward, z = up; distance to his own body without that arm; flags 1 contact,
 * 2 holds the prop, 4 'free' hand). A hand at a frame is
 *   - supported when a contact is declared (on the work, a fixture, a held part), or it holds the
 *     tool, or it is within ON_BODY_M of his own body (hips, thigh, chest, the other arm), or it rests
 *     on the rail (within RAIL_DZ_M of the rail height and RAIL_Y_M fore-aft of the line centre);
 *   - floating otherwise; "static" floating when it also moves slower than MOVING_MPS (a hand held
 *     still in the air; a hand on its way between work and part bin is a reach, reported apart);
 *   - outward when it is further to either side of his place than half the man-to-man spacing of his
 *     line height (over the neighbour's space): SPACING_M (h27: 22 in, State A; h35: 36 in, State B).
 * A frame is bad when either hand floats static or reaches outward. Shares are over all frames of all
 * bodies (uniform time sampling, so frames are time).
 * crowd r15 (Part C; D078 ruling 4, the three known flaws):
 *   - carry: in a carry clip (set "carry") both hands hold the carried unit, which dump_hands.py does not
 *     flag (the unit is not a tool prop): supported as "carry";
 *   - walk swing: in a walk clip a free hand (flag 4) hanging below HANG_Z_M and within HANG_X_M of his
 *     mid-plane swings with the stride: supported as "swing", not a float;
 *   - hand on hip: the reference body (REF lod2) has no surface over the iliac crest, so a free hand on the
 *     hip measured 8-15 cm from "the body"; a free hand inside the hip box (HIP_Z_M, HIP_X_M, |y| <= HIP_Y_M)
 *     within HIP_D_M of the body is supported as "hip".
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export const ON_BODY_M = 0.08;
export const RAIL_DZ_M = 0.08;
export const RAIL_Y_M = 0.3;
export const MOVING_MPS = 0.3;
export const SPACING_M: Record<string, number> = { h27: 22 * 0.0254, h35: 36 * 0.0254 };
// crowd r15 (Part C): estimates from the idle, wait and walk samples of the five bodies (stature 1.63-1.80 m)
export const HANG_Z_M = 1.0;
export const HANG_X_M = 0.35;
export const HIP_Z_M: [number, number] = [0.85, 1.15];
export const HIP_X_M: [number, number] = [0.12, 0.32];
export const HIP_Y_M = 0.15;
export const HIP_D_M = 0.16;

export interface HandsFrames {
  fps: number;
  lineHeights: Record<string, { rail_m: number; standOff_m: number }>;
  clips: Record<string, { line: string | null; duration: number; loop: boolean; set: string; bodies: Record<string, number[][]> }>;
}
export interface HandState { supported: boolean; float: boolean; floatStatic: boolean; outward: boolean; why: string }
export interface ClipRow {
  clip: string; frames: number; bad: number; floatStatic: number; floatAll: number; outward: number;
  byHand: Record<"L" | "R", { floatStatic: number; outward: number }>; worstBody: string | null;
}

/** One hand at one frame. h = [x, y, z, dBody, flags]; speed in m/s. */
export function classifyHand(h: number[], speed: number, line: string | null, rail?: { rail_m: number; standOff_m: number }, set?: string): HandState {
  const [x, y, z, d, flags] = h;
  let why = "";
  if (flags & 1) why = "contact";
  else if (flags & 2) why = "tool";
  else if (set === "carry") why = "carry";
  else if (d <= ON_BODY_M) why = "body";
  else if ((flags & 4) && z >= HIP_Z_M[0] && z <= HIP_Z_M[1] && Math.abs(x) >= HIP_X_M[0] && Math.abs(x) <= HIP_X_M[1] && Math.abs(y) <= HIP_Y_M && d <= HIP_D_M) why = "hip";
  else if (set === "walk" && (flags & 4) && z < HANG_Z_M && Math.abs(x) <= HANG_X_M) why = "swing";
  else if (rail && Math.abs(z - rail.rail_m) <= RAIL_DZ_M && Math.abs(-y - rail.standOff_m) <= RAIL_Y_M) why = "rail";
  const supported = why !== "";
  const float = !supported;
  const floatStatic = float && speed < MOVING_MPS;
  const half = line && SPACING_M[line] ? SPACING_M[line] / 2 : Infinity;
  const outward = Math.abs(x) > half;
  return { supported, float, floatStatic, outward, why: why || (floatStatic ? "float" : float ? "reach" : "") };
}

export function measure(data: HandsFrames): ClipRow[] {
  const rows: ClipRow[] = [];
  for (const [clip, c] of Object.entries(data.clips)) {
    const rail = c.line ? data.lineHeights[c.line] : undefined;
    const row: ClipRow = { clip, frames: 0, bad: 0, floatStatic: 0, floatAll: 0, outward: 0, byHand: { L: { floatStatic: 0, outward: 0 }, R: { floatStatic: 0, outward: 0 } }, worstBody: null };
    let worst = -1;
    for (const [bid, frames] of Object.entries(c.bodies)) {
      let badB = 0;
      frames.forEach((f, i) => {
        const prev = frames[Math.max(0, i - 1)], next = frames[Math.min(frames.length - 1, i + 1)];
        const dt = (Math.min(frames.length - 1, i + 1) - Math.max(0, i - 1)) / data.fps;
        let anyBad = false, anyFloat = false, anyFS = false, anyOut = false;
        (["L", "R"] as const).forEach((s, k) => {
          const h = f.slice(5 * k, 5 * k + 5);
          const a = prev.slice(5 * k, 5 * k + 3), b = next.slice(5 * k, 5 * k + 3);
          const speed = dt > 0 ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / dt : 0;
          const st = classifyHand(h, speed, c.line, rail, c.set);
          if (st.float) anyFloat = true;
          if (st.floatStatic) { anyFS = true; row.byHand[s].floatStatic++; }
          if (st.outward) { anyOut = true; row.byHand[s].outward++; }
          if (st.floatStatic || st.outward) anyBad = true;
        });
        row.frames++;
        if (anyBad) { row.bad++; badB++; }
        if (anyFloat) row.floatAll++;
        if (anyFS) row.floatStatic++;
        if (anyOut) row.outward++;
      });
      const share = frames.length ? badB / frames.length : 0;
      if (share > worst) { worst = share; row.worstBody = `${bid} ${(100 * share).toFixed(0)} %`; }
    }
    rows.push(row);
  }
  return rows.sort((a, b) => b.bad / Math.max(1, b.frames) - a.bad / Math.max(1, a.frames));
}

const pct = (n: number, d: number) => +((100 * n) / Math.max(1, d)).toFixed(1);

export function table(rows: ClipRow[]) {
  return rows.map((r) => ({
    clip: r.clip, frames: r.frames, badPct: pct(r.bad, r.frames), floatStaticPct: pct(r.floatStatic, r.frames),
    floatAllPct: pct(r.floatAll, r.frames), outwardPct: pct(r.outward, r.frames),
    L: { floatStaticPct: pct(r.byHand.L.floatStatic, r.frames), outwardPct: pct(r.byHand.L.outward, r.frames) },
    R: { floatStaticPct: pct(r.byHand.R.floatStatic, r.frames), outwardPct: pct(r.byHand.R.outward, r.frames) },
    worstBody: r.worstBody,
  }));
}

if (process.argv[1] && /hands_measure\.ts$/.test(process.argv[1])) {
  const args = process.argv.slice(2);
  const outI = args.indexOf("--out");
  const out = resolve(outI >= 0 ? args[outI + 1] : "renders/dev/char/hands.json");
  const input = resolve(args.find((a, i) => !a.startsWith("--") && (outI < 0 || i !== outI + 1)) ?? "renders/dev/char/hands_frames.json");
  const data = JSON.parse(readFileSync(input, "utf8")) as HandsFrames;
  const t = table(measure(data));
  writeFileSync(out, JSON.stringify({ note: "world/tools/hands_measure.ts: share of clip time (frames of all bodies) with a hand floating still or reaching over the neighbour's space; thresholds in the tool", thresholds: { ON_BODY_M, RAIL_DZ_M, RAIL_Y_M, MOVING_MPS, SPACING_M, HANG_Z_M, HANG_X_M, HIP_Z_M, HIP_X_M, HIP_Y_M, HIP_D_M }, rows: t }, null, 1));
  for (const r of t) console.log(`${r.clip.padEnd(40)} bad ${String(r.badPct).padStart(5)} %  float(still) ${String(r.floatStaticPct).padStart(5)} %  float(all) ${String(r.floatAllPct).padStart(5)} %  outward ${String(r.outwardPct).padStart(5)} %  worst ${r.worstBody}`);
}
