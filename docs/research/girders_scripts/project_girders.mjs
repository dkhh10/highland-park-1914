// Project the model's overhead grid (plant.json girders, valley beams, row line shafts) into the eight
// scored plates through the committed cameras (historian, 2026-12-15; docs/research/girders_vs_plates.md).
//   node docs/research/girders_scripts/project_girders.mjs              tables (crop pixels)
//   node docs/research/girders_scripts/project_girders.mjs --overlay    also writes plate crops with the
//                                                                       projections drawn to build/girders/
// Deterministic. Reads world/layout/plant.json and world/cameras/<id>.json; writes nothing outside build/.
// Projector: the committed pinhole (world/cameras/tools/solve_camera.mjs project/basis), principal point at
// the crop centre, roll 0, f from hfov over the crop width (as the runtime renderer and r004/r112 scripts).
// Plant frame in feet: X east, Y north, Z up. Pixels: u right, v down, in the camera file's photoCrop.
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { project } from "../../../world/cameras/tools/solve_camera.mjs";
import { ROOT, D2R, f1, shop, se, pitchX, VALLEYS, ROWS, G_UNDER, G_DEPTH, G_HALF, G_TOP, VB_LO, VB_HI, SHAFT_Z, IDS, cam, members, runs } from "./common.mjs";

const overlay = process.argv.includes("--overlay");
console.log(`model (plant.json): SE block X ${se.X.join("-")}, Y ${se.Y.join("-")}; valley lines X = ${se.X[0]} + ${pitchX.toFixed(3)} n (${VALLEYS.length}); girder rows Y = ${ROWS[0]} + ${shop.columnGrid.se.rowPitch} m (${ROWS.length})`);
console.log(`girder: E-W on the rows, underside ${G_UNDER} ft, depth ${(G_DEPTH * 12).toFixed(0)} in, flange ${(G_HALF * 24).toFixed(0)} in (src: ${shop.girder.src.source}); valley beam N-S ${VB_LO}-${VB_HI.toFixed(2)} ft, 6 in wide; row shafts E-W at ${SHAFT_Z} ft`);

const results = {};
for (const id of IDS) {
  const k = cam(id);
  const hfov = k.c.hfov_deg, vfov = 2 * Math.atan((k.H / 2) / k.p.f) / D2R;
  console.log(`\n== ${id} (${k.c.state}) lens (${k.p.X.toFixed(2)}, ${k.p.Y.toFixed(2)}, ${k.p.Z.toFixed(2)}), yaw ${k.p.yaw.toFixed(1)}, pitch ${k.p.pitch.toFixed(1)}, hfov ${hfov}, vfov ${vfov.toFixed(1)}; crop ${k.W} x ${k.H}; frame top at ${(k.p.pitch + vfov / 2).toFixed(1)} deg elevation`);
  // nearest rows and valleys
  const nearRows = [...ROWS].sort((a, b) => Math.abs(a - k.p.Y) - Math.abs(b - k.p.Y)).slice(0, 2);
  const nearV = [...VALLEYS].sort((a, b) => Math.abs(a - k.p.X) - Math.abs(b - k.p.X)).slice(0, 2);
  console.log(`   nearest girder rows Y ${nearRows.join(", ")} (lens ${(k.p.Y - nearRows[0]).toFixed(2)} ft from the first); nearest valley lines X ${nearV.map((x) => x.toFixed(2)).join(", ")}`);
  const list = [];
  for (const m of members()) {
    const rs = runs(k, m);
    for (const r of rs) {
      const a = r[0], b = r[r.length - 1], mid = r[Math.floor(r.length / 2)];
      const ths = r.map((q) => q.th).filter(Number.isFinite);
      const slope = Math.abs(b.u - a.u) > 1e-6 ? (b.v - a.v) / (b.u - a.u) : Infinity;
      const ang = Math.atan2(b.v - a.v, b.u - a.u) / D2R;   // image angle as plate_edges.mjs: degrees from +u, positive = falling to the right (v down)
      list.push({ m, r, a, b, mid, thMin: Math.min(...ths), thMax: Math.max(...ths), slope, ang });
    }
  }
  if (!list.length) console.log("   no girder, valley beam or row shaft of the model projects inside this crop");
  // columns of the model grid within 80 ft whose axis falls inside the crop: where the girder (and knee braces) meet them
  const COL_D = shop.column.diameter.in / 12, KNEE = shop.column.kneeBrace.leg.ft;
  for (const x of VALLEYS) for (const y of ROWS) {
    const dist = Math.hypot(x - k.p.X, y - k.p.Y);
    if (dist > 80) continue;
    const at = (z) => project(k.p, [x, y, z]);
    const [uF, vF, zF] = at(0), [, vK] = at(G_UNDER - KNEE), [, vG] = at(G_UNDER), [, vT] = at(G_TOP);
    if (!(zF > 1) || uF < -20 || uF > k.W + 20) continue;
    const wpx = (k.p.f * COL_D) / zF;
    console.log(`   column (${x.toFixed(2)}, ${y}) at ${dist.toFixed(1)} ft: u ${f1(uF)}, width ${f1(wpx)} px; v floor ${f1(vF)}, knee-brace foot (${G_UNDER - KNEE} ft) ${f1(vK)}, girder underside (${G_UNDER} ft) ${f1(vG)}, girder top ${f1(vT)} [frame v 0-${k.H}]`);
  }
  for (const L of list) {
    const span = L.m.fam === "valley" ? `Y ${L.a.P[1].toFixed(1)}-${L.b.P[1].toFixed(1)}` : `X ${L.a.P[0].toFixed(1)}-${L.b.P[0].toFixed(1)}`;
    console.log(`   ${L.m.id.padEnd(20)} ${span.padEnd(16)} (${f1(L.a.u)}, ${f1(L.a.v)}) -> (${f1(L.b.u)}, ${f1(L.b.v)}); mid (${f1(L.mid.u)}, ${f1(L.mid.v)}) at ${f1(L.mid.z)} ft; range ${f1(Math.min(L.a.z, L.b.z))}-${f1(Math.max(L.a.z, L.b.z))} ft; thickness ${f1(L.thMin)}-${f1(L.thMax)} px; image angle ${f1(L.ang)} deg`);
  }
  results[id] = { k, list };
}

// ---------------------------------------------------------------- overlays (scratch only)
if (overlay) {
  const sharp = (await import("sharp")).default;
  mkdirSync(new URL("build/girders/", ROOT), { recursive: true });
  const COL = { girder: "#ff2020", valley: "#20a0ff", shaft: "#30ff30" };
  for (const id of IDS) {
    const { k, list } = results[id];
    const file = fileURLToPath(new URL(k.c.photoFile, ROOT));
    const [x0, y0, W, H] = k.crop;
    const sc = W < 1000 ? 2 : 1000 / W;   // small halftone crops enlarged 2x; R001 reduced to 1000 px
    const paths = list.map((L) => {
      // draw underside centre and the top edge (girder/valley) as thin polylines
      const d1 = L.r.map((q, i) => `${i ? "L" : "M"}${(q.u * sc).toFixed(1)},${(q.v * sc).toFixed(1)}`).join(" ");
      return `<path d="${d1}" stroke="${COL[L.m.fam]}" stroke-width="1" fill="none" stroke-dasharray="${L.m.fam === "shaft" ? "2,4" : "6,3"}" opacity="0.8"/>`;
    }).join("");
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(W * sc)}" height="${Math.round(H * sc)}">${paths}</svg>`);
    const out = new URL(`build/girders/${id}_overlay.png`, ROOT);
    const plain = new URL(`build/girders/${id}_plate.png`, ROOT);
    const base = sharp(file).extract({ left: x0, top: y0, width: W, height: H }).resize({ width: Math.round(W * sc) }).greyscale();
    await base.clone().png().toFile(fileURLToPath(plain));
    await base.clone().composite([{ input: svg, top: 0, left: 0 }]).png().toFile(fileURLToPath(out));
  }
  console.log("\noverlays written to build/girders/<id>_overlay.png (red girders, blue valley beams, green dashed row shafts; scale 2x for crops under 1000 px)");
}

// ---------------------------------------------------------------- zoom (scratch only): --zoom ID u0 v0 w h scale [plain]
// Writes build/girders/<ID>_zoom_<u0>_<v0>.png: a window of the crop enlarged, with a crop-pixel grid every 10 px
// (labels every 50) and, unless "plain", both projected edges of every member (lower and upper section corners).
{
  const zi = process.argv.indexOf("--zoom");
  if (zi > 0) {
    const sharp = (await import("sharp")).default;
    mkdirSync(new URL("build/girders/", ROOT), { recursive: true });
    const [id, u0s, v0s, ws, hs, scs, mode] = process.argv.slice(zi + 1);
    const [u0, v0, w, h, sc] = [u0s, v0s, ws, hs, scs].map(Number);
    const { k, list } = results[id];
    const [x0, y0] = k.crop;
    const COL = { girder: "#ff3030", valley: "#30a0ff", shaft: "#30ff30" };
    let g = "";
    const GS = sc >= 1 ? 10 : 50, LS = sc >= 1 ? 50 : 250;   // grid and label steps in crop px
    for (let u = Math.ceil(u0 / GS) * GS; u <= u0 + w; u += GS) g += `<line x1="${(u - u0) * sc}" y1="0" x2="${(u - u0) * sc}" y2="${h * sc}" stroke="#ffff00" stroke-opacity="${u % LS ? 0.15 : 0.45}" stroke-width="1"/>` + (u % LS ? "" : `<text x="${(u - u0) * sc + 2}" y="10" font-size="10" fill="#ffff00">${u}</text>`);
    for (let v = Math.ceil(v0 / GS) * GS; v <= v0 + h; v += GS) g += `<line x1="0" y1="${(v - v0) * sc}" x2="${w * sc}" y2="${(v - v0) * sc}" stroke="#ffff00" stroke-opacity="${v % LS ? 0.15 : 0.45}" stroke-width="1"/>` + (v % LS ? "" : `<text x="2" y="${(v - v0) * sc - 2}" font-size="10" fill="#ffff00">${v}</text>`);
    if (mode !== "plain") for (const L of list) {
      if (L.m.fam === "shaft") continue;
      for (const hz of [0, L.m.h]) {
        const d = L.r.map((q, i) => {
          const L2 = Math.hypot(L.m.b[0] - L.m.a[0], L.m.b[1] - L.m.a[1]);
          const dir = [(L.m.b[0] - L.m.a[0]) / L2, (L.m.b[1] - L.m.a[1]) / L2];
          const [u, v] = project(k.p, [q.P[0], q.P[1], q.P[2] + hz]);
          return `${i ? "L" : "M"}${((u - u0) * sc).toFixed(1)},${((v - v0) * sc).toFixed(1)}`;
        }).join(" ");
        g += `<path d="${d}" stroke="${COL[L.m.fam]}" stroke-width="1.5" fill="none" stroke-dasharray="8,6" opacity="0.9"/>`;
      }
    }
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * sc)}" height="${Math.round(h * sc)}">${g}</svg>`);
    const out = fileURLToPath(new URL(`build/girders/${id}_zoom_${u0}_${v0}${mode === "plain" ? "_plain" : ""}.png`, ROOT));
    await sharp(fileURLToPath(new URL(k.c.photoFile, ROOT))).extract({ left: x0 + u0, top: y0 + v0, width: w, height: h })
      .resize({ width: Math.round(w * sc), kernel: sc >= 1 ? "nearest" : "lanczos3" }).greyscale().composite([{ input: svg, top: 0, left: 0 }]).png().toFile(out);
    console.log(`zoom written: ${out}`);
  }
}
