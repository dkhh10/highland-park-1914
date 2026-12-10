// Paper white and paper black of the reproductions the matched cameras are compared with
// (D017 item 2: the 1914 mode's print stage, world/src/photo1914.params.json printStage).
//
//   npx tsx scorer/ui/print_measure.ts [--json out.json]
//
// Values are Rec. 709 luma of the 8-bit scan, 0..1 (the same measure as tone_stats.ts).
//
//  - Halftone book page (S001 scans): paper white = the brighter of the medians of two strips of
//    the page beside the plate (45 px wide, 10 px off the plate's left and right edges, over the
//    plate's rows). The brighter one because one side may hold body text (leaf 308, right) or
//    lie in the scan's shading towards the gutter (leaf 40, left); the other is bare paper. Paper
//    black = 0.5th percentile inside the plate (photoCrop): the densest the screen prints.
//  - Photographic print (NARA scan, no border in the scan): paper white = 99.5th percentile,
//    paper black = 0.5th percentile of the whole print (the print reaches its paper base only in
//    the clearest negative areas: lamp glass, glazing, white aprons).
// Per medium the median over its distinct scans is the parameter.

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { lumaOf } from "./tone_stats";
import { REPO } from "./harness";

const pct = (v: number[], p: number) => {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor((p / 100) * s.length)))];
};
const r3 = (x: number) => +x.toFixed(3);

export interface ScanMeasure {
  file: string;
  medium: "halftonePage" | "photographicPrint";
  cameras: string[];
  paperWhite: number;
  paperBlack: number;
  detail: Record<string, number>;
}

export async function measureScans(): Promise<{ scans: ScanMeasure[]; media: Record<string, { paperWhite: number; paperBlack: number; scans: string[] }> }> {
  const byFile = new Map<string, { crop: number[] | null; cams: string[] }>();
  for (const id of ["R001", "R003", "R004", "R006", "R108"]) {
    const c = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${id}.json`), "utf8")) as { photoFile: string; photoCrop?: number[] };
    const e = byFile.get(c.photoFile) ?? { crop: c.photoCrop ?? null, cams: [] };
    e.cams.push(id);
    byFile.set(c.photoFile, e);
  }
  const scans: ScanMeasure[] = [];
  for (const [file, { cams }] of byFile) {
    const L = await lumaOf(resolve(REPO, file));
    const halftone = /\/S001_/.test(file);
    if (halftone) {
      // Union of the plates of every camera on this page (R003 and R004 share leaf 133).
      const crops = cams.map((id) => (JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${id}.json`), "utf8")) as { photoCrop: number[] }).photoCrop);
      const left: number[] = [], right: number[] = [], plate: number[] = [];
      for (const [x, y, w, h] of crops) {
        for (let yy = y; yy < y + h; yy++) {
          for (let xx = x - 55; xx < x - 10; xx++) if (xx >= 0) left.push(L.v[yy * L.w + xx]);
          for (let xx = x + w + 10; xx < x + w + 55; xx++) if (xx < L.w) right.push(L.v[yy * L.w + xx]);
          for (let xx = x; xx < x + w; xx++) plate.push(L.v[yy * L.w + xx]);
        }
      }
      scans.push({
        file, medium: "halftonePage", cameras: cams, paperWhite: r3(Math.max(pct(left, 50), pct(right, 50))), paperBlack: r3(pct(plate, 0.5)),
        detail: { leftStripMedian: r3(pct(left, 50)), rightStripMedian: r3(pct(right, 50)), plateP99_5: r3(pct(plate, 99.5)), plateMedian: r3(pct(plate, 50)) },
      });
    } else {
      const all = Array.from(L.v);
      scans.push({ file, medium: "photographicPrint", cameras: cams, paperWhite: r3(pct(all, 99.5)), paperBlack: r3(pct(all, 0.5)), detail: { p99_9: r3(pct(all, 99.9)), p0_1: r3(pct(all, 0.1)), median: r3(pct(all, 50)) } });
    }
  }
  const media: Record<string, { paperWhite: number; paperBlack: number; scans: string[] }> = {};
  for (const m of ["halftonePage", "photographicPrint"] as const) {
    const s = scans.filter((x) => x.medium === m);
    if (!s.length) continue;
    media[m] = { paperWhite: r3(pct(s.map((x) => x.paperWhite), 50)), paperBlack: r3(pct(s.map((x) => x.paperBlack), 50)), scans: s.map((x) => x.file) };
  }
  return { scans, media };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(REPO, "scorer", "ui", "print_measure.ts");
if (isMain) {
  const out = await measureScans();
  console.log(JSON.stringify(out, null, 2));
  const a = process.argv.slice(2);
  if (a.includes("--json")) writeFileSync(resolve(REPO, a[a.indexOf("--json") + 1]), JSON.stringify(out, null, 2) + "\n");
}
