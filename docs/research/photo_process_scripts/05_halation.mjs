// 05: brightness spread on the dark side of bright edges (halation, flare, scan spread) (section 5).
//   node docs/research/photo_process_scripts/05_halation.mjs
// For each named edge (two end points, file px) the profile across it is sampled every 0.5 px
// from 12 px on the bright side to 45 px on the dark side and averaged along the segment (one
// profile per px of length). The 50 % point between the bright plateau (median of the first 4 px)
// and the dark floor (median from +35 to +45 px) is located; the tail is printed as
// (I - floor) / (bright - floor) at 3, 5, 10, 15, 20 and 30 px beyond the 50 % point.
// Reference edges where no halation can exist: the printed frame border (paper to ink) of the same
// page; their tails show what the print and the scan alone spread. A halation or flare halo shows
// as a tail that is higher and longer than the reference.
import { camera, loadGrey, at, f } from "./lib.mjs";

const EDGES = [
  ["R108", "skylight glazing, lower edge (bright glass above, dark wall below)", [600, 662], [740, 654]],
  ["R108", "REF printed frame, left border into the dark plate", [66.8, 800], [66.8, 1100]],
  ["R111", "window pane at top right, right edge (pane at u 815-838)", [838, 176], [838, 193]],
  ["R111", "window pane at top centre, lower edge (pane at u 710-738)", [712, 197], [736, 197]],
  ["R111", "REF printed frame, bottom border into the dark floor", [300, 680.2], [700, 680.2]],
  ["R001", "tarpaulin, lower edge (bright sheet above, dark below; top-left)", [150, 573], [450, 566]],
  ["R001", "REF near rail band, upper edge (bottom-left; a lit metal edge, not a light source)", [250, 2655], [650, 2482]],
];
const median = (a) => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };
const imgs = {};
for (const [id, name, p0, p1] of EDGES) {
  const cam = camera(id);
  const img = (imgs[cam.photoFile] ??= await loadGrey(cam.photoFile));
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy);
  let nx = -dy / L, ny = dx / L;
  const m = Math.max(2, Math.round(L));
  const sample = (sx, sy, sgn, shift) => { const out = []; for (let t = -12; t <= 45; t += 0.5) { let s = 0; for (let k = 0; k < m; k++) { const q = (k + 0.5) / m; s += at(img, p0[0] + dx * q + sx * (t + shift) * sgn, p0[1] + dy * q + sy * (t + shift) * sgn); } out.push(s / m); } return out; };
  // orientation: bright side first
  let prof = sample(nx, ny, 1, 0);
  if (median(prof.slice(0, 8)) < median(prof.slice(-20))) { nx = -nx; ny = -ny; prof = sample(nx, ny, 1, 0); }
  const bright = median(prof.slice(0, 8));
  const at50 = () => { const fl = median(prof.slice(-20)), lvl = (bright + fl) / 2; for (let j = 0; j + 1 < prof.length; j++) if (prof[j] >= lvl && prof[j + 1] < lvl) return -12 + (j + (prof[j] - lvl) / (prof[j] - prof[j + 1])) * 0.5; return NaN; };
  // re-centre on the 50 % point so the tail distances are from the edge
  const c = at50();
  prof = sample(nx, ny, 1, c);
  const floor = median(prof.slice(-21)), br = median(prof.slice(0, 8));
  const tail = (d) => (prof[Math.round((d + 12) / 0.5)] - floor) / (br - floor);
  console.log(`${id} ${name}: bright ${f(br, 0)}, floor ${f(floor, 0)} (step ${f(br - floor, 0)}); tail at +3 ${f(tail(3), 3)}, +5 ${f(tail(5), 3)}, +10 ${f(tail(10), 3)}, +15 ${f(tail(15), 3)}, +20 ${f(tail(20), 3)}, +30 ${f(tail(30), 3)}`);
}
