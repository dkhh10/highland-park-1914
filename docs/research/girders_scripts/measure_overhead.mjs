// What the eight scored plates show overhead, measured at the places where the model's girders project
// (historian, 2026-12-15; docs/research/girders_vs_plates.md).
//   node docs/research/girders_scripts/measure_overhead.mjs
// Part 1  band test: along each projected girder (and the nearest valley beams), the plate's mean grey inside the
//         projected section against two flanking strips; the same test on two members the plates are known to show
//         (R004 member A, R112 band) as positive controls.
// Part 2  long straight edges in each plate's overhead window (Hough, world/cameras/tools/plate_edges.mjs, run into
//         build/girders/), each converted to the plan bearing it would have if it were a level member.
// Part 3  members tracked by hand-placed first guesses, fitted, and read as level members (bearing) or as E-W / N-S
//         members that slope (rise needed); heights on the modelled valley lines; R001 focal-length sensitivity.
// Deterministic (no random numbers). Reads the plates named in world/cameras/<id>.json (photoFile, photoCrop).
// Writes only scratch files under build/girders/. Grey values: 8-bit greyscale of the page image after a 1.5 px
// Gaussian blur (halftone screen suppressed); tone is used only to locate members, never fitted.
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { project, basis } from "../../../world/cameras/tools/solve_camera.mjs";
import { ROOT, D2R, f1, IDS, VALLEYS, cam, members, runs } from "./common.mjs";

mkdirSync(new URL("build/girders/", ROOT), { recursive: true });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const n = Math.hypot(...a); return a.map((x) => x / n); };
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };

// overhead windows [u0, v0, w, h] in crop pixels: above the men's heads, read on the enlarged crops
const WIN = {
  R001: [0, 0, 3916, 470], R002: [0, 0, 321, 30], R003: [0, 0, 684, 34], R004: [0, 0, 678, 135],
  R108: [0, 0, 774, 200], R110: null, R111: [0, 0, 755, 90], R112: [0, 0, 754, 110],
};

async function greyCrop(k) {
  const [x0, y0, W, H] = k.crop;
  const { data, info } = await sharp(fileURLToPath(new URL(k.c.photoFile, ROOT))).extract({ left: x0, top: y0, width: W, height: H })
    .greyscale().blur(k.W > 2000 ? 3 : 1.5).raw().toBuffer({ resolveWithObject: true });
  return (u, v) => { const x = Math.round(u), y = Math.round(v); return x < 0 || y < 0 || x >= info.width || y >= info.height ? NaN : data[y * info.width + x]; };
}

// band test along an image polyline given as samples {u, v, th, nu, nv}
function bandTest(g, samples) {
  const cs = [];
  for (const s of samples) {
    const half = Math.max(1, s.th / 2), fl = Math.max(3, s.th / 2);
    const inside = [], out = [];
    for (let t = -half; t <= half; t += 1) inside.push(g(s.u + s.nu * t, s.v + s.nv * t));
    for (let t = half + 2; t <= half + 2 + fl; t += 1) { out.push(g(s.u + s.nu * t, s.v + s.nv * t)); out.push(g(s.u - s.nu * t, s.v - s.nv * t)); }
    const a = inside.filter(Number.isFinite), b = out.filter(Number.isFinite);
    if (a.length && b.length >= 2) cs.push(a.reduce((x, y) => x + y, 0) / a.length - b.reduce((x, y) => x + y, 0) / b.length);
  }
  return { n: cs.length, med: med(cs), q1: q(cs, 0.25), q3: q(cs, 0.75), light: cs.filter((c) => c > 8).length / (cs.length || 1), dark: cs.filter((c) => c < -8).length / (cs.length || 1) };
}

// samples along a projected member run: band centre at mid-height of the section, normal to the image direction
function memberSamples(k, m, run) {
  const out = [];
  let last = null;
  for (let i = 0; i + 1 < run.length; i++) {
    const a = run[i], b = run[i + 1];
    if (last && Math.hypot(a.u - last.u, a.v - last.v) < 4) continue;
    if (!Number.isFinite(a.th) || a.th < 4) continue;
    const top = project(k.p, [a.P[0], a.P[1], a.P[2] + m.h]);
    const cu = (a.u + top[0]) / 2, cv = (a.v + top[1]) / 2;
    const du = b.u - a.u, dv = b.v - a.v, n = Math.hypot(du, dv) || 1;
    if (cu < 0 || cv < 0 || cu > k.W || cv > k.H) continue;
    out.push({ u: cu, v: cv, th: a.th, nu: -dv / n, nv: du / n, z: a.z });
    last = a;
  }
  return out;
}

console.log("== Part 1. band test (grey inside the projected section minus the flanks; 'light'/'dark' = share of samples beyond +-8 grey levels)");
console.log("   A member the plate shows gives a consistent sign along its run (see the two controls). Mixed or near-zero = nothing distinct at that place.");
const OFFS = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
console.log("   Offset scan: the same test with the band moved across itself; a member at the projected place peaks at offset 0.");
const G = {};
for (const id of IDS) {
  const k = cam(id);
  const g = await greyCrop(k);
  G[id] = { k, g };
  const lines = [];
  for (const m of members()) {
    if (m.fam === "shaft") continue;
    for (const r of runs(k, m)) {
      const smp = memberSamples(k, m, r).filter((s) => s.z < 100);
      if (smp.length < 4) continue;
      const t = bandTest(g, smp);
      const scan = OFFS.map((o) => f1(bandTest(g, smp.map((x) => ({ ...x, u: x.u + x.nu * o * x.th, v: x.v + x.nv * o * x.th }))).med)).join(" ");
      const thR = [Math.min(...smp.map((s) => s.th)), Math.max(...smp.map((s) => s.th))];
      lines.push(`   ${id} ${m.id.padEnd(20)} ${smp.length} samples (u ${f1(Math.min(...smp.map((s) => s.u)))}-${f1(Math.max(...smp.map((s) => s.u)))}, v ${f1(Math.min(...smp.map((s) => s.v)))}-${f1(Math.max(...smp.map((s) => s.v)))}, section ${f1(thR[0])}-${f1(thR[1])} px, range < 100 ft): contrast median ${f1(t.med)} (IQR ${f1(t.q1)} to ${f1(t.q3)}); light ${(100 * t.light).toFixed(0)} %, dark ${(100 * t.dark).toFixed(0)} %\n        offset scan (median contrast at ${OFFS.join(", ")} section widths): ${scan}`);
    }
  }
  console.log(lines.length ? lines.join("\n") : `   ${id}: no girder or valley beam within 100 ft projects into the crop with a section of 4 px or more`);
}
{
  console.log("   controls (members the plates show; lines from r004_camera_resolve.md R5 and r112_camera_resolve.md P6, thickness as measured there):");
  const ctl = (id, label, f, u0, u1, th) => {
    const smp = []; for (let u = u0; u <= u1; u += 4) { const v = f(u), v2 = f(u + 1), n = Math.hypot(1, v2 - v); smp.push({ u, v, th, nu: -(v2 - v) / n, nv: 1 / n }); }
    const t = bandTest(G[id].g, smp);
    const scan = OFFS.map((o) => f1(bandTest(G[id].g, smp.map((x) => ({ ...x, u: x.u + x.nu * o * x.th, v: x.v + x.nv * o * x.th }))).med)).join(" ");
    console.log(`   ${id} ${label.padEnd(20)} ${smp.length} samples, section ${th} px: contrast median ${f1(t.med)} (IQR ${f1(t.q1)} to ${f1(t.q3)}); light ${(100 * t.light).toFixed(0)} %, dark ${(100 * t.dark).toFixed(0)} %\n        offset scan: ${scan}`);
  };
  ctl("R004", "member A", (u) => 8.5 + 0.140 * (u - 20), 145, 329, 7);
  ctl("R112", "band", (u) => 40.70 - 0.0272 * u, 470, 700, 16);
}

// ---------------------------------------------------------------- Part 2: long edges and their level bearings
function ray(p, u, v) { const { d, R, U } = basis(p); return norm(d.map((x, i) => x + ((u - p.cx) / p.f) * R[i] - ((v - p.cy) / p.f) * U[i])); }
function levelBearing(p, u1, v1, u2, v2) {
  const n = norm(cross(ray(p, u1, v1), ray(p, u2, v2)));
  const d = cross(n, [0, 0, 1]);
  let b = Math.atan2(d[1], d[0]) / D2R; b = ((b % 180) + 180) % 180;
  return { b, nz: Math.abs(n[2]) };
}
console.log("\n== Part 2. long straight edges in the overhead window (Hough on the thinned edge map; plate_edges.mjs, blur 1.5 (R001: 3 at 1/4 scale), 120 lines),");
console.log("   with the plan bearing each would have as a LEVEL member (degrees from plant east toward north, 0-180; the line axis is 0;");
console.log("   N-S is 90; the model's girders are 0, its valley beams 90). Image angle as plate_edges.mjs (positive = falling to the right).");
console.log("   Edges with both ends at v < 7 are the printed plate border and are left out.");
for (const id of IDS) {
  const w = WIN[id];
  const k = cam(id);
  if (!w) { console.log(`   ${id}: no overhead window (frame top ${(k.p.pitch + (2 * Math.atan(k.H / 2 / k.p.f)) / D2R / 2).toFixed(1)} deg above the horizon; only men in the top rows)`); continue; }
  const [x0, y0] = k.crop;
  const prefix = fileURLToPath(new URL(`build/girders/${id}_hough`, ROOT));
  const args = [fileURLToPath(new URL("world/cameras/tools/plate_edges.mjs", ROOT)), fileURLToPath(new URL(k.c.photoFile, ROOT)), String(x0 + w[0]), String(y0 + w[1]), String(w[2]), String(w[3]), k.W > 2000 ? "3" : "1.5", prefix, "--lines", "120"];
  if (k.W > 2000) args.push("--scale", "0.25");
  execFileSync(process.execPath, args, { stdio: "ignore" });
  const segs = JSON.parse(readFileSync(`${prefix}_lines.json`, "utf8"));
  const minLen = k.W > 2000 ? 200 : 40;
  const all = (Array.isArray(segs) ? segs : segs.lines).filter((s) => s.len >= minLen && !(s.v1 + w[1] < 7 && s.v2 + w[1] < 7));
  const steep = all.filter((s) => Math.abs(s.angleDeg) > 60 && Math.abs(s.angleDeg) < 120).length;
  // de-duplicate near-identical segments (same line within 3 px at both ends)
  const keep = [];
  for (const s of all.filter((s) => !(Math.abs(s.angleDeg) > 60 && Math.abs(s.angleDeg) < 120)).sort((a, b) => b.len - a.len)) {
    const near = (a, b) => Math.hypot(a.u1 - b.u1, a.v1 - b.v1) + Math.hypot(a.u2 - b.u2, a.v2 - b.v2) < 12 || Math.hypot(a.u1 - b.u2, a.v1 - b.v2) + Math.hypot(a.u2 - b.u1, a.v2 - b.v1) < 12;
    if (!keep.some((t) => near(s, t))) keep.push(s);
    if (keep.length >= 14) break;
  }
  console.log(`   ${id}: window u ${w[0]}-${w[0] + w[2]}, v ${w[1]}-${w[1] + w[3]}; ${keep.length} non-vertical edges of ${minLen} px or longer shown (longest first); ${steep} near-vertical edges (columns, drops) left out`);
  for (const s of keep) {
    const u1 = s.u1 + w[0], v1 = s.v1 + w[1], u2 = s.u2 + w[0], v2 = s.v2 + w[1];
    const { b } = levelBearing(k.p, u1, v1, u2, v2);
    // sensitivity: rotate the edge about its midpoint by +-1 deg of image angle
    const mu = (u1 + u2) / 2, mv = (v1 + v2) / 2, rot = (a) => { const c = Math.cos(a * D2R), sn = Math.sin(a * D2R); return [mu + (u1 - mu) * c - (v1 - mv) * sn, mv + (u1 - mu) * sn + (v1 - mv) * c, mu + (u2 - mu) * c - (v2 - mv) * sn, mv + (u2 - mu) * sn + (v2 - mv) * c]; };
    const bp = levelBearing(k.p, ...rot(1)).b, bm = levelBearing(k.p, ...rot(-1)).b;
    const dd = (x) => { let d = x - b; while (d > 90) d -= 180; while (d < -90) d += 180; return d; };
    console.log(`      (${f1(u1)}, ${f1(v1)}) -> (${f1(u2)}, ${f1(v2)}), ${f1(s.len)} px, image angle ${f1(s.angleDeg)}: level bearing ${f1(b)} deg (image angle +-1 deg moves it ${f1(dd(bm))} / +${f1(dd(bp))})`);
  }
}

// ---------------------------------------------------------------- Part 3: tracked members and their level bearings
// A ridge (local brightness maximum of a short column mean) is followed column by column inside a window around a first
// guess read on the enlarged crop; a straight line is fitted; its plan bearing as a level member is computed as in Part 2.
console.log("\n== Part 3. tracked members (ridge = brightest row of the (2 half + 1)-px column mean inside guess +- win), line fit, level bearing");
function fitLine(pts) {
  const n = pts.length, su = pts.reduce((s, p) => s + p[0], 0), sv = pts.reduce((s, p) => s + p[1], 0);
  const suu = pts.reduce((s, p) => s + p[0] ** 2, 0), suv = pts.reduce((s, p) => s + p[0] * p[1], 0);
  const m = (n * suv - su * sv) / (n * suu - su * su), c = (sv - m * su) / n;
  return { m, c, rms: Math.sqrt(pts.reduce((s, p) => s + (p[1] - (m * p[0] + c)) ** 2, 0) / n) };
}
const TRACKS = [
  // R001 (NARA 1633486, 1913): the broad member across the upper right that carries the painted 'X' near the right edge;
  // its lit lower strip, read on the full-resolution crop; the drop rod at u 2955-2985 and the column at u 3195-3240 skipped
  { id: "R001", label: "broad 'X' member, lit lower strip", us: [2700, 2750, 2800, 2850, 2900, 3050, 3100, 3150, 3300, 3350, 3400, 3450, 3500, 3550, 3600, 3650, 3700, 3750, 3800, 3850], guess: (u) => 228 - 0.055 * (u - 2800), win: 18, half: 6 },
  // R001: two short light bars falling to the right (read on the full-resolution crop)
  { id: "R001", label: "short bar 1 (upper)", us: [3050, 3065, 3080, 3095, 3110, 3125], guess: (u) => 67 + 0.42 * (u - 3045), win: 8, half: 2 },
  { id: "R001", label: "short bar 2 (lower)", us: [3355, 3370, 3385, 3400, 3415], guess: (u) => 207 + 0.44 * (u - 3350), win: 8, half: 2 },
  // R004 members A and B (r004_camera_resolve.md R5), re-tracked with this method as a check of Part 2
  { id: "R004", label: "member A (u 150-325)", us: [150, 170, 190, 210, 230, 250, 270, 290, 310, 325], guess: (u) => 8.5 + 0.140 * (u - 20), win: 5, half: 2 },
  { id: "R004", label: "member B (u 150-325)", us: [150, 170, 190, 210, 230, 250, 270, 290, 310, 325], guess: (u) => 64.8 + 0.090 * (u - 10), win: 5, half: 2 },
  // R004 upper right: two thin light members rising to the right (not read in r004_camera_resolve.md), read at 4x
  { id: "R004", label: "thin member R1 (u 500-590)", us: [500, 510, 520, 530, 540, 550, 560, 570, 580, 590], guess: (u) => 36 - 0.155 * (u - 500), win: 4, half: 1 },
  { id: "R004", label: "thin member R2 (u 360-430)", us: [360, 370, 380, 390, 400, 410, 420, 430], guess: (u) => 20 - 0.214 * (u - 360), win: 4, half: 1 },
  // R112 band (r112_camera_resolve.md P6)
  { id: "R112", label: "band (u 480-700)", us: [480, 500, 520, 540, 560, 580, 600, 620, 640, 660, 680, 700], guess: (u) => 40.70 - 0.0272 * u, win: 6, half: 6 },
  // R108: the long light 'dashed' member (hist_r15; R108.corr.json vp_NS), right half
  { id: "R108", label: "dashed member (right half)", us: [420, 460, 500, 540, 580, 620, 660, 700, 740], guess: (u) => 149 - 0.075 * (u - 165), win: 8, half: 3 },
];
for (const t of TRACKS) {
  const { k, g } = G[t.id];
  const pts = [];
  for (const u of t.us) {
    const v0 = t.guess(u);
    let best = null;
    for (let v = Math.round(v0 - t.win); v <= Math.round(v0 + t.win); v++) {
      let s = 0, n = 0; for (let du = -t.half; du <= t.half; du++) { const x = g(u + du, v); if (Number.isFinite(x)) { s += x; n++; } }
      const val = s / n;
      if (!best || val > best.val) best = { v, val };
    }
    if (best && Math.abs(best.v - v0) < t.win) pts.push([u, best.v]);
  }
  const L = fitLine(pts);
  const u1 = pts[0][0], u2 = pts[pts.length - 1][0];
  const { b } = levelBearing(k.p, u1, L.c + L.m * u1, u2, L.c + L.m * u2);
  console.log(`   ${t.id} ${t.label}: ${pts.length} of ${t.us.length} columns; v = ${L.c.toFixed(1)} + ${L.m.toFixed(4)} u (rms ${L.rms.toFixed(1)} px); (${u1}, ${f1(L.c + L.m * u1)}) to (${u2}, ${f1(L.c + L.m * u2)}); level bearing ${f1(b)} deg`);
  // the alternative readings: the same image line as a member that is E-W (or N-S) in plan but slopes; the rise it needs
  {
    const n = norm(cross(ray(k.p, u1, L.c + L.m * u1), ray(k.p, u2, L.c + L.m * u2)));
    const rise = (h) => { let a = Math.atan2(-h, n[2]) / D2R; if (a > 90) a -= 180; if (a < -90) a += 180; return a; };
    console.log(`      same image line as a sloping member: E-W in plan needs a rise of ${f1(rise(n[0]))} deg toward east; N-S in plan needs ${f1(rise(n[1]))} deg toward north`);
  }
  // a member within 10 deg of N-S: the height it would have if it stood on each modelled valley (column) line in front
  if (Math.abs(b - 90) < 10) {
    const um = (u1 + u2) / 2, r = ray(k.p, um, L.c + L.m * um);
    const outs = [];
    for (const x of VALLEYS) {
      const s = (x - k.p.X) / r[0];
      if (!(s > 3 && s < 120)) continue;
      outs.push(`X ${x.toFixed(2)}: Y ${(k.p.Y + s * r[1]).toFixed(1)}, Z ${(k.p.Z + s * r[2]).toFixed(2)} ft at ${s.toFixed(1)} ft`);
    }
    console.log(`      on a valley line (track midpoint u ${um}): ${outs.join("; ")}`);
  }
}
// the image slope a level line of each direction would have at the same image point (independent of its range)
console.log("   for comparison, image slope dv/du of a LEVEL line through the same image point (middle column of the track):");
for (const t of TRACKS) {
  const { k } = G[t.id];
  const u = t.us[Math.floor(t.us.length / 2)], v = t.guess(u);
  const r = ray(k.p, u, v);
  const P = [k.p.X + 30 * r[0], k.p.Y + 30 * r[1], k.p.Z + 30 * r[2]];
  const sl = (d) => { const a = project(k.p, P), b2 = project(k.p, [P[0] + d[0], P[1] + d[1], P[2]]); return (b2[1] - a[1]) / (b2[0] - a[0]); };
  console.log(`      ${t.id} ${t.label} at (${u}, ${f1(v)}): E-W ${sl([1, 0, 0]).toFixed(3)}, N-S ${sl([0, 1, 0]).toFixed(3)}, bearing 125 deg ${sl([Math.cos(125 * D2R), Math.sin(125 * D2R), 0]).toFixed(3)}`);
}
// R001's focal length is not determined by its solve (R001.json notes: fixed at hfov 40.5): the bearings at other hfov,
// with yaw and pitch held (a partial check: a re-solve at another f would also move pitch slightly)
console.log("   R001 focal-length sensitivity (yaw, pitch held; the solve's own variants are hfov 35/45/51):");
for (const h of [35, 40.48, 45, 51]) {
  const k = G.R001.k, p = { ...k.p, f: k.W / 2 / Math.tan((h * D2R) / 2) };
  const out = [];
  for (const [label, s] of [["broad member", [2700, 234.7, 3850, 172.3]], ["short bar 1", [3050, 67.3, 3125, 103.7]], ["short bar 2", [3355, 208.2, 3415, 236.6]]])
    out.push(`${label} ${f1(levelBearing(p, ...s).b)}`);
  console.log(`      hfov ${h}: ${out.join(", ")} deg`);
}
