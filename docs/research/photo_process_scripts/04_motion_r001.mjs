// 04: motion blur in R001 and what it bounds (section 4, R001).
//   node docs/research/photo_process_scripts/04_motion_r001.mjs
// 1. The smeared right hand of the dark-jacketed man right of the spectacles man (over the fourth
//    flywheel): its extent on the plate from column and row profiles (file px; levels: halfway
//    between the dark jacket behind it and the smear's own median), its brightness against the
//    jacket and against a sharp lit hand (the spectacles man's knuckles), and a sharp fixed object
//    beside it (the vertical stud at u 2943, seen crisp across the smear).
// 2. Scale at the hand: pinhole camera from world/cameras/R001.json (hfov 40.48 over 3916 px,
//    centred principal point, roll 0), and the two ends of its hfov family (hfov 35 and 57,
//    match.sensitivity.hfovFamily). The hand pixel is back-projected onto the vertical plane of the
//    line axis (Y 151.5 ft, magneto_A.json) and onto the horizontal plane Z 2.6 ft (27 in rail top
//    + about 4 in); depth = distance along the optical axis; px per inch = f / depth.
// 3. Exposure arithmetic, two readings of the displacement: (A) smear extent minus the hand's own
//    size along it (3.5 to 7.5 in, palm width to hand length: estimate); (B) from the 10-90 % width
//    of the smear's boundaries (uniform motion over d gives 0.8 d), static blur removed in
//    quadrature. Time = displacement / speed for hand speeds 0.05 to 1.0 m/s (estimate, no source).
//    Each time is the time to make that move once: a lower bound on the exposure, not an estimate
//    of it (the hand may have moved for part of the exposure, or back and forth).
import { camera, loadGrey, at, edgeSpread, f } from "./lib.mjs";

const cam = camera("R001");
const img = await loadGrey(cam.photoFile);
const median = (a) => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };

// --- 1. smear extent ------------------------------------------------------------------------
const colProf = (v, u0, u1) => { let s = 0; for (let u = u0; u <= u1; u++) s += at(img, u, v); return s / (u1 - u0 + 1); };
const rowProf = (u, v0, v1) => { let s = 0; for (let v = v0; v <= v1; v++) s += at(img, u, v); return s / (v1 - v0 + 1); };
const crossings = (fn, from, to, lvl) => { const out = []; for (let i = from; i < to; i++) { const a = fn(i), b = fn(i + 1); if ((a - lvl) * (b - lvl) < 0) out.push(i + (lvl - a) / (b - a)); } return out; };

const U0 = 2860, U1 = 2900; // columns averaged for the vertical profile
const jacketTop = median(Array.from({ length: 21 }, (_, k) => colProf(1180 + k, U0, U1)));
const smearMid = median(Array.from({ length: 61 }, (_, k) => colProf(1260 + k, U0, U1)));
const lvlV = (jacketTop + smearMid) / 2;
const cv = crossings((v) => colProf(v, U0, U1), 1180, 1440, lvlV);
const top = cv[0], bottom = cv[cv.length - 1];
console.log(`1. smear, columns ${U0}-${U1}: jacket above ${f(jacketTop, 0)}, smear median ${f(smearMid, 0)}, level ${f(lvlV, 0)}; crossings ${cv.map((x) => f(x, 1)).join(", ")}`);
console.log(`   vertical extent ${f(top, 1)} to ${f(bottom, 1)} = ${f(bottom - top, 1)} px`);
const V0 = 1290, V1 = 1310;
const jacketLeft = median(Array.from({ length: 21 }, (_, k) => rowProf(2780 + k, V0, V1)));
const lvlH = (jacketLeft + smearMid) / 2;
const ch = crossings((u) => rowProf(u, V0, V1), 2780, 2935, lvlH);
console.log(`   rows ${V0}-${V1}: jacket left ${f(jacketLeft, 0)}, level ${f(lvlH, 0)}; crossings ${ch.map((x) => f(x, 1)).join(", ")}; horizontal extent from ${f(ch[0], 1)} to the stud zone (u 2935)`);

// brightness: smear, jacket, a sharp lit hand (spectacles man's knuckles, box chosen on the view)
const box = (u0, v0, u1, v1) => { const a = []; for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) a.push(at(img, u, v)); a.sort((p, q) => p - q); return { p50: a[Math.floor(a.length / 2)], p90: a[Math.floor(a.length * 0.9)] }; };
const sm = box(2850, 1260, 2900, 1320), jk = box(2780, 1130, 2830, 1170), kn = box(2560, 1320, 2620, 1370);
console.log(`   smear box (2850-2900, 1260-1320) median ${f(sm.p50, 0)}; jacket (2780-2830, 1130-1170) ${f(jk.p50, 0)}; lit sharp hand, spectacles man's knuckles (2560-2620, 1320-1370) median ${f(kn.p50, 0)}, 90th ${f(kn.p90, 0)}`);
console.log(`   smear coverage alpha = (smear - jacket) / (hand - jacket) = ${f((sm.p50 - jk.p50) / (kn.p50 - jk.p50), 2)} (median), ${f((sm.p50 - jk.p50) / (kn.p90 - jk.p50), 2)} (against the hand's 90th percentile)`);

// the smear's own boundaries: 10-90 % rise of its upper edge (the cuff arc, columns 2860-2900) and
// of its left edge (rows 1290-1310), against the stud below (a motion-blurred boundary is as wide as
// the motion across it; the stud shows the lens and scan alone)
const boundaryRise = [];
for (const [nm, p0, p1] of [["upper (cuff arc)", [2860, 1220], [2900, 1220]], ["left", [2837, 1290], [2837, 1310]]]) {
  let best = null;
  for (let s = -6; s <= 6; s += 0.25) {
    const e = edgeSpread(img, [p0[0], p0[1]].map((v, i) => v + (nm === "left" ? (i === 0 ? s : 0) : (i === 1 ? s : 0))), [p1[0], p1[1]].map((v, i) => v + (nm === "left" ? (i === 0 ? s : 0) : (i === 1 ? s : 0))), { half: 15, plat: 3 });
    if (Number.isFinite(e.rise) && Math.abs(e.r50 - 15) <= 1 && (!best || e.contrast > best.contrast)) best = e;
  }
  console.log(`   smear ${nm} boundary: 10-90 % rise ${f(best?.rise, 2)} px, contrast ${f(best?.contrast, 0)}`);
  boundaryRise.push(best.rise);
}
// stud sharpness: profile across the vertical stud, rows 1330-1390 (crossing the smear's lower part),
// printed every px so the reader sees its width; and its two edges' 10-90 % rise (window +-5 px)
{
  const prof = []; for (let u = 2932; u <= 2956; u++) prof.push(f(rowProf(u, 1330, 1390), 0));
  console.log(`   stud profile u 2932..2956 (rows 1330-1390 averaged): ${prof.join(" ")}`);
  for (const [nm, p0, p1] of [["left", [2940, 1330], [2940, 1390]], ["right", [2948, 1330], [2948, 1390]]]) {
    let best = null;
    for (let s = -3; s <= 3; s += 0.25) { const e = edgeSpread(img, [p0[0] + s, p0[1]], [p1[0] + s, p1[1]], { half: 5, plat: 1 }); if (Number.isFinite(e.rise) && Math.abs(e.r50 - 5) <= 1 && (!best || e.contrast > best.contrast)) best = e; }
    console.log(`   stud ${nm} edge: 10-90 % rise ${f(best?.rise, 2)} px, contrast ${f(best?.contrast, 0)}`);
  }
}

// --- 2. scale at the hand ---------------------------------------------------------------------
function rayDepth(pose, hfov, u, v) {
  const W = 3916, H = 2826, fpx = W / 2 / Math.tan((hfov * Math.PI) / 360);
  const yaw = (pose.yaw * Math.PI) / 180, pitch = (pose.pitch * Math.PI) / 180;
  const fwd = [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];
  const right = [Math.sin(yaw), -Math.cos(yaw), 0];
  const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  const x = (u - W / 2) / fpx, y = (H / 2 - v) / fpx;
  const d = [0, 1, 2].map((i) => fwd[i] + x * right[i] + y * up[i]); // depth 1 along the axis per unit
  const P = [pose.X, pose.Y, pose.Z];
  const tY = (151.5 - P[1]) / d[1], tZ = (2.6 - P[2]) / d[2];
  return { fpx, depthY: tY, depthZ: tZ }; // t is depth along the optical axis (fwd has unit length, d = fwd + ...)
}
const P = cam.position, T = cam.target;
const op = { X: P.X, Y: P.Y, Z: P.Z, yaw: (Math.atan2(T.Y - P.Y, T.X - P.X) * 180) / Math.PI, pitch: (Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) * 180) / Math.PI };
const fam = cam.match.sensitivity.hfovFamily;
const poses = [["operative hfov 40.48", op, cam.hfov_deg], ["hfov 35", fam.hfov35, 35], ["hfov 57", fam.hfov57, 57]];
const uh = 2880, vh = (top + bottom) / 2, Lpx = bottom - top;
console.log(`\n2. scale at the hand (u ${uh}, v ${f(vh, 0)}); operative pose yaw ${f(op.yaw, 2)} pitch ${f(op.pitch, 2)}`);
const scales = [];
for (const [name, pose, hfov] of poses) {
  const r = rayDepth(pose, hfov, uh, vh);
  for (const [plane, dep] of [["plane Y 151.5", r.depthY], ["plane Z 2.6", r.depthZ]]) {
    const pxPerIn = r.fpx / (dep * 12);
    scales.push(pxPerIn);
    console.log(`   ${name}, ${plane}: f ${f(r.fpx, 0)} px, depth ${f(dep, 2)} ft, ${f(pxPerIn, 2)} px/in; smear ${f(Lpx, 0)} px = ${f(Lpx / pxPerIn, 2)} in`);
  }
}

// --- 3. exposure arithmetic -------------------------------------------------------------------
const sMin = Math.min(...scales), sMax = Math.max(...scales);
const SPEEDS = [0.05, 0.1, 0.25, 0.5, 1.0]; // m/s, estimate (no source): slow manipulation to a quick reach
const tLine = (dIn) => SPEEDS.map((v) => `${v} m/s ${f((dIn * 0.0254) / v, 3)} s`).join("; ");
console.log(`\n3. exposure arithmetic, scale ${f(sMin, 2)} to ${f(sMax, 2)} px/in at the hand`);
// Reading A: displacement = smear extent - the hand's own size along it.
const Lin = [Lpx / sMax, Lpx / sMin];
console.log(`   A. smear extent ${f(Lin[0], 2)} to ${f(Lin[1], 2)} in`);
for (const h of [3.5, 7.5]) {
  const dHi = Math.max(0, Lin[1] - h);
  console.log(`      hand size ${h} in: displacement at most ${f(dHi, 2)} in; time to move it: ${tLine(dHi)}`);
}
// Reading B: displacement from the width of the smear's boundaries. A boundary moved uniformly over
// d px has a 10-90 % rise of 0.8 d; the static part (lens, scan) is removed in quadrature, taking the
// near-field rail edge (script 03, C2: 3.81 px) and the stud beside the hand (2.09 px) as the two ends.
for (const r of boundaryRise) for (const st of [3.81, 2.09]) {
  const dpx = Math.sqrt(Math.max(0, r * r - st * st)) / 0.8;
  const din = [dpx / sMax, dpx / sMin];
  console.log(`   B. boundary rise ${f(r, 2)} px, static ${st} px: motion ${f(dpx, 1)} px = ${f(din[0], 2)} to ${f(din[1], 2)} in; time to move it (upper inch value): ${tLine(din[1])}`);
}
