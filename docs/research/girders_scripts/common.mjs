// Shared model and camera code for the girder scripts (historian, 2026-12-15; docs/research/girders_vs_plates.md).
// Model values are read from world/layout/plant.json; cameras from world/cameras/<id>.json. Projector: the committed
// pinhole (world/cameras/tools/solve_camera.mjs project), principal point at the crop centre, roll 0, f from hfov over
// the crop width (as the runtime renderer and the r004/r112 scripts). Plant frame in feet: X east, Y north, Z up.
import { readFileSync } from "node:fs";
import { project } from "../../../world/cameras/tools/solve_camera.mjs";

export const ROOT = new URL("../../../", import.meta.url);
export const D2R = Math.PI / 180;
export const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : "-");

// ---------------------------------------------------------------- the model's overhead (plant.json)
export const plant = JSON.parse(readFileSync(new URL("world/layout/plant.json", ROOT), "utf8"));
export const shop = plant.structure["bldg.shop"];
export const se = shop.blocks.find((b) => b.id === "se");
export const nTeeth = Math.max(1, Math.round((se.X[1] - se.X[0]) / shop.roof.toothPitch.ft));
export const pitchX = (se.X[1] - se.X[0]) / nTeeth;                       // instances.ts divide(): 19.846 ft
export const VALLEYS = Array.from({ length: nTeeth + 1 }, (_, i) => se.X[0] + i * pitchX);
export const ROWS = []; for (let y = shop.columnGrid.se.rowStart; y < se.Y[1]; y += shop.columnGrid.se.rowPitch) if (y > se.Y[0]) ROWS.push(y);
export const G_UNDER = shop.girder.underside.ft, G_DEPTH = shop.girder.depth.in / 12, G_HALF = shop.girder.flangeWidth.in / 24;
export const G_TOP = G_UNDER + G_DEPTH;
export const VB_LO = G_TOP, VB_HI = shop.roof.valleyHeight.ft - 0.45, VB_HALF = 0.25;   // build_env.py sawtooth_tile(): valley beam
export const SHAFT_Z = shop.lineShafting.layout.shaftHeight.ft;

// ---------------------------------------------------------------- cameras
export const IDS = ["R001", "R002", "R003", "R004", "R108", "R110", "R111", "R112"];
export function cam(id) {
  const c = JSON.parse(readFileSync(new URL(`world/cameras/${id}.json`, ROOT), "utf8"));
  const [cx0, cy0, W, H] = c.photoCrop;
  const P = c.position, T = c.target;
  return { id, c, crop: [cx0, cy0, W, H], W, H, p: { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: W / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: W / 2, cy: H / 2 } };
}

// ---------------------------------------------------------------- members
// each: id, a, b (centre of the underside, plant ft), section corners relative to the centre line (perp-horizontal, up)
export function members() {
  const out = [];
  for (const y of ROWS) out.push({ fam: "girder", id: `girder Y ${y}`, a: [se.X[0], y, G_UNDER], b: [se.X[1], y, G_UNDER], half: G_HALF, h: G_DEPTH });
  for (const x of VALLEYS) out.push({ fam: "valley", id: `valley beam X ${x.toFixed(2)}`, a: [x, se.Y[0], VB_LO], b: [x, se.Y[1], VB_LO], half: VB_HALF, h: VB_HI - VB_LO });
  for (const y of ROWS) out.push({ fam: "shaft", id: `shaft Y ${y}`, a: [se.X[0], y, SHAFT_Z], b: [se.X[1], y, SHAFT_Z], half: 0.1, h: 0.2 });
  return out;
}

// sample a member every 0.25 ft; keep points in front of the lens (depth > 1 ft) and inside the crop
export function runs(k, m) {
  const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]);
  const dir = [(m.b[0] - m.a[0]) / L, (m.b[1] - m.a[1]) / L];
  const perp = [-dir[1], dir[0]];
  const pts = [];
  for (let s = 0; s <= L + 1e-9; s += 0.25) {
    const P = [m.a[0] + dir[0] * s, m.a[1] + dir[1] * s, m.a[2]];
    const [u, v, z] = project(k.p, P);
    const vis = z > 1 && u >= 0 && u <= k.W && v >= 0 && v <= k.H;
    // apparent thickness: image extent of the 4 section corners perpendicular to the image direction of the member
    let th = NaN;
    if (z > 1) {
      const Q = [m.a[0] + dir[0] * (s + 0.5), m.a[1] + dir[1] * (s + 0.5), m.a[2]];
      const [u2, v2, z2] = project(k.p, Q);
      if (z2 > 1) {
        const du = u2 - u, dv = v2 - v, n = Math.hypot(du, dv) || 1, nu = -dv / n, nv = du / n;
        const ds = [];
        for (const sg of [-1, 1]) for (const hz of [0, m.h]) {
          const C = [P[0] + perp[0] * sg * m.half, P[1] + perp[1] * sg * m.half, P[2] + hz];
          const [cu, cv, cz] = project(k.p, C);
          if (cz > 0.5) ds.push((cu - u) * nu + (cv - v) * nv);
        }
        if (ds.length === 4) th = Math.max(...ds) - Math.min(...ds);
      }
    }
    pts.push({ s, P, u, v, z, vis, th });
  }
  const out = []; let cur = null;
  for (const q of pts) { if (q.vis) { (cur ??= []).push(q); } else if (cur) { out.push(cur); cur = null; } }
  if (cur) out.push(cur);
  return out;
}

