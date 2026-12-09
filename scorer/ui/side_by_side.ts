// Side-by-side sheets for the matched cameras: period photo (cropped with the camera file's
// photoCrop, the whole plate when absent) | colour render | photo1914 render, same height.
//
//   npx tsx scorer/ui/side_by_side.ts --dir renders/dev/ui --t 1800 R001 R108 R003 R004 R006
//
// Reads <dir>/<id>_<state>_t<t>_{colour,photo1914}.png and writes <dir>/<id>_side_by_side.png.
// Composed in headless Chrome (no image library in the repo). The period photos are reference
// only (CLAUDE.md §4.6): these sheets are working files, not shipped in the site.

declare const document: any;
declare const Image: any;

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launchChrome, REPO } from "./harness";

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dir = resolve(REPO, opt("--dir", "renders/dev/ui"));
const t = opt("--t", "1800");
const ids = args.filter((a, i) => /^R\d+$/.test(a) && !["--dir", "--t"].includes(args[i - 1]));
const H = 900;

const { browser } = await launchChrome();
try {
  const page = await browser.newPage();
  for (const id of ids) {
    const cam = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${id}.json`), "utf8")) as { photoFile: string; photoCrop?: number[]; state: string };
    const b64 = (p: string) => readFileSync(p).toString("base64");
    const photo = `data:image/jpeg;base64,${b64(resolve(REPO, cam.photoFile))}`;
    const col = `data:image/png;base64,${b64(resolve(dir, `${id}_${cam.state}_t${t}_colour.png`))}`;
    const ph = `data:image/png;base64,${b64(resolve(dir, `${id}_${cam.state}_t${t}_photo1914.png`))}`;
    const out = (await page.evaluate(
      async ([srcs, crop, h, label]: [string[], number[] | null, number, string]) => {
        const imgs = await Promise.all(srcs.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; }));
        const rects = imgs.map((im: any, k: number) => (k === 0 && crop ? crop : [0, 0, im.width, im.height]));
        const ws = rects.map((r: number[]) => Math.round((r[2] / r[3]) * h));
        const gap = 12;
        const cv = document.createElement("canvas");
        cv.width = ws.reduce((a: number, b: number) => a + b, 0) + gap * 2;
        cv.height = h + 28;
        const c = cv.getContext("2d");
        c.fillStyle = "#111";
        c.fillRect(0, 0, cv.width, cv.height);
        let x = 0;
        const names = ["period photo (reference only)", "render: colour", "render: 1914 photo"];
        imgs.forEach((im: any, k: number) => {
          const r = rects[k];
          c.drawImage(im, r[0], r[1], r[2], r[3], x, 28, ws[k], h);
          c.fillStyle = "#ddd";
          c.font = "16px sans-serif";
          c.fillText(`${label}  ${names[k]}`, x + 6, 20);
          x += ws[k] + gap;
        });
        return cv.toDataURL("image/png").split(",")[1];
      },
      [[photo, col, ph], cam.photoCrop ?? null, H, id] as [string[], number[] | null, number, string],
    )) as string;
    const f = resolve(dir, `${id}_side_by_side.png`);
    writeFileSync(f, Buffer.from(out, "base64"));
    console.log(f);
  }
} finally {
  await browser.close();
}
