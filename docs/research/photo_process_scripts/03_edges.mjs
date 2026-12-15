// 03: edge spread (10-90 % rise) on fixed high-contrast edges, centre and corners (section 2).
//   node docs/research/photo_process_scripts/03_edges.mjs
// Each edge is given by two approximate end points read by eye off a gridded view of the file
// (file pixels: whole scan for R001, page pixels for the S001 plates). The script refines it:
// rotation about the mid point -3 to +3 deg (0.25 deg steps) and a shift along the normal -16 to
// +16 px (0.5 px steps); for each, edgeSpread() (lib.mjs; profile +-12 px unless stated, 0.25 px
// samples, averaged along the segment) is computed, and the sharpest profile is kept among those
// whose 50 % point lies within 2 px of the window centre and whose contrast is at least 90 % of the
// highest contrast found (so the strongest straight edge near the given line is the one measured).
// Choosing the sharpest alignment makes the figure a lower bound for that edge (misalignment only
// widens). Printed: rise (px), rise / frame width, contrast (grey levels), over- and undershoot,
// and the edge's normalised radius from the frame centre (0 centre, 1 corner).
// CLEAN = a usable step: over- and undershoot under 25 %, contrast at least 40 grey levels and the
// best rotation inside the search range; other edges are printed as "reject" (thin features, double
// edges or misplaced end points) and are not used in the document.
// "frame" edges are the printed border of the halftone block (paper to ink): they carry the
// reproduction and scan only, no lens.
import { camera, loadGrey, edgeSpread, f } from "./lib.mjs";

// frame boxes [L, T, R, B] in file px (script 01, refined printed frames; R001: whole scan)
const FRAME = {
  R001: [0, 0, 3916, 2826], R002: [458.1, 432.2, 790.9, 840.3], R003: [138.5, 207.0, 826.7, 577.6],
  R004: [139.5, 837.5, 822.1, 1202.5], R108: [66.8, 610.3, 850.4, 1232.4], R110: [101.1, 748.5, 865.9, 1257.6],
  R111: [91.7, 149.8, 856.7, 680.2], R112: [92.6, 745.6, 856.8, 1261.6],
};
const EDGES = {
  R001: [
    ["C1 flywheel rim, lower outer edge, second wheel (centre)", [1780, 1837], [1960, 1835]],
    ["C2 near rail top band, lower edge (centre; band about 8 px wide: window +-6 px)", [2050, 1866], [2250, 1774], { half: 6, plat: 1.5 }],
    ["C3 flywheel rim, lower edge against the dark gap above the rail, right of centre (window +-8 px)", [2380, 1677], [2560, 1632], { half: 8, plat: 2 }],
    ["C4 bin partition plate, upper edge (right of centre, below the line)", [2660, 1893], [2860, 1940], { half: 8, plat: 2 }],
    ["TL1 vertical pipe, right edge against the tarpaulin (top-left)", [133, 300], [133, 540]],
    ["TL2 tarpaulin, lower edge (top-left)", [150, 573], [450, 566]],
    ["TR1 far column, left edge (top-right, hazy far field)", [3200, 300], [3200, 500]],
    ["BL1 near rail band, upper edge (bottom-left, near the lens)", [250, 2655], [650, 2482]],
    ["BR1 pipe leg, left edge against the floor (bottom-right)", [3428, 1850], [3428, 2030]],
    ["H1 mustache man's cap, top edge (a man holding still, far right)", [3420, 562], [3490, 560]],
  ],
  R002: [
    ["frame, left border (printed)", [458, 500], [458, 780]],
    ["pipe at left, left edge", [514, 470], [514, 740]],
    ["stand, lower cross bar, top edge", [565, 748], [640, 748]],
  ],
  R003: [
    ["frame, left border (printed)", [138.5, 250], [138.5, 550]],
    ["frame, top border (printed)", [250, 207], [700, 207]],
  ],
  R004: [
    ["frame, left border (printed)", [139.5, 870], [139.5, 1170]],
    ["frame, left border, upper 100 px only (printed)", [139.5, 870], [139.5, 970]],
    ["frame, left border, lower 100 px only (printed)", [139.5, 1070], [139.5, 1170]],
    ["frame, right border (printed)", [822.1, 870], [822.1, 1170]],
    ["left round column, left edge (left of centre)", [252, 900], [252, 1100]],
    ["right round column, left edge (right edge zone)", [752, 860], [752, 1040]],
  ],
  R108: [
    ["frame, left border (printed)", [66.8, 650], [66.8, 1200]],
    ["column at left, left edge (top-left)", [205, 650], [205, 840]],
  ],
  R110: [
    ["frame, left border (printed)", [101.1, 800], [101.1, 1200]],
    ["pale column, left edge (top-right)", [744, 760], [744, 830]],
  ],
  R111: [
    ["frame, left border (printed)", [91.7, 200], [91.7, 650]],
    ["lit box on the bench, top edge (centre-left)", [395, 485], [445, 478]],
  ],
  R112: [
    ["frame, left border (printed)", [92.6, 800], [92.6, 1230]],
    ["hanging pipe drop, left edge (top, centre-right)", [553, 800], [553, 870]],
  ],
};

for (const [id, list] of Object.entries(EDGES)) {
  const cam = camera(id), img = await loadGrey(cam.photoFile);
  const [L, T, R, B] = FRAME[id], W = R - L, cx = (L + R) / 2, cy = (T + B) / 2, hd = Math.hypot(W / 2, (B - T) / 2);
  console.log(`${id} (frame width ${f(W, 1)} px)`);
  for (const [name, p0, p1, opt = {}] of list) {
    const half = opt.half ?? 12;
    const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy);
    const base = Math.atan2(dy, dx), cands = [];
    for (let da = -3; da <= 3.001; da += 0.25) for (let s = -16; s <= 16.001; s += 0.5) {
      const a = base + (da * Math.PI) / 180, nx = -Math.sin(a), ny = Math.cos(a);
      const q0 = [mx - (Math.cos(a) * len) / 2 + nx * s, my - (Math.sin(a) * len) / 2 + ny * s];
      const q1 = [mx + (Math.cos(a) * len) / 2 + nx * s, my + (Math.sin(a) * len) / 2 + ny * s];
      const e = edgeSpread(img, q0, q1, opt);
      if (Number.isFinite(e.rise) && Math.abs(e.r50 - half) <= 2) cands.push({ e, da, s });
    }
    if (!cands.length) { console.log(`  ${name}: no edge found`); continue; }
    const cmax = Math.max(...cands.map((c) => c.e.contrast));
    const best = cands.filter((c) => c.e.contrast >= 0.9 * cmax).sort((p, q) => p.e.rise - q.e.rise)[0];
    const rad = Math.hypot(mx - cx, my - cy) / hd;
    const clean = best.e.overshoot < 0.25 && best.e.undershoot < 0.25 && best.e.contrast >= 40 && Math.abs(best.da) < 3;
    console.log(`  ${clean ? "CLEAN " : "reject"} ${name}: rise ${f(best.e.rise, 2)} px = ${f((best.e.rise / W) * 1000, 2)} per mille of width; contrast ${f(best.e.contrast, 0)} (${f(best.e.lo, 0)} to ${f(best.e.hi, 0)}); overshoot ${f(best.e.overshoot * 100, 0)} %, undershoot ${f(best.e.undershoot * 100, 0)} %; radius ${f(rad, 2)}; rot ${f(best.da, 2)} deg, shift ${f(best.s, 1)} px`);
  }
}
